import uuid
import json
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional, List
from backend.app.api.deps import get_current_user
from backend.app.db.database import get_db
from backend.app.services.training_planner_service import training_planner_service

router = APIRouter(prefix="/training", tags=["Training Planner"])

class GeneratePlanRequest(BaseModel):
    sport: Optional[str] = None
    target_weakness: Optional[str] = None

class UpdatePlanProgressRequest(BaseModel):
    progress_pct: int
    status: Optional[str] = None

@router.get("")
def get_plans(current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM training_plans WHERE user_id = ? ORDER BY created_at DESC", (user_id,))
        rows = cursor.fetchall()
        
        plans = []
        for r in rows:
            p = dict(r)
            p["drills"] = json.loads(p["drills_json"])
            plans.append(p)
            
    return {"plans": plans}

@router.post("/generate")
def generate_training_plan(req: GeneratePlanRequest, current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    sport = req.sport or current_user.get("sport", "Football")

    # Find recent weaknesses if not explicitly provided
    weaknesses = []
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT ar.weaknesses_json FROM analysis_results ar
            WHERE ar.user_id = ? ORDER BY ar.created_at DESC LIMIT 1
        """, (user_id,))
        row = cursor.fetchone()
        if row and row["weaknesses_json"]:
            weaknesses = json.loads(row["weaknesses_json"])

    plan_data = training_planner_service.generate_plan_from_analysis(
        sport=sport,
        weaknesses=weaknesses,
        target_weakness=req.target_weakness
    )

    plan_id = str(uuid.uuid4())
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO training_plans (
                id, user_id, title, sport, target_weakness, duration_weeks,
                schedule_days, difficulty, drills_json, status, progress_pct
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 0)
        """, (
            plan_id, user_id, plan_data["title"], plan_data["sport"],
            plan_data["target_weakness"], plan_data["duration_weeks"],
            plan_data["schedule_days"], plan_data["difficulty"],
            json.dumps(plan_data["drills"])
        ))
        conn.commit()

        cursor.execute("SELECT * FROM training_plans WHERE id = ?", (plan_id,))
        saved = dict(cursor.fetchone())
        saved["drills"] = json.loads(saved["drills_json"])

    return {"message": "New personalized training plan generated", "plan": saved}

@router.put("/{plan_id}/progress")
def update_plan_progress(plan_id: str, req: UpdatePlanProgressRequest, current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM training_plans WHERE id = ? AND user_id = ?", (plan_id, user_id))
        if not cursor.fetchone():
            raise HTTPException(status_code=404, detail="Training plan not found")

        status_clause = req.status or ("completed" if req.progress_pct >= 100 else "active")
        cursor.execute("""
            UPDATE training_plans SET progress_pct = ?, status = ? WHERE id = ? AND user_id = ?
        """, (req.progress_pct, status_clause, plan_id, user_id))
        conn.commit()

    return {"message": "Plan progress updated successfully"}

@router.delete("/{plan_id}")
def delete_plan(plan_id: str, current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("DELETE FROM training_plans WHERE id = ? AND user_id = ?", (plan_id, user_id))
        conn.commit()
    return {"message": "Training plan removed"}

