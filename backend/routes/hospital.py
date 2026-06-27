from flask import Blueprint, request, jsonify, current_app
from database import get_db
from middleware.auth import auth_required
from middleware.roles import roles_allowed
from bson import ObjectId
from utils.logger import log_event
from datetime import datetime, timedelta
import os
from werkzeug.utils import secure_filename

hospital_bp = Blueprint('hospital', __name__)

@hospital_bp.route('/emergencies', methods=['GET'])
@auth_required
@roles_allowed('Hospital')
def get_nearby_emergencies(current_user):
    db = get_db()
    now = datetime.utcnow()
    
    # Escalation Logic:
    # 1. Move SOS alerts from 'ambulance' to 'hospital' if > 60s since trigger (or 30s since stage change)
    db.emergencies.update_many(
        {
            "type": "SOS_ALERT",
            "status": "pending",
            "stage": "ambulance",
            "last_update": {"$lt": now - timedelta(seconds=30)}
        },
        {
            "$set": {"stage": "hospital", "last_update": now}
        }
    )
    
    # 2. Move SOS alerts from 'hospital' to 'family' if > 90s since trigger (or 30s since stage change)
    db.emergencies.update_many(
        {
            "type": "SOS_ALERT",
            "status": "pending",
            "stage": "hospital",
            "last_update": {"$lt": now - timedelta(seconds=30)}
        },
        {
            "$set": {"stage": "family", "last_update": now}
        }
    )

    # Base query for standard emergencies
    query = {
        "district": current_user.get('district'),
        "volunteer_id": {"$exists": True}, # Hospital usually steps in after volunteer/ambulance verification
        "status": "pending"
    }
    
    # Or SOS alerts in hospital stage
    emergencies = list(db.emergencies.find({
        "$or": [
            query,
            {
                "type": "SOS_ALERT",
                "status": "pending",
                "stage": "hospital",
                "district": current_user.get('district')
            }
        ]
    }).sort("created_at", -1))

    for e in emergencies:
        e['_id'] = str(e['_id'])
        e['user_id'] = str(e['user_id'])
    
    return jsonify({"success": True, "data": emergencies}), 200

@hospital_bp.route('/emergencies/<id>/accept', methods=['POST'])
@auth_required
@roles_allowed('Hospital')
def accept_emergency(current_user, id):
    db = get_db()
    result = db.emergencies.update_one(
        {"_id": ObjectId(id), "status": "pending"},
        {"$set": {
            "status": "accepted_by_hospital",
            "hospital_id": current_user['_id'],
            "accepted_at": datetime.utcnow()
        }}
    )
    
    if result.modified_count == 0:
        return jsonify({"success": False, "message": "Emergency no longer available"}), 400

    log_event("EMERGENCY_ACCEPTED", str(current_user['_id']), f"Hospital accepted emergency case: {id}")
    return jsonify({"success": True, "message": "Emergency accepted! Prepare for patient arrival."}), 200

@hospital_bp.route('/ambulance/request', methods=['POST'])
@auth_required
@roles_allowed('Hospital')
def request_ambulance(current_user):
    db = get_db()
    data = request.get_json()
    if not data.get('emergency_id') or not data.get('pickup_location'):
        return jsonify({"success": False, "message": "Missing fields"}), 400

    new_request = {
        "hospital_id": current_user['_id'],
        "emergency_id": ObjectId(data['emergency_id']),
        "pickup_location": data['pickup_location'],
        "status": "pending",
        "district": current_user.get('district'),
        "created_at": datetime.utcnow()
    }
    
    result = db.ambulance_requests.insert_one(new_request)
    return jsonify({"success": True, "message": "Ambulance request dispatched!", "data": {"id": str(result.inserted_id)}}), 201

@hospital_bp.route('/ambulances/nearby', methods=['GET'])
@auth_required
@roles_allowed('Hospital')
def get_nearby_ambulances(current_user):
    db = get_db()
    ambulances = list(db.ambulances.find({
        "district": current_user.get('district'),
        "availability": "Available",
        "is_approved": True
    }))
    for a in ambulances:
        a['_id'] = str(a['_id'])
        a['user_id'] = str(a['user_id'])
    return jsonify({"success": True, "data": ambulances}), 200

# --- Combined Blood Bank & Inventory Module ---

@hospital_bp.route('/inventory/blood', methods=['GET'])
@auth_required
@roles_allowed('Hospital', 'Blood Bank')
def get_blood_inventory(current_user):

    db = get_db()
    # Blood bank can access this too if we allow both roles or consolidated logic
    inventory = list(db.blood_inventory.find({"location_id": current_user['_id']}).sort("expiry_date", 1))
    
    now = datetime.utcnow()
    for item in inventory:
        # Calculate expiry alert level
        days_to_expiry = (item.get('expiry_date', now) - now).days
        
        for key, value in list(item.items()):
            if isinstance(value, ObjectId):
                item[key] = str(value)
            elif hasattr(value, 'isoformat'):
                item[key] = value.isoformat()
        if days_to_expiry <= 3: item['alert_level'] = 'critical'
        elif days_to_expiry <= 5: item['alert_level'] = 'warning'
        elif days_to_expiry <= 7: item['alert_level'] = 'info'
        else: item['alert_level'] = 'safe'
        
        if days_to_expiry < 0:
            item['status'] = 'Expired'
            db.blood_inventory.update_one({"_id": ObjectId(item['_id'])}, {"$set": {"status": "Expired"}})
        elif days_to_expiry <= 3 and item['status'] == 'Available':
            # Notify donors about near-expiry stock that needs matching
            notify_donors_of_stock(item['blood_group'], item.get('district'), "NEAR_EXPIRY")


    return jsonify({"success": True, "data": inventory}), 200

