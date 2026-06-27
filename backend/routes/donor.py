from flask import Blueprint, request, jsonify
from database import get_db
from middleware.auth import auth_required
from middleware.roles import roles_allowed
from bson import ObjectId
from utils.logger import log_event
from datetime import datetime
import os
from werkzeug.utils import secure_filename

donor_bp = Blueprint('donor', __name__)

UPLOAD_FOLDER = 'uploads/id_proofs'
if not os.path.exists(UPLOAD_FOLDER):
    os.makedirs(UPLOAD_FOLDER)

# Utility Functions for Normalization
def normalize_district(district):
    if not district:
        return ""
    return district.strip().title()

def normalize_blood_group(blood_group):
    if not blood_group:
        return ""
    return blood_group.strip().upper().replace(" ", "")

# Blood Compatibility Helper Function
def check_blood_compatibility(donor_bg, receiver_bg):
    if not donor_bg or not receiver_bg:
        return False
    donor_bg = normalize_blood_group(donor_bg)
    receiver_bg = normalize_blood_group(receiver_bg)
    compatibility_map = {
        "O-": ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
        "O+": ["O+", "A+", "B+", "AB+"],
        "A-": ["A-", "A+", "AB-", "AB+"],
        "A+": ["A+", "AB+"],
        "B-": ["B-", "B+", "AB-", "AB+"],
        "B+": ["B+", "AB+"],
        "AB-": ["AB-", "AB+"],
        "AB+": ["AB+"]
    }
    return receiver_bg in compatibility_map.get(donor_bg, [])

def serialize_doc(doc):
    """Convert ObjectId fields to strings for JSON serialization."""
    if doc is None:
        return None
    doc['_id'] = str(doc['_id'])
    if 'user_id' in doc:
        doc['user_id'] = str(doc['user_id'])
    return doc

# ========== EXISTING PROFILE ENDPOINT (ENHANCED) ==========

@donor_bp.route('/profile', methods=['GET', 'PUT'])
@auth_required
@roles_allowed('Donor')
def manage_profile(current_user):
    db = get_db()
    if request.method == 'GET':
        donor = db.donors.find_one({"user_id": current_user['_id']})
        user = db.users.find_one({"_id": current_user['_id']})

        # Normalize blood_groups: support both old string and new array format
        blood_groups = []
        if donor:
            if donor.get('blood_groups') and isinstance(donor['blood_groups'], list):
                blood_groups = donor['blood_groups']
            elif donor.get('blood_group'):
                blood_groups = [donor['blood_group']]

        profile_data = {
            "name": user.get('full_name'),
            "email": user.get('email'),
            "phone": user.get('phone'),
            "address": user.get('address'),
            "district": user.get('district'),
            "place": user.get('place'),
            "profile_pic": (user.get('profile_photo_path') or user.get('profile_pic') or '').replace('\\', '/') or None,
            "profile_photo": (user.get('profile_photo_path') or user.get('profile_pic') or '').replace('\\', '/') or None,
            "id_proof_path": (user.get('id_proof_path') or '').replace('\\', '/') or None,
            "blood_group": donor.get('blood_group') if donor else None,
            "blood_groups": blood_groups,
            "additional_members": donor.get('additional_members', []) if donor else [],
            "age": donor.get('age') if donor else None,
            "lat": donor.get('lat') if donor else None,
            "lng": donor.get('lng') if donor else None,
            "is_available": donor.get('is_available', True) if donor else True
        }
        return jsonify({"success": True, "data": profile_data}), 200

    # Handle PUT request
    if request.content_type and request.content_type.startswith('multipart/form-data'):
        data = request.form
        file = request.files.get('profile_pic')
    else:
        data = request.get_json() or {}
        file = None

    # Update User Collection
    user_updates = {"updated_at": datetime.utcnow()}
    if data.get('name'): user_updates["full_name"] = data.get('name')
    if data.get('phone'): user_updates["phone"] = data.get('phone')
    if data.get('address'): user_updates["address"] = data.get('address')
    if data.get('district'): user_updates["district"] = data.get('district')
    if data.get('place'): user_updates["place"] = data.get('place')

    if file:
        filename = secure_filename(f"profile_{current_user['_id']}_{file.filename}")
        pic_path = f"uploads/profiles/{filename}"
        full_pic_path = os.path.join('uploads/profiles', filename)
        if not os.path.exists('uploads/profiles'):
            os.makedirs('uploads/profiles')
        file.save(full_pic_path)
        user_updates["profile_photo_path"] = pic_path

    db.users.update_one({"_id": current_user['_id']}, {"$set": user_updates})

    # Update Donor Collection
    donor_updates = {"updated_at": datetime.utcnow()}
    if data.get('blood_group'): donor_updates["blood_group"] = data.get('blood_group')
    if data.get('age'): donor_updates["age"] = int(data.get('age'))
    if data.get('lat'): donor_updates["lat"] = data.get('lat')
    if data.get('lng'): donor_updates["lng"] = data.get('lng')

    is_avail = data.get('is_available')
    if is_avail is not None:
        donor_updates["is_available"] = is_avail == 'true' if isinstance(is_avail, str) else bool(is_avail)

    if data.get('name'): donor_updates["full_name"] = data.get('name')
    if data.get('phone'): donor_updates["phone"] = data.get('phone')
    if data.get('district'): donor_updates["district"] = data.get('district')
    if data.get('place'): donor_updates["place"] = data.get('place')
    if user_updates.get("profile_photo_path"): donor_updates["profile_photo_path"] = user_updates["profile_photo_path"]

    db.donors.update_one(
        {"user_id": current_user['_id']},
        {"$set": donor_updates},
        upsert=True
    )

    return jsonify({"success": True, "message": "Profile updated successfully!"}), 200


