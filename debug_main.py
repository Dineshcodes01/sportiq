import sys, urllib.request, json

sys.path.insert(0,'c:/Users/djdhi/OneDrive/Documents/sports iq')

# --- 1. Check all module files import without errors ---
print("=" * 55)
print("STEP 1: Import validation for all 9 API modules")
print("=" * 55)
modules = ['auth','profile','matches','analysis','dashboard','reports','coach','training']
for mod in modules:
    try:
        m = __import__(f'backend.app.api.{mod}', fromlist=[mod])
        routes = [r for r in m.router.routes if hasattr(r,'methods')]
        print(f"  ✅ {mod:12s} — {len(routes)} route(s): {[r.path for r in routes]}")
    except Exception as e:
        print(f"  ❌ {mod:12s} — IMPORT ERROR: {e}")

try:
    from backend.app.api import settings as settings_api
    routes = [r for r in settings_api.router.routes if hasattr(r,'methods')]
    print(f"  ✅ {'settings':12s} — {len(routes)} route(s): {[r.path for r in routes]}")
except Exception as e:
    print(f"  ❌ {'settings':12s} — IMPORT ERROR: {e}")

# --- 2. Check live server ---
print()
print("=" * 55)
print("STEP 2: Live server route verification")
print("=" * 55)
try:
    with urllib.request.urlopen("http://127.0.0.1:8000/openapi.json", timeout=5) as resp:
        spec = json.loads(resp.read())
    paths = sorted(spec.get("paths", {}).keys())
    print(f"  Live routes registered: {len(paths)}")
    for p in paths:
        print(f"    {p}")
except Exception as e:
    print(f"  ❌ Could not reach server: {e}")
    print("     Start server with: uvicorn backend.app.main:app --host 127.0.0.1 --port 8000")

# --- 3. Check main.py for config issues ---
print()
print("=" * 55)
print("STEP 3: main.py config check")
print("=" * 55)
try:
    from backend.app.core.config import settings
    print(f"  ✅ API_V1_PREFIX : {settings.API_V1_PREFIX}")
    print(f"  ✅ STORAGE_DIR   : {settings.STORAGE_DIR}")
    print(f"  ✅ DB_PATH       : {settings.DB_PATH}")
    print(f"  ✅ GEMINI KEY    : {'SET ✓' if settings.GEMINI_API_KEY else 'NOT SET (fallback active)'}")
    print(f"  ✅ OPENAI KEY    : {'SET ✓' if settings.OPENAI_API_KEY else 'NOT SET'}")
except Exception as e:
    print(f"  ❌ Config error: {e}")

print()
print("=" * 55)
print("STEP 4: DB schema check")
print("=" * 55)
try:
    from backend.app.db.database import get_db
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
        tables = [r[0] for r in cur.fetchall()]
        print(f"  Tables found: {tables}")
        required = ['users','matches','detected_players','analysis_results','training_plans','ai_conversations']
        for t in required:
            status = "✅" if t in tables else "❌ MISSING"
            print(f"  {status} {t}")
except Exception as e:
    print(f"  ❌ DB error: {e}")

print()
print("All checks complete.")

