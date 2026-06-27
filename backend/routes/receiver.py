from flask import Blueprint, request, jsonify
from database import get_db
from middleware.auth import auth_required
from middleware.roles import roles_allowed
from bson import ObjectId
from utils.logger import log_event
from datetime import datetime
import os
from werkzeug.utils import secure_filename

receiver_bp = Blueprint('receiver', __name__)

KERALA_DISTRICTS = [
    "Alappuzha", "Ernakulam", "Idukki", "Kannur", "Kasaragod", "Kollam",
    "Kottayam", "Kozhikode", "Malappuram", "Palakkad", "Pathanamthitta",
    "Thiruvananthapuram", "Thrissur", "Wayanad"
]

BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']

COMPATIBILITY_MAP = {
    "O-": ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
    "O+": ["O+", "A+", "B+", "AB+"],
    "A-": ["A-", "A+", "AB-", "AB+"],
    "A+": ["A+", "AB+"],
    "B-": ["B-", "B+", "AB-", "AB+"],
    "B+": ["B+", "AB+"],
    "AB-": ["AB-", "AB+"],
    "AB+": ["AB+"]
}

def get_compatible_donors(required_bg):
    """Returns a list of blood groups that can donate to required_bg."""
    donors = []
    for donor_bg, can_give_to in COMPATIBILITY_MAP.items():
        if required_bg in can_give_to:
            donors.append(donor_bg)
    return donors


# ========== EXISTING PROFILE ENDPOINT (PRESERVED) ==========

@receiver_bp.route('/profile', methods=['GET', 'PUT'])
@auth_required
@roles_allowed('Receiver')
def manage_profile(current_user):
    db = get_db()
    if request.method == 'GET':
        receiver = db.receivers.find_one({"user_id": current_user['_id']})
        user = db.users.find_one({"_id": current_user['_id']})

        profile_data = {
            "name": user.get('full_name'),
            "email": user.get('email'),
            "phone": user.get('phone'),
            "address": user.get('address'),
            "district": user.get('district'),
            "place": user.get('place'),
            "profile_photo": user.get('profile_photo_path') or user.get('profile_pic'),
            "id_proof_path": user.get('id_proof_path'),
            "blood_group": user.get('blood_group') or (receiver.get('blood_group') if receiver else None),
            "age": user.get('age') or (receiver.get('age') if receiver else None),
            "lat": receiver.get('lat') if receiver else user.get('lat'),
            "lng": receiver.get('lng') if receiver else user.get('lng'),
        }
        return jsonify({"success": True, "data": profile_data}), 200

    # Handle PUT request
    if request.content_type and request.content_type.startswith('multipart/form-data'):
        data = request.form
        file = request.files.get('profile_pic')
    else:
        data = request.get_json() or {}
        file = None

    user_updates = {"updated_at": datetime.utcnow()}
    if data.get('name'): user_updates["full_name"] = data.get('name')
    if data.get('phone'): user_updates["phone"] = data.get('phone')
    if data.get('address'): user_updates["address"] = data.get('address')
    if data.get('district'): user_updates["district"] = data.get('district')
    if data.get('place'): user_updates["place"] = data.get('place')
    if data.get('blood_group'): user_updates['blood_group'] = data.get('blood_group')
    if data.get('age'): user_updates['age'] = int(data.get('age'))

    if file:
        filename = secure_filename(f"profile_receiver_{current_user['_id']}_{file.filename}")
        pic_path = f"uploads/profiles/{filename}"
        full_pic_path = os.path.join('uploads/profiles', filename)
        if not os.path.exists('uploads/profiles'):
            os.makedirs('uploads/profiles')
        file.save(full_pic_path)
        user_updates["profile_photo_path"] = pic_path

    db.users.update_one({"_id": current_user['_id']}, {"$set": user_updates})

    receiver_updates = {"updated_at": datetime.utcnow()}
    if data.get('lat'): receiver_updates["lat"] = data.get('lat')
    if data.get('lng'): receiver_updates["lng"] = data.get('lng')
    if data.get('name'): receiver_updates["full_name"] = data.get('name')
    if data.get('phone'): receiver_updates["phone"] = data.get('phone')
    if data.get('district'): receiver_updates["district"] = data.get('district')
    if data.get('place'): receiver_updates["place"] = data.get('place')
    if user_updates.get("profile_photo_path"): receiver_updates["profile_photo_path"] = user_updates["profile_photo_path"]

    db.receivers.update_one(
        {"user_id": current_user['_id']},
        {"$set": receiver_updates},
        upsert=True
    )

    return jsonify({"success": True, "message": "Profile updated successfully!"}), 200


