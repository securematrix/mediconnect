from datetime import datetime
from database import get_db

def log_event(event_type, user_id, message, data=None):
    db = get_db()
    log_entry = {
        "event_type": event_type,
        "user_id": user_id,
        "message": message,
        "data": data,
        "timestamp": datetime.utcnow()
    }
    db.activity_logs.insert_one(log_entry)
    print(f"AUDIT LOG: [{event_type}] User {user_id}: {message}")
