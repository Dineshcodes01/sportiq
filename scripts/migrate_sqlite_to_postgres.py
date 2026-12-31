"""
Safe SQLite -> PostgreSQL Data Migration Script for SportIQ
------------------------------------------------------------
Copies all existing records from storage/sportiq.db into a PostgreSQL database
specified by the DATABASE_URL environment variable, preserving IDs and foreign keys.

Usage (from project root):
    set DATABASE_URL=postgresql://user:pass@host:5432/sportiq_db
    python scripts/migrate_sqlite_to_postgres.py

Safety:
  - Read-only on SQLite (never deletes or modifies source data).
  - Uses ON CONFLICT DO NOTHING so re-running is idempotent and never overwrites.
  - Never prints DATABASE_URL or credentials.
"""

import os
import sys
import sqlite3

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from sqlalchemy import create_engine, text
from backend.app.db.models import Base

TABLES_IN_ORDER = [
    "users",
    "matches",
    "detected_players",
    "analysis_results",
    "training_plans",
    "ai_conversations",
    "revoked_tokens",
]


def main():
    pg_url = os.getenv("DATABASE_URL", "").strip()
    if not pg_url:
        print("ERROR: DATABASE_URL environment variable is not set.")
        sys.exit(1)

    if pg_url.startswith("postgres://"):
        pg_url = pg_url.replace("postgres://", "postgresql://", 1)

    sqlite_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "storage", "sportiq.db"))
    if not os.path.exists(sqlite_path):
        print(f"ERROR: Source SQLite database not found at {sqlite_path}")
        sys.exit(1)

    print("Connecting to PostgreSQL and ensuring schema exists...")
    pg_engine = create_engine(pg_url, pool_pre_ping=True)
    Base.metadata.create_all(bind=pg_engine)

    src = sqlite3.connect(sqlite_path)
    src.row_factory = sqlite3.Row

    with pg_engine.begin() as pg_conn:
        for table in TABLES_IN_ORDER:
            try:
                rows = src.execute(f"SELECT * FROM {table}").fetchall()
            except sqlite3.OperationalError:
                print(f"  [SKIP] Table '{table}' not present in SQLite.")
                continue

            if not rows:
                print(f"  [EMPTY] Table '{table}' (0 rows).")
                continue

            cols = rows[0].keys()
            col_list = ", ".join(cols)
            param_list = ", ".join(f":{c}" for c in cols)
            stmt = text(f"INSERT INTO {table} ({col_list}) VALUES ({param_list}) ON CONFLICT DO NOTHING")

            payload = [dict(r) for r in rows]
            pg_conn.execute(stmt, payload)
            print(f"  [OK] Migrated {len(payload)} row(s) into '{table}'.")

    src.close()
    print("Migration completed safely. Source SQLite database was not modified.")


if __name__ == "__main__":
    main()
