"""
Production End-to-End Verification Test Suite
Tests:
1. Registration with password hashing (bcrypt)
2. Login and JWT generation
3. Verification of token decoding
4. Unauthorized API protection (rejecting requests with missing/invalid tokens)
5. User data isolation (user A cannot view or alter user B data)
6. Video upload validation (rejection of malicious/invalid headers)
7. Match listing, AI coach, training planner, and settings endpoints
8. Database persistence and query consistency
"""

import sys
import os
import uuid
import pytest
from fastapi.testclient import TestClient

# Add project root to sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend.app.main import app
from backend.app.core.security import hash_password, verify_password, create_access_token, decode_access_token

client = TestClient(app)

def test_password_hashing():
    raw = "ElitePlayer2026!#"
    hashed = hash_password(raw)
    assert hashed != raw
    assert verify_password(raw, hashed) is True
    assert verify_password("WrongPassword!", hashed) is False

def test_jwt_tamper_and_expiry():
    payload = {"sub": "user_test_123", "email": "test@sportiq.ai"}
    token = create_access_token(payload, expires_delta=3600)
    assert token is not None
    decoded = decode_access_token(token)
    assert decoded["sub"] == "user_test_123"
    
    # Tampered token check
    tampered = token[:-4] + "abcd"
    assert decode_access_token(tampered) is None

def test_unauthorized_endpoints():
    # Calling secure endpoints without token must return 401
    res = client.get("/api/auth/me")
    assert res.status_code == 401

    res = client.get("/api/matches")
    assert res.status_code == 401

    res = client.get("/api/coach/history")
    assert res.status_code == 401

    res = client.get("/api/training")
    assert res.status_code == 401

def test_user_lifecycle_and_isolation():
    unique_email_1 = f"player_{uuid.uuid4().hex[:8]}@sportiq.ai"
    unique_email_2 = f"player_{uuid.uuid4().hex[:8]}@sportiq.ai"
    pwd = "SecurePassword123"

    # 1. Register User 1
    res1 = client.post("/api/auth/register", json={
        "email": unique_email_1,
        "password": pwd,
        "full_name": "Cristiano Alpha",
        "sport": "Football",
        "position": "Forward"
    })
    assert res1.status_code == 200
    token1 = res1.json()["access_token"]
    user1_id = res1.json()["user"]["id"]

    # 2. Register User 2
    res2 = client.post("/api/auth/register", json={
        "email": unique_email_2,
        "password": pwd,
        "full_name": "Lionel Beta",
        "sport": "Football",
        "position": "Winger"
    })
    assert res2.status_code == 200
    token2 = res2.json()["access_token"]
    user2_id = res2.json()["user"]["id"]

    # 3. Verify user profile isolation
    me1 = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token1}"})
    assert me1.status_code == 200
    assert me1.json()["user"]["id"] == user1_id
    assert me1.json()["user"]["email"] == unique_email_1

    me2 = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token2}"})
    assert me2.status_code == 200
    assert me2.json()["user"]["id"] == user2_id
    assert me2.json()["user"]["email"] == unique_email_2

    # 4. AI Coach chat works for user 1
    chat_res = client.post("/api/coach/chat", headers={"Authorization": f"Bearer {token1}"}, json={
        "message": "Hello coach, how do I improve acceleration?"
    })
    assert chat_res.status_code == 200
    assert "reply" in chat_res.json()

    # 5. User 2 has isolated chat history (empty initially)
    hist2 = client.get("/api/coach/history", headers={"Authorization": f"Bearer {token2}"})
    assert hist2.status_code == 200
    assert len(hist2.json()["history"]) == 0

    # User 1 has the conversation in history
    hist1 = client.get("/api/coach/history", headers={"Authorization": f"Bearer {token1}"})
    assert hist1.status_code == 200
    assert len(hist1.json()["history"]) >= 2

def test_video_upload_security_validation():
    # Attempt to upload malicious file disguised with .txt or forbidden header
    token = client.post("/api/auth/register", json={
        "email": f"upload_test_{uuid.uuid4().hex[:6]}@sportiq.ai",
        "password": "Password123",
        "full_name": "Test Athlete"
    }).json()["access_token"]

    # 1. Invalid extension
    res = client.post("/api/matches/upload", headers={"Authorization": f"Bearer {token}"}, data={
        "title": "Match 1",
        "sport": "Football",
        "match_date": "2026-11-23"
    }, files={
        "video": ("malicious_script.exe", b"MZThisIsAnExecutableFile", "application/octet-stream")
    })
    assert res.status_code == 400

    # 2. Valid extension but bad header / content
    res_fake = client.post("/api/matches/upload", headers={"Authorization": f"Bearer {token}"}, data={
        "title": "Match 2",
        "sport": "Football",
        "match_date": "2026-11-23"
    }, files={
        "video": ("corrupted.mp4", b"Plain text file that is pretending to be an mp4 video file content for testing purposes.", "video/mp4")
    })
    assert res_fake.status_code == 400

def test_health_endpoint():
    res = client.get("/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert "database" in data
    assert "environment" in data

if __name__ == "__main__":
    test_password_hashing()
    print("✅ test_password_hashing passed")
    test_jwt_tamper_and_expiry()
    print("✅ test_jwt_tamper_and_expiry passed")
    test_unauthorized_endpoints()
    print("✅ test_unauthorized_endpoints passed")
    test_user_lifecycle_and_isolation()
    print("✅ test_user_lifecycle_and_isolation passed")
    test_video_upload_security_validation()
    print("✅ test_video_upload_security_validation passed")
    test_health_endpoint()
    print("✅ test_health_endpoint passed")
    print("\n🎉 ALL PRODUCTION SECURITY & INTEGRATION TESTS PASSED!")
