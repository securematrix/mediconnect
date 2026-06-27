# Quick Database Check Script
# Run this to see existing users

from pymongo import MongoClient

client = MongoClient('mongodb://localhost:27017/')
db = client['mediconnect']

print("=== EXISTING USERS ===")
users = list(db.users.find({}, {"email": 1, "role": 1, "district": 1, "password": 1}))

if len(users) == 0:
    print("No users found in database")
else:
    for user in users:
        print(f"Email: {user.get('email')}")
        print(f"Password: {user.get('password')}")
        print(f"Role: {user.get('role')}")
        print(f"District: {user.get('district')}")
        print("-" * 40)

print(f"\nTotal users: {len(users)}")
