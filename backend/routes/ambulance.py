from flask import Blueprint, request, jsonify
from database import get_db
from middleware.auth import auth_required
from middleware.roles import roles_allowed
from bson import ObjectId
from utils.logger import log_event
from datetime import datetime, timedelta

import os
from werkzeug.utils import secure_filename

ambulance_bp = Blueprint('ambulance', __name__)

# ─────────────────────────────────────────────
# PROFILE MANAGEMENT
# ─────────────────────────────────────────────
@ambulance_bp.route('/profile', methods=['GET', 'PUT'])
@auth_required
@roles_allowed('Ambulance')
def manage_profile(current_user):
    db = get_db()
    if request.method == 'GET':
        profile = db.ambulances.find_one({"user_id": current_user['_id']})
        user = db.users.find_one({"_id": current_user['_id']})
        
        if not profile:
            profile = {
                "user_id": current_user['_id'],
                "vehicle_number": "",
                "license_number": "",
                "availability": "Available",
                "is_approved": False,
                "created_at": datetime.utcnow()
            }
            db.ambulances.insert_one(profile)
            profile = db.ambulances.find_one({"user_id": current_user['_id']})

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
            "vehicle_number": profile.get('vehicle_number'),
            "license_number": profile.get('license_number'),
            "availability": profile.get('availability')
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
    user_updates = {k: v for k, v in user_updates.items() if v is not None}
    db.users.update_one({"_id": current_user['_id']}, {"$set": user_updates})

    # Update Ambulance Collection
    ambulance_updates = {
        "vehicle_number": data.get('vehicle_number'),
        "license_number": data.get('license_number'),
        "updated_at": datetime.utcnow()
    }
    ambulance_updates = {k: v for k, v in ambulance_updates.items() if v is not None}
    db.ambulances.update_one({"user_id": current_user['_id']}, {"$set": ambulance_updates})
    
    return jsonify({"success": True, "message": "Profile updated successfully"}), 200


@ambulance_bp.route('/update-profile-picture', methods=['PUT'])
@auth_required
@roles_allowed('Ambulance')
def update_profile_picture(current_user):
    db = get_db()
    file = request.files.get('profile_picture')
    if not file:
        return jsonify({"success": False, "message": "No file provided"}), 400

    filename = secure_filename(f"profile_{current_user['_id']}_{file.filename}")
    upload_folder = 'uploads/profiles'
    if not os.path.exists(upload_folder):
        os.makedirs(upload_folder)
    pic_path = os.path.join(upload_folder, filename).replace('\\', '/')
    file.save(pic_path)

    db.users.update_one({"_id": current_user['_id']}, {"$set": {"profile_photo_path": pic_path}})
    
    return jsonify({"success": True, "message": "Profile picture updated!", "data": {"profile_photo_path": pic_path}}), 200


@ambulance_bp.route('/update-id-proof', methods=['PUT'])
@auth_required
@roles_allowed('Ambulance')
def update_id_proof(current_user):
    db = get_db()
    file = request.files.get('id_proof')
    if not file:
        return jsonify({"success": False, "message": "No file provided"}), 400

    filename = secure_filename(f"idproof_{current_user['_id']}_{file.filename}")
    upload_folder = 'uploads/id_proofs'
    if not os.path.exists(upload_folder):
        os.makedirs(upload_folder)
    proof_path = os.path.join(upload_folder, filename).replace('\\', '/')
    file.save(proof_path)

    db.users.update_one({"_id": current_user['_id']}, {"$set": {"id_proof_path": proof_path}})

    return jsonify({"success": True, "message": "ID proof updated!", "data": {"id_proof_path": proof_path}}), 200


# ─────────────────────────────────────────────
# STATS (Ambulance role)
# ─────────────────────────────────────────────
@ambulance_bp.route('/stats', methods=['GET'])
@auth_required
@roles_allowed('Ambulance')
def get_ambulance_stats(current_user):
    db = get_db()
    total_trips = db.ambulance_requests.count_documents({"ambulance_id": current_user['_id'], "status": "Completed"})
    today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    today_reqs = db.ambulance_requests.count_documents({"district": current_user.get('district'), "created_at": {"$gte": today_start}})
    active_trip = db.ambulance_requests.find_one({
        "ambulance_id": current_user['_id'],
        "status": {"$in": ["Assigned", "On the Way", "Reached"]}
    })
    profile = db.ambulances.find_one({"user_id": current_user['_id']})

    # Count pending elder requests for this ambulance
    pending_elder_requests = db.elder_ambulance_assignments.count_documents({
        "ambulance_user_id": current_user['_id'],
        "status": "pending"
    })

    return jsonify({
        "success": True,
        "data": {
            "total_trips": total_trips,
            "today_requests": today_reqs,
            "active_trip_id": str(active_trip['_id']) if active_trip else None,
            "current_status": profile.get('availability', 'Available') if profile else 'Available',
            "pending_elder_requests": pending_elder_requests
        }
    }), 200