@hospital_bp.route('/inventory/blood/add', methods=['POST'])
@auth_required
@roles_allowed('Hospital', 'Blood Bank')
def add_blood_stock(current_user):

    db = get_db()
    data = request.get_json()
    
    new_stock = {
        "blood_group": data['blood_group'],
        "quantity": int(data['quantity']),
        "collection_date": datetime.fromisoformat(data['collection_date']),
        "expiry_date": datetime.fromisoformat(data['expiry_date']),
        "location_id": current_user['_id'],
        "location_name": current_user.get('full_name') or current_user.get('hospital_name'),
        "district": current_user.get('district'),
        "status": "Available",
        "created_at": datetime.utcnow()
    }
    
    result = db.blood_inventory.insert_one(new_stock)
    
    # Auto-match logic trigger (Simplified for this project)
    check_blood_matching(str(result.inserted_id))
    
    log_event("BLOOD_STOCK_ADDED", str(current_user['_id']), f"Added {data['quantity']} units of {data['blood_group']}")
    
    # Notify donors if stock is low or if it's a specific type
    notify_donors_of_stock(data['blood_group'], current_user.get('district'))
    
    return jsonify({"success": True, "message": "Stock added successfully"}), 201

@hospital_bp.route('/inventory/blood/<id>', methods=['DELETE'])
@auth_required
@roles_allowed('Hospital', 'Blood Bank')
def delete_blood_stock(current_user, id):
    db = get_db()
    result = db.blood_inventory.delete_one({"_id": ObjectId(id), "location_id": current_user['_id']})
    if result.deleted_count == 0:
        return jsonify({"success": False, "message": "Stock not found"}), 404
        
    log_event("BLOOD_STOCK_DELETED", str(current_user['_id']), f"Deleted blood stock entry: {id}")
    return jsonify({"success": True, "message": "Blood stock entry deleted successfully"}), 200

@hospital_bp.route('/inventory/blood/reduce', methods=['POST'])
@auth_required
@roles_allowed('Hospital', 'Blood Bank')
def reduce_blood_stock(current_user):
    db = get_db()
    data = request.get_json()
    blood_group = data.get('blood_group')
    quantity_to_reduce = int(data.get('quantity', 0))
    
    if not blood_group or quantity_to_reduce <= 0:
        return jsonify({"success": False, "message": "Invalid blood group or quantity"}), 400
        
    # Find active available stock for this blood group, sort by expiry_date ascending (closest to expire first)
    stocks = list(db.blood_inventory.find({
        "location_id": current_user['_id'],
        "blood_group": blood_group,
        "status": "Available"
    }).sort("expiry_date", 1))
    
    total_available = sum(s.get('quantity', 0) for s in stocks)
    if total_available < quantity_to_reduce:
        return jsonify({"success": False, "message": f"Not enough {blood_group} stock. Only {total_available} units available."}), 400
        
    remaining_to_reduce = quantity_to_reduce
    
    for stock in stocks:
        if remaining_to_reduce <= 0:
            break
            
        current_qty = stock.get('quantity', 0)
        
        if current_qty <= remaining_to_reduce:
            # Delete this stock entry or set quantity to 0
            db.blood_inventory.delete_one({"_id": stock['_id']})
            remaining_to_reduce -= current_qty
        else:
            # Reduce quantity
            db.blood_inventory.update_one(
                {"_id": stock['_id']},
                {"$inc": {"quantity": -remaining_to_reduce}}
            )
            remaining_to_reduce = 0
            
    log_event("BLOOD_STOCK_REDUCED", str(current_user['_id']), f"Manually reduced {quantity_to_reduce} units of {blood_group}")
    return jsonify({"success": True, "message": f"Successfully reduced {quantity_to_reduce} units of {blood_group}"}), 200

def notify_donors_of_stock(blood_group, district, alert_type="LOW_STOCK"):
    """Notify donors in the same district with the matching blood group"""
    db = get_db()
    
    # Check if we already notified recently (last 24h)
    recent = db.notifications.find_one({
        "type": "STOCK_ALERT",
        "message": {"$regex": blood_group},
        "created_at": {"$gt": datetime.utcnow() - timedelta(days=1)}
    })
    if recent: return

    donors = list(db.donors.find({
        "blood_group": blood_group,
        "district": district
    }))
    
    msg = f"Urgent: Blood stock for {blood_group} is low in your district ({district}). Please consider donating!"
    if alert_type == "NEAR_EXPIRY":
        msg = f"Alert: {blood_group} blood units are nearing expiry in {district}. Additional donations may be needed soon to maintain supply."

    for donor in donors:
        notification = {
            "user_id": donor['user_id'],
            "type": "STOCK_ALERT",
            "message": msg,
            "is_read": False,
            "created_at": datetime.utcnow()
        }
        db.notifications.insert_one(notification)



@hospital_bp.route('/equipment', methods=['GET'])
@auth_required
def get_equipment(current_user):
    db = get_db()
    # Get own equipment and nearby available equipment
    own = list(db.medical_equipment.find({"hospital_id": current_user['_id']}))
    others = list(db.medical_equipment.find({
        "hospital_id": {"$ne": current_user['_id']},
        "district": current_user.get('district'),
        "status": "Available"
    }))
    
    for item in own + others:
        item['_id'] = str(item['_id'])
        item['hospital_id'] = str(item['hospital_id'])
        
    return jsonify({"success": True, "data": {"own": own, "others": others}}), 200

@hospital_bp.route('/equipment/add', methods=['POST'])
@auth_required
def add_equipment(current_user):
    db = get_db()
    data = request.get_json()
    
    new_equip = {
        "type": data['type'], # Oxygen cylinders, Ventilators, etc
        "hospital_id": current_user['_id'],
        "hospital_name": current_user.get('full_name') or current_user.get('hospital_name'),
        "district": current_user.get('district'),
        "quantity": int(data['quantity']),
        "status": "Available",
        "created_at": datetime.utcnow()
    }
    
    db.medical_equipment.insert_one(new_equip)
    return jsonify({"success": True, "message": "Equipment listed successfully"}), 201

