from flask import Blueprint, request, jsonify
from database import get_db
from middleware.auth import auth_required
from middleware.roles import roles_allowed
from bson import ObjectId
from utils.logger import log_event
from datetime import datetime
import os
from werkzeug.utils import secure_filename

volunteer_bp = Blueprint('volunteer', __name__)

# ─────────────────────────────────────────────
# PROFILE
# ─────────────────────────────────────────────
@volunteer_bp.route('/profile', methods=['GET', 'PUT'])
@auth_required
@roles_allowed('Volunteer')
def manage_profile(current_user):
    db = get_db()
    if request.method == 'GET':
        volunteer = db.volunteers.find_one({"user_id": current_user['_id']})
        user = db.users.find_one({"_id": current_user['_id']})
        
        if not volunteer:
            volunteer = {
                "user_id": current_user['_id'],
                "is_approved": False,
                "total_assisted": 0,
                "created_at": datetime.utcnow()
            }
            db.volunteers.insert_one(volunteer)

        profile_data = {
            "name": user.get('full_name'),
            "email": user.get('email'),
            "phone": user.get('phone'),
            "address": user.get('address'),
            "district": user.get('district'),
            "place": user.get('place'),
            "profile_pic": user.get('profile_photo_path'),
            "id_proof": user.get('id_proof_path'),
            "status": user.get('status', 'pending'),
            "is_approved": volunteer.get('is_approved', False),
            "verification_status": "Verified" if volunteer.get('is_approved') else "Pending"
        }
        
        if user.get('status') == 'blocked':
            profile_data["verification_status"] = "Blocked"

        return jsonify({"success": True, "data": profile_data}), 200
    
    if request.is_json:
        data = request.get_json()
    else:
        data = request.form

    user_updates = {"updated_at": datetime.utcnow()}
    if data.get('name'): user_updates["full_name"] = data.get('name')
    if data.get('phone'): user_updates["phone"] = data.get('phone')
    if data.get('address'): user_updates["address"] = data.get('address')
    if data.get('district'): user_updates["district"] = data.get('district')
    if data.get('place'): user_updates["place"] = data.get('place')
    
    if data.get('new_password'):
        user_updates['password'] = data.get('new_password')

    if 'profile_pic' in request.files:
        file = request.files['profile_pic']
        filename = secure_filename(f"v_profile_{current_user['_id']}_{file.filename}")
        pic_dir = os.path.join('uploads', 'profile_photos')
        if not os.path.exists(pic_dir):
            os.makedirs(pic_dir)
        file_path = os.path.join(pic_dir, filename)
        file.save(file_path)
        user_updates["profile_photo_path"] = f"uploads/profile_photos/{filename}"

    if 'id_proof' in request.files:
        file = request.files['id_proof']
        filename = secure_filename(f"v_id_{current_user['_id']}_{file.filename}")
        id_dir = os.path.join('uploads', 'id_proofs')
        if not os.path.exists(id_dir):
            os.makedirs(id_dir)
        file_path = os.path.join(id_dir, filename)
        file.save(file_path)
        user_updates["id_proof_path"] = f"uploads/id_proofs/{filename}"

    db.users.update_one({"_id": current_user['_id']}, {"$set": user_updates})

    volunteer_updates = {"updated_at": datetime.utcnow()}
    if data.get('name'): volunteer_updates["full_name"] = data.get('name')
    if data.get('phone'): volunteer_updates["phone"] = data.get('phone')
    if data.get('district'): volunteer_updates["district"] = data.get('district')
    if data.get('place'): volunteer_updates["place"] = data.get('place')
    
    if user_updates.get("profile_photo_path"): 
        volunteer_updates["profile_photo_path"] = user_updates["profile_photo_path"]
    if user_updates.get("id_proof_path"): 
        volunteer_updates["id_proof_path"] = user_updates.get("id_proof_path")

    db.volunteers.update_one(
        {"user_id": current_user['_id']},
        {"$set": volunteer_updates},
        upsert=True
    )
    
    log_event("VOLUNTEER_PROFILE_UPDATE", str(current_user['_id']), f"Volunteer updated profile details")
    return jsonify({"success": True, "message": "Profile updated successfully!"}), 200


