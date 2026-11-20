from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from backend.app.api.deps import get_current_user
from backend.app.core.security import hash_password, verify_password
from backend.app.db.database import get_db

router = APIRouter(prefix="/settings", tags=["Settings & Security"])

class PasswordChangeRequest(BaseModel):
    old_password: str
    new_password: str

class NotificationSettingsRequest(BaseModel):
    notifications_enabled: bool
    email_alerts: bool

@router.put("/password")
def change_password(req: PasswordChangeRequest, current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    if len(req.new_password) < 6:
        raise HTTPException(status_code=400, detail="New password must be at least 6 characters")

    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT hashed_password FROM users WHERE id = ?", (user_id,))
        row = cursor.fetchone()
        
        if not verify_password(req.old_password, row["hashed_password"]):
            raise HTTPException(status_code=400, detail="Current password incorrect")

        new_hashed = hash_password(req.new_password)
        cursor.execute("UPDATE users SET hashed_password = ? WHERE id = ?", (new_hashed, user_id))
        conn.commit()

    return {"message": "Password updated securely"}

@router.put("/notifications")
def update_notifications(req: NotificationSettingsRequest, current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            UPDATE users SET notifications_enabled = ?, email_alerts = ? WHERE id = ?
        """, (1 if req.notifications_enabled else 0, 1 if req.email_alerts else 0, user_id))
        conn.commit()

    return {"message": "Notification preferences saved"}

