import os
import shutil
from backend.app.core.config import settings

def get_user_storage_path(user_id: str, subfolder: str = "") -> str:
    """Ensures isolated storage structure: storage/users/{user_uuid}/{subfolder}/"""
    base = os.path.join(settings.STORAGE_DIR, "users", str(user_id))
    if subfolder:
        target = os.path.join(base, subfolder)
    else:
        target = base
    os.makedirs(target, exist_ok=True)
    return target

def initialize_user_storage(user_id: str):
    subfolders = ["profile", "matches", "videos", "analysis", "reports", "training", "ai_history"]
    for sf in subfolders:
        get_user_storage_path(user_id, sf)

def delete_user_storage(user_id: str):
    base = os.path.join(settings.STORAGE_DIR, "users", str(user_id))
    if os.path.exists(base):
        shutil.rmtree(base, ignore_errors=True)