# ─────────────────────────────────────────────
# NEARBY ELDERS (same district)
# ─────────────────────────────────────────────
@volunteer_bp.route('/nearby-elders', methods=['GET'])
@auth_required
@roles_allowed('Volunteer')
def get_nearby_elders(current_user):
    db = get_db()
    district = current_user.get('district')
    volunteer_id = current_user['_id']

    # Get IDs of already accepted elders
    accepted_records = list(db.volunteer_elder_assignments.find({
        "volunteer_id": volunteer_id
    }))
    accepted_elder_ids = [r['elder_user_id'] for r in accepted_records]

    # All elder users in same district
    elder_users = list(db.users.find({
        "role": "Elderly",
        "district": district,
        "status": "active"
    }))

    base_url = ""
    result = []
    for u in elder_users:
        elder_profile = db.elderly.find_one({"user_id": u['_id']}) or {}
        result.append({
            "_id": str(u['_id']),
            "name": u.get('full_name'),
            "phone": u.get('phone'),
            "address": u.get('address'),
            "district": u.get('district'),
            "place": u.get('place'),
            "profile_pic": u.get('profile_photo_path'),
            "id_proof": u.get('id_proof_path'),
            "age": elder_profile.get('age'),
            "chronic_conditions": elder_profile.get('chronic_conditions'),
            "emergency_contact_name": elder_profile.get('emergency_contact_name'),
            "emergency_contact_number": elder_profile.get('emergency_contact_number'),
            "is_accepted": u['_id'] in accepted_elder_ids
        })

    return jsonify({"success": True, "data": result}), 200


# ─────────────────────────────────────────────
# ACCEPT ELDER → ACTIVE
# ─────────────────────────────────────────────
@volunteer_bp.route('/elders/<elder_id>/accept', methods=['POST'])
@auth_required
@roles_allowed('Volunteer')
def accept_elder(current_user, elder_id):
    db = get_db()
    try:
        elder_obj_id = ObjectId(elder_id)
    except Exception:
        return jsonify({"success": False, "message": "Invalid elder ID"}), 400

    elder_user = db.users.find_one({"_id": elder_obj_id, "role": "Elderly"})
    if not elder_user:
        return jsonify({"success": False, "message": "Elder not found"}), 404

    # Check if already accepted
    existing = db.volunteer_elder_assignments.find_one({
        "volunteer_id": current_user['_id'],
        "elder_user_id": elder_obj_id
    })
    if existing:
        return jsonify({"success": False, "message": "Elder already accepted"}), 400

    # Enforce maximum 5 assigned elders at a time
    MAX_ELDERS = 5
    current_count = db.volunteer_elder_assignments.count_documents({
        "volunteer_id": current_user['_id']
    })
    if current_count >= MAX_ELDERS:
        return jsonify({"success": False, "message": f"You have reached the maximum limit of {MAX_ELDERS} assigned elders. Please unassign one to add another."}), 400

    db.volunteer_elder_assignments.insert_one({
        "volunteer_id": current_user['_id'],
        "elder_user_id": elder_obj_id,
        "elder_name": elder_user.get('full_name'),
        "elder_phone": elder_user.get('phone'),
        "elder_district": elder_user.get('district'),
        "elder_place": elder_user.get('place'),
        "accepted_at": datetime.utcnow(),
        "status": "active"
    })

    log_event("VOLUNTEER_ACCEPTED_ELDER", str(current_user['_id']),
              f"Volunteer accepted elder: {elder_id}")
    return jsonify({"success": True, "message": "Elder accepted successfully!"}), 200


@volunteer_bp.route('/elders/<elder_id>/unassign', methods=['DELETE'])
@auth_required
@roles_allowed('Volunteer')
def unassign_elder(current_user, elder_id):
    db = get_db()
    try:
        elder_obj_id = ObjectId(elder_id)
    except Exception:
        return jsonify({"success": False, "message": "Invalid elder ID"}), 400

    result = db.volunteer_elder_assignments.delete_one({
        "volunteer_id": current_user['_id'],
        "elder_user_id": elder_obj_id
    })
    
    if result.deleted_count == 0:
        return jsonify({"success": False, "message": "Assignment not found"}), 404

    log_event("VOLUNTEER_UNASSIGNED_ELDER", str(current_user['_id']), f"Volunteer unassigned elder: {elder_id}")
    return jsonify({"success": True, "message": "Elder unassigned successfully"}), 200


