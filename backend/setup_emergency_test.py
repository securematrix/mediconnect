# Complete Setup Script for Emergency Workflow Testing
from pymongo import MongoClient
from datetime import datetime
from bson import ObjectId

client = MongoClient('mongodb://localhost:27017/')
db = client['mediconnect']

print("=" * 70)
print("EMERGENCY WORKFLOW - COMPLETE SETUP")
print("=" * 70)

# Step 1: Fix Donor Profile
print("\n📋 Step 1: Completing Donor Profile...")
donor_user = db.users.find_one({"email": "donorjohn@gmail.comm"})

if donor_user:
    # Update donor profile with complete information
    result = db.donors.update_one(
        {"user_id": donor_user['_id']},
        {"$set": {
            "blood_group": "O+",
            "age": 25,
            "weight": 65,
            "district": "Ernakulam",
            "place": "Kakkanad",
            "health_issue": False,
            "health_issue_details": "",
            "last_donation_date": None,
            "total_donations": 0
        }}
    )
    print(f"✅ Donor profile updated: {result.modified_count} document(s)")
    
    # Verify
    donor = db.donors.find_one({"user_id": donor_user['_id']})
    print(f"   Blood Group: {donor.get('blood_group')}")
    print(f"   Age: {donor.get('age')}")
    print(f"   Weight: {donor.get('weight')}")
    print(f"   District: {donor.get('district')}")
else:
    print("❌ Donor user not found")

# Step 2: Create Test Blood Request
print("\n📋 Step 2: Creating Test Blood Request...")
receiver_user = db.users.find_one({"email": "johnrecev@gmail.com"})

if receiver_user:
    # Check if request already exists
    existing = db.blood_requests.find_one({
        "user_id": receiver_user['_id'],
        "status": "Pending"
    })
    
    if existing:
        print(f"✅ Pending request already exists: {existing['_id']}")
    else:
        # Create new blood request
        blood_request = {
            "user_id": receiver_user['_id'],
            "patient_name": "Emergency Patient",
            "phone": receiver_user.get('phone'),
            "blood_group": "A+",  # Compatible with O+
            "units": 2,
            "urgency": "Critical",
            "hospital": "Medical Trust Hospital",
            "district": "Ernakulam",  # Same as donor
            "place": "Kochi",
            "lat": 9.9312,
            "lng": 76.2673,
            "notes": "Urgent surgery required - Test request",
            "status": "Pending",
            "created_at": datetime.utcnow()
        }
        
        result = db.blood_requests.insert_one(blood_request)
        print(f"✅ Blood request created: {result.inserted_id}")
        print(f"   Blood Group: {blood_request['blood_group']}")
        print(f"   Urgency: {blood_request['urgency']}")
        print(f"   District: {blood_request['district']}")
        print(f"   Hospital: {blood_request['hospital']}")
else:
    print("❌ Receiver user not found")

# Step 3: Verify Setup
print("\n📋 Step 3: Verifying Setup...")

# Check donor
donor_check = db.donors.find_one({"email": "donorjohn@gmail.comm"})
if donor_check and donor_check.get('blood_group') and donor_check.get('age'):
    print("✅ Donor profile complete")
else:
    print("❌ Donor profile incomplete")

# Check requests
request_count = db.blood_requests.count_documents({
    "status": "Pending",
    "district": "Ernakulam"
})
print(f"✅ Pending requests in Ernakulam: {request_count}")

print("\n" + "=" * 70)
print("SETUP COMPLETE!")
print("=" * 70)

print("\n📝 NEXT STEPS:")
print("1. Login as Donor: donorjohn@gmail.comm / Donorjohn@123")
print("2. Go to 'Emergency Requests' tab")
print("3. You should see the blood request with:")
print("   - Green border (compatible blood group)")
print("   - '✓ Match' badge")
print("   - Critical urgency")
print("4. Select donor profile and click 'I Am Ready to Donate'")
print("\n5. Login as Receiver: johnrecev@gmail.com / Johnrecev@123")
print("6. Go to 'Request History' tab")
print("7. You should see the accepted request with donor details")
print("\n" + "=" * 70)