@hospital_bp.route('/resource-sharing/request', methods=['POST'])
@auth_required
def request_resource(current_user):
    db = get_db()
    data = request.get_json()
    
    request_entry = {
        "requester_id": current_user['_id'],
        "requester_name": current_user.get('full_name'),
        "provider_id": ObjectId(data['provider_id']),
        "resource_id": ObjectId(data['resource_id']),
        "resource_type": data['resource_type'],
        "quantity": int(data['quantity']),
        "status": "Pending",
        "start_date": datetime.utcnow(),
        "expected_return": datetime.fromisoformat(data['return_date']),
        "created_at": datetime.utcnow()
    }
    
    db.resource_sharing.insert_one(request_entry)
    log_event("RESOURCE_REQUESTED", str(current_user['_id']), f"Requested {data['resource_type']} from {data['provider_id']}")
    return jsonify({"success": True, "message": "Request sent to hospital"}), 201

@hospital_bp.route('/resource-sharing/my-requests', methods=['GET'])
@auth_required
def get_resource_requests(current_user):
    db = get_db()
    # Requests I made and requests I received
    made = list(db.resource_sharing.find({"requester_id": current_user['_id']}))
    received = list(db.resource_sharing.find({"provider_id": current_user['_id']}))
    
    for r in made + received:
        r['_id'] = str(r['_id'])
        r['requester_id'] = str(r['requester_id'])
        r['provider_id'] = str(r['provider_id'])
        r['resource_id'] = str(r['resource_id'])
        
    return jsonify({"success": True, "data": {"made": made, "received": received}}), 200

@hospital_bp.route('/resource-sharing/<request_id>/action', methods=['POST'])
@auth_required
def handle_resource_action(current_user, request_id):
    db = get_db()
    data = request.get_json()
    action = data['action'] # 'Approve', 'Reject', 'Return'
    
    req = db.resource_sharing.find_one({"_id": ObjectId(request_id)})
    if not req: return jsonify({"success": False, "message": "Request not found"}), 404
    
    if action == 'Approve':
        db.resource_sharing.update_one({"_id": ObjectId(request_id)}, {"$set": {"status": "Active"}})
        # Update equipment availability? Simplified for now - assume qty management
        db.medical_equipment.update_one({"_id": req['resource_id']}, {"$inc": {"quantity": -req['quantity']}})
    elif action == 'Reject':
        db.resource_sharing.update_one({"_id": ObjectId(request_id)}, {"$set": {"status": "Rejected"}})
    elif action == 'Return':
        db.resource_sharing.update_one({"_id": ObjectId(request_id)}, {"$set": {"status": "Returned", "actual_return": datetime.utcnow()}})
        db.medical_equipment.update_one({"_id": req['resource_id']}, {"$inc": {"quantity": req['quantity']}})

    log_event("RESOURCE_ACTION", str(current_user['_id']), f"{action} for request {request_id}")
    return jsonify({"success": True, "message": f"Request {action}d"}), 200


@hospital_bp.route('/profile', methods=['GET', 'PUT'])
@auth_required
@roles_allowed('Hospital')
def manage_hospital_profile(current_user):
    db = get_db()
    if request.method == 'GET':
        hospital = db.hospitals.find_one({"user_id": current_user['_id']})
        user = db.users.find_one({"_id": current_user['_id']})

        profile_data = {
            "name": user.get('full_name'),
            "email": user.get('email'),
            "phone": user.get('phone'),
            "address": user.get('address'),
            "district": user.get('district'),
            "place": user.get('place'),
            "profile_pic": (user.get('profile_photo_path') or '').replace('\\', '/'),
            "id_proof_path": (user.get('id_proof_path') or '').replace('\\', '/'),
            "registration_certificate_path": (hospital.get('registration_certificate_path') or '').replace('\\', '/') if hospital else '',
            "hospital_name": hospital.get('hospital_name') if hospital else None,
            "registration_number": hospital.get('registration_number') if hospital else None,
            "hospital_type": hospital.get('hospital_type') if hospital else None,
            "is_approved": hospital.get('is_approved', False) if hospital else False
        }
        return jsonify({"success": True, "data": profile_data}), 200

    # Handle PUT request
    data = request.get_json() or {}
    
    # Update User Collection
    user_updates = {"updated_at": datetime.utcnow()}
    if 'name' in data: user_updates["full_name"] = data['name']
    if 'phone' in data: user_updates["phone"] = data['phone']
    if 'address' in data: user_updates["address"] = data['address']
    if 'district' in data: user_updates["district"] = data['district']
    if 'place' in data: user_updates["place"] = data['place']

    db.users.update_one({"_id": current_user['_id']}, {"$set": user_updates})

    # Update Hospital Collection
    hospital_updates = {"updated_at": datetime.utcnow()}
    if 'name' in data: hospital_updates["full_name"] = data['name']
    if 'phone' in data: hospital_updates["phone"] = data['phone']
    if 'district' in data: hospital_updates["district"] = data['district']
    if 'place' in data: hospital_updates["place"] = data['place']
    if 'hospital_name' in data: hospital_updates["hospital_name"] = data['hospital_name']

    db.hospitals.update_one(
        {"user_id": current_user['_id']},
        {"$set": hospital_updates},
        upsert=True
    )

    return jsonify({"success": True, "message": "Profile updated successfully!"}), 200

@hospital_bp.route('/update-profile-picture', methods=['PUT'])
@auth_required
@roles_allowed('Hospital')
def update_profile_pic(current_user):
    db = get_db()
    if 'profile_pic' not in request.files:
        return jsonify({"success": False, "message": "No file uploaded"}), 400
    
    file = request.files['profile_pic']
    filename = secure_filename(f"profile_{current_user['_id']}_{file.filename}")
    upload_dir = os.path.join(current_app.root_path, 'uploads', 'profile_photos')
    if not os.path.exists(upload_dir):
        os.makedirs(upload_dir)
        
    file_path = os.path.join(upload_dir, filename)
    file.save(file_path)
    relative_path = f"uploads/profile_photos/{filename}"
    
    db.users.update_one({"_id": current_user['_id']}, {"$set": {"profile_photo_path": relative_path}})
    db.hospitals.update_one({"user_id": current_user['_id']}, {"$set": {"profile_photo_path": relative_path}})
    
    return jsonify({"success": True, "message": "Profile picture updated!", "path": relative_path}), 200

