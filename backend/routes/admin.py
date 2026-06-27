from flask import Blueprint, request, jsonify, Response
from database import get_db
from middleware.auth import auth_required
from middleware.roles import roles_allowed
from bson import ObjectId
from utils.logger import log_event
from datetime import datetime, timedelta
import jwt
from config import Config
import csv
import io

admin_bp = Blueprint('admin', __name__)

# --- Admin Authentication ---

@admin_bp.route('/login', methods=['POST'])
def admin_login():
    data = request.get_json()
    email = data.get('email')
    password = data.get('password')

    if email == 'admin@gmail.com' and password == 'admin@123':
        db = get_db()
        admin = db.users.find_one({"email": email, "role": "Admin"})
        
        if not admin:
            return jsonify({"success": False, "message": "Admin record not found"}), 404

        token = jwt.encode({
            "user_id": str(admin['_id']),
            "role": "Admin",
            "exp": datetime.utcnow() + timedelta(hours=8)
        }, Config.JWT_SECRET_KEY, algorithm="HS256")

        log_event("ADMIN_LOGIN", str(admin['_id']), "Admin logged in successfully")
        
        return jsonify({
            "success": True,
            "message": "Admin login successful",
            "token": token,
            "user": {
                "id": str(admin['_id']),
                "email": admin['email'],
                "role": "Admin",
                "full_name": admin['full_name']
            }
        }), 200
    
    return jsonify({"success": False, "message": "Invalid admin credentials"}), 401

# --- Analytics & Dashboard Stats ---

@admin_bp.route('/stats', methods=['GET'])
@auth_required
@roles_allowed('Admin')
def get_admin_stats(current_user):
    db = get_db()
    
    # Counts
    total_users = db.users.count_documents({})
    active_users = db.users.count_documents({"status": "active"})
    blocked_users = db.users.count_documents({"status": "blocked"})
    
    role_counts = {
        "donors": db.donors.count_documents({}),
        "receivers": db.receivers.count_documents({}),
        "volunteers": db.volunteers.count_documents({}),
        "ambulances": db.ambulances.count_documents({}),
        "hospitals": db.hospitals.count_documents({}),
        "elderly": db.elderly.count_documents({}),
        "blood_banks": db.blood_banks.count_documents({})
    }
    
    available_ambulances = db.ambulances.count_documents({"is_available": True})
    active_hospitals = db.hospitals.count_documents({}) # Assuming all in hospitals collection are active for now
    
    request_stats = {
        "total_emergencies": db.emergency_requests.count_documents({"status": {"$ne": "completed"}}),
        "blood_requests": db.blood_requests.count_documents({"item": "Blood", "status": "pending"}),
        "organ_requests": db.blood_requests.count_documents({"item": "Organ", "status": "pending"})
    }

    # Simplified registration over time (last 7 days)
    now = datetime.utcnow()
    reg_over_time = []
    for i in range(7):
        date = (now - timedelta(days=i)).replace(hour=0, minute=0, second=0, microsecond=0)
        next_date = date + timedelta(days=1)
        count = db.users.count_documents({"created_at": {"$gte": date, "$lt": next_date}})
        reg_over_time.append({"date": date.strftime("%Y-%m-%d"), "count": count})
    
    reg_over_time.reverse()

    return jsonify({
        "success": True,
        "data": {
            "counts": {
                "total": total_users,
                "active": active_users,
                "blocked": blocked_users,
                **role_counts,
                "available_ambulances": available_ambulances,
                "active_hospitals": active_hospitals,
                "open_emergencies": request_stats["total_emergencies"]
            },
            "requests": request_stats,
            "charts": {
                "registration": reg_over_time
            }
        }
    }), 200

# --- User Management ---