# ========== NEW: BLOOD GROUPS MANAGEMENT ==========

@donor_bp.route('/blood-groups', methods=['GET', 'PUT'])
@auth_required
@roles_allowed('Donor')
def manage_blood_groups(current_user):
    """
    GET: Fetch current blood_groups array and additional_members.
    PUT: Update blood_groups array and additional_members.
    """
    db = get_db()

    if request.method == 'GET':
        donor = db.donors.find_one({"user_id": current_user['_id']})
        if not donor:
            return jsonify({"success": True, "data": {
                "blood_groups": [],
                "additional_members": [],
                "is_available": True
            }}), 200

        # Support both old string and new array format
        blood_groups = []
        if donor.get('blood_groups') and isinstance(donor['blood_groups'], list):
            blood_groups = donor['blood_groups']
        elif donor.get('blood_group'):
            blood_groups = [donor['blood_group']]

        return jsonify({"success": True, "data": {
            "blood_groups": blood_groups,
            "additional_members": donor.get('additional_members', []),
            "is_available": donor.get('is_available', True)
        }}), 200

    # PUT: Update blood groups and additional members
    data = request.get_json() or {}

    updates = {"updated_at": datetime.utcnow()}

    if 'blood_groups' in data:
        blood_groups = data['blood_groups']
        if isinstance(blood_groups, list):
            # Normalize each blood group
            blood_groups = [normalize_blood_group(bg) for bg in blood_groups if bg]
            updates['blood_groups'] = blood_groups
            # Also keep backward-compatible single blood_group field
            if blood_groups:
                updates['blood_group'] = blood_groups[0]

    if 'additional_members' in data:
        members = data['additional_members']
        if isinstance(members, list):
            updates['additional_members'] = members

    if 'is_available' in data:
        updates['is_available'] = bool(data['is_available'])

    db.donors.update_one(
        {"user_id": current_user['_id']},
        {"$set": updates},
        upsert=True
    )

    log_event("BLOOD_GROUPS_UPDATED", str(current_user['_id']),
              f"Updated blood groups: {data.get('blood_groups', [])}")

    return jsonify({"success": True, "message": "Blood groups updated successfully!"}), 200


# ========== NEW: AVAILABILITY TOGGLE ==========

@donor_bp.route('/toggle-availability', methods=['PUT'])
@auth_required
@roles_allowed('Donor')
def toggle_availability(current_user):
    """Instantly toggle donor availability status."""
    db = get_db()
    data = request.get_json() or {}

    is_available = data.get('is_available')
    if is_available is None:
        return jsonify({"success": False, "message": "is_available field required"}), 400

    db.donors.update_one(
        {"user_id": current_user['_id']},
        {"$set": {"is_available": bool(is_available), "updated_at": datetime.utcnow()}},
        upsert=True
    )

    status_text = "Available" if is_available else "Unavailable"
    log_event("AVAILABILITY_TOGGLED", str(current_user['_id']), f"Donor set to {status_text}")

    return jsonify({"success": True, "message": f"Availability set to {status_text}", "is_available": bool(is_available)}), 200


# ========== NEW: INCOMING REQUESTS (from blood_search_logs) ==========