@hospital_bp.route('/update-id-proof', methods=['PUT'])
@auth_required
@roles_allowed('Hospital')
def update_id_proof(current_user):
    db = get_db()
    if 'id_proof' not in request.files:
        return jsonify({"success": False, "message": "No file uploaded"}), 400
    
    file = request.files['id_proof']
    filename = secure_filename(f"id_{current_user['_id']}_{file.filename}")
    upload_dir = os.path.join(current_app.root_path, 'uploads', 'id_proofs')
    if not os.path.exists(upload_dir):
        os.makedirs(upload_dir)
        
    file_path = os.path.join(upload_dir, filename)
    file.save(file_path)
    relative_path = f"uploads/id_proofs/{filename}"
    
    db.users.update_one({"_id": current_user['_id']}, {"$set": {"id_proof_path": relative_path}})
    
    return jsonify({"success": True, "message": "ID proof updated!", "path": relative_path}), 200

@hospital_bp.route('/update-reg-cert', methods=['PUT'])
@auth_required
@roles_allowed('Hospital')
def update_reg_cert(current_user):
    db = get_db()
    if 'reg_cert' not in request.files:
        return jsonify({"success": False, "message": "No file uploaded"}), 400
    
    file = request.files['reg_cert']
    filename = secure_filename(f"cert_{current_user['_id']}_{file.filename}")
    upload_dir = os.path.join(current_app.root_path, 'uploads', 'reg_certs')
    if not os.path.exists(upload_dir):
        os.makedirs(upload_dir)
        
    file_path = os.path.join(upload_dir, filename)
    file.save(file_path)
    relative_path = f"uploads/reg_certs/{filename}"
    
    db.hospitals.update_one({"user_id": current_user['_id']}, {"$set": {"registration_certificate_path": relative_path}})
    
    return jsonify({"success": True, "message": "Registration certificate updated!", "path": relative_path}), 200

# --- Helper Logic ---

def check_blood_matching(stock_id):
    """Tiered matching logic: Emergency -> District -> Hospital"""
    db = get_db()
    stock = db.blood_inventory.find_one({"_id": ObjectId(stock_id)})
    if not stock or stock.get('status') != 'Available': 
        return

    # Check for expired before matching
    if stock['expiry_date'] < datetime.utcnow():
        db.blood_inventory.update_one({"_id": stock['_id']}, {"$set": {"status": "Expired"}})
        return

    # 1. Emergency matching (SOS or High Priority)
    match = db.blood_requests.find_one({
        "blood_group": stock['blood_group'],
        "status": "pending",
        "priority": {"$gte": 2} # Threshold for emergency
    }, sort=[("created_at", 1)])

    if match:
        db.blood_inventory.update_one({"_id": stock['_id']}, {"$set": {"status": "Reserved", "request_id": match['_id']}})
        db.blood_requests.update_one({"_id": match['_id']}, {"$set": {"status": "Allocated", "inventory_id": stock['_id']}})
        log_event("AUTO_MATCH_CRITICAL", "System", f"Auto-allocated {stock['blood_group']} for emergency request {match['_id']}")
        return

    # 2. District matching
    match = db.blood_requests.find_one({
        "blood_group": stock['blood_group'],
        "status": "pending",
        "district": stock['district']
    }, sort=[("created_at", 1)])

    if match:
        db.blood_inventory.update_one({"_id": stock['_id']}, {"$set": {"status": "Reserved", "request_id": match['_id']}})
        db.blood_requests.update_one({"_id": match['_id']}, {"$set": {"status": "Allocated", "inventory_id": stock['_id']}})
        log_event("AUTO_MATCH_DISTRICT", "System", f"Auto-allocated {stock['blood_group']} for district request {match['_id']}")


@hospital_bp.route('/inventory/history', methods=['GET'])
@auth_required
@roles_allowed('Hospital', 'Blood Bank')
def get_inventory_history(current_user):

    db = get_db()
    # Combine logs for blood and equipment
    logs = list(db.logs.find({
        "$or": [
            {"user_id": str(current_user['_id'])},
            {"message": {"$regex": str(current_user['_id'])}}
        ],
        "event_type": {"$in": ["BLOOD_STOCK_ADDED", "RESOURCE_REQUESTED", "RESOURCE_ACTION"]}
    }).sort("timestamp", -1))
    
    history = []
    for l in logs:
        history.append({
            "action": l.get('event_type'),
            "details": l.get('message'),
            "timestamp": l.get('timestamp').isoformat() if l.get('timestamp') else None
        })
    return jsonify({"success": True, "data": history}), 200

@hospital_bp.route('/notifications', methods=['GET'])
@auth_required
@roles_allowed('Hospital', 'Blood Bank')
def get_hosp_notifications(current_user):

    db = get_db()
    notifs = list(db.notifications.find({"user_id": current_user['_id']}).sort("created_at", -1))
    for n in notifs:
        n['_id'] = str(n['_id'])
        n['user_id'] = str(n['user_id'])
    return jsonify({"success": True, "data": notifs}), 200

@hospital_bp.route('/network/users', methods=['GET'])
@auth_required
@roles_allowed('Hospital', 'Blood Bank')
def get_network_users(current_user):
    db = get_db()
    donors = list(db.users.find({"role": "Donor"}, {"password": 0, "password_hash": 0}))
    receivers = list(db.users.find({"role": "Receiver"}, {"password": 0, "password_hash": 0}))
    
    for u in donors:
        u['_id'] = str(u['_id'])
    for u in receivers:
        u['_id'] = str(u['_id'])
        
    return jsonify({
        "success": True, 
        "data": {
            "donors": donors,
            "receivers": receivers
        }
    }), 200