# ========== NEW: UPDATE PROFILE PICTURE ==========

@receiver_bp.route('/update-profile-picture', methods=['PUT'])
@auth_required
@roles_allowed('Receiver')
def update_receiver_profile_picture(current_user):
    db = get_db()
    file = request.files.get('profile_picture')
    if not file:
        return jsonify({"success": False, "message": "No file provided"}), 400

    filename = secure_filename(f"profile_receiver_{current_user['_id']}_{file.filename}")
    if not os.path.exists('uploads/profiles'):
        os.makedirs('uploads/profiles')
    pic_path = f"uploads/profiles/{filename}"
    file.save(pic_path)

    db.users.update_one({"_id": current_user['_id']}, {"$set": {"profile_photo_path": pic_path}})
    db.receivers.update_one({"user_id": current_user['_id']}, {"$set": {"profile_photo_path": pic_path}}, upsert=True)

    return jsonify({"success": True, "message": "Profile picture updated!", "data": {"profile_photo_path": pic_path}}), 200


# ========== NEW: UPDATE ID PROOF ==========

@receiver_bp.route('/update-id-proof', methods=['PUT'])
@auth_required
@roles_allowed('Receiver')
def update_receiver_id_proof(current_user):
    db = get_db()
    file = request.files.get('id_proof')
    if not file:
        return jsonify({"success": False, "message": "No file provided"}), 400

    filename = secure_filename(f"idproof_receiver_{current_user['_id']}_{file.filename}")
    upload_folder = 'uploads/id_proofs'
    if not os.path.exists(upload_folder):
        os.makedirs(upload_folder)
    proof_path = os.path.join(upload_folder, filename).replace('\\', '/')
    file.save(proof_path)

    db.users.update_one({"_id": current_user['_id']}, {"$set": {"id_proof_path": proof_path}})
    db.receivers.update_one({"user_id": current_user['_id']}, {"$set": {"id_proof_path": proof_path}}, upsert=True)

    return jsonify({"success": True, "message": "ID proof updated!", "data": {"id_proof_path": proof_path}}), 200


# ========== EXISTING OVERVIEW ENDPOINT (PRESERVED) ==========

@receiver_bp.route('/overview', methods=['GET'])
@auth_required
@roles_allowed('Receiver')
def get_overview(current_user):
    db = get_db()
    uid = current_user['_id']

    blood_reqs = list(db.blood_requests.find({"user_id": uid}))
    organ_reqs = list(db.organ_requests.find({"user_id": uid}))
    emergency_reqs = list(db.emergency_requests.find({"user_id": uid}))
    search_logs = list(db.blood_search_logs.find({"receiver_id": uid}))

    all_reqs = blood_reqs + organ_reqs + emergency_reqs

    total = len(all_reqs) + len(search_logs)
    active = sum(1 for r in all_reqs if r.get('status') in ['pending', 'accepted'])
    active += sum(1 for s in search_logs if s.get('status') in ['pending', 'accepted'])
    fulfilled = sum(1 for r in all_reqs if r.get('status') == 'fulfilled')
    fulfilled += sum(1 for s in search_logs if s.get('status') == 'completed')
    emergency_count = len(emergency_reqs)

    all_reqs.sort(key=lambda x: x.get('created_at', datetime.min), reverse=True)
    recent = all_reqs[:5]
    for r in recent:
        r['_id'] = str(r['_id'])
        if 'user_id' in r: r['user_id'] = str(r['user_id'])

    return jsonify({
        "success": True,
        "data": {
            "stats": {"total": total, "active": active, "fulfilled": fulfilled, "emergency": emergency_count},
            "recent_activity": recent
        }
    }), 200


# ========== EXISTING REQUEST BLOOD ENDPOINT (PRESERVED) ==========

