from flask import Blueprint, request, jsonify, current_app
from database import get_db
import os
import jwt
import json
from datetime import datetime, timedelta
from config import Config
from utils.logger import log_event
from werkzeug.utils import secure_filename
from bson import ObjectId
from middleware.auth import auth_required

auth_bp = Blueprint('auth', __name__)

def save_file(file, folder, filename):
    if not file:
        return None
    
    ext = file.filename.rsplit('.', 1)[1].lower()
    if ext not in ['jpg', 'jpeg', 'png', 'pdf']: # Added PDF for ID proof as per some reqs, but prompt said images only. Prompt 3 said images only. I will stick to images.
        return None
    
    if ext not in ['jpg', 'jpeg', 'png']:
        return None

    upload_path = os.path.join(current_app.root_path, 'uploads', folder)
    if not os.path.exists(upload_path):
        os.makedirs(upload_path)
    
    ext = file.filename.rsplit('.', 1)[1].lower()
    final_filename = f"{filename}.{ext}"
    file_path = os.path.join(upload_path, final_filename)
    file.save(file_path)
    # Store relative path for database
    return f"uploads/{folder}/{final_filename}"

@auth_bp.route('/signup', methods=['POST'])
def signup():
    print("\n" + "="*60)
    print("🔵 SIGNUP REQUEST RECEIVED")
    print("="*60)
    
    try:
        # Flask request.form for text fields, request.files for uploads
        data = request.form
        files = request.files
        
        print(f"📝 Form Data Keys: {list(data.keys())}")
        print(f"📎 Files Uploaded: {list(files.keys())}")
        print(f"📧 Email: {data.get('email')}")
        print(f"👤 Role: {data.get('role')}")
        print(f"📍 District: {data.get('district')}")

        # 1. Validation
        print("\n🔍 Step 1: Validating required fields...")
        required_fields = ['full_name', 'email', 'phone', 'password', 'role', 'address', 'district', 'place']
        for field in required_fields:
            if not data.get(field):
                print(f"❌ Missing field: {field}")
                return jsonify({"success": False, "message": f"Missing field: {field}"}), 400
        print("✅ All required fields present")

        print("\n🔍 Step 2: Checking file uploads...")
        if 'profile_picture' not in files or 'government_id' not in files:
            print(f"❌ Missing files. Profile: {'profile_picture' in files}, ID: {'government_id' in files}")
            return jsonify({"success": False, "message": "Profile picture and ID proof are mandatory"}), 400
        print("✅ Both files present")

        print("\n🔍 Step 3: Checking database uniqueness...")
        db = get_db()
        
        # Check uniqueness
        existing_email = db.users.find_one({"email": data['email']})
        if existing_email:
            print(f"❌ Email already exists: {data['email']}")
            return jsonify({"success": False, "message": "Email already registered"}), 409
        
        existing_phone = db.users.find_one({"phone": data['phone']})
        if existing_phone:
            print(f"❌ Phone already exists: {data['phone']}")
            return jsonify({"success": False, "message": "Phone number already registered"}), 409
        print("✅ Email and phone are unique")

        # 2. Insert into Users collection
        print("\n🔍 Step 4: Creating user entry...")
        user_entry = {
            "full_name": data['full_name'],
            "email": data['email'],
            "phone": data['phone'],
            "password": data['password'], # RAW password as per requirement
            "role": data['role'],
            "address": data['address'],
            "district": data['district'],
            "place": data['place'],
            "status": "pending" if data['role'] in ['Ambulance', 'Hospital', 'Volunteer', 'Blood Bank'] else "active",
            "created_at": datetime.utcnow()
        }
        
        user_id = db.users.insert_one(user_entry).inserted_id
        user_id_str = str(user_id)
        print(f"✅ User created with ID: {user_id_str}")

        # 3. Handle File Uploads
        print("\n🔍 Step 5: Uploading files...")
        profile_path = save_file(files['profile_picture'], 'profile_photos', f"{user_id_str}_profile")
        print(f"✅ Profile photo saved: {profile_path}")
        
        id_path = save_file(files['government_id'], 'id_proofs', f"{user_id_str}_id")
        print(f"✅ ID proof saved: {id_path}")

        # New: Hospital Registration Certificate
        reg_cert_path = None
        if 'hospital_reg_cert' in files:
            reg_cert_path = save_file(files['hospital_reg_cert'], 'id_proofs', f"{user_id_str}_reg_cert")
            print(f"✅ Hospital Reg Cert saved: {reg_cert_path}")

        # Update user with file paths
        db.users.update_one({"_id": user_id}, {"$set": {
            "profile_photo_path": profile_path,
            "id_proof_path": id_path
        }})
        print("✅ User updated with base file paths")

        # 4. Role-specific collection logic
        print(f"\n🔍 Step 6: Creating {data['role']} profile...")
        role = data['role']
        profile_data = {
            "user_id": user_id,
            "full_name": data['full_name'],
            "email": data['email'],
            "phone": data['phone'],
            "district": data['district'],
            "place": data['place'],
            "profile_photo_path": profile_path,
            "created_at": datetime.utcnow()
        }

        if role == 'Donor':
            profile_data.update({
                "blood_group": data.get('blood_group'),
                "donation_types": json.loads(data.get('donation_types', '[]')),
                "availability_status": data.get('availability_status') == 'true',
                "medical_conditions": data.get('medical_conditions', '')
            })
            db.donors.insert_one(profile_data)
            print("✅ Donor profile created")
        
        elif role == 'Receiver':
            profile_data.update({
                "patient_name": data.get('patient_name'),
                "blood_group": data.get('blood_group'),
                "emergency_level": data.get('emergency_level', 'Low'),
                "relation": data.get('relation', 'Self')
            })
            db.receivers.insert_one(profile_data)
            print("✅ Receiver profile created")

        elif role == 'Volunteer':
            profile_data.update({
                "skills": json.loads(data.get('volunteer_skills', '[]')),
                "availability_time": data.get('availability_time', ''),
                "night_duty": data.get('night_duty', 'No'),
                "is_approved": False
            })
            db.volunteers.insert_one(profile_data)
            print("✅ Volunteer profile created")

        elif role == 'Elderly':
            profile_data.update({
                "age": int(data.get('age', 0)),
                "emergency_contact_name": data.get('emergency_contact_name'),
                "emergency_contact_number": data.get('emergency_contact_number'),
                "chronic_conditions": data.get('chronic_conditions', '')
            })
            db.elderly.insert_one(profile_data)
            print("✅ Elderly profile created")

        elif role == 'Ambulance':
            profile_data.update({
                "ambulance_number": data.get('ambulance_number'),
                "driver_name": data.get('driver_name'),
                "service_type": data.get('ambulance_service_type', 'Basic'),
                "is_available": data.get('ambulance_availability') == 'true',
                "is_approved": False
            })
            db.ambulances.insert_one(profile_data)
            print("✅ Ambulance profile created")

        elif role == 'Hospital':
            profile_data.update({
                "hospital_name": data.get('hospital_name'),
                "registration_number": data.get('registration_number'),
                "hospital_type": data.get('hospital_type', 'Private'),
                "designation": data.get('designation'),
                "hospital_contact": data.get('hospital_contact'),
                "hospital_website": data.get('hospital_website'),
                "registration_certificate_path": reg_cert_path,
                "is_approved": False
            })
            db.hospitals.insert_one(profile_data)
            print("✅ Hospital profile created")

        elif role == 'Blood Bank':
            profile_data.update({
                "bank_name": data.get('bank_name'),
                "registration_id": data.get('registration_id'),
                "is_approved": False
            })
            db.blood_banks.insert_one(profile_data)
            print("✅ Blood Bank profile created")

        log_event("USER_SIGNUP", user_id_str, f"New {role} registered: {data['email']}")

        print("\n" + "="*60)
        print("🟢 SIGNUP SUCCESSFUL")
        print(f"User ID: {user_id_str}")
        print(f"Email: {data['email']}")
        print(f"Role: {role}")
        print("="*60 + "\n")

        return jsonify({
            "success": True,
            "message": "Account created successfully! Please login.",
            "user_id": user_id_str
        }), 201

    except Exception as e:
        print("\n" + "="*60)
        print("🔴 SIGNUP ERROR")
        print(f"Error Type: {type(e).__name__}")
        print(f"Error Message: {str(e)}")
        import traceback
        print(f"Traceback:\n{traceback.format_exc()}")
        print("="*60 + "\n")
        return jsonify({"success": False, "message": "Server error. Please try again."}), 500

