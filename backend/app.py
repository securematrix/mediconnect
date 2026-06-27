from flask import Flask, jsonify, send_from_directory
from flask_cors import CORS
from flask_socketio import SocketIO
from config import Config
from database import get_db
import os

# Single global SocketIO instance
socketio = SocketIO(cors_allowed_origins=[
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174",
    "http://localhost:3001",
    "http://127.0.0.1:3001"
], async_mode='threading')


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    # Serve uploaded files
    @app.route('/uploads/<path:filename>')
    def uploaded_file(filename):
        return send_from_directory('uploads', filename)

    # Enable CORS for development
    CORS(app, resources={r"/*": {
        "origins": [
            "http://localhost:5173", "http://127.0.0.1:5173",
            "http://localhost:5174", "http://127.0.0.1:5174",
            "http://localhost:3001", "http://127.0.0.1:3001"
        ],
        "expose_headers": ["Content-Type", "Authorization"],
        "allow_headers": ["Content-Type", "Authorization", "Access-Control-Allow-Origin"],
        "methods": ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"]
    }}, supports_credentials=True)

    # Database health check on startup
    with app.app_context():
        try:
            get_db()
            print("Successfully connected to MongoDB")
        except Exception as e:
            print(f"Database connection failed: {e}")

    # Health check endpoint
    @app.route('/api/health', methods=['GET'])
    def health_check():
        return jsonify({
            "status": "ok",
            "service": "MediConnect API",
            "message": "Backend is running smoothly"
        }), 200

    # Blueprint registrations
    from routes.auth import auth_bp
    app.register_blueprint(auth_bp, url_prefix='/api/auth')

    from routes.admin import admin_bp
    app.register_blueprint(admin_bp, url_prefix='/api/admin')

    from routes.donor import donor_bp
    app.register_blueprint(donor_bp, url_prefix='/api/donor')

    from routes.receiver import receiver_bp
    app.register_blueprint(receiver_bp, url_prefix='/api/receiver')

    from routes.hospital import hospital_bp
    app.register_blueprint(hospital_bp, url_prefix='/api/hospital')

    from routes.ambulance import ambulance_bp
    app.register_blueprint(ambulance_bp, url_prefix='/api/ambulance')

    from routes.elderly import elderly_bp
    app.register_blueprint(elderly_bp, url_prefix='/api/elderly')

    from routes.volunteer import volunteer_bp
    app.register_blueprint(volunteer_bp, url_prefix='/api/volunteer')

    from routes.ai import ai_bp
    app.register_blueprint(ai_bp, url_prefix='/api/ai')

    # Register Socket.IO events
    from socket_events import register_socket_events
    socketio.init_app(app)
    register_socket_events(socketio)

    @app.errorhandler(404)
    def handle_404(e):
        return jsonify({
            "success": False,
            "message": "Resource not found"
        }), 404

    @app.errorhandler(500)
    def handle_500(e):
        return jsonify({
            "success": False,
            "message": "Internal server error"
        }), 500

    return app


if __name__ == "__main__":
    application = create_app()
    socketio.run(application, host="127.0.0.1", port=5000, debug=True)
