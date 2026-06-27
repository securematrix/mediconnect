from pymongo import MongoClient
import os
from config import Config

class Database:
    _instance = None

    def __init__(self):
        try:
            self.client = MongoClient(Config.MONGO_URI, serverSelectionTimeoutMS=5000)
            self.db = self.client.get_database()
            # Test connection immediately
            self.client.admin.command('ping')
            self._create_indexes()
            print("✅ Successfully connected to MongoDB")
        except Exception as e:
            print(f"❌ DATABASE ERROR: Could not connect to MongoDB at {Config.MONGO_URI}")
            print(f"   Reason: {e}")
            print("   ACTION REQUIRED: Please ensure MongoDB is installed and running.")
            raise e

    @classmethod
    def get_db(cls):
        if cls._instance is None:
            cls._instance = Database()
        return cls._instance.db

    def _create_indexes(self):
        # Professional index management
        self.db.users.create_index("email", unique=True)
        self.db.users.create_index("phone", unique=True)
        self.db.users.create_index("role")
        self.db.donors.create_index("user_id", unique=True)
        self.db.receivers.create_index("user_id", unique=True)
        self.db.hospitals.create_index("user_id", unique=True)
        self.db.ambulances.create_index("user_id", unique=True)
        self.db.volunteers.create_index("user_id", unique=True)
        self.db.elderly.create_index("user_id", unique=True)
        self.db.blood_banks.create_index("user_id", unique=True)
        
        # Request based indexes
        self.db.blood_requests.create_index("status")
        self.db.emergency_requests.create_index("status")
        self.db.emergencies.create_index("status")
        
        # Blood search logs indexes (new blood matching system)
        self.db.blood_search_logs.create_index("receiver_id")
        self.db.blood_search_logs.create_index("selected_donor_id")
        self.db.blood_search_logs.create_index("status")
        self.db.blood_search_logs.create_index("searched_blood_group")
        self.db.blood_search_logs.create_index("district")
        
        # Donor blood group search index
        self.db.donors.create_index("blood_groups")
        self.db.donors.create_index("is_available")
        self.db.donors.create_index("district")
        
        # Donation matches indexes
        self.db.donation_matches.create_index("status")
        self.db.donation_matches.create_index("district")
        self.db.donation_matches.create_index("donor_user_id")
        self.db.donation_matches.create_index("receiver_id")
        self.db.donation_matches.create_index("request_id")
        
        self.seed_admin()

    def seed_admin(self):
        admin_data = {
            "full_name": "System Administrator",
            "email": "admin@gmail.com",
            "password": "admin@123",
            "role": "Admin",
            "phone": "0000000000",
            "district": "System",
            "place": "Central",
            "status": "active"
        }
        self.db.users.update_one(
            {"email": "admin@gmail.com"},
            {"$setOnInsert": admin_data},
            upsert=True
        )

def get_db():
    return Database.get_db()
