from flask import Blueprint, request, jsonify
from database import get_db
from middleware.auth import auth_required
from middleware.roles import roles_allowed
from bson import ObjectId
from utils.logger import log_event
from datetime import datetime
import os
from twilio.rest import Client

elderly_bp = Blueprint('elderly', __name__)

# ─────────────────────────────────────────────
# SOS TRIGGER
# ─────────────────────────────────────────────
@elderly_bp.route('/sos', methods=['POST'])
@auth_required
@roles_allowed('Elderly')
def trigger_sos(current_user):
    db = get_db()
    data = request.get_json()
    
    elderly_profile = db.elderly.find_one({"user_id": current_user['_id']})
    if not elderly_profile:
        elderly_profile = {}
    
    medical_info = {
        "conditions": elderly_profile.get('chronic_conditions', 'None'),
        "allergies": elderly_profile.get('allergies', 'None'),
        "medicines": elderly_profile.get('medicines', 'None'),
        "blood_group": current_user.get('blood_group', 'Not specified')
    }
    
    family_contacts = elderly_profile.get('family_members', [])
    if elderly_profile.get('emergency_contact_name'):
        family_contacts.append({
            "name": elderly_profile.get('emergency_contact_name'),
            "phone": elderly_profile.get('emergency_contact_number'),
            "relation": "Primary Contact"
        })

    # Check if elder has a connected ambulance
    elder_ambu_assignment = db.elder_ambulance_assignments.find_one({
        "elder_user_id": current_user['_id'],
        "status": "active"
    })
    assigned_ambulance_id = elder_ambu_assignment['ambulance_user_id'] if elder_ambu_assignment else None

    emergency_entry = {
        "user_id": current_user['_id'],
        "patient_name": current_user['full_name'],
        "phone": current_user['phone'],
        "place": current_user.get('place'),
        "type": "SOS_ALERT",
        "location": data.get('location', 'Unknown'),
        "district": current_user.get('district'),
        "status": "pending",
        "stage": "volunteer",
        "medical_info": medical_info,
        "family_contacts": family_contacts,
        "assigned_ambulance_id": assigned_ambulance_id,
        "created_at": datetime.utcnow(),
        "last_update": datetime.utcnow()
    }
    
    result = db.emergencies.insert_one(emergency_entry)
    emergency_id = result.inserted_id
    
    db.activity_logs.insert_one({
        "event": "SOS_TRIGGERED",
        "user_id": current_user['_id'],
        "email": current_user['email'],
        "details": "Elderly user triggered SOS. Alerting Volunteers.",
        "emergency_id": emergency_id,
        "timestamp": datetime.utcnow()
    })
    
    log_event("SOS_TRIGGERED", str(current_user['_id']), f"Elderly user triggered SOS: {current_user['email']}")
    
    # Send Twilio SMS to family contacts
    location_str = data.get('location', 'Unknown')
    maps_link = f"https://www.google.com/maps?q={location_str}"
    
    account_sid = os.environ.get('TWILIO_ACCOUNT_SID')
    auth_token = os.environ.get('TWILIO_AUTH_TOKEN')
    twilio_phone = os.environ.get('TWILIO_PHONE_NUMBER')
    
    if account_sid and auth_token and twilio_phone:
        try:
            client = Client(account_sid, auth_token)
            message_body = f"🚨 EMERGENCY ALERT: {current_user['full_name']} has pressed the SOS button! Please check on them immediately. Location: {maps_link}"
            
            for contact in family_contacts:
                phone = contact.get('phone', '')
                if phone:
                    if not phone.startswith('+'):
                        # Assuming Indian numbers if code is missing, for testing
                        phone = '+91' + phone[-10:] if len(phone) >= 10 else '+91' + phone
                        
                    try:
                        client.messages.create(
                            body=message_body,
                            from_=twilio_phone,
                            to=phone
                        )
                        print(f"Twilio SMS sent to {phone}")
                    except Exception as sms_err:
                        print(f"Failed to send SMS to {phone}: {sms_err}")
                        
        except Exception as e:
            print(f"Twilio client init error: {e}")
            
    return jsonify({
        "success": True, 
        "message": "SOS Alert Sent! Family notified (if contacts exist).",
        "data": {"emergency_id": str(emergency_id)}
    }), 201