@admin_bp.route('/users', methods=['GET'])
@auth_required
@roles_allowed('Admin')
def list_users(current_user):
    db = get_db()
    role = request.args.get('role')
    district = request.args.get('district')
    search = request.args.get('search')
    limit = request.args.get('limit', type=int)
    
    query = {}
    if role:
        query['role'] = role
    if district:
        query['district'] = district
    
    status = request.args.get('status')
    if status:
        query['status'] = status

    if search:
        query['$or'] = [
            {"full_name": {"$regex": search, "$options": "i"}},
            {"email": {"$regex": search, "$options": "i"}},
            {"phone": {"$regex": search, "$options": "i"}}
        ]
    
    cursor = db.users.find(query).sort("created_at", -1)
    if limit:
        cursor = cursor.limit(limit)
        
    try:
        users = list(cursor)
        
        enriched_users = []
        for u in users:
            try:
                u_id = u['_id']
                u_id_str = str(u_id)
                role = u.get('role', 'Unknown')
                
                # Base user data (Flattened for existing UI)
                user_data = {
                    "id": u_id_str,
                    "full_name": u.get('full_name') or u.get('name') or "Unnamed User",
                    "email": u.get('email') or "N/A",
                    "phone": u.get('phone') or "N/A",
                    "address": u.get('address') or "N/A",
                    "district": u.get('district') or "N/A",
                    "place": u.get('place') or "N/A",
                    "role": role,
                    "status": u.get('status', 'active'),
                    "created_at": u.get('created_at').isoformat() if hasattr(u.get('created_at'), 'isoformat') else None,
                    "last_login": u.get('last_login').isoformat() if hasattr(u.get('last_login'), 'isoformat') else None,
                    "profile_photo": u.get('profile_photo_path') or u.get('profile_photo') or u.get('profile_pic'),
                    "id_proof": u.get('id_proof_path') or u.get('id_proof')
                }
                
                # Map role to collection name
                role_col_map = {
                    "Donor": "donors",
                    "Receiver": "receivers",
                    "Volunteer": "volunteers",
                    "Ambulance": "ambulances",
                    "Hospital": "hospitals",
                    "Elderly": "elderly",
                    "Blood Bank": "blood_banks"
                }
                
                role_col = role_col_map.get(role)
                role_data = {}
                
                if role_col:
                    role_profile = db[role_col].find_one({"user_id": u_id})
                    if role_profile:
                        # Extract common role fields
                        role_data['blood_group'] = role_profile.get('blood_group')
                        role_data['availability'] = role_profile.get('is_available') or role_profile.get('availability_status') or role_profile.get('availability')
                        
                        # Role specific identifiers
                        role_data['registration_number'] = (
                            role_profile.get('registration_number') or 
                            role_profile.get('ambulance_number') or 
                            role_profile.get('registration_id') or
                            role_profile.get('hospital_name')
                        )
                        
                        # Merge role profile into flat structure for frontend compatibility
                        for key, val in role_data.items():
                            if val is not None:
                                user_data[key] = val
                        
                        # Sync location data from role profile if missing in main user
                        if user_data["district"] == "N/A" and role_profile.get('district'):
                            user_data["district"] = role_profile.get('district')
                        if user_data["place"] == "N/A" and role_profile.get('place'):
                            user_data["place"] = role_profile.get('place')

                # Nested roleData for future-proofing / requested structure
                user_data['roleData'] = role_data

                # Filter by blood group if requested (from either users or role profile)
                bg_filter = request.args.get('blood_group')
                current_bg = user_data.get('blood_group') or u.get('blood_group')
                if bg_filter and current_bg != bg_filter:
                    continue

                enriched_users.append(user_data)
            except Exception as e:
                print(f"Error enriching user {u.get('email', 'unknown')}: {e}")
                continue

        return jsonify({"success": True, "data": enriched_users}), 200
    except Exception as e:
        print(f"CRITICAL ERROR in list_users: {e}")
        return jsonify({"success": False, "message": str(e)}), 500