# ─────────────────────────────────────────────
# REQUESTS (Ambulance role) - existing hospital/SOS dispatches
# ─────────────────────────────────────────────
@ambulance_bp.route('/requests', methods=['GET'])
@auth_required
@roles_allowed('Ambulance')
def get_trip_requests(current_user):
    db = get_db()
    profile = db.ambulances.find_one({"user_id": current_user['_id']})
    if not profile or not profile.get('is_approved'):
        return jsonify({"success": False, "message": "Account pending approval"}), 403

    query_reqs = {"status": "pending", "district": current_user.get('district')}
    requests_list = list(db.ambulance_requests.find(query_reqs).sort("created_at", -1))

    query_sos = {
        "type": "SOS_ALERT",
        "status": "pending",
        "stage": {"$in": ["ambulance", "hospital", "family", "auto_call"]},
        "district": current_user.get('district')
    }
    sos_alerts = list(db.emergencies.find(query_sos).sort("created_at", -1))

    combined = []
    for r in requests_list:
        r['_id'] = str(r['_id'])
        r['type'] = 'Hospital Dispatch'
        combined.append(r)
    for s in sos_alerts:
        s['_id'] = str(s['_id'])
        s['type'] = 'SOS Alert'
        s['pickup_location'] = s.get('location', 'Unknown')
        combined.append(s)

    return jsonify({"success": True, "data": combined}), 200


# ─────────────────────────────────────────────
# ACTIVE TRIP
# ─────────────────────────────────────────────
@ambulance_bp.route('/active-trip', methods=['GET'])
@auth_required
@roles_allowed('Ambulance')
def get_active_trip(current_user):
    db = get_db()
    trip = db.ambulance_requests.find_one({
        "ambulance_id": current_user['_id'],
        "status": {"$in": ["Assigned", "On the Way", "Reached"]}
    })
    if not trip:
        return jsonify({"success": False, "message": "No active trip"}), 404
    trip['_id'] = str(trip['_id'])
    if 'ambulance_id' in trip: trip['ambulance_id'] = str(trip['ambulance_id'])
    if 'hospital_id' in trip: trip['hospital_id'] = str(trip['hospital_id'])
    if 'emergency_id' in trip: trip['emergency_id'] = str(trip['emergency_id'])
    if 'elder_user_id' in trip: trip['elder_user_id'] = str(trip['elder_user_id'])
    # Convert any datetime fields to ISO strings for JSON
    for key in ('created_at', 'accepted_at', 'updated_at', 'completed_at'):
        if key in trip and hasattr(trip[key], 'isoformat'):
            trip[key] = trip[key].isoformat()
    return jsonify({"success": True, "data": trip}), 200


# ─────────────────────────────────────────────
# ACCEPT TRIP (hospital dispatch or general SOS)
# ─────────────────────────────────────────────
@ambulance_bp.route('/trips/<id>/accept', methods=['POST'])
@auth_required
@roles_allowed('Ambulance')
def accept_trip(current_user, id):
    db = get_db()
    result = db.ambulance_requests.update_one(
        {"_id": ObjectId(id), "status": "pending"},
        {"$set": {
            "status": "Assigned",
            "ambulance_id": current_user['_id'],
            "accepted_at": datetime.utcnow()
        }}
    )
    if result.matched_count == 0:
        sos = db.emergencies.find_one({"_id": ObjectId(id), "status": "pending"})
        if sos:
            new_trip = {
                "ambulance_id": current_user['_id'],
                "emergency_id": sos['_id'],
                "patient_name": sos['patient_name'],
                "pickup_location": sos['location'],
                "status": "Assigned",
                "type": "SOS Alert",
                "district": sos['district'],
                "created_at": datetime.utcnow(),
                "accepted_at": datetime.utcnow()
            }
            db.ambulance_requests.insert_one(new_trip)
            db.emergencies.update_one({"_id": sos['_id']}, {"$set": {"status": "assigned_to_ambulance"}})
        else:
            return jsonify({"success": False, "message": "Trip no longer available"}), 400

    db.ambulances.update_one({"user_id": current_user['_id']}, {"$set": {"availability": "Busy"}})
    log_event("AMBULANCE_TRIP_ACCEPTED", str(current_user['_id']), f"Ambulance accepted trip: {id}")
    return jsonify({"success": True, "message": "Trip accepted! Proceeding to pickup."}), 200


