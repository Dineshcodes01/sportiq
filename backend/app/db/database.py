import sqlite3
import os
from contextlib import contextmanager
from backend.app.core.config import settings

def init_db():
    os.makedirs(os.path.dirname(settings.DB_PATH), exist_ok=True)
    with get_db() as conn:
        cursor = conn.cursor()
        
        # Enable WAL mode for high performance concurrency
        cursor.execute("PRAGMA journal_mode = WAL;")
        cursor.execute("PRAGMA foreign_keys = ON;")
        
        # 1. Users Table
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            email TEXT UNIQUE NOT NULL,
            hashed_password TEXT NOT NULL,
            full_name TEXT NOT NULL,
            sport TEXT DEFAULT 'Football',
            position TEXT DEFAULT 'Midfielder',
            experience_years INTEGER DEFAULT 2,
            height_cm REAL DEFAULT 178,
            weight_kg REAL DEFAULT 72,
            dominant_foot TEXT DEFAULT 'Right',
            team_name TEXT DEFAULT '',
            personal_goals TEXT DEFAULT 'Improve sprint speed, defensive positioning, and ball passing accuracy.',
            notifications_enabled INTEGER DEFAULT 1,
            email_alerts INTEGER DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """)
        
        # 2. Matches & Videos Table
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS matches (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            title TEXT NOT NULL,
            sport TEXT NOT NULL,
            match_date TEXT NOT NULL,
            opponent TEXT DEFAULT '',
            notes TEXT DEFAULT '',
            video_filename TEXT NOT NULL,
            video_path TEXT NOT NULL,
            file_size_bytes INTEGER NOT NULL,
            status TEXT DEFAULT 'uploaded', -- uploaded, detecting_players, player_selected, analyzing, completed, failed
            error_message TEXT DEFAULT '',
            source_url TEXT DEFAULT '',
            target_jersey_number INTEGER DEFAULT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        """)
        
        # 3. Detected Candidates / Players in Match Video
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS detected_players (
            id TEXT PRIMARY KEY,
            match_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            track_id INTEGER NOT NULL,
            thumbnail_url TEXT NOT NULL,
            jersey_color_hex TEXT DEFAULT '#3b82f6',
            avg_confidence REAL DEFAULT 0.0,
            detection_count INTEGER DEFAULT 0,
            detected_jersey_number INTEGER DEFAULT NULL,
            is_selected INTEGER DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        """)

        # 4. Analysis Results Table
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS analysis_results (
            id TEXT PRIMARY KEY,
            match_id TEXT UNIQUE NOT NULL,
            user_id TEXT NOT NULL,
            selected_track_id INTEGER NOT NULL,
            overall_score REAL NOT NULL,
            speed_score REAL NOT NULL,
            stamina_score REAL NOT NULL,
            positioning_score REAL NOT NULL,
            agility_score REAL NOT NULL,
            tactical_score REAL NOT NULL,
            summary TEXT NOT NULL,
            strengths_json TEXT NOT NULL,
            weaknesses_json TEXT NOT NULL,
            mistakes_json TEXT NOT NULL,
            recommendations_json TEXT NOT NULL,
            timestamped_events_json TEXT NOT NULL,
            metrics_json TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        """)
        
        # 5. Training Plans & Sessions
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS training_plans (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            title TEXT NOT NULL,
            sport TEXT NOT NULL,
            target_weakness TEXT NOT NULL,
            duration_weeks INTEGER DEFAULT 4,
            schedule_days TEXT NOT NULL,
            difficulty TEXT DEFAULT 'Intermediate',
            drills_json TEXT NOT NULL,
            status TEXT DEFAULT 'active', -- active, completed, paused
            progress_pct INTEGER DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        """)
        
        # 6. AI Coach Conversation History
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS ai_conversations (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            sender TEXT NOT NULL, -- 'user' or 'coach'
            message TEXT NOT NULL,
            context_match_id TEXT DEFAULT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        """)

        # Indexes for fast querying & security
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_matches_user ON matches(user_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_detected_match ON detected_players(match_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_analysis_user ON analysis_results(user_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_training_user ON training_plans(user_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_ai_user ON ai_conversations(user_id);")
        
        conn.commit()

@contextmanager
def get_db():
    conn = sqlite3.connect(settings.DB_PATH, timeout=30.0)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()