# --- Organ Bank ---

@hospital_bp.route('/inventory/organs', methods=['GET'])
@auth_required
@roles_allowed('Hospital')
def get_hosp_organs(current_user):
    db = get_db()
    organs = list(db.organ_donations.find({"hospital_id": current_user['_id']}).sort("created_at", -1))
    for o in organs:
        o['_id'] = str(o['_id'])
        if 'hospital_id' in o: o['hospital_id'] = str(o['hospital_id'])
    return jsonify({"success": True, "data": organs}), 200

@hospital_bp.route('/inventory/organs/add', methods=['POST'])
@auth_required
@roles_allowed('Hospital')
def add_hosp_organ(current_user):
    from flask import request
    db = get_db()
    
    # We will receive form data as multipart because of the idProof file
    # For now (as in donor) we can adapt it.
    import json
    
    organs_str = request.form.get('organs', '[]')
    organs_list = json.loads(organs_str) if isinstance(organs_str, str) else organs_str
    
    new_organ = {
        "hospital_id": current_user['_id'],
        "hospital_name": current_user.get('full_name') or current_user.get('hospital_name'),
        "fullName": request.form.get('fullName'),
        "phone": request.form.get('phone'),
        "address": request.form.get('address'),
        "district": request.form.get('district'),
        "place": request.form.get('place'),
        "bloodGroup": request.form.get('bloodGroup'),
        "age": request.form.get('age'),
        "weight": request.form.get('weight'),
        "organs": organs_list,
        "status": "Available",
        "created_at": datetime.utcnow()
    }
    
    # Optional image path
    if 'idProof' in request.files:
        pass # Here we would save it if we had the code, but keeping it simple for the DB record
        
    db.organ_donations.insert_one(new_organ)
    log_event("ORGAN_ADDED", str(current_user['_id']), f"Hospital added organ donation for {new_organ['fullName']}")
    return jsonify({"success": True, "message": "Organ added successfully"}), 201

@hospital_bp.route('/inventory/organs/<id>', methods=['DELETE'])
@auth_required
@roles_allowed('Hospital')
def delete_hosp_organ(current_user, id):
    db = get_db()
    
    result = db.organ_donations.delete_one({"_id": ObjectId(id), "hospital_id": current_user['_id']})
    if result.deleted_count == 0:
        return jsonify({"success": False, "message": "Organ not found or unable to delete"}), 404
        
    log_event("ORGAN_DELETED", str(current_user['_id']), f"Hospital deleted organ {id}")
    return jsonify({"success": True, "message": "Organ deleted successfully"}), 200


# --- Organ Search (public to authenticated donors/receivers) ---

@hospital_bp.route('/inventory/organs/search', methods=['GET'])
@auth_required
def search_organs(current_user):
    """Any authenticated user can search available organs."""
    db = get_db()
    blood_group = request.args.get('blood_group', '').strip()
    organ_type = request.args.get('organ_type', '').strip()
    district = request.args.get('district', '').strip()

    query = {"status": "Available"}
    if blood_group:
        query["bloodGroup"] = blood_group
    if organ_type:
        query["organs"] = {"$in": [organ_type]}
    if district:
        query["district"] = district

    organs = list(db.organ_donations.find(query).sort("created_at", -1))
    for o in organs:
        o['_id'] = str(o['_id'])
        hosp_id = o.get('hospital_id')
        # Fetch hospital phone/contact
        if hosp_id:
            o['hospital_id'] = str(hosp_id)
            hospital = db.users.find_one({"_id": hosp_id})
            if hospital:
                o['hospital_phone'] = hospital.get('phone', '')
                o['hospital_email'] = hospital.get('email', '')
    return jsonify({"success": True, "data": organs}), 200


@hospital_bp.route('/inventory/organs/request', methods=['POST'])
@auth_required
def request_organ(current_user):
    """Authenticated user sends a request for a specific organ entry."""
    db = get_db()
    data = request.get_json()
    organ_id = data.get('organ_id')
    if not organ_id:
        return jsonify({"success": False, "message": "organ_id is required"}), 400

    try:
        organ = db.organ_donations.find_one({"_id": ObjectId(organ_id)})
    except Exception:
        return jsonify({"success": False, "message": "Invalid organ ID"}), 400

    if not organ:
        return jsonify({"success": False, "message": "Organ not found"}), 404

    # Check if already requested
    existing = db.organ_requests.find_one({
        "organ_id": ObjectId(organ_id),
        "requester_id": current_user['_id']
    })
    if existing:
        return jsonify({"success": False, "message": "You have already requested this organ"}), 409

    new_request = {
        "organ_id": ObjectId(organ_id),
        "hospital_id": organ['hospital_id'],
        "requester_id": current_user['_id'],
        "requester_name": current_user.get('full_name') or current_user.get('name', ''),
        "requester_phone": current_user.get('phone', ''),
        "requester_email": current_user.get('email', ''),
        "requester_blood_group": current_user.get('blood_group', ''),
        "requester_district": current_user.get('district', ''),
        "requester_address": current_user.get('address', ''),
        "requester_id_proof": current_user.get('id_proof_path', ''),
        "organs_requested": organ.get('organs', []),
        "organ_donor_name": organ.get('fullName', ''),
        "organ_blood_group": organ.get('bloodGroup', ''),
        "status": "Pending",
        "created_at": datetime.utcnow()
    }
    db.organ_requests.insert_one(new_request)
    log_event("ORGAN_REQUEST_SENT", str(current_user['_id']),
              f"User {current_user.get('full_name')} requested organ from {organ.get('fullName')}")
    return jsonify({"success": True, "message": "Request sent to the hospital successfully!"}), 201