# ─────────────────────────────────────────────
# PROFILE
# ─────────────────────────────────────────────
@elderly_bp.route('/profile', methods=['GET', 'PUT'])
@auth_required
@roles_allowed('Elderly')
def manage_profile(current_user):
    db = get_db()
    if request.method == 'GET':
        elderly = db.elderly.find_one({"user_id": current_user['_id']})
        user = db.users.find_one({"_id": current_user['_id']})
        
        if not elderly:
            elderly = {
                "user_id": current_user['_id'],
                "full_name": current_user['full_name'],
                "email": current_user['email'],
                "created_at": datetime.utcnow()
            }
            db.elderly.insert_one(elderly)
            elderly = db.elderly.find_one({"user_id": current_user['_id']})

        # Enrich with user details
        profile_data = {
            "name": user.get('full_name'),
            "email": user.get('email'),
            "phone": user.get('phone'),
            "address": user.get('address'),
            "district": user.get('district'),
            "place": user.get('place'),
            "profile_photo": (user.get('profile_photo_path') or user.get('profile_pic') or '').replace('\\', '/') or None,
            "id_proof_path": (user.get('id_proof_path') or '').replace('\\', '/') or None,
            "chronic_conditions": elderly.get('chronic_conditions'),
            "allergies": elderly.get('allergies'),
            "medicines": elderly.get('medicines'),
            "family_members": elderly.get('family_members', [])
        }
        return jsonify({"success": True, "data": profile_data}), 200

    data = request.get_json()
    
    # Update User Collection
    user_updates = {
        "full_name": data.get('name'),
        "phone": data.get('phone'),
        "address": data.get('address'),
        "district": data.get('district'),
        "place": data.get('place'),
        "updated_at": datetime.utcnow()
    }
    # Filter out None values
    user_updates = {k: v for k, v in user_updates.items() if v is not None}
    db.users.update_one({"_id": current_user['_id']}, {"$set": user_updates})

    # Update Elderly Collection
    elderly_updates = {
        "chronic_conditions": data.get('chronic_conditions'),
        "allergies": data.get('allergies'),
        "medicines": data.get('medicines'),
        "family_members": data.get('family_members', []),
        "updated_at": datetime.utcnow()
    }
    # Filter out None values
    elderly_updates = {k: v for k, v in elderly_updates.items() if v is not None}
    
    db.elderly.update_one({"user_id": current_user['_id']}, {"$set": elderly_updates})
    return jsonify({"success": True, "message": "Profile updated successfully"}), 200


@elderly_bp.route('/update-profile-picture', methods=['PUT'])
@auth_required
@roles_allowed('Elderly')
def update_profile_picture(current_user):
    db = get_db()
    file = request.files.get('profile_picture')
    if not file:
        return jsonify({"success": False, "message": "No file provided"}), 400

    from werkzeug.utils import secure_filename
    filename = secure_filename(f"profile_{current_user['_id']}_{file.filename}")
    if not os.path.exists('uploads/profiles'):
        os.makedirs('uploads/profiles')
    pic_path = f"uploads/profiles/{filename}"
    file.save(pic_path)

    db.users.update_one({"_id": current_user['_id']}, {"$set": {"profile_photo_path": pic_path}})
    
    return jsonify({"success": True, "message": "Profile picture updated!", "data": {"profile_photo_path": pic_path}}), 200


@elderly_bp.route('/update-id-proof', methods=['PUT'])
@auth_required
@roles_allowed('Elderly')
def update_id_proof(current_user):
    db = get_db()
    file = request.files.get('id_proof')
    if not file:
        return jsonify({"success": False, "message": "No file provided"}), 400

    from werkzeug.utils import secure_filename
    filename = secure_filename(f"idproof_{current_user['_id']}_{file.filename}")
    upload_folder = 'uploads/id_proofs'
    if not os.path.exists(upload_folder):
        os.makedirs(upload_folder)
    proof_path = os.path.join(upload_folder, filename).replace('\\', '/')
    file.save(proof_path)

    db.users.update_one({"_id": current_user['_id']}, {"$set": {"id_proof_path": proof_path}})

    return jsonify({"success": True, "message": "ID proof updated!", "data": {"id_proof_path": proof_path}}), 200