# ─────────────────────────────────────────────
# UPDATE TRIP STATUS
# ─────────────────────────────────────────────
@ambulance_bp.route('/trips/<id>/status', methods=['PUT'])
@auth_required
@roles_allowed('Ambulance')
def update_trip_status(current_user, id):
    db = get_db()
    data = request.get_json()
    new_status = data.get('status')

    if new_status not in ["On the Way", "Reached", "Completed"]:
        return jsonify({"success": False, "message": "Invalid status transition"}), 400

    update_fields = {"status": new_status, "updated_at": datetime.utcnow()}
    if new_status == "Completed":
        update_fields["completed_at"] = datetime.utcnow()
        db.ambulances.update_one({"user_id": current_user['_id']}, {"$set": {"availability": "Available"}})

    db.ambulance_requests.update_one({"_id": ObjectId(id)}, {"$set": update_fields})
    log_event("AMBULANCE_TRIP_UPDATE", str(current_user['_id']), f"Trip {id} status: {new_status}")
    return jsonify({"success": True, "message": f"Trip marked as {new_status}"}), 200


# ─────────────────────────────────────────────
# TRIP HISTORY
# ─────────────────────────────────────────────
@ambulance_bp.route('/history', methods=['GET'])
@auth_required
@roles_allowed('Ambulance')
def get_trip_history(current_user):
    db = get_db()
    history = list(db.ambulance_requests.find({
        "ambulance_id": current_user['_id'],
        "status": "Completed"
    }).sort("completed_at", -1))
    for h in history:
        h['_id'] = str(h['_id'])
        if 'ambulance_id' in h: h['ambulance_id'] = str(h['ambulance_id'])
        if 'hospital_id' in h: h['hospital_id'] = str(h['hospital_id'])
        if 'emergency_id' in h: h['emergency_id'] = str(h['emergency_id'])
        if 'elder_user_id' in h: h['elder_user_id'] = str(h['elder_user_id'])
        for key in ('created_at', 'accepted_at', 'updated_at', 'completed_at'):
            if key in h and hasattr(h[key], 'isoformat'):
                h[key] = h[key].isoformat()
    return jsonify({"success": True, "data": history}), 200


# ═════════════════════════════════════════════════════════════════════
# ELDER-AMBULANCE CONNECTION SYSTEM
# ═════════════════════════════════════════════════════════════════════

# ─────────────────────────────────────────────
# SEARCH AMBULANCE USERS (called by Elderly role)
# ─────────────────────────────────────────────
@ambulance_bp.route('/search', methods=['GET'])
@auth_required
@roles_allowed('Elderly', 'Donor')
def search_ambulance_users(current_user):
    db = get_db()
    district = request.args.get('district', '').strip()
    place = request.args.get('place', '').strip()

    query = {"role": "Ambulance", "status": "active"}
    if district:
        query["district"] = district
    if place:
        query["place"] = {"$regex": place, "$options": "i"}

    users = list(db.users.find(query))

    # Get elder's current assignment (if any)
    existing = db.elder_ambulance_assignments.find_one({
        "elder_user_id": current_user['_id'],
        "status": {"$in": ["pending", "active"]}
    })
    connected_ambu_id = existing['ambulance_user_id'] if existing else None

    result = []
    for u in users:
        amb_profile = db.ambulances.find_one({"user_id": u['_id']}) or {}
        conn_status = None
        if existing and u['_id'] == existing.get('ambulance_user_id'):
            conn_status = existing['status']
        result.append({
            "_id": str(u['_id']),
            "name": u.get('full_name'),
            "phone": u.get('phone'),
            "district": u.get('district'),
            "place": u.get('place'),
            "vehicle_number": amb_profile.get('vehicle_number', ''),
            "availability": amb_profile.get('availability', 'Available'),
            "is_approved": amb_profile.get('is_approved', False),
            "connection_status": conn_status,
            "is_connected": (u['_id'] == connected_ambu_id) if connected_ambu_id else False
        })

    return jsonify({"success": True, "data": result}), 200


# ─────────────────────────────────────────────
# ELDER SENDS CONNECTION REQUEST TO AMBULANCE
# ─────────────────────────────────────────────
@ambulance_bp.route('/connection/request/<ambu_user_id>', methods=['POST'])
@auth_required
@roles_allowed('Elderly', 'Donor')
def request_ambulance_connection(current_user, ambu_user_id):
    db = get_db()
    try:
        ambu_obj_id = ObjectId(ambu_user_id)
    except Exception:
        return jsonify({"success": False, "message": "Invalid ambulance user ID"}), 400

    ambu_user = db.users.find_one({"_id": ambu_obj_id, "role": "Ambulance"})
    if not ambu_user:
        return jsonify({"success": False, "message": "Ambulance user not found"}), 404

    # Check elder doesn't already have an active connection/request
    existing = db.elder_ambulance_assignments.find_one({
        "elder_user_id": current_user['_id'],
        "status": {"$in": ["pending", "active"]}
    })
    if existing:
        return jsonify({"success": False, "message": "You already have an active connection or pending request. Please unassign first."}), 400

    db.elder_ambulance_assignments.insert_one({
        "elder_user_id": current_user['_id'],
        "ambulance_user_id": ambu_obj_id,
        "elder_name": current_user.get('full_name'),
        "elder_phone": current_user.get('phone'),
        "elder_district": current_user.get('district'),
        "elder_place": current_user.get('place'),
        "status": "pending",
        "requested_at": datetime.utcnow(),
        "accepted_at": None
    })

    log_event("ELDER_AMBULANCE_REQUEST", str(current_user['_id']), f"Elder requested ambulance: {ambu_user_id}")
    return jsonify({"success": True, "message": "Connection request sent to ambulance!"}), 201


