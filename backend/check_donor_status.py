# Check Donor Profile Completion
from pymongo import MongoClient
from bson import ObjectId

client = MongoClient('mongodb://localhost:27017/')
db = client['mediconnect']

print("=" * 60)
print("CHECKING DONOR PROFILES")
print("=" * 60)

# Check the donor we're testing with
donor_user = db.users.find_one({"email": "donorjohn@gmail.comm"})

if donor_user:
    print(f"\n✅ User Found:")
    print(f"   Name: {donor_user.get('full_name')}")
    print(f"   Email: {donor_user.get('email')}")
    print(f"   Role: {donor_user.get('role')}")
    print(f"   District: {donor_user.get('district')}")
    
    # Check donor profile
    donor_profile = db.donors.find_one({"user_id": donor_user['_id']})
    
    if donor_profile:
        print(f"\n✅ Donor Profile Found:")
        print(f"   Blood Group: {donor_profile.get('blood_group')}")
        print(f"   Age: {donor_profile.get('age')}")
        print(f"   Weight: {donor_profile.get('weight')}")
        print(f"   District: {donor_profile.get('district')}")
        print(f"   Place: {donor_profile.get('place')}")
        
        if not donor_profile.get('blood_group'):
            print("\n❌ ISSUE: Blood group not set!")
            print("   Donor needs to complete profile via 'Donate Blood/Organ' wizard")
        if not donor_profile.get('age'):
            print("\n❌ ISSUE: Age not set!")
        if not donor_profile.get('weight'):
            print("\n❌ ISSUE: Weight not set!")
    else:
        print("\n❌ NO DONOR PROFILE FOUND")
        print("   Donor needs to complete profile via 'Donate Blood/Organ' wizard")
else:
    print("\n❌ User not found")

print("\n" + "=" * 60)
print("CHECKING BLOOD REQUESTS")
print("=" * 60)

# Check if there are any blood requests
requests = list(db.blood_requests.find({"status": "Pending"}).limit(5))

if len(requests) == 0:
    print("\n❌ NO PENDING BLOOD REQUESTS FOUND")
    print("   Receiver needs to create a blood request first")
else:
    print(f"\n✅ Found {len(requests)} pending request(s):")
    for req in requests:
        receiver = db.users.find_one({"_id": req['user_id']})
        print(f"\n   Request ID: {req['_id']}")
        print(f"   Blood Group: {req.get('blood_group')}")
        print(f"   Urgency: {req.get('urgency')}")
        print(f"   District: {req.get('district')}")
        print(f"   Hospital: {req.get('hospital')}")
        print(f"   Receiver: {receiver.get('full_name') if receiver else 'Unknown'}")
        print(f"   Status: {req.get('status')}")

print("\n" + "=" * 60)
