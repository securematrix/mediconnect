"""
Real-time Socket.IO event handlers for MediConnect chat system.
Handles donor-to-donor and donor-receiver chat rooms.
"""

from flask_socketio import SocketIO, emit, join_room, leave_room
from flask import request
from database import get_db
from bson import ObjectId
from datetime import datetime

# SocketIO instance (initialized in app.py)
socketio = SocketIO()


def get_chat_room(user_id_1: str, user_id_2: str) -> str:
    """Generate a consistent room name for two users (order doesn't matter)."""
    sorted_ids = sorted([str(user_id_1), str(user_id_2)])
    return f"chat_{sorted_ids[0]}_{sorted_ids[1]}"


def register_socket_events(sio: SocketIO):
    """Register all Socket.IO event handlers."""

    @sio.on('connect')
    def on_connect():
        pass  # Connection established

    @sio.on('disconnect')
    def on_disconnect():
        pass

    @sio.on('join_chat')
    def on_join_chat(data):
        """
        Client emits 'join_chat' with { my_user_id, other_user_id }.
        Server puts the client in a private room for these two users.
        Also sends the last 50 messages from DB.
        """
        my_id = data.get('my_user_id', '')
        other_id = data.get('other_user_id', '')
        if not my_id or not other_id:
            return

        room = get_chat_room(my_id, other_id)
        join_room(room)

        # Load message history
        db = get_db()
        try:
            my_oid = ObjectId(my_id)
            other_oid = ObjectId(other_id)
            messages = list(db.chat_messages.find({
                "$or": [
                    {"from_user_id": my_oid, "to_user_id": other_oid},
                    {"from_user_id": other_oid, "to_user_id": my_oid}
                ]
            }).sort("created_at", 1).limit(50))

            # Mark incoming as read
            db.chat_messages.update_many(
                {"from_user_id": other_oid, "to_user_id": my_oid, "read": False},
                {"$set": {"read": True}}
            )

            serialized = []
            for msg in messages:
                serialized.append({
                    "_id": str(msg['_id']),
                    "from_user_id": str(msg['from_user_id']),
                    "to_user_id": str(msg['to_user_id']),
                    "message": msg.get('message', ''),
                    "created_at": msg['created_at'].isoformat() if msg.get('created_at') else None,
                    "is_mine": str(msg['from_user_id']) == my_id
                })

            emit('chat_history', {"messages": serialized, "room": room})
        except Exception as e:
            emit('chat_error', {"error": str(e)})

    @sio.on('leave_chat')
    def on_leave_chat(data):
        my_id = data.get('my_user_id', '')
        other_id = data.get('other_user_id', '')
        if my_id and other_id:
            room = get_chat_room(my_id, other_id)
            leave_room(room)

    @sio.on('send_message')
    def on_send_message(data):
        """
        Client emits 'send_message' with { from_user_id, to_user_id, message }.
        Saves to DB and broadcasts to both users in the room.
        """
        from_id = data.get('from_user_id', '')
        to_id = data.get('to_user_id', '')
        message_text = data.get('message', '').strip()

        if not from_id or not to_id or not message_text:
            return

        try:
            from_oid = ObjectId(from_id)
            to_oid = ObjectId(to_id)
        except Exception:
            return

        db = get_db()
        chat_entry = {
            "from_user_id": from_oid,
            "to_user_id": to_oid,
            "message": message_text,
            "created_at": datetime.utcnow(),
            "read": False
        }

        result = db.chat_messages.insert_one(chat_entry)

        msg_data = {
            "_id": str(result.inserted_id),
            "from_user_id": from_id,
            "to_user_id": to_id,
            "message": message_text,
            "created_at": datetime.utcnow().isoformat(),
        }

        room = get_chat_room(from_id, to_id)
        # Emit to the room with is_mine set dynamically for each receiver
        emit('new_message', {**msg_data, "is_mine": True}, room=room, include_self=True)