# ─────────────────────────────────────────────
# ELDER GETS THEIR CONNECTED AMBULANCE
# ─────────────────────────────────────────────
@ambulance_bp.route('/connection/my-ambulance', methods=['GET'])
@auth_required
@roles_allowed('Elderly', 'Donor')
def get_my_ambulance(current_user):
    db = get_db()
    assignment = db.elder_ambulance_assignments.find_one({
        "elder_user_id": current_user['_id'],
        "status": {"$in": ["pending", "active"]}
    })
    if not assignment:
        return jsonify({"success": True, "data": None}), 200

    ambu_user = db.users.find_one({"_id": assignment['ambulance_user_id']}) or {}
    ambu_profile = db.ambulances.find_one({"user_id": assignment['ambulance_user_id']}) or {}

    return jsonify({
        "success": True,
        "data": {
            "_id": str(assignment['_id']),
            "ambulance_user_id": str(assignment['ambulance_user_id']),
            "name": ambu_user.get('full_name', assignment.get('elder_name', 'Unknown')),
            "phone": ambu_user.get('phone', ''),
            "district": ambu_user.get('district', ''),
            "place": ambu_user.get('place', ''),
            "vehicle_number": ambu_profile.get('vehicle_number', ''),
            "availability": ambu_profile.get('availability', 'Available'),
            "status": assignment['status'],
            "requested_at": assignment['requested_at'].isoformat() if assignment.get('requested_at') else '',
            "accepted_at": assignment['accepted_at'].isoformat() if assignment.get('accepted_at') else ''
        }
    }), 200


# ─────────────────────────────────────────────
# ELDER UNASSIGNS AMBULANCE
# ─────────────────────────────────────────────
@ambulance_bp.route('/connection/unassign', methods=['DELETE'])
@auth_required
@roles_allowed('Elderly', 'Donor')
def elder_unassign_ambulance(current_user):
    db = get_db()
    result = db.elder_ambulance_assignments.delete_one({
        "elder_user_id": current_user['_id'],
        "status": {"$in": ["pending", "active"]}
    })
    if result.deleted_count == 0:
        return jsonify({"success": False, "message": "No active connection found"}), 404
    log_event("ELDER_AMBULANCE_UNASSIGN", str(current_user['_id']), "Elder unassigned ambulance")
    return jsonify({"success": True, "message": "Ambulance connection removed"}), 200


# ─────────────────────────────────────────────
# AMBULANCE GETS INCOMING ELDER REQUESTS + CONNECTED ELDER
# ─────────────────────────────────────────────
@ambulance_bp.route('/connection/elder-requests', methods=['GET'])
@auth_required
@roles_allowed('Ambulance')
def get_elder_requests(current_user):
    db = get_db()

    pending = list(db.elder_ambulance_assignments.find({
        "ambulance_user_id": current_user['_id'],
        "status": "pending"
    }).sort("requested_at", -1))

    active = list(db.elder_ambulance_assignments.find({
        "ambulance_user_id": current_user['_id'],
        "status": "active"
    }))

    def format_assignment(a):
        elder_user = db.users.find_one({"_id": a['elder_user_id']}) or {}
        elder_profile = db.elderly.find_one({"user_id": a['elder_user_id']}) or {}
        # Check for active SOS from this elder
        active_sos = db.emergencies.find_one({
            "user_id": a['elder_user_id'],
            "type": "SOS_ALERT",
            "status": {"$in": ["pending", "active_assistance"]}
        })
        return {
            "_id": str(a['_id']),
            "elder_id": str(a['elder_user_id']),
            "name": elder_user.get('full_name', a.get('elder_name', 'Unknown')),
            "phone": elder_user.get('phone', a.get('elder_phone', '')),
            "district": elder_user.get('district', a.get('elder_district', '')),
            "place": elder_user.get('place', a.get('elder_place', '')),
            "chronic_conditions": elder_profile.get('chronic_conditions', ''),
            "status": a['status'],
            "requested_at": a['requested_at'].isoformat() if a.get('requested_at') else '',
            "accepted_at": a['accepted_at'].isoformat() if a.get('accepted_at') else '',
            "has_active_sos": bool(active_sos),
            "sos_id": str(active_sos['_id']) if active_sos else None
        }

    return jsonify({
        "success": True,
        "data": {
            "pending": [format_assignment(a) for a in pending],
            "active": [format_assignment(a) for a in active]
        }
    }), 200