@receiver_bp.route('/request-blood', methods=['POST'])
@auth_required
@roles_allowed('Receiver')
def request_blood(current_user):
    db = get_db()
    data = request.get_json()

    new_request = {
        "user_id": current_user['_id'],
        "type": "blood",
        "patient_name": data.get('patientName'),
        "phone": data.get('phone'),
        "blood_group": data.get('bloodGroup'),
        "units": data.get('units'),
        "urgency": data.get('urgency', 'Normal'),
        "hospital": data.get('hospital'),
        "district": data.get('district'),
        "place": data.get('place'),
        "lat": data.get('lat'),
        "lng": data.get('lng'),
        "notes": data.get('notes'),
        "status": "Pending",
        "created_at": datetime.utcnow()
    }

    db.blood_requests.insert_one(new_request)
    log_event("BLOOD_REQUEST_CREATED", str(current_user['_id']),
              f"Receiver requested {data.get('units')} units of {data.get('bloodGroup')}")
    return jsonify({"success": True, "message": "Blood request submitted!"}), 201


# ========== EXISTING REQUEST ORGAN ENDPOINT (PRESERVED) ==========

@receiver_bp.route('/request-organ', methods=['POST'])
@auth_required
@roles_allowed('Receiver')
def request_organ(current_user):
    db = get_db()
    data = request.get_json()

    new_request = {
        "user_id": current_user['_id'],
        "type": "organ",
        "patient_name": data.get('patientName'),
        "organ_type": data.get('organType'),
        "medical_reason": data.get('medicalReason'),
        "hospital": data.get('hospital'),
        "urgency": data.get('urgency'),
        "lat": data.get('lat'),
        "lng": data.get('lng'),
        "notes": data.get('notes'),
        "status": "Pending",
        "created_at": datetime.utcnow()
    }

    db.organ_requests.insert_one(new_request)
    log_event("ORGAN_REQUEST_CREATED", str(current_user['_id']),
              f"Receiver requested organ: {data.get('organType')}")
    return jsonify({"success": True, "message": "Organ request submitted!"}), 201


# ========== EXISTING EMERGENCY REQUESTS ENDPOINT (PRESERVED) ==========

@receiver_bp.route('/emergency-requests', methods=['GET'])
@auth_required
@roles_allowed('Receiver')
def get_emergency_requests(current_user):
    db = get_db()
    reqs = list(db.blood_requests.find({"user_id": current_user['_id'], "urgency": "Critical"}).sort("created_at", -1))
    sos_reqs = list(db.emergency_requests.find({"user_id": current_user['_id']}).sort("created_at", -1))

    combined = reqs + sos_reqs
    combined.sort(key=lambda x: x.get('created_at', datetime.min), reverse=True)

    for r in combined:
        r['_id'] = str(r['_id'])
        r['user_id'] = str(r['user_id'])

    return jsonify({"success": True, "data": combined}), 200


# ========== EXISTING NEARBY DONORS (PRESERVED) ==========

@receiver_bp.route('/nearby-donors', methods=['GET'])
@auth_required
@roles_allowed('Receiver')
def get_nearby_donors(current_user):
    db = get_db()
    district = request.args.get('district') or current_user.get('district')
    blood_group = request.args.get('bloodGroup')

    query = {"role": "Donor"}
    if district:
        query["district"] = district

    users = list(db.users.find(query))
    donors_data = []

    for u in users:
        donor_profile = db.donors.find_one({"user_id": u['_id']})
        if not donor_profile:
            continue
        if not donor_profile.get('is_available', True):
            continue
        if blood_group and donor_profile.get('blood_group') != blood_group:
            continue

        donors_data.append({
            "id": str(u['_id']),
            "name": u['full_name'],
            "blood_group": donor_profile.get('blood_group'),
            "phone": u['phone'],
            "distance": "5 km",
            "lat": donor_profile.get('lat'),
            "lng": donor_profile.get('lng')
        })

    return jsonify({"success": True, "data": donors_data}), 200


# ========== EXISTING NEARBY HOSPITALS (PRESERVED) ==========

