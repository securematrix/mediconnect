import requests
import json

# Test login endpoint
url = "http://127.0.0.1:5000/api/auth/login"

# Test with existing donor account
test_accounts = [
    {
        "email": "donorjohn@gmail.comm",
        "password": "Donorjohn@123",
        "expected_role": "Donor"
    },
    {
        "email": "johnrecev@gmail.com",
        "password": "Johnrecev@123",
        "expected_role": "Receiver"
    }
]

print("=" * 60)
print("TESTING LOGIN ENDPOINT")
print("=" * 60)

for account in test_accounts:
    print(f"\nTesting: {account['email']}")
    print("-" * 40)
    
    try:
        response = requests.post(url, json={
            "email": account["email"],
            "password": account["password"]
        })
        
        print(f"Status Code: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            if data.get("success"):
                user = data.get("data", {}).get("user", {})
                print(f"✅ Login Successful!")
                print(f"   Role: {user.get('role')}")
                print(f"   Name: {user.get('full_name')}")
                print(f"   District: {user.get('district')}")
                print(f"   Token: {data.get('data', {}).get('token')[:50]}...")
            else:
                print(f"❌ Login Failed: {data.get('message')}")
        else:
            print(f"❌ HTTP Error: {response.text}")
            
    except Exception as e:
        print(f"❌ Error: {str(e)}")

print("\n" + "=" * 60)
print("TEST COMPLETE")
print("=" * 60)
