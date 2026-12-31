from datetime import datetime
from sqlalchemy import (
    Column, String, Integer, Float, Text, DateTime, ForeignKey, Index
)
from sqlalchemy.orm import declarative_base, relationship

Base = declarative_base()

class User(Base):
    __tablename__ = "users"

    id = Column(String(64), primary_key=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=False)
    sport = Column(String(64), default="Football")
    position = Column(String(64), default="Midfielder")
    experience_years = Column(Integer, default=2)
    height_cm = Column(Float, default=178.0)
    weight_kg = Column(Float, default=72.0)
    dominant_foot = Column(String(32), default="Right")
    team_name = Column(String(255), default="")
    personal_goals = Column(Text, default="Improve sprint speed, defensive positioning, and ball passing accuracy.")
    notifications_enabled = Column(Integer, default=1)
    email_alerts = Column(Integer, default=1)
    role = Column(String(32), default="athlete")  # athlete, coach, admin
    subscription_tier = Column(String(32), default="free")  # free, pro, academy
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    matches = relationship("Match", back_populates="user", cascade="all, delete-orphan")
    analysis_results = relationship("AnalysisResult", back_populates="user", cascade="all, delete-orphan")
    training_plans = relationship("TrainingPlan", back_populates="user", cascade="all, delete-orphan")
    ai_conversations = relationship("AIConversation", back_populates="user", cascade="all, delete-orphan")


class Match(Base):
    __tablename__ = "matches"

    id = Column(String(64), primary_key=True)
    user_id = Column(String(64), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    sport = Column(String(64), nullable=False)
    match_date = Column(String(64), nullable=False)
    opponent = Column(String(255), default="")
    notes = Column(Text, default="")
    video_filename = Column(String(255), nullable=False)
    video_path = Column(Text, nullable=False)
    file_size_bytes = Column(Integer, default=0)
    status = Column(String(64), default="uploaded")  # uploaded, detecting_players, player_selected, analyzing, completed, failed
    error_message = Column(Text, default="")
    source_url = Column(Text, default="")
    target_jersey_number = Column(Integer, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="matches")
    detected_players = relationship("DetectedPlayer", back_populates="match", cascade="all, delete-orphan")
    analysis_results = relationship("AnalysisResult", back_populates="match", cascade="all, delete-orphan")


class DetectedPlayer(Base):
    __tablename__ = "detected_players"

    id = Column(String(64), primary_key=True)
    match_id = Column(String(64), ForeignKey("matches.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String(64), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    track_id = Column(Integer, nullable=False)
    thumbnail_url = Column(Text, nullable=False)
    jersey_color_hex = Column(String(32), default="#3b82f6")
    avg_confidence = Column(Float, default=0.0)
    detection_count = Column(Integer, default=0)
    detected_jersey_number = Column(Integer, nullable=True)
    is_selected = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)

    match = relationship("Match", back_populates="detected_players")


class AnalysisResult(Base):
    __tablename__ = "analysis_results"

    id = Column(String(64), primary_key=True)
    match_id = Column(String(64), ForeignKey("matches.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    user_id = Column(String(64), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    selected_track_id = Column(Integer, nullable=False)
    overall_score = Column(Float, nullable=False)
    speed_score = Column(Float, nullable=False)
    stamina_score = Column(Float, nullable=False)
    positioning_score = Column(Float, nullable=False)
    agility_score = Column(Float, nullable=False)
    tactical_score = Column(Float, nullable=False)
    summary = Column(Text, nullable=False)
    strengths_json = Column(Text, nullable=False)
    weaknesses_json = Column(Text, nullable=False)
    mistakes_json = Column(Text, nullable=False)
    recommendations_json = Column(Text, nullable=False)
    timestamped_events_json = Column(Text, nullable=False)
    metrics_json = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    match = relationship("Match", back_populates="analysis_results")
    user = relationship("User", back_populates="analysis_results")


class TrainingPlan(Base):
    __tablename__ = "training_plans"

    id = Column(String(64), primary_key=True)
    user_id = Column(String(64), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    sport = Column(String(64), nullable=False)
    target_weakness = Column(String(255), nullable=False)
    duration_weeks = Column(Integer, default=4)
    schedule_days = Column(String(255), nullable=False)
    difficulty = Column(String(64), default="Intermediate")
    drills_json = Column(Text, nullable=False)
    status = Column(String(64), default="active")  # active, completed, paused
    progress_pct = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="training_plans")


class AIConversation(Base):
    __tablename__ = "ai_conversations"

    id = Column(String(64), primary_key=True)
    user_id = Column(String(64), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    sender = Column(String(32), nullable=False)  # 'user' or 'coach'
    message = Column(Text, nullable=False)
    context_match_id = Column(String(64), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="ai_conversations")


class RevokedToken(Base):
    __tablename__ = "revoked_tokens"

    token_hash = Column(String(64), primary_key=True)
    revoked_at = Column(DateTime, default=datetime.utcnow)


class ProcessingJob(Base):
    __tablename__ = "processing_jobs"

    id = Column(String(64), primary_key=True)
    match_id = Column(String(64), ForeignKey("matches.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String(64), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    job_type = Column(String(64), nullable=False)  # detect_players, analyze_player
    status = Column(String(32), default="pending", index=True)  # pending, running, completed, failed
    attempts = Column(Integer, default=0)
    error_message = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