@hospital_bp.route('/my-organ-requests', methods=['GET'])
@auth_required
def get_my_organ_requests(current_user):
    """Requester sees all their own organ requests with full details including hospital info."""
    db = get_db()
    my_requests = list(db.organ_requests.find(
        {"requester_id": current_user['_id']}
    ).sort("created_at", -1))

    enriched = []
    for r in my_requests:
        r['_id'] = str(r['_id'])
        r['organ_id'] = str(r.get('organ_id', ''))
        hosp_id = r.get('hospital_id')
        r['hospital_id'] = str(hosp_id) if hosp_id else ''
        r['requester_id'] = str(r.get('requester_id', ''))

        # Enrich with hospital contact details
        if hosp_id:
            hospital = db.users.find_one({"_id": hosp_id})
            if hospital:
                r['hospital_name_full'] = hospital.get('full_name') or hospital.get('hospital_name', '')
                r['hospital_phone'] = hospital.get('phone', '')
                r['hospital_email'] = hospital.get('email', '')
                r['hospital_district'] = hospital.get('district', '')
                r['hospital_address'] = hospital.get('address', '')

        # Also enrich with organ info
        organ_id_obj = r.get('organ_id')
        if organ_id_obj:
            try:
                organ = db.organ_donations.find_one({"_id": ObjectId(organ_id_obj)})
                if organ:
                    r['organ_donor_name'] = organ.get('fullName', '')
                    r['organ_blood_group'] = organ.get('bloodGroup', '')
                    r['organs_requested'] = organ.get('organs', [])
                    r['organ_district'] = organ.get('district', '')
                    r['organ_place'] = organ.get('place', '')
                    r['organ_age'] = organ.get('age', '')
                    r['organ_weight'] = organ.get('weight', '')
                    r['organ_emergency_contact'] = organ.get('emergencyContactName', '')
                    r['organ_emergency_phone'] = organ.get('emergencyContactPhone', '')
            except Exception:
                pass

        # If completed, fetch from organ_history for completed_at
        if r.get('status') == 'Completed':
            try:
                hist = db.organ_history.find_one({"organ_request_id": ObjectId(r['_id'])})
                if hist:
                    r['completed_at'] = hist.get('completed_at')
            except Exception:
                pass

        enriched.append(r)

    return jsonify({"success": True, "data": enriched}), 200


@hospital_bp.route('/organ-requests', methods=['GET'])
@auth_required
@roles_allowed('Hospital')
def get_organ_requests(current_user):
    """Hospital sees all incoming organ requests for their bank."""
    db = get_db()
    requests_list = list(db.organ_requests.find(
        {"hospital_id": current_user['_id']}
    ).sort("created_at", -1))
    for r in requests_list:
        r['_id'] = str(r['_id'])
        r['organ_id'] = str(r.get('organ_id', ''))
        r['hospital_id'] = str(r.get('hospital_id', ''))
        r['requester_id'] = str(r.get('requester_id', ''))
    return jsonify({"success": True, "data": requests_list}), 200


@hospital_bp.route('/organ-requests/<req_id>/status', methods=['PUT'])
@auth_required
@roles_allowed('Hospital')
def update_organ_request_status(current_user, req_id):
    """Hospital can update request status (Accepted/Rejected)."""
    db = get_db()
    data = request.get_json()
    new_status = data.get('status')
    if new_status not in ('Accepted', 'Rejected'):
        return jsonify({"success": False, "message": "Invalid status"}), 400
    result = db.organ_requests.update_one(
        {"_id": ObjectId(req_id), "hospital_id": current_user['_id']},
        {"$set": {"status": new_status}}
    )
    if result.matched_count == 0:
        return jsonify({"success": False, "message": "Request not found"}), 404
    return jsonify({"success": True, "message": f"Request {new_status}"}), 200
@hospital_bp.route('/organ-requests/<req_id>', methods=['DELETE'])
@auth_required
@roles_allowed('Hospital')
def delete_organ_request(current_user, req_id):
    db = get_db()
    
    result = db.organ_requests.delete_one({"_id": ObjectId(req_id), "hospital_id": current_user['_id']})
    if result.deleted_count == 0:
        return jsonify({"success": False, "message": "Request not found"}), 404
        
    log_event("ORGAN_REQUEST_DELETED", str(current_user['_id']), f"Deleted organ request: {req_id}")
    return jsonify({"success": True, "message": "Request removed from record"}), 200
@hospital_bp.route('/organ-requests/<req_id>/complete', methods=['PUT'])
@auth_required
@roles_allowed('Hospital')
def complete_organ_donation(current_user, req_id):
    """Mark an accepted organ request as Completed and save to organ_history."""
    db = get_db()

    req = db.organ_requests.find_one(
        {"_id": ObjectId(req_id), "hospital_id": current_user['_id']}
    )
    if not req:
        return jsonify({"success": False, "message": "Request not found"}), 404
    if req.get('status') != 'Accepted':
        return jsonify({"success": False, "message": "Only Accepted requests can be completed"}), 400

    now = datetime.utcnow()

    # Build history record with all details
    history_record = {
        "hospital_id": current_user['_id'],
        "hospital_name": current_user.get('full_name') or current_user.get('hospital_name', ''),
        "organ_request_id": req['_id'],
        "organ_id": req.get('organ_id'),
        # Organ info
        "organs_donated": req.get('organs_requested', []),
        "organ_donor_name": req.get('organ_donor_name', ''),
        "organ_blood_group": req.get('organ_blood_group', ''),
        # Requester / recipient info
        "recipient_id": req.get('requester_id'),
        "recipient_name": req.get('requester_name', ''),
        "recipient_phone": req.get('requester_phone', ''),
        "recipient_email": req.get('requester_email', ''),
        "recipient_blood_group": req.get('requester_blood_group', ''),
        "recipient_district": req.get('requester_district', ''),
        "recipient_address": req.get('requester_address', ''),
        "recipient_id_proof": req.get('requester_id_proof', ''),
        # Timeline
        "requested_at": req.get('created_at'),
        "completed_at": now,
    }

    db.organ_history.insert_one(history_record)

    # Mark the request as Completed
    db.organ_requests.update_one(
        {"_id": ObjectId(req_id)},
        {"$set": {"status": "Completed", "completed_at": now}}
    )

    log_event("ORGAN_DONATION_COMPLETED", str(current_user['_id']),
              f"Organ donation completed for {req.get('requester_name')}")
    return jsonify({"success": True, "message": "Donation marked as Completed and saved to history!"}), 200


