import os
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from contextlib import asynccontextmanager

from backend.app.core.config import settings
from backend.app.db.database import init_db

# Import all 9 sidebar module routers – alias settings module to avoid name clash
from backend.app.api import auth, profile, matches, analysis, dashboard, reports, coach, training
from backend.app.api import settings as settings_api          # <-- fixed import alias

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize SQLite database and directory structures
    init_db()
    os.makedirs(settings.STORAGE_DIR, exist_ok=True)
    yield

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    lifespan=lifespan
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include All 9 Sidebar Module API Routers
app.include_router(auth.router,         prefix=settings.API_V1_PREFIX)
app.include_router(dashboard.router,    prefix=settings.API_V1_PREFIX)
app.include_router(profile.router,      prefix=settings.API_V1_PREFIX)
app.include_router(matches.router,      prefix=settings.API_V1_PREFIX)
app.include_router(analysis.router,     prefix=settings.API_V1_PREFIX)
app.include_router(reports.router,      prefix=settings.API_V1_PREFIX)
app.include_router(coach.router,        prefix=settings.API_V1_PREFIX)
app.include_router(training.router,     prefix=settings.API_V1_PREFIX)
app.include_router(settings_api.router, prefix=settings.API_V1_PREFIX)   # <-- fixed usage

# Static Thumbnail Delivery (isolated per user, path-traversal safe)
@app.get("/api/matches/{match_id}/thumbnails/{filename}")
def get_match_thumbnail(match_id: str, filename: str):
    safe_name = os.path.basename(filename)
    users_root = os.path.join(settings.STORAGE_DIR, "users")
    if os.path.exists(users_root):
        for user_folder in os.listdir(users_root):
            candidate_path = os.path.join(users_root, user_folder, "matches", match_id, safe_name)
            if os.path.exists(candidate_path):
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
    return {"status": "ok", "app": settings.APP_NAME, "version": settings.APP_VERSION}