@admin_bp.route('/users/<user_id>/status', methods=['PATCH'])
@auth_required
@roles_allowed('Admin')
def toggle_user_status(current_user, user_id):
    db = get_db()
    data = request.get_json()
    new_status = data.get('status') # 'active' or 'blocked'
    
    if new_status not in ['active', 'blocked']:
        return jsonify({"success": False, "message": "Invalid status"}), 400

    # Convert to ObjectId
    try:
        obj_id = ObjectId(user_id)
    except:
        return jsonify({"success": False, "message": "Invalid user ID format"}), 400

    result = db.users.update_one({"_id": obj_id}, {"$set": {"status": new_status}})
    
    if result.matched_count == 0:
        return jsonify({"success": False, "message": "User not found"}), 404

    # Sync approval status for specific roles
    user = db.users.find_one({"_id": obj_id})
    if user:
        role_map = {
            'Ambulance': 'ambulances',
            'Hospital': 'hospitals',
            'Volunteer': 'volunteers',
            'Blood Bank': 'blood_banks'
        }
        collection_name = role_map.get(user['role'])
        if collection_name:
            is_approved = (new_status == 'active')
            # Aggressive update: try both ObjectId and string just in case of data inconsistency
            db[collection_name].update_many(
                {"$or": [{"user_id": obj_id}, {"user_id": user_id}]},
                {"$set": {"is_approved": is_approved}}
            )

    log_event("ADMIN_USER_STATUS_CHANGE", str(current_user['_id']), f"Changed status of {user_id} ({user.get('role') if user else 'Unknown'}) to {new_status}")
    return jsonify({"success": True, "message": f"User status updated to {new_status}"}), 200


@admin_bp.route('/users/<user_id>', methods=['DELETE'])
@auth_required
@roles_allowed('Admin')
def delete_user(current_user, user_id):
    db = get_db()
    u_id = ObjectId(user_id)
    user = db.users.find_one({"_id": u_id})
    
    if not user:
        return jsonify({"success": False, "message": "User not found"}), 404

    # Hard delete from all relevant collections
    role = user.get('role')
    role_collection_name = {
        "Donor": "donors",
        "Receiver": "receivers",
        "Volunteer": "volunteers",
        "Ambulance": "ambulances",
        "Hospital": "hospitals",
        "Elderly": "elderly",
        "Blood Bank": "blood_banks"
    }.get(role)

    if role_collection_name:
        db[role_collection_name].delete_one({"user_id": u_id})
    
    db.users.delete_one({"_id": u_id})
    
    log_event("ADMIN_USER_DELETE", str(current_user['_id']), f"Deleted user: {user_id} ({role})")
    
    return jsonify({"success": True, "message": "User permanently deleted"}), 200

# --- User History & Export ---

@admin_bp.route('/users/<user_id>/history', methods=['GET'])
@auth_required
@roles_allowed('Admin')
def get_user_activity_history(current_user, user_id):
    db = get_db()
    # Aligning with actual log_event schema (user_id, message, event_type)
    logs = list(db.logs.find({"$or": [{"user_id": user_id}, {"message": {"$regex": user_id}}]}).sort("timestamp", -1))
    
    history = []
    for l in logs:
        history.append({
            "action": l.get('event_type'),
            "details": l.get('message'),
            "timestamp": l.get('timestamp').isoformat() if l.get('timestamp') else None
        })
        
    return jsonify({"success": True, "data": history}), 200

@admin_bp.route('/users/<user_id>/history/export', methods=['GET'])
@auth_required
@roles_allowed('Admin')
def export_user_history(current_user, user_id):
    db = get_db()
    logs = list(db.logs.find({"$or": [{"user_id": user_id}, {"message": {"$regex": user_id}}]}).sort("timestamp", -1))
    
    si = io.StringIO()
    cw = csv.writer(si)
    cw.writerow(['Action', 'Details', 'Timestamp'])
    
    for l in logs:
        cw.writerow([
            l.get('event_type'),
            l.get('message'),
            l.get('timestamp').isoformat() if l.get('timestamp') else ''
        ])
    
    output = si.getvalue()
    return Response(
        output,
        mimetype="text/csv",
        headers={"Content-disposition": f"attachment; filename=history_{user_id}.csv"}
    )

# --- Emergency & SOS Monitoring ---

@admin_bp.route('/emergencies/active', methods=['GET'])
@auth_required
@roles_allowed('Admin')
def get_active_emergencies(current_user):
    db = get_db()
    # Fetch all non-completed emergencies
    emergencies = list(db.emergencies.find({"status": {"$ne": "completed"}}).sort("created_at", -1))
    
    for em in emergencies:
        em['_id'] = str(em['_id'])
        em['user_id'] = str(em['user_id'])
        if em.get('volunteer_id'): em['volunteer_id'] = str(em['volunteer_id'])
        if em.get('hospital_id'): em['hospital_id'] = str(em['hospital_id'])
        if em.get('ambulance_id'): em['ambulance_id'] = str(em['ambulance_id'])
        
    return jsonify({"success": True, "data": emergencies}), 200