@hospital_bp.route('/organ-history', methods=['GET'])
@auth_required
@roles_allowed('Hospital')
def get_organ_history(current_user):
    """Hospital fetches all completed organ donation records."""
    db = get_db()
    history = list(db.organ_history.find(
        {"hospital_id": current_user['_id']}
    ).sort("completed_at", -1))
    for h in history:
        h['_id'] = str(h['_id'])
        if 'hospital_id' in h: h['hospital_id'] = str(h['hospital_id'])
        if 'organ_request_id' in h: h['organ_request_id'] = str(h['organ_request_id'])
        if 'organ_id' in h and h['organ_id']: h['organ_id'] = str(h['organ_id'])
        if 'recipient_id' in h and h['recipient_id']: h['recipient_id'] = str(h['recipient_id'])
    return jsonify({"success": True, "data": history}), 200

# --- Blood Requests Module ---
@hospital_bp.route('/blood-requests', methods=['GET'])
@auth_required
@roles_allowed('Hospital')
def get_hosp_blood_requests(current_user):
    db = get_db()
    
    current_district = current_user.get('district', '')
    query = {"type": {"$in": ["blood_request", "blood"]}}
    if current_district:
        # Case insensitive match for district
        query["district"] = {"$regex": f"^{current_district}$", "$options": "i"}
        
    requests_list = list(db.blood_requests.find(query).sort("created_at", -1))
    
    enriched = []
    for req in requests_list:
        # Fetch actual requester (user) details
        user_id = req.get('user_id')
        requester = db.users.find_one({"_id": user_id}) if user_id else None
        
        req_data = {
            "_id": str(req['_id']),
            "user_id": str(user_id) if user_id else None,
            "patient_name": req.get('patient_name') or req.get('patientName'),
            "requester_name": requester.get('full_name') if requester else (req.get('patient_name') or req.get('patientName')),
            "phone": req.get('phone') or (requester.get('phone') if requester else '-'),
            "blood_group": req.get('blood_group'),
            "units": req.get('units'),
            "urgency": req.get('urgency'),
            "district": req.get('district'),
            "place": req.get('place') or (requester.get('place') if requester else '-'),
            "address": req.get('address') or (requester.get('address') if requester else '-'),
            "status": req.get('status'),
            "created_at": req.get('created_at').isoformat() if isinstance(req.get('created_at'), datetime) else req.get('created_at')
        }
        enriched.append(req_data)

    return jsonify({"success": True, "data": enriched}), 200

@hospital_bp.route('/blood-requests/<req_id>/status', methods=['PUT'])
@auth_required
@roles_allowed('Hospital')
def update_blood_req_status(current_user, req_id):
    db = get_db()
    data = request.get_json()
    new_status = data.get('status')
    if new_status not in ('Accepted', 'Rejected'):
        return jsonify({"success": False, "message": "Invalid status"}), 400
        
    result = db.blood_requests.update_one(
        {"_id": ObjectId(req_id)},
        {"$set": {
            "status": new_status,
            "hospital_id": current_user['_id'],
            "hospital_name": current_user.get('full_name') or current_user.get('hospital_name', ''),
            "hospital_phone": current_user.get('phone', ''),
            "hospital_address": current_user.get('address', '')
        }}
    )
    if result.matched_count == 0:
        return jsonify({"success": False, "message": "Request not found"}), 404
    return jsonify({"success": True, "message": f"Request {new_status}"}), 200

@hospital_bp.route('/blood-requests/<req_id>/complete', methods=['PUT'])
@auth_required
@roles_allowed('Hospital')
def complete_blood_req(current_user, req_id):
    db = get_db()
    req = db.blood_requests.find_one({"_id": ObjectId(req_id)})
    if not req: return jsonify({"success": False, "message": "Request not found"}), 404
    if req.get('status') != 'Accepted':
        return jsonify({"success": False, "message": "Only Accepted requests can be completed"}), 400
    
    now = datetime.utcnow()
    
    history_record = {
        "hospital_id": current_user['_id'],
        "hospital_name": current_user.get('full_name') or current_user.get('hospital_name'),
        "hospital_phone": current_user.get('phone', ''),
        "blood_request_id": req['_id'],
        "requester_id": req.get('user_id'),
        "requester_name": req.get('requester_name'),
        "requester_phone": req.get('phone'),
        "blood_group": req.get('blood_group'),
        "district": req.get('district'),
        "requested_at": req.get('created_at'),
        "completed_at": now
    }
    db.blood_history.insert_one(history_record)
    
    db.blood_requests.update_one(
        {"_id": ObjectId(req_id)},
        {"$set": {"status": "Completed", "completed_at": now}}
    )
    return jsonify({"success": True, "message": "Blood request marked as Completed!"}), 200

@hospital_bp.route('/blood-requests/<id>', methods=['DELETE'])
@auth_required
@roles_allowed('Hospital')
def delete_blood_request(current_user, id):
    db = get_db()
    
    request_entry = db.blood_requests.find_one({"_id": ObjectId(id)})
    if not request_entry:
        return jsonify({"success": False, "message": "Request not found"}), 404
    
    # If the request was 'Allocated', we should free up the inventory
    if request_entry.get('status') == 'Allocated' and request_entry.get('inventory_id'):
        db.blood_inventory.update_one(
            {"_id": ObjectId(request_entry['inventory_id'])},
            {"$set": {"status": "Available"}, "$unset": {"request_id": ""}}
        )

    db.blood_requests.delete_one({"_id": ObjectId(id)})
    
    log_event("BLOOD_REQUEST_DELETED", str(current_user['_id']), f"Deleted blood request: {id}")
    return jsonify({"success": True, "message": "Request removed from active list"}), 200