# ─────────────────────────────────────────────
# ACCEPTED ELDERS (Active Users)
# ─────────────────────────────────────────────
@volunteer_bp.route('/accepted-elders', methods=['GET'])
@auth_required
@roles_allowed('Volunteer')
def get_accepted_elders(current_user):
    db = get_db()
    assignments = list(db.volunteer_elder_assignments.find({
        "volunteer_id": current_user['_id']
    }).sort("accepted_at", -1))

    result = []
    for a in assignments:
        elder_user = db.users.find_one({"_id": a['elder_user_id']}) or {}
        elder_profile = db.elderly.find_one({"user_id": a['elder_user_id']}) or {}

        # Check if elder has active SOS
        active_sos = db.emergencies.find_one({
            "user_id": a['elder_user_id'],
            "status": {"$in": ["pending", "active_assistance"]}
        })

        # Check if elder has a connected ambulance (Safe Neighborhood System)
        ambu_assignment = db.elder_ambulance_assignments.find_one({
            "elder_user_id": a['elder_user_id'],
            "status": "active"
        })
        
        ambulance_info = None
        if ambu_assignment:
            ambu_user = db.users.find_one({"_id": ambu_assignment['ambulance_user_id']})
            ambu_profile = db.ambulances.find_one({"user_id": ambu_assignment['ambulance_user_id']})
            if ambu_user:
                ambulance_info = {
                    "driver_name": ambu_user.get('full_name'),
                    "phone": ambu_user.get('phone'),
                    "ambulance_number": ambu_profile.get('ambulance_number') if ambu_profile else "N/A",
                    "service_type": ambu_profile.get('service_type') if ambu_profile else "N/A",
                    "profile_pic": ambu_user.get('profile_photo_path')
                }

        result.append({
            "_id": str(a['_id']),
            "elder_id": str(a['elder_user_id']),
            "name": elder_user.get('full_name'),
            "phone": elder_user.get('phone'),
            "address": elder_user.get('address'),
            "district": elder_user.get('district'),
            "place": elder_user.get('place'),
            "profile_pic": elder_user.get('profile_photo_path'),
            "id_proof": elder_user.get('id_proof_path'),
            "age": elder_profile.get('age'),
            "chronic_conditions": elder_profile.get('chronic_conditions'),
            "emergency_contact_name": elder_profile.get('emergency_contact_name'),
            "emergency_contact_number": elder_profile.get('emergency_contact_number'),
            "accepted_at": a.get('accepted_at', '').isoformat() if a.get('accepted_at') else '',
            "status": a.get('status', 'active'),
            "has_active_sos": bool(active_sos),
            "sos_id": str(active_sos['_id']) if active_sos else None,
            "ambulance_info": ambulance_info
        })

    return jsonify({"success": True, "data": result}), 200


# ─────────────────────────────────────────────
# SOS ALERTS - poll for active SOS from accepted elders
# ─────────────────────────────────────────────
@volunteer_bp.route('/sos-alerts', methods=['GET'])
@auth_required
@roles_allowed('Volunteer')
def get_sos_alerts(current_user):
    db = get_db()
    volunteer_id = current_user['_id']

    # Get ONLY assigned elder IDs - SOS alerts are ONLY for assigned elders
    assignments = list(db.volunteer_elder_assignments.find({"volunteer_id": volunteer_id}))
    accepted_elder_ids = [a['elder_user_id'] for a in assignments]

    if not accepted_elder_ids:
        return jsonify({"success": True, "data": []}), 200

    # Active SOS ONLY from assigned elders
    sos_list = list(db.emergencies.find({
        "user_id": {"$in": accepted_elder_ids},
        "status": {"$in": ["pending", "active_assistance"]},
        "type": "SOS_ALERT"
    }).sort("created_at", -1))

    result = []
    for s in sos_list:
        s_id = str(s['_id'])
        user_obj = db.users.find_one({"_id": s['user_id']}) or {}
        result.append({
            "_id": s_id,
            "patient_name": s.get('patient_name') or user_obj.get('full_name'),
            "phone": s.get('phone') or user_obj.get('phone'),
            "place": s.get('place') or user_obj.get('place'),
            "district": s.get('district'),
            "triggered_at": s.get('created_at', '').isoformat() if s.get('created_at') else '',
            "is_accepted_elder": True,
            "status": s.get('status')
        })

    return jsonify({"success": True, "data": result}), 200


