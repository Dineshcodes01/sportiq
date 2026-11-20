"""
AI Coach API — /api/coach
Provides personalized, context-aware sports coaching backed by real player data.
"""

import uuid
import json
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional

from backend.app.api.deps import get_current_user
from backend.app.db.database import get_db
from backend.app.services.ai_coach_service import ai_coach_service

router = APIRouter(prefix="/coach", tags=["AI Coach"])


class ChatRequest(BaseModel):
    message: str
    match_id: Optional[str] = None   # optional — provide to focus on a specific match


# ------------------------------------------------------------------ #
#  GET  /api/coach/history                                            #
# ------------------------------------------------------------------ #
@router.get("/history")
def get_chat_history(current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute(
            "SELECT * FROM ai_conversations WHERE user_id = ? ORDER BY created_at ASC",
            (user_id,)
        )
        rows = [dict(r) for r in cursor.fetchall()]
    return {"history": rows}


# ------------------------------------------------------------------ #
#  POST /api/coach/chat                                               #
# ------------------------------------------------------------------ #
@router.post("/chat")
def chat_with_coach(req: ChatRequest, current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    message = req.message.strip()

    if not message:
        raise HTTPException(status_code=400, detail="Message cannot be empty")

    with get_db() as conn:
        cursor = conn.cursor()

        # 1. Save player's message immediately
        user_msg_id = str(uuid.uuid4())
        cursor.execute(
            """INSERT INTO ai_conversations (id, user_id, sender, message, context_match_id)
               VALUES (?, ?, 'user', ?, ?)""",
            (user_msg_id, user_id, message, req.match_id)
        )
        conn.commit()

        # 2. Fetch last 8 conversation turns for context
        cursor.execute(
            """SELECT id, sender, message, created_at
               FROM ai_conversations
               WHERE user_id = ?
               ORDER BY created_at DESC LIMIT 8""",
            (user_id,)
        )
        history = list(reversed([dict(r) for r in cursor.fetchall()]))

        # 3. Fetch recent matches WITH analysis (up to 3)
        cursor.execute(
            """SELECT
                   m.id, m.title, m.sport, m.match_date, m.opponent,
                   ar.overall_score, ar.speed_score, ar.stamina_score,
                   ar.positioning_score, ar.agility_score, ar.tactical_score,
                   ar.summary,
                   ar.strengths_json, ar.weaknesses_json,
                   ar.mistakes_json, ar.recommendations_json,
                   ar.timestamped_events_json
               FROM matches m
               JOIN analysis_results ar ON m.id = ar.match_id
               WHERE m.user_id = ?
               ORDER BY m.created_at DESC
               LIMIT 3""",
            (user_id,)
        )
        recent_matches = []
        for row in cursor.fetchall():
            m = dict(row)
            m["analysis"] = {
                "overall_score":      m.pop("overall_score"),
                "speed_score":        m.pop("speed_score"),
                "stamina_score":      m.pop("stamina_score"),
                "positioning_score":  m.pop("positioning_score"),
                "agility_score":      m.pop("agility_score"),
                "tactical_score":     m.pop("tactical_score"),
                "summary":            m.pop("summary"),
                "strengths":    json.loads(m.pop("strengths_json",    "[]")),
                "weaknesses":   json.loads(m.pop("weaknesses_json",   "[]")),
                "mistakes":     json.loads(m.pop("mistakes_json",     "[]")),
                "recommendations": json.loads(m.pop("recommendations_json", "[]")),
                "timestamped_events": json.loads(m.pop("timestamped_events_json", "[]")),
            }
            recent_matches.append(m)

        # 4. If a specific match was requested, inject it at the top (even if no analysis yet)
        if req.match_id:
            already_included = any(m["id"] == req.match_id for m in recent_matches)
            if not already_included:
                cursor.execute(
                    "SELECT id, title, sport, match_date, opponent FROM matches WHERE id = ? AND user_id = ?",
                    (req.match_id, user_id)
                )
                focused = cursor.fetchone()
                if focused:
                    recent_matches.insert(0, {**dict(focused), "analysis": None})

        # 5. Fetch active training plans
        cursor.execute(
            "SELECT * FROM training_plans WHERE user_id = ? AND status = 'active' ORDER BY created_at DESC LIMIT 2",
            (user_id,)
        )
        training_plans = [dict(p) for p in cursor.fetchall()]

    # 6. Generate AI coaching response
    ai_response = ai_coach_service.generate_response(
        player_profile=current_user,
        recent_matches=recent_matches,
        training_plans=training_plans,
        conversation_history=history,
        user_message=message
    )

    # 7. Save coach reply
    with get_db() as conn:
        cursor = conn.cursor()
        coach_msg_id = str(uuid.uuid4())
        cursor.execute(
            """INSERT INTO ai_conversations (id, user_id, sender, message, context_match_id)
               VALUES (?, ?, 'coach', ?, ?)""",
            (coach_msg_id, user_id, ai_response, req.match_id)
        )
        conn.commit()

    return {
        "reply":    ai_response,
        "sender":   "coach",
        "id":       coach_msg_id,
        "has_data": len(recent_matches) > 0
    }


# ------------------------------------------------------------------ #
#  DELETE /api/coach/history                                          #
# ------------------------------------------------------------------ #
@router.delete("/history")
def clear_chat_history(current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("DELETE FROM ai_conversations WHERE user_id = ?", (user_id,))
        conn.commit()
    return {"message": "Chat history cleared successfully"}


# ------------------------------------------------------------------ #
#  GET  /api/coach/suggestions                                        #
# (Quick-start prompt suggestions based on player's weaknesses)      #
# ------------------------------------------------------------------ #
@router.get("/suggestions")
def get_coaching_suggestions(current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    sport   = current_user.get("sport", "Football")

    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute(
            """SELECT ar.weaknesses_json, ar.overall_score
               FROM analysis_results ar
               JOIN matches m ON ar.match_id = m.id
               WHERE ar.user_id = ?
               ORDER BY m.created_at DESC LIMIT 1""",
            (user_id,)
        )
        row = cursor.fetchone()

    suggestions = []
    if row:
        weaknesses = json.loads(row["weaknesses_json"] or "[]")
        score = row["overall_score"]
        if weaknesses:
            suggestions.append(f"How can I improve my {weaknesses[0].lower()}?")
        if len(weaknesses) > 1:
            suggestions.append(f"Give me drills to fix my {weaknesses[1].lower()}")
        suggestions.append(f"My overall score is {score}/100 — what should I focus on first?")

    # Add sport-specific defaults if not enough suggestions
    defaults = {
        "Football":    ["How do I improve my sprint speed?", "Tips for defensive positioning?", "Best drills for passing accuracy?"],
        "Basketball":  ["How do I improve my vertical jump?", "Best ball-handling drills?", "How to read the defense better?"],
        "Volleyball":  ["How do I spike harder?", "Improve my serve consistency?", "Tips for reading the setter?"],
        "Cricket":     ["How to improve my batting footwork?", "Best drills for fast bowling?", "How to judge line and length better?"],
        "Badminton":   ["How to improve my smash speed?", "Best footwork drills?", "How to control the net game?"],
    }
    for d in defaults.get(sport, defaults["Football"]):
        if d not in suggestions:
            suggestions.append(d)

    return {"suggestions": suggestions[:5]}