@receiver_bp.route('/nearby-hospitals', methods=['GET'])
@auth_required
@roles_allowed('Receiver')
def get_nearby_hospitals(current_user):
    db = get_db()
    district = current_user.get('district')

    hospitals = list(db.users.find({"role": "Hospital", "district": district}))
    hospital_data = []

    for h in hospitals:
        details = db.hospitals.find_one({"user_id": h['_id']})
        hospital_data.append({
            "id": str(h['_id']),
            "name": h['full_name'],
            "available_beds": details.get('available_beds', 0) if details else 0,
            "icu_availability": details.get('icu_availability', 0) if details else 0,
            "distance": "2 km",
            "lat": details.get('lat') if details else None,
            "lng": details.get('lng') if details else None
        })

    return jsonify({"success": True, "data": hospital_data}), 200


# ========== EXISTING HISTORY ENDPOINT (PRESERVED) ==========

@receiver_bp.route('/history', methods=['GET'])
@auth_required
@roles_allowed('Receiver')
def get_history(current_user):
    db = get_db()
    uid = current_user['_id']

    blood = list(db.blood_requests.find({"user_id": uid}))
    organ = list(db.organ_requests.find({"user_id": uid}))
    emergency = list(db.emergency_requests.find({"user_id": uid}))

    combined = blood + organ + emergency
    combined.sort(key=lambda x: x.get('created_at', datetime.min), reverse=True)

    for r in combined:
        r['_id'] = str(r['_id'])
        r['user_id'] = str(r['user_id'])

    return jsonify({"success": True, "data": combined}), 200


# ========== EXISTING ACCEPTED REQUESTS (PRESERVED) ==========

@receiver_bp.route('/accepted-requests', methods=['GET'])
@auth_required
@roles_allowed('Receiver')
def get_accepted_requests(current_user):
    db = get_db()

    matches = list(db.donation_matches.find({
        "receiver_id": current_user['_id']
    }).sort("created_at", -1))

    enriched_matches = []
    for match in matches:
        request_doc = db.blood_requests.find_one({"_id": match.get('request_id')})
        donor_user = db.users.find_one({"_id": match.get('donor_user_id')})
        donor_profile = db.donors.find_one({"_id": match.get('donor_profile_id')})
        if not donor_profile:
            donor_profile = db.donor_sub_profiles.find_one({"_id": match.get('donor_profile_id')})

        if donor_profile and donor_user:
            donor_info = {
                "name": donor_profile.get('full_name') or donor_user.get('full_name') or "Unknown Donor",
                "phone": donor_user.get('phone') or "Not provided",
                "blood_group": donor_profile.get('blood_group') or "Unknown",
                "age": donor_profile.get('age') or 0,
                "weight": donor_profile.get('weight'),
                "district": donor_profile.get('district') or donor_user.get('district') or "Unknown",
                "place": donor_profile.get('place') or donor_user.get('place') or "Unknown",
                "address": donor_user.get('address') or "Not provided",
                "profile_photo": donor_user.get('profile_photo_path') or donor_user.get('profile_pic'),
                "id_proof": donor_profile.get('id_proof_path'),
                "health_issues": donor_profile.get('health_issue_details') or "None reported",
                "last_donation": donor_profile.get('last_donation_date'),
                "total_donations": donor_profile.get('total_donations') or 0
            }

            request_info = {
                "hospital": request_doc.get('hospital') if request_doc else "Unknown",
                "urgency": request_doc.get('urgency') if request_doc else "Normal",
                "units": request_doc.get('units') if request_doc else 1,
                "patient_name": request_doc.get('patient_name') if request_doc else "Unknown"
            }

            enriched_matches.append({
                "match_id": str(match['_id']),
                "request_id": str(match.get('request_id')),
                "status": match.get('status') or "Accepted",
                "blood_group": match.get('blood_group') or "Unknown",
                "district": match.get('district') or "Unknown",
                "created_at": match['created_at'].isoformat() if match.get('created_at') else None,
                "completed_at": match['completed_at'].isoformat() if match.get('completed_at') else None,
                "donor": donor_info,
                "request_details": request_info
            })

    return jsonify({"success": True, "data": enriched_matches}), 200


# ========== EXISTING UPDATE DONATION STATUS (PRESERVED) ==========

