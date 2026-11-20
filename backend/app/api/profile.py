from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from backend.app.api.deps import get_current_user
from backend.app.db.database import get_db

router = APIRouter(prefix="/profile", tags=["My Profile"])

class ProfileUpdateRequest(BaseModel):
    full_name: str
    sport: str
    position: str
    experience_years: int
    height_cm: float
    weight_kg: float
    dominant_foot: str
    team_name: str
    personal_goals: str

@router.get("")
def get_profile(current_user: dict = Depends(get_current_user)):
    user_safe = {k: v for k, v in current_user.items() if k != "hashed_password"}
    return {"profile": user_safe}

@router.put("")
def update_profile(req: ProfileUpdateRequest, current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            UPDATE users SET
                full_name = ?,
                sport = ?,
                position = ?,
                experience_years = ?,
                height_cm = ?,
                weight_kg = ?,
                dominant_foot = ?,
                team_name = ?,
                personal_goals = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        """, (
            req.full_name, req.sport, req.position, req.experience_years,
            req.height_cm, req.weight_kg, req.dominant_foot, req.team_name,
            req.personal_goals, user_id
        ))
        conn.commit()

        cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))
        updated = dict(cursor.fetchone())
        user_safe = {k: v for k, v in updated.items() if k != "hashed_password"}

    return {"message": "Profile updated successfully", "profile": user_safe}

