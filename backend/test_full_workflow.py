# 🧪 COMPREHENSIVE SYSTEM TEST SCRIPT

from pymongo import MongoClient
from datetime import datetime
from bson import ObjectId
import requests
import json

# Configuration
BACKEND_URL = "http://127.0.0.1:5000/api"
DB_URL = "mongodb://localhost:27017/"

client = MongoClient(DB_URL)
db = client['mediconnect']

print("=" * 80)
print("🧪 MEDICONNECT - FULL SYSTEM TEST")
print("=" * 80)

# Test Accounts
DONOR_EMAIL = "donorjohn@gmail.com"
DONOR_PASSWORD = "Donorjohn@123"
RECEIVER_EMAIL = "johnrecev@gmail.com"
RECEIVER_PASSWORD = "Johnrecev@123"

def test_login(email, password):
    """Test login and return token"""
    print(f"\n🔐 Testing login for: {email}")
    response = requests.post(f"{BACKEND_URL}/auth/login", json={
        "email": email,
        "password": password
    })
    
    if response.status_code == 200:
        data = response.json()
        if data.get("success"):
            print(f"   ✅ Login successful")
            return data['data']['token'], data['data']['user']
    print(f"   ❌ Login failed: {response.text}")
    return None, None

def test_emergency_requests(token):
    """Test fetching emergency requests"""
    print(f"\n📋 Testing emergency requests fetch...")
    headers = {"Authorization": f"Bearer {token}"}
    response = requests.get(f"{BACKEND_URL}/donor/emergency-requests", headers=headers)
    
    if response.status_code == 200:
        data = response.json()
        if data.get("success"):
            requests_list = data.get('data', [])
            print(f"   ✅ Found {len(requests_list)} emergency request(s)")
            for req in requests_list:
                print(f"      - Blood: {req['blood_group']}, District: {req['district']}, Compatible: {req['is_compatible']}")
            return requests_list
    print(f"   ❌ Failed: {response.text}")
    return []

def test_accept_request(token, request_id):
    """Test accepting a request"""
    print(f"\n✅ Testing request acceptance...")
    headers = {"Authorization": f"Bearer {token}"}
    response = requests.post(f"{BACKEND_URL}/donor/accept-request", 
                            headers=headers,
                            json={
                                "request_id": request_id,
                                "donor_profile_id": "main"
                            })
    
    if response.status_code in [200, 201]:
        data = response.json()
        if data.get("success"):
            print(f"   ✅ Request accepted successfully")
            return True
    print(f"   ❌ Failed: {response.text}")
    return False

def test_accepted_requests(token):
    """Test fetching accepted requests for receiver"""
    print(f"\n📊 Testing accepted requests fetch...")
    headers = {"Authorization": f"Bearer {token}"}
    response = requests.get(f"{BACKEND_URL}/receiver/accepted-requests", headers=headers)
    
    if response.status_code == 200:
        data = response.json()
        if data.get("success"):
            matches = data.get('data', [])
            print(f"   ✅ Found {len(matches)} accepted request(s)")
            for match in matches:
                donor = match.get('donor', {})
                print(f"      - Donor: {donor.get('name')}, Blood: {donor.get('blood_group')}, Status: {match.get('status')}")
            return matches
    print(f"   ❌ Failed: {response.text}")
    return []

def test_update_status(token, match_id, status):
    """Test updating donation status"""
    print(f"\n🔄 Testing status update to '{status}'...")
    headers = {"Authorization": f"Bearer {token}"}
    response = requests.put(f"{BACKEND_URL}/receiver/update-donation-status",
                           headers=headers,
                           json={
                               "match_id": match_id,
                               "status": status
                           })
    
    if response.status_code == 200:
        data = response.json()
        if data.get("success"):
            print(f"   ✅ Status updated successfully")
            return True
    print(f"   ❌ Failed: {response.text}")
    return False

def check_database_state():
    """Check database state"""
    print(f"\n💾 Checking database state...")
    
    # Check pending requests
    pending = db.blood_requests.count_documents({"status": "Pending"})
    accepted = db.blood_requests.count_documents({"status": "Accepted"})
    completed = db.blood_requests.count_documents({"status": "Completed"})
    
    print(f"   Blood Requests:")
    print(f"      - Pending: {pending}")
    print(f"      - Accepted: {accepted}")
    print(f"      - Completed: {completed}")
    
    # Check donation matches
    matches = db.donation_matches.count_documents({})
    print(f"   Donation Matches: {matches}")
    
    # Check donation history
    history = db.donation_history.count_documents({})
    print(f"   Donation History: {history}")

# Run Tests
print("\n" + "=" * 80)
print("PHASE 1: LOGIN TESTS")
print("=" * 80)

donor_token, donor_user = test_login(DONOR_EMAIL, DONOR_PASSWORD)
receiver_token, receiver_user = test_login(RECEIVER_EMAIL, RECEIVER_PASSWORD)

if not donor_token or not receiver_token:
    print("\n❌ Login tests failed. Cannot continue.")
    exit(1)

print("\n" + "=" * 80)
print("PHASE 2: DONOR WORKFLOW TESTS")
print("=" * 80)

emergency_reqs = test_emergency_requests(donor_token)

if len(emergency_reqs) > 0:
    print("\n" + "=" * 80)
    print("PHASE 3: ACCEPTANCE TEST")
    print("=" * 80)
    
    # Try to accept the first request
    first_req = emergency_reqs[0]
    accept_success = test_accept_request(donor_token, first_req['_id'])
    
    if accept_success:
        print("\n" + "=" * 80)
        print("PHASE 4: RECEIVER WORKFLOW TESTS")
        print("=" * 80)
        
        accepted_reqs = test_accepted_requests(receiver_token)
        
        if len(accepted_reqs) > 0:
            print("\n" + "=" * 80)
            print("PHASE 5: STATUS UPDATE TEST")
            print("=" * 80)
            
            first_match = accepted_reqs[0]
            update_success = test_update_status(receiver_token, first_match['match_id'], "Completed")
            
            if update_success:
                print("\n✅ All tests passed!")
else:
    print("\n⚠️  No emergency requests found. Skipping acceptance tests.")

print("\n" + "=" * 80)
print("PHASE 6: DATABASE STATE CHECK")
print("=" * 80)

check_database_state()

print("\n" + "=" * 80)
print("🎉 TEST COMPLETE")
print("=" * 80)
