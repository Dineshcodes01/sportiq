import os
import json
import uuid
from typing import Optional
from fastapi import APIRouter, HTTPException, Depends, BackgroundTasks
from pydantic import BaseModel
from backend.app.api.deps import get_current_user
from backend.app.db.database import get_db
from backend.app.cv_engine.engine import sports_cv_engine
from backend.app.services.report_service import report_service
from backend.app.services.storage_service import get_user_storage_path

router = APIRouter(prefix="/analysis", tags=["Video Analysis & Player Tracking"])

class SelectPlayerRequest(BaseModel):
    match_id: str
    track_id: int
    jersey_number: Optional[int] = None

def run_individual_tracking_and_analysis(match_id: str, user_id: str, track_id: int, sport: str, video_path: str, jersey_number: Optional[int] = None):
    try:
        results = sports_cv_engine.analyze_selected_player(video_path, track_id, sport, jersey_number)
        analysis_id = str(uuid.uuid4())
        
        with get_db() as conn:
            cursor = conn.cursor()
            # Upsert into analysis_results
            cursor.execute("DELETE FROM analysis_results WHERE match_id = ?", (match_id,))
            cursor.execute("""
                INSERT INTO analysis_results (
                    id, match_id, user_id, selected_track_id, overall_score,
                    speed_score, stamina_score, positioning_score, agility_score, tactical_score,
                    summary, strengths_json, weaknesses_json, mistakes_json, recommendations_json,
                    timestamped_events_json, metrics_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                analysis_id, match_id, user_id, track_id, results["overall_score"],
                results["speed_score"], results["stamina_score"], results["positioning_score"],
                results["agility_score"], results["tactical_score"], results["summary"],
                json.dumps(results["strengths"]), json.dumps(results["weaknesses"]),
                json.dumps(results["mistakes"]), json.dumps(results["recommendations"]),
                json.dumps(results["timestamped_events"]), json.dumps(results["metrics"])
            ))
            
            cursor.execute("UPDATE matches SET status = 'completed' WHERE id = ?", (match_id,))
            conn.commit()

        # Pre-generate PDF report in user storage
        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))
            player_row = dict(cursor.fetchone())
            cursor.execute("SELECT * FROM matches WHERE id = ?", (match_id,))
            match_row = dict(cursor.fetchone())
            
        pdf_path = os.path.join(get_user_storage_path(user_id, "reports"), f"Report_{match_id}.pdf")
        report_service.generate_pdf_report(player_row, match_row, results, pdf_path)

    except Exception as e:
        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute("UPDATE matches SET status = 'failed', error_message = ? WHERE id = ?", (str(e), match_id))
            conn.commit()

@router.post("/select-player")
def select_player_and_analyze(
    req: SelectPlayerRequest,
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(get_current_user)
):
    user_id = current_user["id"]
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM matches WHERE id = ? AND user_id = ?", (req.match_id, user_id))
        match = cursor.fetchone()
        if not match:
            raise HTTPException(status_code=404, detail="Match not found or unauthorized")
        
        match_data = dict(match)
        cursor.execute("UPDATE detected_players SET is_selected = 0 WHERE match_id = ?", (req.match_id,))
        cursor.execute("UPDATE detected_players SET is_selected = 1 WHERE match_id = ? AND track_id = ?", (req.match_id, req.track_id))
        cursor.execute("UPDATE matches SET status = 'analyzing' WHERE id = ?", (req.match_id,))
        conn.commit()

    # Determine jersey number
    target_jersey = req.jersey_number or match_data.get("target_jersey_number")

    # Trigger async individual tracking and sports analytics
    background_tasks.add_task(
        run_individual_tracking_and_analysis,
        req.match_id,
        user_id,
        req.track_id,
        match_data["sport"],
        match_data["video_path"],
        target_jersey
    )

    return {
        "message": f"Player #{req.track_id} (Jersey #{target_jersey or 'Auto'}) confirmed. AI tracking and sports kinematics underway.",
        "match_id": req.match_id,
        "selected_track_id": req.track_id,
        "jersey_number": target_jersey,
        "status": "analyzing"
    }

@router.get("/match/{match_id}")
def get_analysis_for_match(match_id: str, current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM analysis_results WHERE match_id = ? AND user_id = ?", (match_id, user_id))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Analysis results not found or in progress")
        
        ar = dict(row)
        ar["strengths"] = json.loads(ar["strengths_json"])
        ar["weaknesses"] = json.loads(ar["weaknesses_json"])
        ar["mistakes"] = json.loads(ar["mistakes_json"])
        ar["recommendations"] = json.loads(ar["recommendations_json"])
        ar["timestamped_events"] = json.loads(ar["timestamped_events_json"])
        ar["metrics"] = json.loads(ar["metrics_json"])
        
    return {"analysis": ar}