# ─────────────────────────────────────────────
# AMBULANCE ACCEPTS ELDER CONNECTION REQUEST
# ─────────────────────────────────────────────
@ambulance_bp.route('/connection/elder-requests/<req_id>/accept', methods=['POST'])
@auth_required
@roles_allowed('Ambulance')
def accept_elder_request(current_user, req_id):
    db = get_db()
    try:
        req_obj_id = ObjectId(req_id)
    except Exception:
        return jsonify({"success": False, "message": "Invalid request ID"}), 400

    assignment = db.elder_ambulance_assignments.find_one({
        "_id": req_obj_id,
        "ambulance_user_id": current_user['_id'],
        "status": "pending"
    })
    if not assignment:
        return jsonify({"success": False, "message": "Request not found or already processed"}), 404

    # Check ambulance hasn't exceeded 5 active elder connections
    MAX_ELDERS = 5
    active_count = db.elder_ambulance_assignments.count_documents({
        "ambulance_user_id": current_user['_id'],
        "status": "active"
    })
    if active_count >= MAX_ELDERS:
        return jsonify({"success": False, "message": f"You have reached the maximum limit of {MAX_ELDERS} connected elders. Please unassign one first."}), 400

    db.elder_ambulance_assignments.update_one(
        {"_id": req_obj_id},
        {"$set": {"status": "active", "accepted_at": datetime.utcnow()}}
    )

    log_event("AMBULANCE_ACCEPTED_ELDER", str(current_user['_id']), f"Ambulance accepted elder request: {req_id}")
    return jsonify({"success": True, "message": "Elder connection accepted!"}), 200


# ─────────────────────────────────────────────
# AMBULANCE REJECTS A PENDING ELDER REQUEST
# ─────────────────────────────────────────────
@ambulance_bp.route('/connection/elder-requests/<req_id>/reject', methods=['DELETE'])
@auth_required
@roles_allowed('Ambulance')
def reject_elder_request(current_user, req_id):
    db = get_db()
    try:
        req_obj_id = ObjectId(req_id)
    except Exception:
        return jsonify({"success": False, "message": "Invalid request ID"}), 400

    result = db.elder_ambulance_assignments.delete_one({
        "_id": req_obj_id,
        "ambulance_user_id": current_user['_id'],
        "status": "pending"
    })
    if result.deleted_count == 0:
        return jsonify({"success": False, "message": "Request not found"}), 404

    log_event("AMBULANCE_REJECTED_ELDER", str(current_user['_id']), f"Ambulance rejected elder request: {req_id}")
    return jsonify({"success": True, "message": "Request rejected."}), 200


# ─────────────────────────────────────────────
# AMBULANCE UNASSIGNS CONNECTED ELDER
# ─────────────────────────────────────────────
@ambulance_bp.route('/connection/unassign-elder', methods=['DELETE'])
@auth_required
@roles_allowed('Ambulance')
def ambulance_unassign_elder(current_user):
    db = get_db()
    elder_user_id_str = request.args.get('elder_id')
    query = {"ambulance_user_id": current_user['_id'], "status": {"$in": ["pending", "active"]}}
    if elder_user_id_str:
        try:
            query["elder_user_id"] = ObjectId(elder_user_id_str)
        except Exception:
            return jsonify({"success": False, "message": "Invalid elder ID"}), 400
    result = db.elder_ambulance_assignments.delete_one(query)
    if result.deleted_count == 0:
        return jsonify({"success": False, "message": "No active connection found"}), 404
    log_event("AMBULANCE_UNASSIGNED_ELDER", str(current_user['_id']), f"Ambulance unassigned elder: {elder_user_id_str or 'any'}")
    return jsonify({"success": True, "message": "Elder connection removed"}), 200


# ─────────────────────────────────────────────
# AMBULANCE GETS SOS ALERTS FROM CONNECTED ELDER
# ─────────────────────────────────────────────
@ambulance_bp.route('/elder-sos-alerts', methods=['GET'])
@auth_required
@roles_allowed('Ambulance')
def get_elder_sos_alerts(current_user):
    db = get_db()

    # Get ALL connected elders (up to 5)
    assignments = list(db.elder_ambulance_assignments.find({
        "ambulance_user_id": current_user['_id'],
        "status": "active"
    }))
    if not assignments:
        return jsonify({"success": True, "data": []}), 200

    elder_ids = [a['elder_user_id'] for a in assignments]

    # Find active SOS from any connected elder
    sos_list = list(db.emergencies.find({
        "user_id": {"$in": elder_ids},
        "type": "SOS_ALERT",
        "status": {"$in": ["pending", "active_assistance"]}
    }).sort("created_at", -1))

    result = []
    for s in sos_list:
        elder_user = db.users.find_one({"_id": s['user_id']}) or {}
        # Check if already accepted as ambulance trip
        existing_trip = db.ambulance_requests.find_one({
            "emergency_id": s['_id'],
            "ambulance_id": current_user['_id']
        })
        result.append({
            "_id": str(s['_id']),
            "patient_name": s.get('patient_name') or elder_user.get('full_name', 'Unknown'),
            "phone": s.get('phone') or elder_user.get('phone', ''),
            "location": s.get('location', 'Unknown'),
            "district": s.get('district', ''),
            "triggered_at": s['created_at'].isoformat() if s.get('created_at') else '',
            "sos_status": s.get('status'),
            "trip_status": existing_trip.get('status') if existing_trip else None,
            "trip_id": str(existing_trip['_id']) if existing_trip else None,
            "already_accepted": bool(existing_trip)
        })

    return jsonify({"success": True, "data": result}), 200


