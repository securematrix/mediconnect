from pymongo import MongoClient

client = MongoClient('mongodb://localhost:27017/')
db = client['mediconnect']

# Fix donor profile
donor = db.donors.find_one({"email": "donorjohn@gmail.comm"})
if donor:
    db.donors.update_one(
        {"_id": donor['_id']},
        {"$set": {
            "age": 25,
            "weight": 65
        }}
    )
    print("Donor updated")
    
    # Verify
    updated = db.donors.find_one({"_id": donor['_id']})
    print(f"Age: {updated.get('age')}")
    print(f"Weight: {updated.get('weight')}")
    print(f"Blood Group: {updated.get('blood_group')}")