@donor_bp.route('/incoming-requests', methods=['GET'])
@auth_required
@roles_allowed('Donor')
def get_incoming_requests(current_user):
    """
    Fetch all blood search log entries where this donor was selected,
    PLUS hospital blood_requests matching this donor's blood group & district.
    Sorted: Critical urgency first, then by date.
    """
    db = get_db()

    # --- 1. Receiver-initiated requests (blood_search_logs) ---
    logs = list(db.blood_search_logs.find(
        {"selected_donor_id": current_user['_id'], "hidden_by_donor": {"$ne": True}}
    ).sort("created_at", -1))

    enriched = []
    for log in logs:
        # Use pre-stored receiver info from log (fast), fall back to DB lookup
        receiver_name = log.get('receiver_name')
        receiver_phone = log.get('receiver_phone')
        if not receiver_name or not receiver_phone:
            receiver = db.users.find_one({"_id": log.get('receiver_id')})
            receiver_name = receiver.get('full_name', 'Unknown') if receiver else 'Unknown'
            receiver_phone = receiver.get('phone', 'N/A') if receiver else 'N/A'

        enriched.append({
            "_id": str(log['_id']),
            "log_id": str(log['_id']),
            "receiver_id": str(log.get('receiver_id', '')),
            "receiver_name": receiver_name,
            "receiver_phone": receiver_phone,
            "searched_blood_group": log.get('searched_blood_group', ''),
            "district": log.get('district', ''),
            "status": log.get('status', 'pending'),
            "source": log.get('source', 'receiver'),
            "urgency": log.get('urgency', 'Normal'),
            "created_at": log['created_at'].isoformat() if log.get('created_at') else None,
            "updated_at": log['updated_at'].isoformat() if log.get('updated_at') else None,
        })

    # --- 2. Hospital blood_requests matching donor's blood group & district ---
    donor_doc = db.donors.find_one({"user_id": current_user['_id']})
    if donor_doc:
        donor_district = normalize_district(donor_doc.get('district', current_user.get('district', '')))
        donor_blood_groups = []
        if donor_doc.get('blood_groups') and isinstance(donor_doc['blood_groups'], list):
            donor_blood_groups = donor_doc['blood_groups']
        elif donor_doc.get('blood_group'):
            donor_blood_groups = [donor_doc['blood_group']]

        if donor_blood_groups and donor_district:
            # --- 2a. Pending Requests ---
            pending_query = {
                "status": {"$in": ["pending", "Pending"]},
                "district": {"$regex": f"^{donor_district}$", "$options": "i"},
                "blood_group": {"$in": donor_blood_groups}
            }
            
            # --- 2b. Accepted by Me ---
            my_matches = list(db.donation_matches.find({
                "donor_user_id": current_user['_id'],
                "status": {"$in": ["Accepted", "accepted", "Processing", "processing"]}
            }))
            my_accepted_ids = [m['request_id'] for m in my_matches]
            
            hospital_reqs = list(db.blood_requests.find({
                "$or": [
                    pending_query,
                    {"_id": {"$in": my_accepted_ids}}
                ]
            }).sort("created_at", -1).limit(40))

            for req in hospital_reqs:
                requester = db.users.find_one({"_id": req.get('user_id')})
                requester_role = requester.get('role', 'Unknown') if requester else 'Unknown'
                enriched.append({
                    "_id": str(req['_id']),
                    "log_id": None,
                    "receiver_id": str(req.get('user_id', '')),
                    "receiver_name": req.get('patient_name') or (requester.get('full_name', 'Unknown') if requester else 'Unknown'),
                    "receiver_phone": req.get('phone', 'N/A') or (requester.get('phone', 'N/A') if requester else 'N/A'),
                    "receiver_district": req.get('district', ''),
                    "searched_blood_group": req.get('blood_group', ''),
                    "district": req.get('district', ''),
                    "hospital": req.get('hospital', ''),
                    "units": req.get('units', 1),
                    "status": req.get('status', 'pending').lower(),
                    "source": requester_role.lower() if requester_role else "unknown",
                    "urgency": req.get('urgency', 'Normal'),
                    "notes": req.get('notes', ''),
                    "created_at": req['created_at'].isoformat() if req.get('created_at') else None,
                    "updated_at": None,
                })

    # Sort: Critical first, then by date
    urgency_order = {"Critical": 0, "High": 1, "Normal": 2}
    enriched.sort(key=lambda x: (
        urgency_order.get(x.get('urgency', 'Normal'), 3),
        -(0 if not x.get('created_at') else 1)
    ))

    return jsonify({"success": True, "data": enriched}), 200


# ========== NEW: UPDATE INCOMING REQUEST STATUS ==========

@donor_bp.route('/incoming-requests/<log_id>/status', methods=['PUT'])
@auth_required
@roles_allowed('Donor')
def update_incoming_request_status(current_user, log_id):
    """
    Donor accepts or marks a blood search log as completed.
    Status flow: pending → accepted → completed
    """
    db = get_db()
    data = request.get_json() or {}
    new_status = data.get('status')

    if new_status not in ['accepted', 'completed']:
        return jsonify({"success": False, "message": "Status must be 'accepted' or 'completed'"}), 400

    try:
        log = db.blood_search_logs.find_one({
            "_id": ObjectId(log_id),
            "selected_donor_id": current_user['_id']
        })
    except Exception:
        return jsonify({"success": False, "message": "Invalid log ID"}), 400

    if not log:
        return jsonify({"success": False, "message": "Request not found or not authorized"}), 404

    # Validate status transition
    current_status = log.get('status', 'pending')
    valid_transitions = {
        'pending': ['accepted'],
        'accepted': ['completed']
    }
    if new_status not in valid_transitions.get(current_status, []):
        return jsonify({"success": False, "message": f"Cannot transition from '{current_status}' to '{new_status}'"}), 400

    update_data = {
        "status": new_status,
        "updated_at": datetime.utcnow()
    }
    if new_status == 'completed':
        update_data['completed_at'] = datetime.utcnow()

    db.blood_search_logs.update_one(
        {"_id": ObjectId(log_id)},
        {"$set": update_data}
    )

    log_event("INCOMING_REQUEST_STATUS_UPDATED", str(current_user['_id']),
              f"Log {log_id} status → {new_status}")

    return jsonify({"success": True, "message": f"Status updated to {new_status}"}), 200