# ─────────────────────────────────────────────
# SOS HISTORY
# ─────────────────────────────────────────────
@elderly_bp.route('/history', methods=['GET'])
@auth_required
@roles_allowed('Elderly')
def get_sos_history(current_user):
    db = get_db()
    history = list(db.emergencies.find({"user_id": current_user['_id']}).sort("created_at", -1))
    
    clean_history = []
    for h in history:
        for key, val in list(h.items()):
            if isinstance(val, ObjectId):
                h[key] = str(val)
            elif hasattr(val, 'isoformat'):
                h[key] = val.isoformat()
            elif isinstance(val, dict):
                for k2, v2 in list(val.items()):
                    if isinstance(v2, ObjectId): val[k2] = str(v2)
                    elif hasattr(v2, 'isoformat'): val[k2] = v2.isoformat()
            elif isinstance(val, list):
                for i, v2 in enumerate(val):
                    if isinstance(v2, dict):
                        for k3, v3 in list(v2.items()):
                            if isinstance(v3, ObjectId): v2[k3] = str(v3)
                            elif hasattr(v3, 'isoformat'): v2[k3] = v3.isoformat()
                    elif isinstance(v2, ObjectId): val[i] = str(v2)
        clean_history.append(h)
    return jsonify({"success": True, "data": clean_history}), 200


# ─────────────────────────────────────────────
# LOCATION SHARE
# ─────────────────────────────────────────────
@elderly_bp.route('/location/share', methods=['POST'])
@auth_required
@roles_allowed('Elderly')
def update_live_location(current_user):
    db = get_db()
    data = request.get_json()
    location = data.get('location')
    
    db.elderly.update_one(
        {"user_id": current_user['_id']},
        {"$set": {"last_known_location": location, "updated_at": datetime.utcnow()}}
    )
    db.emergencies.update_many(
        {"user_id": current_user['_id'], "status": "pending", "type": "SOS_ALERT"},
        {"$set": {"location": location, "last_update": datetime.utcnow()}}
    )
    
    return jsonify({"success": True, "message": "Location updated"}), 200


# ─────────────────────────────────────────────
# MY VOLUNTEERS (volunteers who accepted me)
# ─────────────────────────────────────────────
@elderly_bp.route('/my-volunteers', methods=['GET'])
@auth_required
@roles_allowed('Elderly')
def get_my_volunteers(current_user):
    db = get_db()
    elder_id = current_user['_id']

    assignments = list(db.volunteer_elder_assignments.find({"elder_user_id": elder_id}))

    result = []
    for a in assignments:
        vol_user = db.users.find_one({"_id": a['volunteer_id']}) or {}
        vol_profile = db.volunteers.find_one({"user_id": a['volunteer_id']}) or {}

        # Unread message count for this volunteer
        unread = db.volunteer_messages.count_documents({
            "sender_id": a['volunteer_id'],
            "receiver_id": elder_id,
            "read_by_elder": {"$ne": True}
        })

        result.append({
            "_id": str(a['_id']),
            "volunteer_id": str(a['volunteer_id']),
            "name": vol_user.get('full_name'),
            "phone": vol_user.get('phone'),
            "district": vol_user.get('district'),
            "place": vol_user.get('place'),
            "profile_pic": vol_user.get('profile_photo_path'),
            "accepted_at": a.get('accepted_at', '').isoformat() if a.get('accepted_at') else '',
            "unread_count": unread
        })

    return jsonify({"success": True, "data": result}), 200