# ─────────────────────────────────────────────
# AMBULANCE ACCEPTS CONNECTED ELDER'S SOS
# ─────────────────────────────────────────────
@ambulance_bp.route('/sos/<sos_id>/accept-sos', methods=['POST'])
@auth_required
@roles_allowed('Ambulance')
def accept_elder_sos(current_user, sos_id):
    db = get_db()
    try:
        sos_obj_id = ObjectId(sos_id)
    except Exception:
        return jsonify({"success": False, "message": "Invalid SOS ID"}), 400

    sos = db.emergencies.find_one({"_id": sos_obj_id, "type": "SOS_ALERT"})
    if not sos:
        return jsonify({"success": False, "message": "SOS not found"}), 404

    # Verify this elder is connected to this ambulance
    assignment = db.elder_ambulance_assignments.find_one({
        "ambulance_user_id": current_user['_id'],
        "elder_user_id": sos['user_id'],
        "status": "active"
    })
    if not assignment:
        return jsonify({"success": False, "message": "This elder is not connected to you"}), 403

    # Check trip already exists
    existing = db.ambulance_requests.find_one({
        "emergency_id": sos_obj_id,
        "ambulance_id": current_user['_id']
    })
    if existing:
        return jsonify({"success": False, "message": "You have already accepted this SOS"}), 400

    elder_user = db.users.find_one({"_id": sos['user_id']}) or {}
    new_trip = {
        "ambulance_id": current_user['_id'],
        "emergency_id": sos_obj_id,
        "elder_user_id": sos['user_id'],
        "patient_name": sos.get('patient_name') or elder_user.get('full_name', 'Unknown'),
        "contact": sos.get('phone') or elder_user.get('phone', ''),
        "pickup_location": sos.get('location', 'Unknown'),
        "status": "Assigned",
        "type": "Elder SOS",
        "district": sos.get('district', ''),
        "created_at": datetime.utcnow(),
        "accepted_at": datetime.utcnow()
    }
    trip_result = db.ambulance_requests.insert_one(new_trip)

    # Update the emergency record
    db.emergencies.update_one(
        {"_id": sos_obj_id},
        {"$set": {
            "status": "active_assistance",
            "assigned_ambulance_id": current_user['_id'],
            "last_update": datetime.utcnow()
        }}
    )

    # Update ambulance availability
    db.ambulances.update_one(
        {"user_id": current_user['_id']},
        {"$set": {"availability": "Busy"}}
    )

    log_event("AMBULANCE_ACCEPTED_ELDER_SOS", str(current_user['_id']), f"Ambulance accepted elder SOS: {sos_id}")
    return jsonify({
        "success": True,
        "message": "SOS accepted! Proceeding to location.",
        "trip_id": str(trip_result.inserted_id)
    }), 200


# ─────────────────────────────────────────────
# USER PRE-BOOKS AMBULANCE (broadcasts to all ambulances in district)
# ─────────────────────────────────────────────
@ambulance_bp.route('/prebook', methods=['POST'])
@auth_required
@roles_allowed('Elderly', 'Donor', 'Receiver')
def create_prebook(current_user):
    db = get_db()
    data = request.get_json()

    # Required fields validation
    required = ['name', 'contact_number', 'pickup_date', 'pickup_time', 'pickup_place', 'drop_place', 'drop_address']
    for field in required:
        if not data.get(field):
            return jsonify({"success": False, "message": f"Missing required field: {field}"}), 400

    # Determine district - use form district if provided, else user's district
    district = data.get('district') or current_user.get('district', '')
    if not district:
        return jsonify({"success": False, "message": "Could not determine your district. Please update your profile."}), 400

    prebook = {
        "user_id": current_user['_id'],
        "user_role": current_user.get('role', ''),
        "district": district,
        # ambulance_user_id will be set when an ambulance accepts
        "ambulance_user_id": None,

        # Contact details
        "name": data['name'],
        "contact_number": data['contact_number'],

        # Pickup
        "pickup_date": data['pickup_date'],
        "pickup_time": data['pickup_time'],
        "pickup_place": data['pickup_place'],
        "pickup_lat": data.get('pickup_lat'),
        "pickup_lng": data.get('pickup_lng'),

        # Drop
        "drop_place": data['drop_place'],
        "drop_address": data['drop_address'],
        "drop_lat": data.get('drop_lat'),
        "drop_lng": data.get('drop_lng'),

        # Optional
        "need": data.get('need', ''),

        # Metadata
        "status": "Pending",
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }

    result = db.ambulance_prebookings.insert_one(prebook)
    log_event("USER_PREBOOK_AMBULANCE", str(current_user['_id']),
              f"Pre-booking requested for {data['pickup_date']} {data['pickup_time']} in {district}")
    return jsonify({"success": True, "message": "Pre-booking request sent to ambulances in your district!", "prebook_id": str(result.inserted_id)}), 201


