import os
from dotenv import load_dotenv

load_dotenv()

class Config:
    SECRET_KEY = os.environ.get('SECRET_KEY', 'default_secret_key')
    JWT_SECRET_KEY = os.environ.get('JWT_SECRET_KEY', 'default_jwt_key')
    MONGO_URI = os.environ.get('MONGO_URI', 'mongodb://localhost:27017/mediconnect')
    JWT_ACCESS_TOKEN_EXPIRES = 3600 # 1 hour
    PROPAGATE_EXCEPTIONS = True