@receiver_bp.route('/update-donation-status', methods=['PUT'])
@auth_required
@roles_allowed('Receiver')
def update_donation_status(current_user):
    db = get_db()
    data = request.get_json()

    match_id = data.get('match_id')
    new_status = data.get('status')

    if not match_id or new_status not in ["Completed", "Cancelled"]:
        return jsonify({"success": False, "message": "Invalid parameters"}), 400

    match = db.donation_matches.find_one({
        "_id": ObjectId(match_id),
        "receiver_id": current_user['_id']
    })

    if not match:
        return jsonify({"success": False, "message": "Match not found"}), 404

    update_data = {"status": new_status, "updated_at": datetime.utcnow()}
    if new_status == "Completed":
        update_data["completed_at"] = datetime.utcnow()

    db.donation_matches.update_one({"_id": ObjectId(match_id)}, {"$set": update_data})
    db.blood_requests.update_one({"_id": match.get('request_id')}, {"$set": {"status": new_status}})

    if new_status == "Completed":
        request_doc = db.blood_requests.find_one({"_id": match.get('request_id')})
        donor_user = db.users.find_one({"_id": match.get('donor_user_id')})

        history_entry = {
            "match_id": ObjectId(match_id),
            "donor_id": match.get('donor_user_id'),
            "receiver_id": current_user['_id'],
            "blood_group": match.get('blood_group'),
            "district": match.get('district'),
            "hospital": request_doc.get('hospital') if request_doc else None,
            "status": "Completed",
            "date": datetime.utcnow(),
            "donor_name": donor_user.get('full_name') if donor_user else "Unknown",
            "receiver_name": current_user.get('full_name')
        }
        db.donation_history.insert_one(history_entry)
        log_event("DONATION_COMPLETED", str(current_user['_id']), f"Completed donation match {match_id}")

    return jsonify({"success": True, "message": f"Status updated to {new_status}"}), 200


# ========== NEW: BLOOD SEARCH (Core New Feature) ==========

@receiver_bp.route('/search-donors', methods=['GET'])
@auth_required
@roles_allowed('Receiver')
def search_donors(current_user):
    """
    Search available donors by blood group and district.
    Queries donors where:
    - blood_groups array contains the selected group (or blood_group string matches)
    - district matches (if provided)
    - is_available = true
    - supports compatibility search if 'include_compatible' is true
    """
    db = get_db()

    blood_group = request.args.get('blood_group', '').strip().upper()
    district = request.args.get('district', '').strip()
    include_compatible = request.args.get('include_compatible', 'false').lower() == 'true'

    if not blood_group:
        return jsonify({"success": False, "message": "blood_group is required"}), 400

    if blood_group not in BLOOD_GROUPS:
        return jsonify({"success": False, "message": "Invalid blood group"}), 400

    # Determine blood groups to filter by
    target_groups = [blood_group]
    if include_compatible:
        target_groups = get_compatible_donors(blood_group)

    # Base query: visible and available
    donor_query = {
        "is_available": True
    }

    # Add district filter if provided
    if district and district in KERALA_DISTRICTS:
        donor_query["district"] = {"$regex": f"^{district}$", "$options": "i"}

    # Add blood group filter (compatibility or exact)
    donor_query["$or"] = [
        {"blood_groups": {"$in": target_groups}},  # New array format
        {"blood_group": {"$in": target_groups}}    # Old string format
    ]

    donors_cursor = list(db.donors.find(donor_query))

    results = []
    for donor_doc in donors_cursor:
        # Get user details
        user = db.users.find_one({"_id": donor_doc.get('user_id')})
        if not user:
            continue

        # Determine blood groups to display
        blood_groups_display = []
        if donor_doc.get('blood_groups') and isinstance(donor_doc['blood_groups'], list):
            blood_groups_display = donor_doc['blood_groups']
        elif donor_doc.get('blood_group'):
            blood_groups_display = [donor_doc['blood_group']]

        # Find which blood group matched the search
        matched_bg = None
        for bg in blood_groups_display:
            if bg in target_groups:
                matched_bg = bg
                break

        results.append({
            "donor_id": str(user['_id']),
            "name": user.get('full_name', 'Unknown'),
            "phone": user.get('phone', 'N/A'),
            "blood_groups": blood_groups_display,
            "matched_blood_group": matched_bg or blood_group,
            "district": donor_doc.get('district') or user.get('district', ''),
            "place": donor_doc.get('place') or user.get('place', ''),
            "is_available": donor_doc.get('is_available', True),
            "additional_members": donor_doc.get('additional_members', []),
        })

    return jsonify({"success": True, "data": results, "count": len(results)}), 200