@hospital_bp.route('/blood-history', methods=['GET'])
@auth_required
@roles_allowed('Hospital')
def get_hosp_blood_history(current_user):
    db = get_db()
    hist = list(db.blood_history.find({"hospital_id": current_user['_id']}).sort("completed_at", -1))
    for h in hist:
        h['_id'] = str(h['_id'])
        h['hospital_id'] = str(h.get('hospital_id', ''))
        h['requester_id'] = str(h.get('requester_id', ''))
        h['blood_request_id'] = str(h.get('blood_request_id', ''))
    return jsonify({"success": True, "data": hist}), 200

# --- Camp Management ---

@hospital_bp.route('/camps/add', methods=['POST'])
@auth_required
@roles_allowed('Hospital')
def add_camp(current_user):
    db = get_db()
    data = request.get_json()
    
    if not data.get('start_date') or not data.get('end_date'):
        return jsonify({"success": False, "message": "Start and end dates are required"}), 400

    new_camp = {
        "hospital_id": current_user['_id'],
        "hospital_name": current_user.get('full_name') or current_user.get('hospital_name'),
        "hospital_email": current_user.get('email'),
        "hospital_phone": current_user.get('phone'),
        "hospital_address": current_user.get('address'),
        "hospital_place": current_user.get('place'),
        "hospital_district": current_user.get('district'),
        "start_date": data['start_date'],
        "end_date": data['end_date'],
        "created_at": datetime.utcnow()
    }
    
    result = db.camps.insert_one(new_camp)
    log_event("CAMP_ADDED", str(current_user['_id']), f"Hospital added blood donation camp: {result.inserted_id}")
    return jsonify({"success": True, "message": "Camp scheduled successfully", "data": {"id": str(result.inserted_id)}}), 201

@hospital_bp.route('/camps/my', methods=['GET'])
@auth_required
@roles_allowed('Hospital')
def get_my_camps(current_user):
    db = get_db()
    camps = list(db.camps.find({"hospital_id": current_user['_id']}).sort("start_date", 1))
    for c in camps:
        c['_id'] = str(c['_id'])
        c['hospital_id'] = str(c['hospital_id'])
    return jsonify({"success": True, "data": camps}), 200

@hospital_bp.route('/camps/<id>', methods=['DELETE'])
@auth_required
@roles_allowed('Hospital')
def delete_camp(current_user, id):
    db = get_db()
    result = db.camps.delete_one({"_id": ObjectId(id), "hospital_id": current_user['_id']})
    if result.deleted_count == 0:
        return jsonify({"success": False, "message": "Camp not found"}), 404
        
    log_event("CAMP_DELETED", str(current_user['_id']), f"Deleted camp entry: {id}")
    return jsonify({"success": True, "message": "Camp deleted successfully"}), 200

@hospital_bp.route('/camps/nearby', methods=['GET'])
@auth_required
def get_nearby_camps(current_user):
    db = get_db()
    district = request.args.get('district')
    
    query = {}
    if district and district.lower() != 'all':
        query["hospital_district"] = district
    
    # Filter by active camps (end_date >= today)
    today = datetime.utcnow().strftime('%Y-%m-%d')
    query["end_date"] = {"$gte": today}
    
    camps = list(db.camps.find(query).sort("start_date", 1))
    
    # Check if each camp is already saved by the user
    saved_ids = [str(s['camp_id']) for s in db.saved_camps.find({"user_id": current_user['_id']})]
    
    for c in camps:
        c['_id'] = str(c['_id'])
        c['hospital_id'] = str(c['hospital_id'])
        c['is_saved'] = c['_id'] in saved_ids
        
    return jsonify({"success": True, "data": camps}), 200

@hospital_bp.route('/camps/<id>/save', methods=['POST'])
@auth_required
def save_camp(current_user, id):
    db = get_db()
    
    # Verify camp exists
    camp = db.camps.find_one({"_id": ObjectId(id)})
    if not camp:
        return jsonify({"success": False, "message": "Camp not found"}), 404
        
    # Check if already saved
    existing = db.saved_camps.find_one({
        "user_id": current_user['_id'],
        "camp_id": ObjectId(id)
    })
    
    if existing:
        return jsonify({"success": False, "message": "Camp already saved"}), 400
        
    db.saved_camps.insert_one({
        "user_id": current_user['_id'],
        "camp_id": ObjectId(id),
        "saved_at": datetime.utcnow()
    })
    
    return jsonify({"success": True, "message": "Camp saved successfully"}), 201

@hospital_bp.route('/camps/<id>/unsave', methods=['DELETE'])
@auth_required
def unsave_camp(current_user, id):
    db = get_db()
    
    result = db.saved_camps.delete_one({
        "user_id": current_user['_id'],
        "camp_id": ObjectId(id)
    })
    
    if result.deleted_count == 0:
        return jsonify({"success": False, "message": "Saved camp not found"}), 404
        
    return jsonify({"success": True, "message": "Camp removed from saved list"}), 200


@hospital_bp.route('/camps/saved', methods=['GET'])
@auth_required
def get_saved_camps(current_user):
    db = get_db()
    
    saved_entries = list(db.saved_camps.find({"user_id": current_user['_id']}).sort("saved_at", -1))
    camp_ids = [s['camp_id'] for s in saved_entries]
    
    camps = list(db.camps.find({"_id": {"$in": camp_ids}}))
    
    # Create a lookup for saved_at
    saved_map = {str(s['camp_id']): s['saved_at'] for s in saved_entries}
    
    for c in camps:
        c['_id'] = str(c['_id'])
        c['hospital_id'] = str(c['hospital_id'])
        c['saved_at'] = saved_map.get(c['_id']).isoformat() if saved_map.get(c['_id']) else None
        c['is_saved'] = True
        
    # Sort by saved_at
    camps.sort(key=lambda x: x['saved_at'] or '', reverse=True)
    
    return jsonify({"success": True, "data": camps}), 200