# ─────────────────────────────────────────────
# USER VIEWS THEIR OWN PRE-BOOKINGS
# ─────────────────────────────────────────────
@ambulance_bp.route('/my-prebookings', methods=['GET'])
@auth_required
@roles_allowed('Elderly', 'Donor', 'Receiver')
def get_my_prebookings(current_user):
    db = get_db()
    # Support both old (elder_user_id) and new (user_id) schema
    prebookings = list(db.ambulance_prebookings.find({
        "$or": [{"user_id": current_user['_id']}, {"elder_user_id": current_user['_id']}]
    }).sort("created_at", -1))

    result = []
    for p in prebookings:
        ambu_uid = p.get('ambulance_user_id')
        ambu_user = (db.users.find_one({"_id": ambu_uid}) or {}) if ambu_uid else {}
        result.append({
            "_id": str(p['_id']),
            "ambulance_name": ambu_user.get('full_name', 'Awaiting acceptance'),
            "ambulance_phone": ambu_user.get('phone', ''),
            "name": p.get('name'),
            "contact_number": p.get('contact_number'),
            "pickup_date": p.get('pickup_date'),
            "pickup_time": p.get('pickup_time'),
            "pickup_place": p.get('pickup_place'),
            "pickup_lat": p.get('pickup_lat'),
            "pickup_lng": p.get('pickup_lng'),
            "drop_place": p.get('drop_place'),
            "drop_address": p.get('drop_address'),
            "drop_lat": p.get('drop_lat'),
            "drop_lng": p.get('drop_lng'),
            "need": p.get('need', ''),
            "district": p.get('district', ''),
            "status": p.get('status', 'Pending'),
            "created_at": p['created_at'].isoformat() if p.get('created_at') else ''
        })
    return jsonify({"success": True, "data": result}), 200


# ─────────────────────────────────────────────
# CANCEL USER'S OWN PRE-BOOKING
# ─────────────────────────────────────────────
@ambulance_bp.route('/prebook/<prebook_id>/cancel', methods=['DELETE'])
@auth_required
@roles_allowed('Elderly', 'Donor', 'Receiver')
def cancel_prebook(current_user, prebook_id):
    db = get_db()
    try:
        pid = ObjectId(prebook_id)
    except Exception:
        return jsonify({"success": False, "message": "Invalid ID"}), 400
    result = db.ambulance_prebookings.delete_one({
        "_id": pid,
        "$or": [{"user_id": current_user['_id']}, {"elder_user_id": current_user['_id']}],
        "status": {"$in": ["Pending", "Confirmed"]}
    })
    if result.deleted_count == 0:
        return jsonify({"success": False, "message": "Booking not found or already completed"}), 404
    return jsonify({"success": True, "message": "Pre-booking cancelled."}), 200


# ─────────────────────────────────────────────
# AMBULANCE DRIVER VIEWS INCOMING PRE-BOOKINGS
# ─────────────────────────────────────────────
@ambulance_bp.route('/prebooking-requests', methods=['GET'])
@auth_required
@roles_allowed('Ambulance')
def get_prebooking_requests(current_user):
    """Ambulance sees all PENDING pre-bookings in their district (not yet accepted by anyone)."""
    db = get_db()
    ambulance_district = current_user.get('district', '')

    # Show pending (no ambulance assigned yet) in same district
    prebookings = list(db.ambulance_prebookings.find({
        "district": ambulance_district,
        "status": "Pending",
        "ambulance_user_id": None  # Not yet accepted
    }).sort("created_at", -1))

    result = []
    for p in prebookings:
        req_uid = p.get('user_id') or p.get('elder_user_id')
        req_user = (db.users.find_one({"_id": req_uid}) or {}) if req_uid else {}
        result.append({
            "_id": str(p['_id']),
            "requester_name": req_user.get('full_name', p.get('name', 'Unknown')),
            "requester_phone": req_user.get('phone', p.get('contact_number', '')),
            "requester_role": p.get('user_role', 'User'),
            "name": p.get('name'),
            "contact_number": p.get('contact_number'),
            "pickup_date": p.get('pickup_date'),
            "pickup_time": p.get('pickup_time'),
            "pickup_place": p.get('pickup_place'),
            "pickup_lat": p.get('pickup_lat'),
            "pickup_lng": p.get('pickup_lng'),
            "drop_place": p.get('drop_place'),
            "drop_address": p.get('drop_address'),
            "drop_lat": p.get('drop_lat'),
            "drop_lng": p.get('drop_lng'),
            "need": p.get('need', ''),
            "district": p.get('district', ''),
            "status": p.get('status', 'Pending'),
            "created_at": p['created_at'].isoformat() if p.get('created_at') else ''
        })
    return jsonify({"success": True, "data": result}), 200