@volunteer_bp.route('/sos/<sos_id>/complete', methods=['POST'])
@auth_required
@roles_allowed('Volunteer')
def complete_sos(current_user, sos_id):
    db = get_db()
    try:
        sos_obj_id = ObjectId(sos_id)
    except Exception:
        return jsonify({"success": False, "message": "Invalid SOS ID"}), 400

    sos = db.emergencies.find_one({"_id": sos_obj_id, "type": "SOS_ALERT"})
    if not sos:
        return jsonify({"success": False, "message": "SOS alert not found"}), 404

    db.emergencies.update_one(
        {"_id": sos_obj_id},
        {"$set": {
            "status": "completed",
            "completed_at": datetime.utcnow(),
            "resolved_by_volunteer": current_user['_id']
        }}
    )
    
    db.volunteers.update_one(
        {"user_id": current_user['_id']},
        {"$inc": {"emergencies_assisted": 1}}
    )

    log_event("SOS_COMPLETED_BY_VOLUNTEER", str(current_user['_id']), f"SOS {sos_id} completed")
    return jsonify({"success": True, "message": "SOS alert marked as completed"}), 200


# ─────────────────────────────────────────────
# MESSAGING
# ─────────────────────────────────────────────
@volunteer_bp.route('/messages/<elder_id>', methods=['GET'])
@auth_required
@roles_allowed('Volunteer')
def get_messages(current_user, elder_id):
    db = get_db()
    try:
        elder_obj_id = ObjectId(elder_id)
    except Exception:
        return jsonify({"success": False, "message": "Invalid elder ID"}), 400

    messages = list(db.volunteer_messages.find({
        "$or": [
            {"sender_id": current_user['_id'], "receiver_id": elder_obj_id},
            {"sender_id": elder_obj_id, "receiver_id": current_user['_id']}
        ]
    }).sort("sent_at", 1))

    for m in messages:
        m['_id'] = str(m['_id'])
        m['sender_id'] = str(m['sender_id'])
        m['receiver_id'] = str(m['receiver_id'])
        m['sent_at'] = m.get('sent_at', '').isoformat() if m.get('sent_at') else ''

    return jsonify({"success": True, "data": messages}), 200


@volunteer_bp.route('/messages/<elder_id>', methods=['POST'])
@auth_required
@roles_allowed('Volunteer')
def send_message(current_user, elder_id):
    db = get_db()
    try:
        elder_obj_id = ObjectId(elder_id)
    except Exception:
        return jsonify({"success": False, "message": "Invalid elder ID"}), 400

    data = request.get_json()
    text = data.get('message', '').strip()
    if not text:
        return jsonify({"success": False, "message": "Message cannot be empty"}), 400

    msg = {
        "sender_id": current_user['_id'],
        "receiver_id": elder_obj_id,
        "sender_role": "Volunteer",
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
            "receiver_id": elder_id,
            "sender_role": "Volunteer",
            "message": text,
            "sent_at": msg['sent_at'].isoformat()
        }
    }), 201


# ─────────────────────────────────────────────
# VISITED PATIENTS
# ─────────────────────────────────────────────
@volunteer_bp.route('/visited-patients', methods=['GET'])
@auth_required
@roles_allowed('Volunteer')
def get_visited_patients(current_user):
    db = get_db()
    visits = list(db.visited_patients.find({
        "volunteer_id": current_user['_id']
    }).sort("visit_date", -1))

    for v in visits:
        v['_id'] = str(v['_id'])
        v['volunteer_id'] = str(v['volunteer_id'])
        if v.get('elder_id'): v['elder_id'] = str(v['elder_id'])
        if isinstance(v.get('visit_date'), datetime):
            v['visit_date'] = v['visit_date'].strftime('%d-%m-%Y')

    return jsonify({"success": True, "data": visits}), 200


