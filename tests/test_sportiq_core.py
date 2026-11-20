import pytest
import os
import json
import uuid
import numpy as np
import cv2

from backend.app.db.database import init_db, get_db
from backend.app.api.auth import register, login, RegisterRequest, LoginRequest
from backend.app.api.profile import get_profile, update_profile, ProfileUpdateRequest
from backend.app.api.matches import list_matches, get_match_detail, delete_match
from backend.app.api.analysis import select_player_and_analyze, SelectPlayerRequest, get_analysis_for_match, run_individual_tracking_and_analysis
from backend.app.api.dashboard import get_dashboard_stats
from backend.app.api.coach import chat_with_coach, get_chat_history, ChatRequest
from backend.app.api.training import get_plans, generate_training_plan, GeneratePlanRequest, update_plan_progress, UpdatePlanProgressRequest
from backend.app.api.settings import change_password, PasswordChangeRequest, update_notifications, NotificationSettingsRequest
from backend.app.services.report_service import report_service
from backend.app.cv_engine.engine import sports_cv_engine
from backend.app.services.storage_service import get_user_storage_path
from fastapi import BackgroundTasks

def create_sample_video(path: str):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    fourcc = cv2.VideoWriter_fourcc(*'mp4v')
    out = cv2.VideoWriter(path, fourcc, 20.0, (640, 480))
    for f in range(25):
        frame = np.full((480, 640, 3), (30, 90, 30), dtype=np.uint8)
        # moving player 1
        x1 = int(120 + f * 4)
        cv2.rectangle(frame, (x1, 150), (x1 + 35, 280), (220, 40, 40), -1)
        # moving player 2
        x2 = int(320 - f * 2)
        cv2.rectangle(frame, (x2, 160), (x2 + 35, 290), (40, 200, 240), -1)
        out.write(frame)
    out.release()

