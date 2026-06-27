import requests

def verify_cors():
    url = 'http://127.0.0.1:5000/api/auth/login'
    origin = 'http://localhost:5174'
    
    print(f"Testing CORS Options request from {origin} to {url}")
    try:
        headers = {
            'Origin': origin,
            'Access-Control-Request-Method': 'POST',
            'Access-Control-Request-Headers': 'Content-Type'
        }
        response = requests.options(url, headers=headers)
        
        print(f"Status Code: {response.status_code}")
        allow_origin = response.headers.get('Access-Control-Allow-Origin')
        print(f"Access-Control-Allow-Origin: {allow_origin}")
        
        if allow_origin == origin:
            print("✅ CORS verification successful!")
        else:
            print(f"❌ CORS verification failed. Expected {origin}, got {allow_origin}")
            
    except Exception as e:
        print(f"❌ Error during verification: {e}")

if __name__ == "__main__":
    verify_cors()