# ========== NEW: SELECT DONOR (Creates blood_search_log) ==========

@receiver_bp.route('/select-donor', methods=['POST'])
@auth_required
@roles_allowed('Receiver')
def select_donor(current_user):
    """
    When receiver clicks 'Select Donor':
    - Creates entry in blood_search_logs
    - Status = pending
    - Prevents duplicate selection of same donor for same blood group
    """
    db = get_db()
    data = request.get_json() or {}

    donor_id_str = data.get('donor_id')
    blood_group = data.get('blood_group', '').strip().upper()
    district = data.get('district', '').strip()

    if not donor_id_str or not blood_group:
        return jsonify({"success": False, "message": "donor_id and blood_group are required"}), 400

    try:
        donor_user_id = ObjectId(donor_id_str)
    except Exception:
        return jsonify({"success": False, "message": "Invalid donor_id"}), 400

    # Verify donor exists and is available
    donor_doc = db.donors.find_one({"user_id": donor_user_id, "is_available": True})
    if not donor_doc:
        return jsonify({"success": False, "message": "Donor not found or not available"}), 404

    # Prevent duplicate: same receiver, same donor, same blood group, status not completed
    existing = db.blood_search_logs.find_one({
        "receiver_id": current_user['_id'],
        "selected_donor_id": donor_user_id,
        "searched_blood_group": blood_group,
        "status": {"$in": ["pending", "accepted"]}
    })

    if existing:
        return jsonify({"success": False, "message": "You have already selected this donor for this blood group. Please wait for their response."}), 409

    # Lookup receiver info to store in log for quick donor-side display
    receiver_user = db.users.find_one({"_id": current_user['_id']})

    # Create blood_search_log entry
    log_entry = {
        "receiver_id": current_user['_id'],
        "receiver_name": receiver_user.get('full_name', 'Unknown') if receiver_user else 'Unknown',
        "receiver_phone": receiver_user.get('phone', 'N/A') if receiver_user else 'N/A',
        "searched_blood_group": blood_group,
        "district": district or 'Kerala',
        "selected_donor_id": donor_user_id,
        "status": "pending",
        "urgency": "Normal",
        "source": "receiver",
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }

    result = db.blood_search_logs.insert_one(log_entry)

    log_event("DONOR_SELECTED", str(current_user['_id']),
              f"Receiver selected donor {donor_id_str} for {blood_group} in {district}")

    return jsonify({
        "success": True,
        "message": "Donor selected! They will be notified and can accept your request.",
        "log_id": str(result.inserted_id)
    }), 201


# ========== NEW: RECEIVER BLOOD HISTORY (from blood_search_logs) ==========

@receiver_bp.route('/blood-history', methods=['GET'])
@auth_required
@roles_allowed('Receiver')
def get_blood_history(current_user):
    """
    Fetch all blood search log entries for this receiver.
    Shows donor name, receiver name, blood group, district, date, status.
    Sorted by latest first.
    """
    db = get_db()

    logs = list(db.blood_search_logs.find(
        {"receiver_id": current_user['_id']}
    ).sort("created_at", -1))

    history = []
    for log in logs:
        donor_user = db.users.find_one({"_id": log.get('selected_donor_id')})
        receiver_user = db.users.find_one({"_id": current_user['_id']})

        history.append({
            "_id": str(log['_id']),
            "donor_name": donor_user.get('full_name', 'Unknown') if donor_user else 'Unknown',
            "donor_phone": donor_user.get('phone', 'N/A') if donor_user else 'N/A',
            "receiver_name": receiver_user.get('full_name', 'Unknown') if receiver_user else 'Unknown',
            "blood_group": log.get('searched_blood_group', ''),
            "district": log.get('district', ''),
            "status": log.get('status', 'pending'),
            "created_at": log['created_at'].isoformat() if log.get('created_at') else None,
            "updated_at": log['updated_at'].isoformat() if log.get('updated_at') else None,
        })

    return jsonify({"success": True, "data": history}), 200


