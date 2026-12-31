import bcrypt
import hmac
import hashlib
import base64
import json
import time
from backend.app.core.config import settings

def hash_password(password: str) -> str:
    """Secure password hashing using industry standard bcrypt with salt."""
    salt = bcrypt.gensalt(rounds=12)
    hashed = bcrypt.hashpw(password.encode("utf-8"), salt)
    return hashed.decode("utf-8")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verifies a password against bcrypt hash, with backward-compatibility for legacy pbkdf2 hashes."""
    if not hashed_password or not plain_password:
        return False
    try:
        # Check if bcrypt hash
        if hashed_password.startswith("$2b$") or hashed_password.startswith("$2a$") or hashed_password.startswith("$2y$"):
            return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))
        
        # Backward compatibility fallback for legacy pbkdf2 format: salt$hex
        if "$" in hashed_password:
            salt, expected_hash = hashed_password.split("$", 1)
            computed = hashlib.pbkdf2_hmac("sha256", plain_password.encode("utf-8"), salt.encode("utf-8"), 100000)
            return hmac.compare_digest(computed.hex(), expected_hash)
            
        return False
    except Exception:
        return False

def create_access_token(data: dict, expires_delta: int = None) -> str:
    """Generate secure tamper-proof JWT-style token with expiration timestamp."""
    header = {"alg": "HS256", "typ": "JWT"}
    payload = data.copy()
    expire_seconds = expires_delta if expires_delta else (settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60)
    payload["exp"] = int(time.time()) + expire_seconds
    payload["iat"] = int(time.time())
    
    header_b64 = base64.urlsafe_b64encode(json.dumps(header).encode()).decode().rstrip("=")
    payload_b64 = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode().rstrip("=")
    
    signature = hmac.new(
        settings.SECRET_KEY.encode(),
        f"{header_b64}.{payload_b64}".encode(),
        hashlib.sha256
    ).digest()
    sig_b64 = base64.urlsafe_b64encode(signature).decode().rstrip("=")
    
    return f"{header_b64}.{payload_b64}.{sig_b64}"

def decode_access_token(token: str) -> dict:
    """Decodes and cryptographically verifies JWT signature and expiry."""
    try:
        parts = token.split(".")
        if len(parts) != 3:
            return None
        header_b64, payload_b64, sig_b64 = parts
        
        # Verify signature with constant-time compare
        expected_sig = hmac.new(
            settings.SECRET_KEY.encode(),
            f"{header_b64}.{payload_b64}".encode(),
            hashlib.sha256
        ).digest()
        actual_sig = base64.urlsafe_b64decode(sig_b64 + "=" * (-len(sig_b64) % 4))
        
        if not hmac.compare_digest(expected_sig, actual_sig):
            return None
            
        payload_bytes = base64.urlsafe_b64decode(payload_b64 + "=" * (-len(payload_b64) % 4))
        payload = json.loads(payload_bytes.decode())
        
        # Verify expiry
        if payload.get("exp", 0) < int(time.time()):
            return None # Expired
            
        return payload
    except Exception:
        return None


# Token revocation store (DB-backed SHA-256 hashes + in-memory cache)
REVOKED_TOKENS = set()

def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()

def revoke_token(token: str) -> None:
    if not token:
        return
    h = _hash_token(token)
    REVOKED_TOKENS.add(h)
    try:
        from backend.app.db.database import get_db
        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute(
                "INSERT INTO revoked_tokens (token_hash) VALUES (?) ON CONFLICT (token_hash) DO NOTHING",
                (h,),
            )
            conn.commit()
    except Exception:
        pass

def is_token_revoked(token: str) -> bool:
    if not token:
        return False
    h = _hash_token(token)
    if h in REVOKED_TOKENS:
        return True
    try:
        from backend.app.db.database import get_db
        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT 1 FROM revoked_tokens WHERE token_hash = ?", (h,))
            row = cursor.fetchone()
            if row:
                REVOKED_TOKENS.add(h)
                return True
    except Exception:
        pass
    return False

def create_refresh_token(data: dict) -> str:
    """Generate a longer-lived refresh token (30 days)."""
    payload = data.copy()
    payload["type"] = "refresh"
    return create_access_token(payload, expires_delta=60 * 60 * 24 * 30)