@donor_bp.route('/incoming-requests/<log_id>', methods=['DELETE'])
@auth_required
@roles_allowed('Donor')
def delete_incoming_request(current_user, log_id):
    """
    Donor deletes a completed incoming request from their view.
    """
    db = get_db()
    try:
        log = db.blood_search_logs.find_one({
            "_id": ObjectId(log_id),
            "selected_donor_id": current_user['_id']
        })
        if not log:
            return jsonify({"success": False, "message": "Request not found or not authorized"}), 404
            
        # We mark it as deleted_by_donor instead of deleting completely
        # so it stays in the blood history tab
        db.blood_search_logs.update_one(
            {"_id": ObjectId(log_id)},
            {"$set": {"hidden_by_donor": True}}
        )
        
        log_event("INCOMING_REQUEST_HIDDEN", str(current_user['_id']),
                  f"Hidden incoming request log {log_id}")

        return jsonify({"success": True, "message": "Request removed from dashboard"}), 200
    except Exception as e:
        return jsonify({"success": False, "message": "Failed to remove request"}), 400



# ========== NEW: DONOR BLOOD HISTORY (from blood_search_logs) ==========

@donor_bp.route('/blood-history', methods=['GET'])
@auth_required
@roles_allowed('Donor')
def get_blood_history(current_user):
    """
    Fetch all completed blood donation records for this donor.
    Includes:
    1. blood_search_logs (Direct receiver selections)
    2. donation_history (Hospital/Emergency matches)
    """
    db = get_db()
    history = []

    # 1. Fetch from blood_search_logs
    logs = list(db.blood_search_logs.find(
        {"selected_donor_id": current_user['_id']}
    ).sort("created_at", -1))

    for log in logs:
        receiver = db.users.find_one({"_id": log.get('receiver_id')})
        history.append({
            "_id": str(log['_id']),
            "donor_name": current_user.get('full_name', 'You'),
            "receiver_name": receiver.get('full_name', 'Unknown') if receiver else log.get('receiver_name', 'Receiver'),
            "blood_group": log.get('searched_blood_group', 'N/A'),
            "district": log.get('district', 'N/A'),
            "status": log.get('status', 'pending'),
            "created_at": log['created_at'].isoformat() if log.get('created_at') else None,
            "completed_at": log.get('completed_at').isoformat() if log.get('completed_at') else None,
            "source": "Direct Search"
        })

    # 2. Fetch from donation_history (Hospital/Emergency Request fulfillments)
    # Filter for blood donations only (not organ pledges)
    donations = list(db.donation_history.find({
        "donor_id": current_user['_id'],
        "status": "Completed"
    }).sort("created_at", -1))
    
    for don in donations:
        # Avoid duplicate entries if match_id exists
        match_id_str = str(don.get('match_id', ''))
        if match_id_str and any(h['_id'] == match_id_str for h in history):
            continue
            
        history.append({
            "_id": str(don['_id']),
            "donor_name": don.get('donor_name') or current_user.get('full_name'),
            "receiver_name": don.get('receiver_name', 'Hospital/Request'),
            "blood_group": don.get('blood_group', 'N/A'),
            "district": don.get('district', 'N/A'),
            "status": don.get('status', 'Completed'),
            "created_at": (don.get('created_at') or don.get('date')).isoformat() if (don.get('created_at') or don.get('date')) else None,
            "completed_at": don.get('date').isoformat() if don.get('date') else None,
            "source": "Request Match"
        })

    # Sort merged history by date (latest created_at first)
    history.sort(key=lambda x: x.get('created_at', ''), reverse=True)

    return jsonify({"success": True, "data": history}), 200


# ========== EXISTING ENDPOINTS (PRESERVED) ==========

