try:
    from google import genai
    print("SUCCESS: Successfully imported genai from google")
except ImportError as e:
    print(f"IMPORT ERROR: {e}")
except Exception as e:
    print(f"OTHER ERROR: {e}")