# ========== NEW: RECEIVER SEARCH LOG STATUS TRACKING ==========

@receiver_bp.route('/search-log-status', methods=['GET'])
@auth_required
@roles_allowed('Receiver')
def get_search_log_status(current_user):
    """
    Get live status of all active blood search log entries for this receiver.
    Used for polling/auto-refresh on receiver side.
    """
    db = get_db()

    logs = list(db.blood_search_logs.find({
        "receiver_id": current_user['_id'],
        "status": {"$in": ["pending", "accepted"]}
    }).sort("created_at", -1))

    active_logs = []
    for log in logs:
        donor_user = db.users.find_one({"_id": log.get('selected_donor_id')})
        active_logs.append({
            "_id": str(log['_id']),
            "donor_name": donor_user.get('full_name', 'Unknown') if donor_user else 'Unknown',
            "donor_phone": donor_user.get('phone', 'N/A') if donor_user else 'N/A',
            "blood_group": log.get('searched_blood_group', ''),
            "district": log.get('district', ''),
            "status": log.get('status', 'pending'),
            "created_at": log['created_at'].isoformat() if log.get('created_at') else None,
            "updated_at": log['updated_at'].isoformat() if log.get('updated_at') else None,
        })

    return jsonify({"success": True, "data": active_logs}), 200


# ========== NEW: ORGAN SEARCH ==========

@receiver_bp.route('/search-organ-donors', methods=['GET'])
@auth_required
@roles_allowed('Receiver')
def search_organ_donors(current_user):
    """
    Search for organ donors from donation_history where type='Organ'.
    Filter by organ_type, blood_group (for compatibility), district.
    Results sorted by blood type match then district.
    """
    db = get_db()

    organ_type = request.args.get('organ_type', '').strip()
    blood_group = request.args.get('blood_group', '').strip().upper()
    district = request.args.get('district', '').strip()

    if not organ_type:
        return jsonify({"success": False, "message": "organ_type is required"}), 400

    # Query donation_history for organ donors
    query = {
        "type": {"$in": ["Organ", "organ"]},
        "status": {"$in": ["pending", "accepted"]},
        "consent": {"$in": [True, "true"]}
    }

    if district:
        query["district"] = {"$regex": f"^{district}$", "$options": "i"}

    organ_donors = list(db.donation_history.find(query).sort("created_at", -1))

    results = []
    seen_users = set()

    for donor_entry in organ_donors:
        user_id = donor_entry.get('user_id')
        if not user_id or str(user_id) in seen_users:
            continue

        # Check if already selected with pending/accepted status
        existing_selection = db.organ_search_logs.find_one({
            "receiver_id": current_user['_id'],
            "selected_donor_id": user_id,
            "status": {"$in": ["pending", "accepted"]}
        })

        user = db.users.find_one({"_id": user_id})
        if not user:
            continue

        donor_doc = db.donors.find_one({"user_id": user_id})

        donor_bg = donor_entry.get('blood_group') or (donor_doc.get('blood_group') if donor_doc else '')

        # Check blood compatibility if blood_group provided
        is_compatible = False
        if blood_group and donor_bg:
            compatible_donors = get_compatible_donors(blood_group)
            is_compatible = donor_bg in compatible_donors or donor_bg == blood_group

        seen_users.add(str(user_id))
        results.append({
            "donor_id": str(user['_id']),
            "name": donor_entry.get('full_name') or user.get('full_name', 'Unknown'),
            "phone": donor_entry.get('phone') or user.get('phone', 'N/A'),
            "blood_group": donor_bg,
            "organ_type": organ_type,
            "district": donor_entry.get('district') or user.get('district', ''),
            "place": donor_entry.get('place') or user.get('place', ''),
            "age": donor_entry.get('age', 0),
            "is_compatible": is_compatible,
            "is_already_selected": bool(existing_selection),
            "profile_photo": user.get('profile_photo_path') or user.get('profile_pic'),
            "created_at": donor_entry['created_at'].isoformat() if donor_entry.get('created_at') else None
        })

    # Sort: compatible match first, then by district
    results.sort(key=lambda x: (0 if x['is_compatible'] else 1, x.get('district', '')))

    return jsonify({"success": True, "data": results, "count": len(results)}), 200