@donor_bp.route('/donate', methods=['POST'])
@auth_required
@roles_allowed('Donor', 'Receiver')
def submit_donation(current_user):
    db = get_db()

    file = request.files.get('idProof')
    id_proof_path = None
    if file:
        filename = secure_filename(f"{current_user['_id']}_{datetime.now().timestamp()}_{file.filename}")
        id_proof_path = os.path.join(UPLOAD_FOLDER, filename)
        file.save(id_proof_path)

    data = request.form
    is_sub_profile = data.get('is_sub_profile') == 'true'

    # Parse organs list (sent as JSON string from frontend)
    import json as _json
    organs_raw = data.get('organs', '[]')
    try:
        organs = _json.loads(organs_raw) if organs_raw else []
    except Exception:
        organs = []

    # Emergency contact
    emergency_contact = {
        "name": data.get('emergencyContactName', ''),
        "phone": data.get('emergencyContactPhone', ''),
        "relation": data.get('emergencyContactRelation', '')
    }

    donation_entry = {
        "user_id": current_user['_id'],
        "type": data.get('donationType', 'Organ'),
        "full_name": data.get('fullName'),
        "phone": data.get('phone'),
        "address": data.get('address'),
        "district": data.get('district'),
        "place": data.get('place'),
        "lat": float(data.get('lat')) if data.get('lat') else None,
        "lng": float(data.get('lng')) if data.get('lng') else None,
        "blood_group": data.get('bloodGroup'),
        "age": int(data.get('age')) if data.get('age') else 0,
        "weight": int(data.get('weight')) if data.get('weight') else 0,
        "organs": organs,
        "emergency_contact": emergency_contact,
        "id_proof_path": id_proof_path,
        "has_health_issues": data.get('hasHealthIssues') == 'true',
        "health_issue_details": data.get('healthIssueDetails'),
        "vitals_confirmed": data.get('vitalsConfirmed') == 'true',
        "consent": data.get('consent') == 'true',
        "donor_type": data.get('donor_type', 'self'),
        "created_at": datetime.utcnow(),
        "status": "pending"
    }

    if is_sub_profile:
        db.donor_sub_profiles.insert_one(donation_entry)
        log_event("SUB_PROFILE_CREATED", str(current_user['_id']), f"Added sub-profile organ donor: {data.get('fullName')}")
    else:
        db.donors.update_one(
            {"user_id": current_user['_id']},
            {"$set": {
                "blood_group": data.get('bloodGroup'),
                "district": data.get('district'),
                "place": data.get('place'),
                "lat": float(data.get('lat')) if data.get('lat') else None,
                "lng": float(data.get('lng')) if data.get('lng') else None,
                "organs": organs,
                "emergency_contact": emergency_contact,
                "has_organ_pledge": True,
                "updated_at": datetime.utcnow()
            }},
            upsert=True
        )
        db.donation_history.insert_one(donation_entry)
        log_event("ORGAN_PLEDGE_SUBMITTED", str(current_user['_id']), f"Submitted organ pledge for: {organs}")

    return jsonify({"success": True, "message": "Donation record saved!"}), 200


@donor_bp.route('/requests/nearby', methods=['GET'])
@auth_required
@roles_allowed('Donor')
def get_nearby_requests(current_user):
    db = get_db()
    donor = db.donors.find_one({"user_id": current_user['_id']})

    # Case-insensitive status match to handle both 'pending' and 'Pending'
    query = {
        "status": {"$regex": "^pending$", "$options": "i"},
        "type": {"$in": ["blood", "blood_request"]}
    }
    if donor and donor.get('blood_group'):
        query["blood_group"] = donor.get('blood_group')
    if donor and donor.get('district'):
        query["district"] = {"$regex": f"^{donor.get('district')}$", "$options": "i"}

    # Sort 'Critical' first, then 'High', then 'Normal'. We can just use the created_at as backup.
    requests = list(db.blood_requests.find(query).sort("created_at", -1).limit(40))
    urgency_order = {"Critical": 0, "High": 1, "Normal": 2}
    requests.sort(key=lambda x: urgency_order.get(x.get('urgency', 'Normal'), 3))
    for r in requests:
        r['_id'] = str(r['_id'])
        if 'user_id' in r: r['user_id'] = str(r['user_id'])

    return jsonify({"success": True, "data": requests}), 200


@donor_bp.route('/history', methods=['GET'])
@auth_required
@roles_allowed('Donor')
def get_donation_history(current_user):
    db = get_db()
    history = list(db.donation_history.find({"user_id": current_user['_id']}).sort("created_at", -1))
    sub_history = list(db.donor_sub_profiles.find({"user_id": current_user['_id']}).sort("created_at", -1))

    combined = history + sub_history
    combined.sort(key=lambda x: x.get('created_at', datetime.min), reverse=True)

    for h in combined:
        h['_id'] = str(h['_id'])
        h['user_id'] = str(h['user_id'])
        if 'created_at' in h: h['created_at'] = h['created_at'].isoformat()
    return jsonify({"success": True, "data": combined}), 200


@donor_bp.route('/camps', methods=['GET'])
@auth_required
def get_camps(current_user):
    db = get_db()
    camps = list(db.blood_camps.find({}).sort("date", 1))
    for c in camps:
        c['_id'] = str(c['_id'])
    return jsonify({"success": True, "data": camps}), 200


@donor_bp.route('/nearby-donors', methods=['GET'])
@auth_required
def get_nearby_donors(current_user):
    db = get_db()
    donors = list(db.users.find({"role": "Donor", "district": current_user.get('district')}))

    donor_details = []
    for d in donors:
        extra = db.donors.find_one({"user_id": d['_id']})
        donor_details.append({
            "_id": str(d['_id']),
            "name": d['full_name'],
            "blood_group": extra.get('blood_group') if extra else "Unknown",
            "is_available": extra.get('is_available', True) if extra else True,
            "phone": d['phone'],
            "place": d['place'],
            "district": d.get('district', '')
        })
    return jsonify({"success": True, "data": donor_details}), 200


