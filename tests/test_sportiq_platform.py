import pytest
import os
import json
import io
import numpy as np
import cv2
from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.db.database import init_db, get_db

@pytest.fixture(scope="session", autouse=True)
def setup_test_environment():
    init_db()

client = TestClient(app)

def create_sample_test_video(path: str):
    """Generates a small valid MP4 test video for testing CV pipeline."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    fourcc = cv2.VideoWriter_fourcc(*'mp4v')
    out = cv2.VideoWriter(path, fourcc, 20.0, (640, 480))
    for f in range(40):
        # Frame with moving player rects
        frame = np.full((480, 640, 3), (20, 80, 20), dtype=np.uint8) # green pitch
        x1 = int(100 + f * 5)
        cv2.rectangle(frame, (x1, 200), (x1 + 40, 320), (255, 50, 50), -1) # Blue player
        x2 = int(350 - f * 3)
        cv2.rectangle(frame, (x2, 220), (x2 + 40, 340), (50, 50, 255), -1) # Red player
        out.write(frame)
    out.release()

def test_user_registration_and_login():
    import uuid
    uid = uuid.uuid4().hex[:8]
    # 1. Register Player A
    reg_resp_a = client.post("/api/auth/register", json={
        "email": f"playera_{uid}@sportiq.ai",
        "password": "Password123!",
        "full_name": "Marcus Rashford",
        "sport": "Football",
        "position": "Forward"
    })
    assert reg_resp_a.status_code == 200
    data_a = reg_resp_a.json()
    assert "access_token" in data_a
    token_a = data_a["access_token"]

    # 2. Register Player B
    reg_resp_b = client.post("/api/auth/register", json={
        "email": f"playerb_{uid}@sportiq.ai",
        "password": "Password456!",
        "full_name": "Virat Kohli",
        "sport": "Cricket",
        "position": "Batsman"
    })
    assert reg_resp_b.status_code == 200
    token_b = reg_resp_b.json()["access_token"]

    # 3. Verify Player A profile
    me_resp = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token_a}"})
    assert me_resp.status_code == 200
    assert me_resp.json()["user"]["full_name"] == "Marcus Rashford"

    # 4. Profile Update
    prof_update = client.put("/api/profile", headers={"Authorization": f"Bearer {token_a}"}, json={
        "full_name": "Marcus Rashford",
        "sport": "Football",
        "position": "Left Winger",
        "experience_years": 8,
        "height_cm": 185.0,
        "weight_kg": 76.0,
        "dominant_foot": "Right",
        "team_name": "Manchester Reds",
        "personal_goals": "Increase top sprint burst frequency"
    })
    assert prof_update.status_code == 200
    assert prof_update.json()["profile"]["position"] == "Left Winger"

def test_video_upload_player_detection_and_cv_analysis():
    # Login Player A
    login_resp = client.post("/api/auth/login", json={
        "email": "playera@sportiq.ai",
        "password": "Password123!"
    })
    token = login_resp.json()["access_token"]

    # Create dummy match video
    test_video_path = os.path.join("storage", "test_sample.mp4")
    create_sample_test_video(test_video_path)

    with open(test_video_path, "rb") as vf:
        upload_resp = client.post(
            "/api/matches/upload",
            headers={"Authorization": f"Bearer {token}"},
            data={
                "title": "Championship Match 1",
                "sport": "Football",
                "match_date": "2026-11-19",
                "opponent": "Chelsea City",
                "notes": "Fast transition play"
            },
            files={"video": ("match.mp4", vf, "video/mp4")}
        )
    assert upload_resp.status_code == 200
    match_id = upload_resp.json()["match_id"]

    # Query match detail
    detail_resp = client.get(f"/api/matches/{match_id}", headers={"Authorization": f"Bearer {token}"})
    assert detail_resp.status_code == 200
    match_data = detail_resp.json()["match"]
    assert match_data["title"] == "Championship Match 1"

    # Run player selection & individual tracking
    select_resp = client.post(
        "/api/analysis/select-player",
        headers={"Authorization": f"Bearer {token}"},
        json={"match_id": match_id, "track_id": 1}
    )
    assert select_resp.status_code == 200

    # Wait or directly fetch analysis
    analysis_resp = client.get(f"/api/analysis/match/{match_id}", headers={"Authorization": f"Bearer {token}"})
    assert analysis_resp.status_code == 200
    ar = analysis_resp.json()["analysis"]
    assert ar["overall_score"] > 0
    assert len(ar["strengths"]) > 0
    assert len(ar["mistakes"]) > 0

def test_cross_user_isolation_and_security():
    # Login Player A
    login_a = client.post("/api/auth/login", json={"email": "playera@sportiq.ai", "password": "Password123!"})
    token_a = login_a.json()["access_token"]

    # Login Player B
    login_b = client.post("/api/auth/login", json={"email": "playerb@sportiq.ai", "password": "Password456!"})
    token_b = login_b.json()["access_token"]

    # Get match of Player A
    matches_a = client.get("/api/matches", headers={"Authorization": f"Bearer {token_a}"}).json()["matches"]
    assert len(matches_a) >= 1
    match_a_id = matches_a[0]["id"]

    # Player B attempts to access Player A's match -> MUST be rejected 404/unauthorized
    hack_resp = client.get(f"/api/matches/{match_a_id}", headers={"Authorization": f"Bearer {token_b}"})
    assert hack_resp.status_code == 404

    # Player B attempts to delete Player A's match -> MUST be rejected
    del_hack = client.delete(f"/api/matches/{match_a_id}", headers={"Authorization": f"Bearer {token_b}"})
    assert del_hack.status_code == 404

def test_ai_coach_and_training_planner():
    login_a = client.post("/api/auth/login", json={"email": "playera@sportiq.ai", "password": "Password123!"})
    token_a = login_a.json()["access_token"]

    # 1. Chat with Coach
    coach_resp = client.post(
        "/api/coach/chat",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"message": "How can I improve my acceleration and top speed?"}
    )
    assert coach_resp.status_code == 200
    reply = coach_resp.json()["reply"]
    assert len(reply) > 20

    # 2. Generate Training Plan
    plan_gen = client.post(
        "/api/training/generate",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"sport": "Football", "target_weakness": "Sprint Speed & Acceleration"}
    )
    assert plan_gen.status_code == 200
    plan = plan_gen.json()["plan"]
    assert len(plan["drills"]) >= 3

    # 3. Log progress
    prog_resp = client.put(
        f"/api/training/{plan['id']}/progress",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"progress_pct": 50}
    )
    assert prog_resp.status_code == 200

def test_performance_reports_and_pdf_generation():
    login_a = client.post("/api/auth/login", json={"email": "playera@sportiq.ai", "password": "Password123!"})
    token_a = login_a.json()["access_token"]

    matches_a = client.get("/api/matches", headers={"Authorization": f"Bearer {token_a}"}).json()["matches"]
    match_id = matches_a[0]["id"]

    # Download PDF
    pdf_resp = client.get(f"/api/reports/download/{match_id}", headers={"Authorization": f"Bearer {token_a}"})
    assert pdf_resp.status_code == 200
    assert pdf_resp.headers["content-type"] == "application/pdf"
    assert len(pdf_resp.content) > 1000 # Valid generated PDF binary