@admin_bp.route('/emergencies/<emergency_id>/assign', methods=['POST'])
@auth_required
@roles_allowed('Admin')
def assign_emergency_ambulance(current_user, emergency_id):
    db = get_db()
    data = request.get_json()
    ambulance_id = data.get('ambulance_id')
    
    if not ambulance_id:
        return jsonify({"success": False, "message": "Ambulance ID required"}), 400
        
    # Update emergency record
    db.emergencies.update_one(
        {"_id": ObjectId(emergency_id)},
        {"$set": {
            "ambulance_id": ObjectId(ambulance_id),
            "status": "responding",
            "stage": "ambulance",
            "last_update": datetime.utcnow()
        }}
    )
    
    # Also log the admin intervention
    log_event("ADMIN_SOS_OVERRIDE", str(current_user['_id']), f"Admin assigned ambulance {ambulance_id} to emergency {emergency_id}")
    
    return jsonify({"success": True, "message": "Ambulance assigned successfully"}), 200

# --- Admin Account Settings ---

@admin_bp.route('/profile', methods=['GET'])
@auth_required
@roles_allowed('Admin')
def get_admin_profile(current_user):
    return jsonify({
        "success": True, 
        "data": {
            "full_name": current_user.get('full_name'),
            "email": current_user.get('email'),
            "role": "Admin",
            "created_at": current_user.get('created_at').isoformat() if current_user.get('created_at') else None
        }
    }), 200

@admin_bp.route('/change-password', methods=['POST'])
@auth_required
@roles_allowed('Admin')
def change_admin_password(current_user):
    data = request.get_json()
    new_password = data.get('new_password')
    
    if not new_password or len(new_password) < 6:
        return jsonify({"success": False, "message": "Password too weak"}), 400

    db = get_db()
    db.users.update_one({"_id": current_user['_id']}, {"$set": {"password": new_password}})
    
    log_event("ADMIN_PASSWORD_CHANGE", str(current_user['_id']), "Admin changed their own password")
    return jsonify({"success": True, "message": "Password updated successfully"}), 200
@admin_bp.route('/logs', methods=['GET'])
@auth_required
@roles_allowed('Admin')
def list_system_logs(current_user):
    db = get_db()
    logs = list(db.logs.find({}).sort("timestamp", -1).limit(200)) # Top 200 logs
    for l in logs:
        l['_id'] = str(l['_id'])
        if l.get('timestamp'):
            l['timestamp'] = l['timestamp'].isoformat()
    return jsonify({"success": True, "data": logs}), 200

# ========== DONATION MATCHES MONITORING ==========

@admin_bp.route('/donation-matches', methods=['GET'])
@auth_required
@roles_allowed('Admin')
def get_donation_matches(current_user):
    """
    Fetch all donation matches for admin monitoring.
    """
    db = get_db()
    
    status_filter = request.args.get('status')
    user_id_filter = request.args.get('user_id')
    
    query = {}
    if status_filter:
        query['status'] = status_filter
    if user_id_filter:
        try:
            uid = ObjectId(user_id_filter)
            query['$or'] = [
                {'donor_user_id': uid},
                {'receiver_id': uid}
            ]
        except:
            pass
    
    matches = list(db.donation_matches.find(query).sort("created_at", -1).limit(100))
    
    enriched = []
    for m in matches:
        donor = db.users.find_one({"_id": m.get('donor_user_id')})
        receiver = db.users.find_one({"_id": m.get('receiver_id')})
        
        enriched.append({
            "_id": str(m['_id']),
            "donor_name": donor.get('full_name') if donor else "Unknown",
            "receiver_name": receiver.get('full_name') if receiver else "Unknown",
            "blood_group": m.get('blood_group'),
            "district": m.get('district'),
            "status": m.get('status'),
            "created_at": m['created_at'].isoformat() if m.get('created_at') else None,
            "completed_at": m['completed_at'].isoformat() if m.get('completed_at') else None
        })
    
    return jsonify({"success": True, "data": enriched}), 200

