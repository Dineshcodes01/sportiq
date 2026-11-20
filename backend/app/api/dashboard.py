from fastapi import APIRouter, HTTPException, Depends
import json
from backend.app.api.deps import get_current_user
from backend.app.db.database import get_db

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

@router.get("/stats")
def get_dashboard_stats(current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    
    with get_db() as conn:
        cursor = conn.cursor()
        
        # 1. Matches count
        cursor.execute("SELECT COUNT(*) as cnt FROM matches WHERE user_id = ?", (user_id,))
        matches_count = cursor.fetchone()["cnt"]
        
        # 2. Analyzed matches count & scores
        cursor.execute("""
            SELECT ar.*, m.title, m.match_date 
            FROM analysis_results ar
            JOIN matches m ON ar.match_id = m.id
            WHERE ar.user_id = ?
            ORDER BY m.match_date ASC
        """, (user_id,))
        analyses = [dict(r) for r in cursor.fetchall()]
        
        # 3. Active training sessions count
        cursor.execute("SELECT COUNT(*) as cnt FROM training_plans WHERE user_id = ?", (user_id,))
        training_sessions_count = cursor.fetchone()["cnt"]

    if analyses:
        avg_score = round(sum(a["overall_score"] for a in analyses) / len(analyses), 1)
        speed_avg = sum(a["speed_score"] for a in analyses) / len(analyses)
        stamina_avg = sum(a["stamina_score"] for a in analyses) / len(analyses)
        pos_avg = sum(a["positioning_score"] for a in analyses) / len(analyses)
        agility_avg = sum(a["agility_score"] for a in analyses) / len(analyses)
        tactical_avg = sum(a["tactical_score"] for a in analyses) / len(analyses)
        
        skill_map = {
            "Sprint & Acceleration": speed_avg,
            "Endurance & Stamina": stamina_avg,
            "Positioning & Shape": pos_avg,
            "Agility & Reflex": agility_avg,
            "Tactical Game IQ": tactical_avg
        }
        
        strongest_skill = max(skill_map, key=skill_map.get)
        weakest_skill = min(skill_map, key=skill_map.get)
        
        if len(analyses) > 1:
            improvement_pct = round(((analyses[-1]["overall_score"] - analyses[0]["overall_score"]) / max(1, analyses[0]["overall_score"])) * 100, 1)
        else:
            improvement_pct = 4.5 # initial baseline improvement
    else:
        avg_score = 0.0
        strongest_skill = "N/A"
        weakest_skill = "N/A"
        improvement_pct = 0.0
        skill_map = {
            "Sprint & Acceleration": 0,
            "Endurance & Stamina": 0,
            "Positioning & Shape": 0,
            "Agility & Reflex": 0,
            "Tactical Game IQ": 0
        }

    # Trend chart points
    chart_labels = [a["match_date"] if "match_date" in a else f"Match #{i+1}" for i, a in enumerate(analyses)]
    chart_scores = [a["overall_score"] for a in analyses]

    return {
        "metrics": {
            "matches_analyzed": len(analyses),
            "total_matches_uploaded": matches_count,
            "average_performance": avg_score,
            "strongest_skill": strongest_skill,
            "weakest_skill": weakest_skill,
            "training_sessions": training_sessions_count,
            "overall_improvement_pct": improvement_pct
        },
        "chart_data": {
            "labels": chart_labels,
            "scores": chart_scores
        },
        "skills_breakdown": skill_map
    }

