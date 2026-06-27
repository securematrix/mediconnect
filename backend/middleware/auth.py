import jwt
from flask import request, jsonify
from functools import wraps
from config import Config
from database import get_db
from bson import ObjectId

def auth_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = None
        auth_header = request.headers.get('Authorization')
        if auth_header and auth_header.startswith('Bearer '):
            token = auth_header.split(" ")[1]

        if not token:
            print("⚠️ [AUTH] Missing Authorization Header")
            return jsonify({
                "success": False,
                "message": "Token is missing!"
            }), 401

        try:
            data = jwt.decode(token, Config.JWT_SECRET_KEY, algorithms=["HS256"])
            db = get_db()
            current_user = db.users.find_one({"_id": ObjectId(data['user_id'])})
            
            if not current_user:
                print(f"❌ [AUTH] Token valid but User {data.get('user_id')} not found in DB")
                return jsonify({
                    "success": False,
                    "message": "User not found"
                }), 401
            
            user_status = current_user.get('status', 'active')
            if user_status == 'blocked':
                return jsonify({
                    "success": False,
                    "message": "Your account has been blocked by the administrator"
                }), 403
            
            if user_status == 'pending':
                return jsonify({
                    "success": False,
                    "message": "Your account is pending administrator approval"
                }), 403
        except jwt.ExpiredSignatureError:
            print("🕒 [AUTH] Token has expired")
            return jsonify({
                "success": False,
                "message": "Token expired"
            }), 401
        except jwt.InvalidTokenError as e:
            print(f"🚫 [AUTH] Invalid Token: {str(e)}")
            return jsonify({
                "success": False,
                "message": "Invalid token security signature"
            }), 401
        except Exception as e:
            print(f"🔥 [AUTH] Auth Error: {str(e)}")
            return jsonify({
                "success": False,
                "message": "Authentication system error"
            }), 401

        return f(current_user, *args, **kwargs)

    return decorated
