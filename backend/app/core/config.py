import os
from pydantic import BaseModel

def _load_dotenv():
    """Lightweight .env loader (no external dependency required)."""
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    candidates = [
        os.path.join(base_dir, ".env"),
        os.path.join(base_dir, "..", "..", ".env"),
    ]
    for path in candidates:
        if os.path.exists(path):
            try:
                with open(path, "r", encoding="utf-8") as f:
                    for line in f:
                        line = line.strip()
                        if not line or line.startswith("#") or "=" not in line:
                            continue
                        k, v = line.split("=", 1)
                        k = k.strip()
                        v = v.strip().strip('"').strip("'")
                        if k and k not in os.environ:
                            os.environ[k] = v
            except Exception:
                pass

_load_dotenv()

class Settings(BaseModel):
    APP_NAME: str = "SportIQ - AI Sports Performance Platform"
    APP_VERSION: str = "2.1.0"
    API_V1_PREFIX: str = "/api"
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "production" if os.getenv("RENDER") else "development")
    
    # Security & JWT
    SECRET_KEY: str = os.getenv("SPORTIQ_SECRET_KEY", "sportiq_super_secure_jwt_production_secret_key_2026")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", str(60 * 24 * 7)))  # 7 days default
    
    # Storage Directory
    STORAGE_DIR: str = os.getenv("STORAGE_DIR", os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "storage")))
    
    # Database Configuration (PostgreSQL on Render / SQLite fallback for local dev)
    DATABASE_URL: str = os.getenv("DATABASE_URL", "")
    DB_PATH: str = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "storage", "sportiq.db"))
    
    # AI Keys
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    
    # Upload limits (500MB max per video upload)
    MAX_UPLOAD_SIZE_BYTES: int = 500 * 1024 * 1024
    
    # CORS Origins (Comma-separated in env or wildcard for dev)
    ALLOWED_ORIGINS: str = os.getenv("ALLOWED_ORIGINS", "*")

settings = Settings()