# ─────────────────────────────────────────────
# MESSAGES WITH A VOLUNTEER
# ─────────────────────────────────────────────
@elderly_bp.route('/messages/<volunteer_id>', methods=['GET'])
@auth_required
@roles_allowed('Elderly')
def get_messages(current_user, volunteer_id):
    db = get_db()
    try:
        vol_obj_id = ObjectId(volunteer_id)
    except Exception:
        return jsonify({"success": False, "message": "Invalid volunteer ID"}), 400

    elder_id = current_user['_id']

    messages = list(db.volunteer_messages.find({
        "$or": [
            {"sender_id": vol_obj_id, "receiver_id": elder_id},
            {"sender_id": elder_id, "receiver_id": vol_obj_id}
        ]
    }).sort("sent_at", 1))

    # Mark volunteer messages as read by elder
    db.volunteer_messages.update_many(
        {"sender_id": vol_obj_id, "receiver_id": elder_id},
        {"$set": {"read_by_elder": True}}
    )

    for m in messages:
        m['_id'] = str(m['_id'])
        m['sender_id'] = str(m['sender_id'])
        m['receiver_id'] = str(m['receiver_id'])
        m['sent_at'] = m.get('sent_at', '').isoformat() if m.get('sent_at') else ''

    return jsonify({"success": True, "data": messages}), 200


@elderly_bp.route('/messages/<volunteer_id>', methods=['POST'])
@auth_required
@roles_allowed('Elderly')
def send_message(current_user, volunteer_id):
    db = get_db()
    try:
        vol_obj_id = ObjectId(volunteer_id)
    except Exception:
        return jsonify({"success": False, "message": "Invalid volunteer ID"}), 400

    data = request.get_json()
    text = data.get('message', '').strip()
    if not text:
        return jsonify({"success": False, "message": "Message cannot be empty"}), 400

    msg = {
        "sender_id": current_user['_id'],
        "receiver_id": vol_obj_id,
        "sender_role": "Elderly",
        "message": text,
        "sent_at": datetime.utcnow()
    }
    result = db.volunteer_messages.insert_one(msg)

    return jsonify({
        "success": True,
        "message": "Message sent",
        "data": {
            "_id": str(result.inserted_id),
            "sender_id": str(current_user['_id']),
            "receiver_id": volunteer_id,
            "sender_role": "Elderly",
            "message": text,
            "sent_at": msg['sent_at'].isoformat()
        }
    }), 201


# ─────────────────────────────────────────────
# AMBULANCE TRIP STATUS (for elder to see live status after SOS)
# ─────────────────────────────────────────────
@elderly_bp.route('/ambulance-trip-status', methods=['GET'])
@auth_required
@roles_allowed('Elderly')
def get_ambulance_trip_status(current_user):
    db = get_db()
    # Find the most recent active SOS from this elder
    sos = db.emergencies.find_one(
        {"user_id": current_user['_id'], "type": "SOS_ALERT", "status": {"$in": ["pending", "active_assistance"]}},
        sort=[("created_at", -1)]
    )
    if not sos:
        return jsonify({"success": True, "data": None}), 200

    # Find ambulance trip linked to this SOS (Elder SOS type)
    trip = db.ambulance_requests.find_one({
        "emergency_id": sos['_id'],
        "type": "Elder SOS"
    })
    if not trip:
        return jsonify({"success": True, "data": None}), 200

    ambu_user = db.users.find_one({"_id": trip['ambulance_id']}) or {}

    return jsonify({
        "success": True,
        "data": {
            "trip_id": str(trip['_id']),
            "status": trip['status'],
            "ambulance_name": ambu_user.get('full_name', 'Ambulance Driver'),
            "ambulance_phone": ambu_user.get('phone', ''),
            "accepted_at": trip['accepted_at'].isoformat() if trip.get('accepted_at') else '',
            "updated_at": trip['updated_at'].isoformat() if trip.get('updated_at') else ''
        }
    }), 200


@elderly_bp.route('/messages/unread-count', methods=['GET'])
@auth_required
@roles_allowed('Elderly')
def get_unread_count(current_user):
    db = get_db()
    elder_id = current_user['_id']
    count = db.volunteer_messages.count_documents({
        "receiver_id": elder_id,
        "read_by_elder": {"$ne": True}
    })
    return jsonify({"success": True, "data": {"unread": count}}), 200
