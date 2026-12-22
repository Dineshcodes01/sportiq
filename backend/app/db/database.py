import os
import re
from contextlib import contextmanager
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, scoped_session
from backend.app.core.config import settings
from backend.app.db.models import Base

def get_engine_url():
    """Returns database connection URL, adjusting postgres:// to postgresql:// for SQLAlchemy compatibility."""
    raw_url = settings.DATABASE_URL.strip()
    if raw_url:
        # Render PostgreSQL URLs commonly start with postgres:// which SQLAlchemy 1.4+ deprecated
        if raw_url.startswith("postgres://"):
            return raw_url.replace("postgres://", "postgresql://", 1)
        return raw_url
    
    # Fallback to SQLite (local development)
    os.makedirs(os.path.dirname(settings.DB_PATH), exist_ok=True)
    return f"sqlite:///{settings.DB_PATH}"

DATABASE_URI = get_engine_url()

connect_args = {}
if DATABASE_URI.startswith("sqlite"):
    connect_args = {"check_same_thread": False, "timeout": 30}
else:
    # PostgreSQL pool settings for production
    connect_args = {"connect_timeout": 15}

engine = create_engine(
    DATABASE_URI,
    connect_args=connect_args,
    pool_pre_ping=True,
    pool_size=10 if not DATABASE_URI.startswith("sqlite") else 5,
    max_overflow=20 if not DATABASE_URI.startswith("sqlite") else 10,
)

SessionLocal = scoped_session(sessionmaker(autocommit=False, autoflush=False, bind=engine))

class RowAdapter:
    """Wrapper that enables dict(row), row['key'], and row.key access for seamless compatibility."""
    def __init__(self, d: dict):
        self._d = d

    def __getitem__(self, item):
        if isinstance(item, int):
            return list(self._d.values())[item]
        return self._d.get(item)

    def __iter__(self):
        return iter(self._d.items())

    def keys(self):
        return self._d.keys()

    def values(self):
        return self._d.values()

    def items(self):
        return self._d.items()

    def get(self, k, default=None):
        return self._d.get(k, default)

    def __getattr__(self, name):
        if name in self._d:
            return self._d[name]
        raise AttributeError(f"'RowAdapter' object has no attribute '{name}'")


class DBConnectionProxy:
    """Provides a compatible interface for executing queries using SQLAlchemy while supporting existing cursor/conn patterns."""
    def __init__(self, session):
        self.session = session

    def cursor(self):
        return self

    def execute(self, query: str, params: tuple = ()):
        # Convert ? placeholders to :p0, :p1 for SQLAlchemy portability
        param_dict = {}
        if "?" in query:
            parts = query.split("?")
            new_query = []
            for i, part in enumerate(parts[:-1]):
                new_query.append(part)
                param_name = f"param_{i}"
                new_query.append(f":{param_name}")
                param_dict[param_name] = params[i] if i < len(params) else None
            new_query.append(parts[-1])
            formatted_query = "".join(new_query)
        else:
            formatted_query = query
            if isinstance(params, dict):
                param_dict = params
            elif isinstance(params, (list, tuple)) and params:
                param_dict = {f"param_{i}": val for i, val in enumerate(params)}

        self._last_result = self.session.execute(text(formatted_query), param_dict)
        return self

    def fetchone(self):
        if not hasattr(self, "_last_result") or not self._last_result:
            return None
        row = self._last_result.mappings().fetchone()
        if row is None:
            return None
        return RowAdapter(dict(row))

    def fetchall(self):
        if not hasattr(self, "_last_result") or not self._last_result:
            return []
        rows = self._last_result.mappings().fetchall()
        return [RowAdapter(dict(r)) for r in rows]

    def commit(self):
        self.session.commit()

    def rollback(self):
        self.session.rollback()

    def close(self):
        pass


@contextmanager
def get_db():
    """Context manager for database sessions, compatible with both PostgreSQL and SQLite."""
    session = SessionLocal()
    proxy = DBConnectionProxy(session)
    try:
        yield proxy
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()

def get_orm_db():
    """FastAPI dependency for ORM session injection."""
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()

def init_db():
    """Initializes tables using SQLAlchemy ORM models."""
    os.makedirs(settings.STORAGE_DIR, exist_ok=True)
    if DATABASE_URI.startswith("sqlite"):
        os.makedirs(os.path.dirname(settings.DB_PATH), exist_ok=True)
    
    # Create all defined tables with indexes and constraints
    Base.metadata.create_all(bind=engine)