@donor_bp.route('/request-blood', methods=['POST'])
@auth_required
@roles_allowed('Donor')
def donor_request_blood(current_user):
    db = get_db()
    data = request.get_json()

    request_entry = {
        "user_id": current_user['_id'],
        "requester_name": data.get('name'),
        "phone": data.get('phone'),
        "blood_group": data.get('bloodGroup'),
        "district": current_user.get('district'),
        "place": data.get('place'),
        "units": data.get('units', 1),
        "urgency": data.get('urgency', 'Normal'),
        "notes": data.get('notes'),
        "status": "Pending",
        "created_at": datetime.utcnow(),
        "type": "blood_request"
    }

    db.blood_requests.insert_one(request_entry)
    log_event("DONOR_BLOOD_REQUEST", str(current_user['_id']), f"Donor requested blood: {data.get('bloodGroup')}")
    return jsonify({"success": True, "message": "Request submitted!"}), 200


# ========== EMERGENCY REQUEST WORKFLOW ENDPOINTS (PRESERVED) ==========

@donor_bp.route('/emergency-requests', methods=['GET'])
@auth_required
@roles_allowed('Donor')
def get_emergency_requests(current_user):
    db = get_db()

    donor = db.donors.find_one({"user_id": current_user['_id']})
    if not donor or not donor.get('district'):
        return jsonify({"success": False, "message": "Donor profile incomplete"}), 400

    donor_district = normalize_district(donor.get('district'))
    donor_blood_group = donor.get('blood_group')

    query = {
        "status": "Pending",
        "district": {"$regex": f"^{donor_district}$", "$options": "i"},
        "blood_group": donor_blood_group
    }

    requests = list(db.blood_requests.find(query).sort("created_at", -1))

    enriched_requests = []
    for req in requests:
        receiver = db.users.find_one({"_id": req.get('user_id')})
        is_compatible = True # Replaced compatibility check with exact match in query

        enriched_requests.append({
            "_id": str(req['_id']),
            "receiver_name": receiver.get('full_name') if receiver else "Unknown",
            "blood_group": req.get('blood_group'),
            "urgency": req.get('urgency', 'Normal'),
            "hospital": req.get('hospital'),
            "district": req.get('district'),
            "place": req.get('place'),
            "units": req.get('units'),
            "created_at": req['created_at'].isoformat() if req.get('created_at') else None,
            "status": req.get('status'),
            "is_compatible": is_compatible,
            "notes": req.get('notes')
        })

    return jsonify({"success": True, "data": enriched_requests}), 200


@donor_bp.route('/accept-request', methods=['POST'])
@auth_required
@roles_allowed('Donor')
def accept_emergency_request(current_user):
    db = get_db()
    data = request.get_json()

    request_id = data.get('request_id')
    selected_donor_id = data.get('donor_profile_id')

    if not request_id or not selected_donor_id:
        return jsonify({"success": False, "message": "Missing required fields"}), 400

    blood_req = db.blood_requests.find_one_and_update(
        {"_id": ObjectId(request_id), "status": "Pending"},
        {"$set": {
            "status": "Processing",
            "processing_by": current_user['_id'],
            "processing_at": datetime.utcnow()
        }},
        return_document=True
    )

    if not blood_req:
        return jsonify({"success": False, "message": "Request not found or already accepted by another donor"}), 404

    donor_profile = None
    donor_profile_id = None

    if selected_donor_id == "main":
        donor_profile = db.donors.find_one({"user_id": current_user['_id']})
        donor_profile_id = donor_profile['_id'] if donor_profile else None
    else:
        try:
            sub_profile = db.donor_sub_profiles.find_one({
                "_id": ObjectId(selected_donor_id),
                "user_id": current_user['_id']
            })
            if sub_profile:
                donor_profile = sub_profile
                donor_profile_id = sub_profile['_id']
        except Exception:
            pass

    if not donor_profile_id:
        return jsonify({"success": False, "message": "Invalid donor profile"}), 400

    match_entry = {
        "request_id": ObjectId(request_id),
        "receiver_id": blood_req.get('user_id'),
        "donor_profile_id": donor_profile_id,
        "donor_user_id": current_user['_id'],
        "status": "Accepted",
        "district": blood_req.get('district'),
        "blood_group": blood_req.get('blood_group'),
        "created_at": datetime.utcnow(),
        "completed_at": None
    }

    match_result = db.donation_matches.insert_one(match_entry)

    db.blood_requests.update_one(
        {"_id": ObjectId(request_id)},
        {"$set": {
            "status": "Accepted",
            "accepted_by": match_result.inserted_id,
            "accepted_at": datetime.utcnow()
        },
         "$unset": {"processing_by": "", "processing_at": ""}}
    )

    log_event("DONATION_ACCEPTED", str(current_user['_id']), f"Accepted blood request {request_id}")

    return jsonify({
        "success": True,
        "message": "Request accepted successfully!",
        "match_id": str(match_result.inserted_id)
    }), 201