# ─────────────────────────────────────────────
# AMBULANCE ACCEPTS A PRE-BOOKING REQUEST
# ─────────────────────────────────────────────
@ambulance_bp.route('/prebook/<prebook_id>/accept', methods=['POST'])
@auth_required
@roles_allowed('Ambulance')
def accept_prebook(current_user, prebook_id):
    db = get_db()
    try:
        pid = ObjectId(prebook_id)
    except Exception:
        return jsonify({"success": False, "message": "Invalid ID"}), 400

    pb = db.ambulance_prebookings.find_one({"_id": pid, "status": "Pending", "ambulance_user_id": None})
    if not pb:
        return jsonify({"success": False, "message": "Booking not found or already accepted by another ambulance"}), 404

    result = db.ambulance_prebookings.update_one(
        {"_id": pid},
        {"$set": {"status": "Confirmed", "ambulance_user_id": current_user['_id'], "updated_at": datetime.utcnow()}}
    )
    log_event("AMBULANCE_ACCEPTED_PREBOOK", str(current_user['_id']), f"Accepted pre-booking {prebook_id}")
    return jsonify({"success": True, "message": "Pre-booking accepted! The user will be notified."}), 200


# ─────────────────────────────────────────────
# AMBULANCE DRIVER UPDATES PRE-BOOKING STATUS
# ─────────────────────────────────────────────
@ambulance_bp.route('/prebook/<prebook_id>/status', methods=['PUT'])
@auth_required
@roles_allowed('Ambulance')
def update_prebook_status(current_user, prebook_id):
    db = get_db()
    try:
        pid = ObjectId(prebook_id)
    except Exception:
        return jsonify({"success": False, "message": "Invalid ID"}), 400

    data = request.get_json()
    new_status = data.get('status')
    if new_status not in ['Confirmed', 'Declined', 'Completed']:
        return jsonify({"success": False, "message": "Invalid status. Use Confirmed, Declined, or Completed"}), 400

    update_fields = {"status": new_status, "updated_at": datetime.utcnow()}
    if new_status == 'Confirmed':
        update_fields["ambulance_user_id"] = current_user['_id']

    result = db.ambulance_prebookings.update_one(
        {"_id": pid},
        {"$set": update_fields}
    )
    if result.matched_count == 0:
        return jsonify({"success": False, "message": "Booking not found"}), 404

    log_event("AMBULANCE_PREBOOK_STATUS", str(current_user['_id']),
              f"Pre-booking {prebook_id} status updated to {new_status}")
    return jsonify({"success": True, "message": f"Booking {new_status.lower()} successfully!"}), 200

# ─────────────────────────────────────────────
# AMBULANCE DRIVER VIEW ACCEPTED PRE-BOOKINGS
# ─────────────────────────────────────────────
@ambulance_bp.route('/my-accepted-prebookings', methods=['GET'])
@auth_required
@roles_allowed('Ambulance')
def get_my_accepted_prebookings(current_user):
    """Fetch pre-bookings accepted by this ambulance (status Confirmed or Completed)"""
    db = get_db()
    
    # Optional: fetch both Confirmed and Completed, or maybe just Confirmed to keep the tab clear. Let's return both for history, or just Confirmed + Completed but sorted.
    cursor = db.ambulance_prebookings.find({
        "ambulance_user_id": current_user['_id'],
        "status": {"$in": ["Confirmed", "Completed"]}
    }).sort("created_at", -1)

    results = []
    for doc in cursor:
        doc['_id'] = str(doc['_id'])
        doc['user_id'] = str(doc['user_id'])
        if 'ambulance_user_id' in doc:
            doc['ambulance_user_id'] = str(doc['ambulance_user_id'])
        if 'created_at' in doc:
            doc['created_at'] = doc['created_at'].isoformat()
        if 'updated_at' in doc:
            doc['updated_at'] = doc['updated_at'].isoformat()
        results.append(doc)

    return jsonify({"success": True, "data": results}), 200
