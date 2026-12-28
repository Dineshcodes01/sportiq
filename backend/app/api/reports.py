import os
import json
from fastapi import APIRouter, HTTPException, Depends
from fastapi.responses import FileResponse
from backend.app.api.deps import get_current_user
from backend.app.db.database import get_db
from backend.app.services.storage_service import get_user_storage_path
from backend.app.services.report_service import report_service

router = APIRouter(prefix="/reports", tags=["Performance Reports"])

@router.get("")
def list_reports(current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT ar.*, m.title, m.sport, m.match_date, m.opponent 
            FROM analysis_results ar
            JOIN matches m ON ar.match_id = m.id
            WHERE ar.user_id = ?
            ORDER BY ar.created_at DESC
        """, (user_id,))
        rows = [dict(r) for r in cursor.fetchall()]
        
        reports = []
        for r in rows:
            reports.append({
                "match_id": r["match_id"],
                "match_title": r["title"],
                "sport": r["sport"],
                "match_date": r["match_date"],
                "opponent": r["opponent"],
                "overall_score": r["overall_score"],
                "summary": r["summary"],
                "pdf_url": f"/api/reports/download/{r['match_id']}"
            })
            
    return {"reports": reports}

@router.get("/download/{match_id}")
def download_report(match_id: str, current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    safe_match_id = os.path.basename(match_id)
    pdf_filename = f"Report_{safe_match_id}.pdf"
    pdf_path = os.path.join(get_user_storage_path(user_id, "reports"), pdf_filename)
    
    # If not on disk, generate on demand
    if not os.path.exists(pdf_path):
        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))
            player = dict(cursor.fetchone())
            cursor.execute("SELECT * FROM matches WHERE id = ? AND user_id = ?", (match_id, user_id))
            match = cursor.fetchone()
            if not match:
                raise HTTPException(status_code=404, detail="Match report not found")
            match = dict(match)
            
            cursor.execute("SELECT * FROM analysis_results WHERE match_id = ? AND user_id = ?", (match_id, user_id))
            ar = cursor.fetchone()
            if not ar:
                raise HTTPException(status_code=400, detail="Match analysis not completed yet")
            
            ar = dict(ar)
            ar["strengths"] = json.loads(ar["strengths_json"])
            ar["weaknesses"] = json.loads(ar["weaknesses_json"])
            ar["mistakes"] = json.loads(ar["mistakes_json"])
            ar["recommendations"] = json.loads(ar["recommendations_json"])
            ar["timestamped_events"] = json.loads(ar["timestamped_events_json"])
            ar["metrics"] = json.loads(ar["metrics_json"])
            
            report_service.generate_pdf_report(player, match, ar, pdf_path)

    return FileResponse(
        pdf_path,
        media_type="application/pdf",
        filename=f"SportIQ_Report_{match_id[:8]}.pdf"
    )