@donor_bp.route('/sub-profiles', methods=['GET'])
@auth_required
@roles_allowed('Donor')
def get_donor_sub_profiles(current_user):
    db = get_db()

    main_donor = db.donors.find_one({"user_id": current_user['_id']})
    sub_profiles = list(db.donor_sub_profiles.find({"user_id": current_user['_id']}))

    profiles = []

    if main_donor:
        profiles.append({
            "id": "main",
            "name": current_user.get('full_name'),
            "blood_group": main_donor.get('blood_group'),
            "age": main_donor.get('age'),
            "type": "main"
        })

    for sub in sub_profiles:
        profiles.append({
            "id": str(sub['_id']),
            "name": sub.get('full_name'),
            "blood_group": sub.get('blood_group'),
            "age": sub.get('age'),
            "type": "sub"
        })

    return jsonify({"success": True, "data": profiles}), 200


# ========== NEW: UPDATE PROFILE PICTURE ==========

@donor_bp.route('/update-profile-picture', methods=['PUT'])
@auth_required
@roles_allowed('Donor')
def update_profile_picture(current_user):
    db = get_db()
    file = request.files.get('profile_picture')
    if not file:
        return jsonify({"success": False, "message": "No file provided"}), 400

    filename = secure_filename(f"profile_{current_user['_id']}_{file.filename}")
    if not os.path.exists('uploads/profiles'):
        os.makedirs('uploads/profiles')
    pic_path = f"uploads/profiles/{filename}"
    file.save(pic_path)

    db.users.update_one({"_id": current_user['_id']}, {"$set": {"profile_photo_path": pic_path}})
    db.donors.update_one({"user_id": current_user['_id']}, {"$set": {"profile_photo_path": pic_path}}, upsert=True)

    return jsonify({"success": True, "message": "Profile picture updated!", "data": {"profile_photo_path": pic_path}}), 200


# ========== NEW: UPDATE ID PROOF ==========

@donor_bp.route('/update-id-proof', methods=['PUT'])
@auth_required
@roles_allowed('Donor')
def update_id_proof(current_user):
    db = get_db()
    file = request.files.get('id_proof')
    if not file:
        return jsonify({"success": False, "message": "No file provided"}), 400

    filename = secure_filename(f"idproof_{current_user['_id']}_{file.filename}")
    if not os.path.exists(UPLOAD_FOLDER):
        os.makedirs(UPLOAD_FOLDER)
    proof_path = os.path.join(UPLOAD_FOLDER, filename).replace('\\', '/')
    file.save(proof_path)

    db.users.update_one({"_id": current_user['_id']}, {"$set": {"id_proof_path": proof_path}})
    db.donors.update_one({"user_id": current_user['_id']}, {"$set": {"id_proof_path": proof_path}}, upsert=True)

    return jsonify({"success": True, "message": "ID proof updated!", "data": {"id_proof_path": proof_path}}), 200


# ========== NEW: CHAT MESSAGING ==========

@donor_bp.route('/chat/send', methods=['POST'])
@auth_required
def send_chat_message(current_user):
    """Send a chat message to another user (donor-to-donor or donor-receiver)."""
    db = get_db()
    data = request.get_json() or {}

    to_user_id_str = data.get('to_user_id')
    message = data.get('message', '').strip()

    if not to_user_id_str or not message:
        return jsonify({"success": False, "message": "to_user_id and message are required"}), 400

    try:
        to_user_id = ObjectId(to_user_id_str)
    except Exception:
        return jsonify({"success": False, "message": "Invalid to_user_id"}), 400

    # Verify recipient exists
    recipient = db.users.find_one({"_id": to_user_id})
    if not recipient:
        return jsonify({"success": False, "message": "Recipient not found"}), 404

    chat_entry = {
        "from_user_id": current_user['_id'],
        "to_user_id": to_user_id,
        "message": message,
        "created_at": datetime.utcnow(),
        "read": False
    }

    result = db.chat_messages.insert_one(chat_entry)

    return jsonify({
        "success": True,
        "message": "Message sent!",
        "message_id": str(result.inserted_id)
    }), 201


@donor_bp.route('/chat/fetch/<other_user_id>', methods=['GET'])
@auth_required
def fetch_chat_messages(current_user, other_user_id):
    """Fetch all messages between current user and other_user_id."""
    db = get_db()

    try:
        other_id = ObjectId(other_user_id)
    except Exception:
        return jsonify({"success": False, "message": "Invalid user ID"}), 400

    # Get messages in both directions
    messages = list(db.chat_messages.find({
        "$or": [
            {"from_user_id": current_user['_id'], "to_user_id": other_id},
            {"from_user_id": other_id, "to_user_id": current_user['_id']}
        ]
    }).sort("created_at", 1))

    # Mark messages as read
    db.chat_messages.update_many(
        {"from_user_id": other_id, "to_user_id": current_user['_id'], "read": False},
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
            "read": msg.get('read', False),
            "is_mine": str(msg['from_user_id']) == str(current_user['_id'])
        })

    return jsonify({"success": True, "data": serialized}), 200


