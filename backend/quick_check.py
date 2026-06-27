from pymongo import MongoClient

client = MongoClient('mongodb://localhost:27017/')
db = client['mediconnect']

print("DONOR CHECK:")
donor = db.donors.find_one({"email": "donorjohn@gmail.comm"})
if donor:
    print(f"Blood Group: {donor.get('blood_group')}")
    print(f"Age: {donor.get('age')}")
    print(f"District: {donor.get('district')}")
else:
    print("No donor found")

print("\nBLOOD REQUESTS:")
count = db.blood_requests.count_documents({"status": "Pending"})
print(f"Pending requests: {count}")

if count > 0:
    req = db.blood_requests.find_one({"status": "Pending"})
    print(f"Sample request - Blood: {req.get('blood_group')}, District: {req.get('district')}")
