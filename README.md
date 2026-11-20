# SportIQ – AI Sports Performance Platform

SportIQ is a complete, intelligent, secure, and production-ready sports video analysis and athlete development platform.

## Architecture
- **Backend & APIs**: FastAPI with clean modular REST routers, PBKDF2/HMAC authentication, and strict multi-tenant ownership enforcement.
- **Computer Vision Pipeline**: OpenCV background subtraction, vertical contour bounding, torso jersey dominant color clustering, velocity/acceleration tracking, and multi-sport rule engines (Football, Basketball, Cricket, Badminton, Tennis, Volleyball, Hockey).
- **Multi-Sport Engine**: Sport-specific kinematics, tactical positioning evaluation, sprint burst quantification, mistake identification, and actionable drill synthesis.
- **Reporting & PDF Generation**: ReportLab PDF generator compiling comprehensive match summaries, competency rating tables, and timestamped game events.
- **AI Coach**: Context-aware sports science assistant leveraging athlete match telemetry, weakness history, and active training plans.
- **Training Planner**: Weakness-driven drill and workout generation with progress logging and session completion metrics.
- **Storage Isolation**: Strict `storage/users/{user_uuid}/` sandboxed folders for profiles, matches, videos, reports, training, and conversations.

## Quickstart

### 1. Install Dependencies
```bash
pip install fastapi uvicorn pydantic python-multipart reportlab opencv-python-headless pillow httpx pytest
```

### 2. Run the Platform
```bash
python run.py
```
Open your browser at `http://127.0.0.1:8000`.

### 3. Run Automated Tests
```bash
python -c "from tests.test_sportiq_core import *; test_full_sportiq_workflow(); print('Tests passed!')"
```