# ========== ENHANCED: NEARBY DONORS BY SAME BLOOD TYPE + DISTRICT ==========

@donor_bp.route('/nearby-donors-enhanced', methods=['GET'])
@auth_required
@roles_allowed('Donor')
def get_nearby_donors_enhanced(current_user):
    """
    Returns donors with same blood type as logged-in donor.
    Filterable by district. Excludes the current user.
    """
    db = get_db()

    district_filter = request.args.get('district', '').strip()

    # Get current donor's blood group
    current_donor = db.donors.find_one({"user_id": current_user['_id']})
    my_blood_groups = []
    if current_donor:
        if current_donor.get('blood_groups') and isinstance(current_donor['blood_groups'], list):
            my_blood_groups = current_donor['blood_groups']
        elif current_donor.get('blood_group'):
            my_blood_groups = [current_donor['blood_group']]

    query = {"is_available": True}
    if my_blood_groups:
        query["$or"] = [
            {"blood_groups": {"$in": my_blood_groups}},
            {"blood_group": {"$in": my_blood_groups}}
        ]
    if district_filter:
        query["district"] = {"$regex": f"^{district_filter}$", "$options": "i"}

    donors_cursor = list(db.donors.find(query))

    results = []
    for donor_doc in donors_cursor:
        # Exclude self
        if str(donor_doc.get('user_id')) == str(current_user['_id']):
            continue

        user = db.users.find_one({"_id": donor_doc.get('user_id')})
        if not user:
            continue

        blood_groups_display = []
        if donor_doc.get('blood_groups') and isinstance(donor_doc['blood_groups'], list):
            blood_groups_display = donor_doc['blood_groups']
        elif donor_doc.get('blood_group'):
            blood_groups_display = [donor_doc['blood_group']]

        results.append({
            "donor_id": str(user['_id']),
            "name": user.get('full_name', 'Unknown'),
            "phone": user.get('phone', 'N/A'),
            "blood_groups": blood_groups_display,
            "district": donor_doc.get('district') or user.get('district', ''),
            "place": donor_doc.get('place') or user.get('place', ''),
            "is_available": donor_doc.get('is_available', True),
            "profile_photo": user.get('profile_photo_path') or user.get('profile_pic'),
        })

    # Sort by district alphabetically
    results.sort(key=lambda x: x.get('district', ''))

    return jsonify({"success": True, "data": results}), 200


@donor_bp.route('/blood-requests/<request_id>/complete', methods=['PUT'])
@auth_required
@roles_allowed('Donor')
def complete_blood_request(current_user, request_id):
    """
    Donor marks a blood request as completed after donation.
    Updates blood_requests status and corresponding donation_matches status.
    """
    db = get_db()
    try:
        rid = ObjectId(request_id)
    except Exception:
        return jsonify({"success": False, "message": "Invalid request ID"}), 400

    # 1. Check if there's an accepted match for this donor and request
    match = db.donation_matches.find_one({
        "request_id": rid,
        "donor_user_id": current_user['_id'],
        "status": {"$in": ["Accepted", "accepted", "Processing", "processing"]}
    })

    if not match:
        return jsonify({"success": False, "message": "No active accepted match found for this request."}), 404

    now = datetime.utcnow()
    # 2. Update match status
    db.donation_matches.update_one(
        {"_id": match['_id']},
        {"$set": {"status": "Completed", "completed_at": now, "updated_at": now}}
    )

    # 3. Update blood_request status
    db.blood_requests.update_one(
        {"_id": rid},
        {"$set": {"status": "Completed", "updated_at": now}}
    )

    # 3.5. Award points to the donor
    db.users.update_one(
        {"_id": current_user['_id']},
        {"$inc": {"rewards": 50, "total_donations": 1}}
    )

    # 4. Save to donation_history
    request_doc = db.blood_requests.find_one({"_id": rid})
    receiver_user = db.users.find_one({"_id": request_doc.get('user_id')}) if request_doc else None
    
    history_entry = {
        "match_id": match['_id'],
        "donor_id": current_user['_id'],
        "receiver_id": request_doc.get('user_id') if request_doc else None,
        "blood_group": match.get('blood_group'),
        "district": match.get('district'),
        "hospital": request_doc.get('hospital') if request_doc else None,
        "status": "Completed",
        "date": now,
        "created_at": now,
        "type": "Blood Donation",
        "donor_name": current_user.get('full_name'),
        "receiver_name": receiver_user.get('full_name') if receiver_user else (request_doc.get('patient_name') if request_doc else "Unknown")
    }
    db.donation_history.insert_one(history_entry)

    log_event("BLOOD_REQUEST_COMPLETED_BY_DONOR", str(current_user['_id']), f"Completed request {request_id}")

    return jsonify({"success": True, "message": "Donation marked as completed!"}), 200