@auth_bp.route('/login', methods=['POST'])
def login():
    print("\n" + "="*60)
    print("🔵 LOGIN REQUEST RECEIVED")
    print("="*60)
    
    try:
        data = request.get_json()
        print(f"📧 Email: {data.get('email') if data else 'NO DATA'}")
        
        if not data or not data.get('email') or not data.get('password'):
            print("❌ Missing credentials")
            return jsonify({"success": False, "message": "Missing credentials"}), 400

        print("\n🔍 Step 1: Looking up user in database...")
        db = get_db()
        user = db.users.find_one({"email": data['email']})

        if not user:
            print(f"❌ User not found: {data['email']}")
            return jsonify({"success": False, "message": "Invalid email or password"}), 401
        
        print(f"✅ User found: {user.get('full_name')} ({user.get('role')})")

        # RAW PASSWORD COMPARISON
        print("\n🔍 Step 2: Verifying password...")
        if user['password'] != data['password']:
            print(f"❌ Password mismatch")
            print(f"   Expected: {user['password']}")
            print(f"   Received: {data['password']}")
            return jsonify({"success": False, "message": "Invalid email or password"}), 401
        print("✅ Password correct")

        # Status Validation
        print("\n🔍 Step 3: Checking account status...")
        user_status = user.get('status', 'active')
        print(f"   Status: {user_status}")
        
        if user_status == 'pending':
            print("❌ Account pending approval")
            return jsonify({"success": False, "message": "Account pending approval. Please wait for administrator verification."}), 403
            
        if user_status == 'blocked':
            print("❌ Account blocked")
            return jsonify({"success": False, "message": "Your account has been blocked by the administrator"}), 403
        print("✅ Account status is active")

        print("\n🔍 Step 4: Generating JWT token...")
        token = jwt.encode({
            "user_id": str(user['_id']),
            "role": user['role'],
            "exp": datetime.utcnow() + timedelta(seconds=Config.JWT_ACCESS_TOKEN_EXPIRES)
        }, Config.JWT_SECRET_KEY, algorithm="HS256")
        print(f"✅ Token generated: {token[:50]}...")

        print("\n🔍 Step 5: Updating last login...")
        db.users.update_one({"_id": user['_id']}, {"$set": {"last_login": datetime.utcnow()}})
        log_event("USER_LOGIN", str(user['_id']), f"User logged in: {user['email']}")
        print("✅ Last login updated")

        user_data = {
            "id": str(user['_id']),
            "email": user['email'],
            "role": user['role'],
            "full_name": user['full_name'],
            "status": user.get('status', 'active'),
            "district": user.get('district'),
            "profile_photo": user.get('profile_photo_path')
        }

        print("\n" + "="*60)
        print("🟢 LOGIN SUCCESSFUL")
        print(f"User: {user['full_name']}")
        print(f"Email: {user['email']}")
        print(f"Role: {user['role']}")
        print(f"District: {user.get('district')}")
        print(f"Redirect to: /{user['role'].lower()}#dashboard")
        print("="*60 + "\n")

        return jsonify({
            "success": True,
            "message": "Login successful",
            "data": {
                "token": token,
                "user": user_data
            }
        }), 200
        
    except Exception as e:
        print("\n" + "="*60)
        print("🔴 LOGIN ERROR")
        print(f"Error Type: {type(e).__name__}")
        print(f"Error Message: {str(e)}")
        import traceback
        print(f"Traceback:\n{traceback.format_exc()}")
        print("="*60 + "\n")
        return jsonify({"success": False, "message": "Server error"}), 500

