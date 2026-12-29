import os
import logging
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
from contextlib import asynccontextmanager

from backend.app.core.config import settings
from backend.app.core.middleware import SecurityRateLimitMiddleware
from backend.app.db.database import init_db

# Configure structured logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("sportiq")

# Import all 9 sidebar module routers – alias settings module to avoid name clash
from backend.app.api import auth, profile, matches, analysis, dashboard, reports, coach, training
from backend.app.api import settings as settings_api

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize database tables and migrations
    logger.info("Starting SportIQ application engine...")
    try:
        init_db()
        logger.info("Database schema initialized and verified successfully.")
    except Exception as e:
        logger.error(f"Database initialization error: {e}")
    
    os.makedirs(settings.STORAGE_DIR, exist_ok=True)
    yield
    logger.info("Shutting down SportIQ application engine.")

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    lifespan=lifespan,
    docs_url="/docs" if settings.ENVIRONMENT != "production" else None,
    redoc_url="/redoc" if settings.ENVIRONMENT != "production" else None,
)

# 1. Custom Security & Rate Limiting Middleware
app.add_middleware(SecurityRateLimitMiddleware, requests_per_minute=120)

# 2. CORS Middleware
allowed_origins = [o.strip() for o in settings.ALLOWED_ORIGINS.split(",") if o.strip()]
if not allowed_origins or "*" in allowed_origins:
    allowed_origins = ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

# 3. Global Exception Handler (prevents leaking internal stack traces)
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled error on {request.method} {request.url.path}: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred. Please try again later."}
    )

# 4. Include All 9 Sidebar Module API Routers
app.include_router(auth.router,         prefix=settings.API_V1_PREFIX)
app.include_router(dashboard.router,    prefix=settings.API_V1_PREFIX)
app.include_router(profile.router,      prefix=settings.API_V1_PREFIX)
app.include_router(matches.router,      prefix=settings.API_V1_PREFIX)
app.include_router(analysis.router,     prefix=settings.API_V1_PREFIX)
app.include_router(reports.router,      prefix=settings.API_V1_PREFIX)
app.include_router(coach.router,        prefix=settings.API_V1_PREFIX)
app.include_router(training.router,     prefix=settings.API_V1_PREFIX)
app.include_router(settings_api.router, prefix=settings.API_V1_PREFIX)

# Static Thumbnail Delivery (isolated per user, path-traversal safe)
@app.get("/api/matches/{match_id}/thumbnails/{filename}")
def get_match_thumbnail(match_id: str, filename: str):
    # Enforce safe basename to prevent path traversal attacks
    safe_name = os.path.basename(filename)
    safe_match_id = os.path.basename(match_id)
    users_root = os.path.join(settings.STORAGE_DIR, "users")
    if os.path.exists(users_root):
        for user_folder in os.listdir(users_root):
            candidate_path = os.path.join(users_root, user_folder, "matches", safe_match_id, safe_name)
            if os.path.exists(candidate_path) and os.path.isfile(candidate_path):
                return FileResponse(candidate_path)
    raise HTTPException(status_code=404, detail="Thumbnail not found")

# Serve Frontend static assets
frontend_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "frontend"))
static_path = os.path.join(frontend_path, "static")
if os.path.exists(static_path):
    app.mount("/static", StaticFiles(directory=static_path), name="static")

@app.get("/")
def serve_index():
    index_file = os.path.join(frontend_path, "index.html")
    if os.path.exists(index_file):
        return FileResponse(index_file)
    return {"message": "SportIQ Backend Running. Frontend index.html not found."}

@app.get("/health")
def health_check():
    from backend.app.services.cloud_storage import cloud_storage
    from backend.app.cv_engine.dl_tracker import dl_tracker
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "database": "postgresql" if settings.DATABASE_URL else "sqlite",
        "environment": settings.ENVIRONMENT,
        "cloud_storage": "s3_r2" if cloud_storage.is_enabled() else "local_fallback",
        "cv_engine": dl_tracker.get_status(),
    }