@volunteer_bp.route('/visited-patients', methods=['POST'])
@auth_required
@roles_allowed('Volunteer')
def add_visited_patient(current_user):
    db = get_db()
    data = request.get_json()

    area_name = data.get('area_name', '').strip()
    purpose = data.get('purpose', '').strip()
    notes = data.get('notes', '').strip()
    visit_date_str = data.get('visit_date', '')
    elder_id_str = data.get('elder_id', None)
    elder_name = data.get('elder_name', '')

    if not area_name or not purpose:
        return jsonify({"success": False, "message": "Area name and purpose are required"}), 400

    try:
        visit_date = datetime.strptime(visit_date_str, '%Y-%m-%d') if visit_date_str else datetime.utcnow()
    except Exception:
        visit_date = datetime.utcnow()

    entry = {
        "volunteer_id": current_user['_id'],
        "area_name": area_name,
        "purpose": purpose,
        "notes": notes,
        "visit_date": visit_date,
        "elder_name": elder_name,
        "created_at": datetime.utcnow()
    }

    if elder_id_str:
        try:
            entry["elder_id"] = ObjectId(elder_id_str)
        except Exception:
            pass

    result = db.visited_patients.insert_one(entry)
    log_event("VISITED_PATIENT_LOGGED", str(current_user['_id']),
              f"Volunteer logged a visit to: {area_name}")

    return jsonify({"success": True, "message": "Visit logged successfully!", "id": str(result.inserted_id)}), 201


# ─────────────────────────────────────────────
# HISTORY (accepted elders past + present)
# ─────────────────────────────────────────────
@volunteer_bp.route('/elder-history', methods=['GET'])
@auth_required
@roles_allowed('Volunteer')
def get_elder_history(current_user):
    db = get_db()
    assignments = list(db.volunteer_elder_assignments.find({
        "volunteer_id": current_user['_id']
    }).sort("accepted_at", -1))

    result = []
    for a in assignments:
        elder_user = db.users.find_one({"_id": a['elder_user_id']}) or {}
        elder_profile = db.elderly.find_one({"user_id": a['elder_user_id']}) or {}
        result.append({
            "_id": str(a['_id']),
            "elder_id": str(a['elder_user_id']),
            "name": elder_user.get('full_name'),
            "phone": elder_user.get('phone'),
            "place": a.get('elder_place') or elder_user.get('place'),
            "district": a.get('elder_district') or elder_user.get('district'),
            "profile_pic": elder_user.get('profile_photo_path'),
            "age": elder_profile.get('age'),
            "accepted_at": a.get('accepted_at', '').isoformat() if a.get('accepted_at') else '',
            "status": a.get('status', 'active'),
        })

    return jsonify({"success": True, "data": result}), 200


# ─────────────────────────────────────────────
# LEGACY EMERGENCY ROUTES (kept for backward compat)
# ─────────────────────────────────────────────
@volunteer_bp.route('/emergencies/nearby', methods=['GET'])
@auth_required
@roles_allowed('Volunteer')
def get_nearby_emergencies(current_user):
    db = get_db()
    if current_user.get('status') == 'blocked':
        return jsonify({"success": False, "message": "Your account is temporarily restricted"}), 403

    district = current_user.get('district')
    query = {
        "district": district,
        "volunteer_id": {"$exists": False},
        "$or": [
            {
                "status": {"$in": ["pending", "emergency", "pending_assistance"]},
                "type": {"$ne": "SOS_ALERT"}
            },
            {
                "type": "SOS_ALERT",
                "status": "pending",
                "stage": "volunteer"
            }
        ]
    }
    emergencies = list(db.emergencies.find(query).sort("created_at", -1))
    for em in emergencies:
        em['_id'] = str(em['_id'])
        if 'user_id' in em: em['user_id'] = str(em['user_id'])
        em['distance'] = "2.4 km"
    return jsonify({"success": True, "data": emergencies}), 200


