import os
from pydantic import BaseModel

class Settings(BaseModel):
    APP_NAME: str = "SportIQ - AI Sports Performance Platform"
    APP_VERSION: str = "2.0.0"
    API_V1_PREFIX: str = "/api"
    SECRET_KEY: str = os.getenv("SPORTIQ_SECRET_KEY", "sportiq_super_secure_jwt_production_secret_key_2026")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    STORAGE_DIR: str = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "storage"))
    DB_PATH: str = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "storage", "sportiq.db"))
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")

settings = Settings()