# ========== NEW: SELECT ORGAN DONOR ==========

@receiver_bp.route('/select-organ-donor', methods=['POST'])
@auth_required
@roles_allowed('Receiver')
def select_organ_donor(current_user):
    """Create an organ_search_log entry when receiver selects an organ donor."""
    db = get_db()
    data = request.get_json() or {}

    donor_id_str = data.get('donor_id')
    organ_type = data.get('organ_type', '').strip()
    blood_group = data.get('blood_group', '').strip().upper()
    district = data.get('district', '').strip()

    if not donor_id_str or not organ_type:
        return jsonify({"success": False, "message": "donor_id and organ_type are required"}), 400

    try:
        donor_user_id = ObjectId(donor_id_str)
    except Exception:
        return jsonify({"success": False, "message": "Invalid donor_id"}), 400

    # Check for duplicate active selection
    existing = db.organ_search_logs.find_one({
        "receiver_id": current_user['_id'],
        "selected_donor_id": donor_user_id,
        "organ_type": organ_type,
        "status": {"$in": ["pending", "accepted"]}
    })

    if existing:
        return jsonify({"success": False, "message": "You already have an active selection for this donor."}), 409

    log_entry = {
        "receiver_id": current_user['_id'],
        "selected_donor_id": donor_user_id,
        "organ_type": organ_type,
        "blood_group": blood_group,
        "district": district,
        "status": "pending",
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }

    result = db.organ_search_logs.insert_one(log_entry)
    log_event("ORGAN_DONOR_SELECTED", str(current_user['_id']),
              f"Selected organ donor {donor_id_str} for {organ_type}")

    return jsonify({
        "success": True,
        "message": "Organ donor selected! They will be notified.",
        "log_id": str(result.inserted_id)
    }), 201


# ========== NEW: SELECTED DONORS STATUS (blood + organ for sidebar badge) ==========

@receiver_bp.route('/selected-donors', methods=['GET'])
@auth_required
@roles_allowed('Receiver')
def get_selected_donors(current_user):
    """
    Returns all active (pending/accepted) blood and organ donor selections
    for display in the Selected Donors sidebar section.
    """
    db = get_db()

    # Blood search logs
    blood_logs = list(db.blood_search_logs.find({
        "receiver_id": current_user['_id'],
        "status": {"$in": ["pending", "accepted"]}
    }).sort("created_at", -1))

    # Organ search logs
    organ_logs = list(db.organ_search_logs.find({
        "receiver_id": current_user['_id'],
        "status": {"$in": ["pending", "accepted"]}
    }).sort("created_at", -1))

    results = []

    for log in blood_logs:
        donor_user = db.users.find_one({"_id": log.get('selected_donor_id')})
        results.append({
            "_id": str(log['_id']),
            "type": "blood",
            "donor_id": str(log.get('selected_donor_id', '')),
            "donor_name": donor_user.get('full_name', 'Unknown') if donor_user else 'Unknown',
            "donor_phone": donor_user.get('phone', 'N/A') if donor_user else 'N/A',
            "blood_group": log.get('searched_blood_group', ''),
            "district": log.get('district', ''),
            "status": log.get('status', 'pending'),
            "created_at": log['created_at'].isoformat() if log.get('created_at') else None
        })

    for log in organ_logs:
        donor_user = db.users.find_one({"_id": log.get('selected_donor_id')})
        results.append({
            "_id": str(log['_id']),
            "type": "organ",
            "donor_id": str(log.get('selected_donor_id', '')),
            "donor_name": donor_user.get('full_name', 'Unknown') if donor_user else 'Unknown',
            "donor_phone": donor_user.get('phone', 'N/A') if donor_user else 'N/A',
            "organ_type": log.get('organ_type', ''),
            "blood_group": log.get('blood_group', ''),
            "district": log.get('district', ''),
            "status": log.get('status', 'pending'),
            "created_at": log['created_at'].isoformat() if log.get('created_at') else None
        })

    results.sort(key=lambda x: x.get('created_at') or '', reverse=True)

    return jsonify({"success": True, "data": results, "count": len(results)}), 200