@volunteer_bp.route('/emergencies/<id>/accept', methods=['POST'])
@auth_required
@roles_allowed('Volunteer')
def accept_emergency(current_user, id):
    db = get_db()
    if current_user.get('status') == 'blocked':
        return jsonify({"success": False, "message": "Your account is temporarily restricted"}), 403

    em = db.emergencies.find_one({"_id": ObjectId(id)})
    if not em:
        return jsonify({"success": False, "message": "Emergency not found"}), 404
    if em.get('volunteer_id'):
        return jsonify({"success": False, "message": "This emergency is already being handled"}), 400

    db.emergencies.update_one(
        {"_id": ObjectId(id)},
        {"$set": {
            "volunteer_id": current_user['_id'],
            "status": "active_assistance",
            "accepted_at": datetime.utcnow()
        }}
    )
    db.volunteers.update_one(
        {"user_id": current_user['_id']},
        {"$set": {"active_emergency_id": ObjectId(id)}}
    )
    log_event("EMERGENCY_ACCEPTED_BY_VOLUNTEER", str(current_user['_id']), f"Volunteer accepted emergency: {id}")
    return jsonify({"success": True, "message": "Assistance accepted. Please proceed to the location."}), 200


@volunteer_bp.route('/active-assistance', methods=['GET'])
@auth_required
@roles_allowed('Volunteer')
def get_active_assistance(current_user):
    db = get_db()
    emergency = db.emergencies.find_one({
        "volunteer_id": current_user['_id'],
        "status": "active_assistance"
    })
    if not emergency:
        return jsonify({"success": True, "data": None}), 200
    emergency['_id'] = str(emergency['_id'])
    if 'user_id' in emergency: emergency['user_id'] = str(emergency['user_id'])
    return jsonify({"success": True, "data": emergency}), 200


@volunteer_bp.route('/emergencies/<id>/update-progress', methods=['POST'])
@auth_required
@roles_allowed('Volunteer')
def update_progress(current_user, id):
    db = get_db()
    data = request.get_json()
    checklist = data.get('checklist', {})
    update_set = {"checklist": checklist, "last_progress_update": datetime.utcnow()}
    if checklist.get('handed_over'):
        update_set["status"] = "completed"
        update_set["completed_at"] = datetime.utcnow()
        db.volunteers.update_one(
            {"user_id": current_user['_id']},
            {"$inc": {"emergencies_assisted": 1}, "$set": {"active_emergency_id": None}}
        )
    db.emergencies.update_one({"_id": ObjectId(id)}, {"$set": update_set})
    log_event("VOLUNTEER_PROGRESS_UPDATE", str(current_user['_id']), f"Progress update for {id}: {checklist}")
    return jsonify({"success": True, "message": "Progress recorded"}), 200


@volunteer_bp.route('/history', methods=['GET'])
@auth_required
@roles_allowed('Volunteer')
def get_history(current_user):
    db = get_db()
    history = list(db.emergencies.find({
        "volunteer_id": current_user['_id'],
        "status": "completed"
    }).sort("completed_at", -1))
    for h in history:
        h['_id'] = str(h['_id'])
        if 'user_id' in h: h['user_id'] = str(h['user_id'])
    return jsonify({"success": True, "data": history}), 200


@volunteer_bp.route('/stats', methods=['GET'])
@auth_required
@roles_allowed('Volunteer')
def get_stats(current_user):
    db = get_db()
    volunteer = db.volunteers.find_one({"user_id": current_user['_id']})
    total_assisted = volunteer.get('emergencies_assisted', 0) if volunteer else 0
    lives_helped = total_assisted
    nearby_count = db.emergencies.count_documents({
        "district": current_user.get('district'),
        "status": {"$in": ["pending", "emergency", "pending_assistance"]},
        "volunteer_id": {"$exists": False}
    })
    rating = 4.8 if total_assisted > 0 else 0.0
    badges = []
    if total_assisted >= 1: badges.append("First Responder")
    if total_assisted >= 5: badges.append("Fast Responder")
    if total_assisted >= 15: badges.append("Life Saver")
    return jsonify({
        "success": True,
        "data": {
            "total_assisted": total_assisted,
            "nearby_active": nearby_count,
            "lives_helped": lives_helped,
            "rating": rating,
            "badges": badges
        }
    }), 200
