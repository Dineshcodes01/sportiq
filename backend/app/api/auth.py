from fastapi import APIRouter, HTTPException, Depends, Header
from pydantic import BaseModel
import re
import uuid
from backend.app.core.security import (
    hash_password, verify_password, create_access_token,
    create_refresh_token, decode_access_token, revoke_token
)
from backend.app.db.database import get_db
from backend.app.services.storage_service import initialize_user_storage
from backend.app.api.deps import get_current_user

router = APIRouter(prefix="/auth", tags=["Authentication"])

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

class RegisterRequest(BaseModel):
    email: str
    password: str
    full_name: str
    sport: str = "Football"
    position: str = "Midfielder"

class LoginRequest(BaseModel):
    email: str
    password: str

@router.post("/register")
def register(req: RegisterRequest):
    if not EMAIL_REGEX.match(req.email):
        raise HTTPException(status_code=400, detail="Invalid email format")
    if len(req.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
    
    user_id = str(uuid.uuid4())
    hashed = hash_password(req.password)
    
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT id FROM users WHERE email = ?", (req.email.lower().strip(),))
        if cursor.fetchone():
            raise HTTPException(status_code=400, detail="An account with this email already exists")
        
        cursor.execute("""
            INSERT INTO users (id, email, hashed_password, full_name, sport, position)
            VALUES (?, ?, ?, ?, ?, ?)
        """, (user_id, req.email.lower().strip(), hashed, req.full_name.strip(), req.sport, req.position))
        conn.commit()

    initialize_user_storage(user_id)
    token = create_access_token({"sub": user_id, "email": req.email})
    refresh = create_refresh_token({"sub": user_id, "email": req.email})
    return {
        "message": "Registration successful",
        "access_token": token,
        "refresh_token": refresh,
        "user": {
            "id": user_id,
            "email": req.email,
            "full_name": req.full_name,
            "sport": req.sport,
            "position": req.position
        }
    }

@router.post("/login")
def login(req: LoginRequest):
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM users WHERE email = ?", (req.email.lower().strip(),))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=401, detail="Invalid email or password")
        
        user = dict(row)
        if not verify_password(req.password, user["hashed_password"]):
            raise HTTPException(status_code=401, detail="Invalid email or password")

    token = create_access_token({"sub": user["id"], "email": user["email"]})
    refresh = create_refresh_token({"sub": user["id"], "email": user["email"]})
    return {
        "message": "Login successful",
        "access_token": token,
        "refresh_token": refresh,
        "user": {
            "id": user["id"],
            "email": user["email"],
            "full_name": user["full_name"],
            "sport": user["sport"],
            "position": user["position"]
        }
    }

@router.get("/me")
def me(current_user: dict = Depends(get_current_user)):
    user_safe = {k: v for k, v in current_user.items() if k != "hashed_password"}
    return {"user": user_safe}

class RefreshRequest(BaseModel):
    refresh_token: str

@router.post("/refresh")
def refresh_token_endpoint(req: RefreshRequest):
    payload = decode_access_token(req.refresh_token)
    if not payload or payload.get("type") != "refresh" or "sub" not in payload:
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token")
    new_access = create_access_token({"sub": payload["sub"], "email": payload.get("email", "")})
    return {"access_token": new_access}

@router.post("/logout")
def logout(authorization: str = Header(None)):
    if authorization and authorization.startswith("Bearer "):
        token = authorization.split(" ")[1]
        revoke_token(token)
    return {"message": "Logged out successfully"}

class ForgotPasswordRequest(BaseModel):
    email: str

@router.post("/forgot-password")
def forgot_password(req: ForgotPasswordRequest):
    # Always return generic message to prevent email enumeration
    return {"message": "If an account with that email exists, password reset instructions have been sent."}