def test_full_sportiq_workflow():
    init_db()
    suffix = str(uuid.uuid4())[:8]

    # 1. Register Player A
    user_a_reg = register(RegisterRequest(
        email=f"athleteA_{suffix}@sportiq.ai",
        password="AthletePassword123!",
        full_name="Kylian Mbappe",
        sport="Football",
        position="Striker"
    ))
    user_a = user_a_reg["user"]
    user_a_dict = {
        "id": user_a["id"],
        "email": user_a["email"],
        "full_name": user_a["full_name"],
        "sport": user_a["sport"],
        "position": user_a["position"]
    }

    # 2. Register Player B
    user_b_reg = register(RegisterRequest(
        email=f"athleteB_{suffix}@sportiq.ai",
        password="AthletePassword456!",
        full_name="LeBron James",
        sport="Basketball",
        position="Small Forward"
    ))
    user_b = user_b_reg["user"]
    user_b_dict = {
        "id": user_b["id"],
        "email": user_b["email"],
        "full_name": user_b["full_name"],
        "sport": user_b["sport"],
        "position": user_b["position"]
    }

    # Verify Profile read & update
    prof_res = get_profile(current_user=user_a_dict)
    assert prof_res["profile"]["full_name"] == "Kylian Mbappe"

    upd_res = update_profile(ProfileUpdateRequest(
        full_name="Kylian Mbappe Lottin",
        sport="Football",
        position="Centre-Forward",
        experience_years=7,
        height_cm=178.0,
        weight_kg=75.0,
        dominant_foot="Right",
        team_name="Real Madrid",
        personal_goals="Maximize top sprint velocity"
    ), current_user=user_a_dict)
    assert upd_res["profile"]["position"] == "Centre-Forward"

    # 3. Create and Process Match Video for Player A
    test_video_path = os.path.join(get_user_storage_path(user_a["id"], "videos"), f"match_{suffix}.mp4")
    create_sample_video(test_video_path)

    match_id = f"match_{suffix}"
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO matches (id, user_id, title, sport, match_date, opponent, notes, video_filename, video_path, file_size_bytes, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'uploaded')
        """, (match_id, user_a["id"], "Champions League Final", "Football", "2026-11-19", "Bayern", "High press tactics", "match_sample.mp4", test_video_path, 10240))
        conn.commit()

    # Computer Vision: Player Detection & Thumbnail extraction
    user_matches_storage = get_user_storage_path(user_a["id"], f"matches/{match_id}")
    candidates = sports_cv_engine.detect_players_in_video(test_video_path, user_matches_storage)
    assert len(candidates) >= 1
    assert candidates[0]["track_id"] is not None

    with get_db() as conn:
        cursor = conn.cursor()
        for cand in candidates:
            cursor.execute("""
                INSERT INTO detected_players (id, match_id, user_id, track_id, thumbnail_url, jersey_color_hex, avg_confidence, detection_count)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """, (f"cand_{suffix}_{cand['track_id']}", match_id, user_a["id"], cand["track_id"], f"/api/matches/{match_id}/thumbnails/{cand['thumbnail_filename']}", cand["jersey_color_hex"], cand["avg_confidence"], cand["detection_count"]))
        conn.commit()

    # 4. Computer Vision: Player Selection & Kinematics Tracking
    run_individual_tracking_and_analysis(match_id, user_a["id"], 1, "Football", test_video_path)

    # 5. Verify Video Analysis Results
    analysis_res = get_analysis_for_match(match_id, current_user=user_a_dict)
    ar = analysis_res["analysis"]
    assert ar["overall_score"] > 50
    assert len(ar["strengths"]) > 0
    assert len(ar["mistakes"]) > 0
    assert len(ar["recommendations"]) > 0
    assert "sprint_bursts" in ar["metrics"]

    # 6. Verify Dashboard Statistics
    dash = get_dashboard_stats(current_user=user_a_dict)
    assert dash["metrics"]["matches_analyzed"] == 1
    assert dash["metrics"]["average_performance"] == ar["overall_score"]
    assert dash["metrics"]["strongest_skill"] != "N/A"

    # 7. AI Coach
    chat_reply = chat_with_coach(ChatRequest(message="How do I increase my sprint speed and deceleration?"), current_user=user_a_dict)
    assert len(chat_reply["reply"]) > 20

    history = get_chat_history(current_user=user_a_dict)["history"]
    assert len(history) >= 2

    # 8. Training Planner
    plan_res = generate_training_plan(GeneratePlanRequest(sport="Football"), current_user=user_a_dict)
    plan = plan_res["plan"]
    assert len(plan["drills"]) >= 3

    prog_res = update_plan_progress(plan["id"], UpdatePlanProgressRequest(progress_pct=50), current_user=user_a_dict)
    assert prog_res["message"] == "Plan progress updated successfully"

    # 9. Performance Reports & PDF Generation
    pdf_path = os.path.join(get_user_storage_path(user_a["id"], "reports"), f"Report_{match_id}.pdf")
    assert os.path.exists(pdf_path)
    assert os.path.getsize(pdf_path) > 1000

    # 10. Multi-User Isolation & Security Verification
    # Player B must NOT be able to access Player A's match
    from fastapi import HTTPException
    with pytest.raises(HTTPException) as excinfo:
        get_match_detail(match_id, current_user=user_b_dict)
    assert excinfo.value.status_code == 404

    with pytest.raises(HTTPException) as excinfo:
        delete_match(match_id, current_user=user_b_dict)
    assert excinfo.value.status_code == 404

    # Player B dashboard must show 0 matches
    dash_b = get_dashboard_stats(current_user=user_b_dict)
    assert dash_b["metrics"]["matches_analyzed"] == 0

    # 11. Settings & Password update
    pwd_res = change_password(PasswordChangeRequest(old_password="AthletePassword123!", new_password="NewSecurePassword999!"), current_user=user_a_dict)
    assert pwd_res["message"] == "Password updated securely"

    notif_res = update_notifications(NotificationSettingsRequest(notifications_enabled=True, email_alerts=False), current_user=user_a_dict)
    assert notif_res["message"] == "Notification preferences saved"

