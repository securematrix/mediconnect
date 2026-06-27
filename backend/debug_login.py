from flask import Flask
from database import get_db
import jwt
from datetime import datetime, timedelta
from config import Config
from bson import ObjectId
from utils.logger import log_event

app = Flask(__name__)
app.config.from_object(Config)

def simulate_login(email, password):
    with app.app_context():
        print(f"\n--- Simulating login for {email} ---")
        try:
            print("Step 1: Database Lookup")
            db = get_db()
            user = db.users.find_one({"email": email})
            if not user:
                print("❌ User not found")
                return

            print("Step 2: Password Verification")
            if user['password'] != password:
                print("❌ Password mismatch")
                return

            print("Step 3: Status Check")
            user_status = user.get('status', 'active')
            if user_status in ['pending', 'blocked']:
                print(f"❌ Status: {user_status}")
                return

            print("Step 4: JWT Generation")
            token = jwt.encode({
                "user_id": str(user['_id']),
                "role": user['role'],
                "exp": datetime.utcnow() + timedelta(seconds=Config.JWT_ACCESS_TOKEN_EXPIRES)
            }, Config.JWT_SECRET_KEY, algorithm="HS256")
            
            # Check if token is string or bytes (important for jsonify)
            print(f"Token type: {type(token)}")

            print("Step 5: Last Login Update")
            db.users.update_one({"_id": user['_id']}, {"$set": {"last_login": datetime.utcnow()}})

            print("Step 6: Logging Event")
            log_event("USER_LOGIN", str(user['_id']), f"User logged in: {user['email']}")

            print("Step 7: Preparing Response Data")
            user_data = {
                "id": str(user['_id']),
                "email": user['email'],
                "role": user['role'],
                "full_name": user['full_name'],
                "status": user.get('status', 'active'),
                "district": user.get('district'),
                "profile_photo": user.get('profile_photo_path')
            }
            
            print(f"✅ Simulation successful!")
            print(f"Redirect would be: /{user['role'].lower()}#dashboard")
            
        except Exception as e:
            print(f"🔴 ERROR CAUGHT: {type(e).__name__}: {str(e)}")
            import traceback
            traceback.print_exc()

if __name__ == "__main__":
    simulate_login("donorjohn@gmail.com", "Donorjohn@123")
