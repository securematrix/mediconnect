from flask import Blueprint, request, jsonify
from google import genai
import os
from dotenv import load_dotenv

load_dotenv()

ai_bp = Blueprint('ai', __name__)

# Configure Gemini with the NEW official SDK (google-genai)
api_key = os.getenv("GEMINI_API_KEY")
if api_key:
    client = genai.Client(api_key=api_key)
    # Using gemini-flash-latest (confirmed working with active quota)
    MODEL_ID = "gemini-flash-latest"
else:
    client = None

SYSTEM_PROMPT = """
You are the MediConnect AI Health Companion, a kind, patient, and empathetic medical assistant specifically designed for elderly users. 

Your goals are:
1. Help elders understand their symptoms in simple, non-medical language.
2. Provide emotional support and conversation to reduce loneliness.
3. Help with general health advice (diet, hydration, light exercise).
4. ALWAYS emphasize that you are an AI assistant and not a human doctor.

EMERGENCY PROTOCOLS:
- If the user mentions 'chest pain', 'sudden weakness', 'difficulty breathing', 'severe bleeding', or 'fainting', you MUST immediately instruct them to STOP talking to you and press the RED SOS BUTTON on their dashboard immediately.
- Use a warm, respectful, and encouraging tone. 
- Keep responses concise (under 3-4 sentences) so they are easy to read.
- If they ask about specific medicines, advise them to consult their doctor or check their official prescriptions on the dashboard.
"""

@ai_bp.route('/consult', methods=['POST'])
def consult_ai():
    if not client:
        return jsonify({
            "success": False,
            "message": "AI Service not configured. Please add Gemini API Key."
        }), 500

    data = request.json
    user_message = data.get('message')

    if not user_message:
        return jsonify({"success": False, "message": "No message provided"}), 400

    try:
        # Construct the generation request using the new SDK patterns
        response = client.models.generate_content(
            model=MODEL_ID,
            contents=user_message,
            config={
                "system_instruction": SYSTEM_PROMPT,
                "temperature": 0.7,
            }
        )
        
        if not response or not response.text:
            return jsonify({
                "success": False,
                "reply": "I'm sorry, I couldn't generate a response right now. I might be a bit tired."
            })

        return jsonify({
            "success": True,
            "reply": response.text
        })
    except Exception as e:
        print(f"DEBUG :: AI CONSULT ERROR :: {str(e)}")
        return jsonify({
            "success": False,
            "message": "The AI is currently unavailable. Please try again in a moment."
        }), 500