@auth_bp.route('/change-password', methods=['PUT'])
def change_password():
    try:
        data = request.get_json()
        token = request.headers.get('Authorization')
        
        if not token:
             return jsonify({"success": False, "message": "Unauthorized"}), 401
             
        token = token.split(" ")[1]
        decoded = jwt.decode(token, Config.JWT_SECRET_KEY, algorithms=["HS256"])
        user_id = decoded['user_id']
        
        if not data.get('password'):
            return jsonify({"success": False, "message": "New password is required"}), 400
            
        db = get_db()
        
        db.users.update_one(
            {"_id": ObjectId(user_id)}, 
            {"$set": {"password": data['password'], "updated_at": datetime.utcnow()}}
        )
        
        return jsonify({"success": True, "message": "Password updated successfully"}), 200
        
    except jwt.ExpiredSignatureError:
        return jsonify({"success": False, "message": "Token expired"}), 401
    except jwt.InvalidTokenError:
        return jsonify({"success": False, "message": "Invalid token"}), 401
    except Exception as e:
        print(f"Password update error: {str(e)}")
        return jsonify({"success": False, "message": "Server error"}), 500

@auth_bp.route('/request-blood', methods=['POST'])
@auth_required
def request_blood(current_user):
    db = get_db()
    data = request.get_json()

    request_entry = {
        "user_id": current_user['_id'],
        "requester_name": data.get('name') or current_user.get('full_name'),
        "phone": data.get('phone') or current_user.get('phone'),
        "address": data.get('address'),
        "place": data.get('place'),
        "district": data.get('district') or current_user.get('district'),
        "blood_group": data.get('bloodGroup'),
        "units": data.get('units'),
        "urgency": data.get('urgency'),
        "status": "Pending",
        "created_at": datetime.utcnow(),
        "type": "blood_request"
    }

    db.blood_requests.insert_one(request_entry)
    log_event("USER_BLOOD_REQUEST", str(current_user['_id']), f"User requested blood: {data.get('bloodGroup')}")
    return jsonify({"success": True, "message": "Blood request submitted successfully!"}), 200

@auth_bp.route('/my-blood-requests', methods=['GET'])
@auth_required
def get_my_blood_requests(current_user):
    db = get_db()
    requests = list(db.blood_requests.find({
        "user_id": current_user['_id'],
        "type": "blood_request"
    }).sort("created_at", -1))
    
    for r in requests:
        r['_id'] = str(r['_id'])
        r['user_id'] = str(r.get('user_id', ''))
        hosp_id = r.get('hospital_id')
        if hosp_id:
            r['hospital_id'] = str(hosp_id)
            
    return jsonify({"success": True, "data": requests}), 200

@auth_bp.route('/forgot-password-demo', methods=['POST'])
def forgot_password_demo():
    try:
        data = request.get_json()
        if not data or not data.get('email'):
            return jsonify({"success": False, "message": "Email is required"}), 400
            
        db = get_db()
        user = db.users.find_one({"email": data['email']})
        
        if not user:
            return jsonify({"success": False, "message": "Account with this email not found"}), 404
            
        # For demo purposes, we return the plain text password
        return jsonify({"success": True, "password": user.get('password')}), 200
    except Exception as e:
        print(f"Forgot password demo error: {str(e)}")
        return jsonify({"success": False, "message": "Server error"}), 500

