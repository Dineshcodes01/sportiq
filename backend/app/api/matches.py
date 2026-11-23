import os
import uuid
import shutil
from fastapi import APIRouter, HTTPException, Depends, UploadFile, File, Form, BackgroundTasks
from backend.app.api.deps import get_current_user
from backend.app.db.database import get_db
from backend.app.services.storage_service import get_user_storage_path
from backend.app.cv_engine.engine import sports_cv_engine

from typing import Optional
from pydantic import BaseModel
import urllib.request
import yt_dlp

router = APIRouter(prefix="/matches", tags=["Matches & Video Analysis"])

SUPPORTED_EXTENSIONS = {".mp4", ".mov", ".avi", ".mkv", ".webm"}
SUPPORTED_MIME_TYPES = {
    "video/mp4", "video/quicktime", "video/x-msvideo", "video/x-matroska", "video/webm", "application/octet-stream"
}

# Magic bytes signature validation for secure binary inspection
VIDEO_MAGIC_BYTES = [
    b"\x00\x00\x00",     # MP4 / MOV (ftyp atom)
    b"RIFF",             # AVI
    b"\x1a\x45\xdf\xa3", # MKV / WEBM (EBML)
]

class ImportLinkRequest(BaseModel):
    video_url: str
    title: str
    sport: str = "Football"
    match_date: str
    opponent: Optional[str] = ""
    notes: Optional[str] = ""
    jersey_number: Optional[int] = None

def extract_live_stream_url(video_url: str) -> str:
    """
    Extracts the direct live HTTP video stream URL from YouTube, Vimeo, or direct links
    WITHOUT downloading the entire video file to disk.
    OpenCV VideoCapture directly reads from this stream URL.
    """
    if video_url.lower().endswith((".mp4", ".mov", ".avi", ".mkv", ".webm")):
        return video_url

    ydl_opts = {
        'format': 'bestvideo[height<=720][ext=mp4]+bestaudio/best[height<=720]/best',
        'quiet': True,
        'no_warnings': True
    }
    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        info = ydl.extract_info(video_url, download=False)
        formats = [
            f for f in info.get('formats', [])
            if f.get('vcodec') != 'none' and f.get('url') and f.get('height', 0) in (360, 480, 720)
        ]
        if formats:
            return formats[0]['url']
        # Fallback to direct stream url or original
        return info.get('url') or (formats[0]['url'] if formats else video_url)

def process_video_detection_background(match_id: str, user_id: str, video_path: str, target_jersey_number: Optional[int] = None, sport: str = "Football", title: str = ""):
    """Detects candidate players, identifies jersey numbers, and extracts preview thumbnails."""
    try:
        user_matches_storage = get_user_storage_path(user_id, f"matches/{match_id}")
        candidates = sports_cv_engine.detect_players_in_video(video_path, user_matches_storage, target_jersey_number, sport=sport, video_title=title)
        
        with get_db() as conn:
            cursor = conn.cursor()
            for cand in candidates:
                cand_id = str(uuid.uuid4())
                cursor.execute("""
                    INSERT INTO detected_players (id, match_id, user_id, track_id, thumbnail_url, jersey_color_hex, avg_confidence, detection_count, detected_jersey_number)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, (
                    cand_id, match_id, user_id, cand["track_id"],
                    f"/api/matches/{match_id}/thumbnails/{cand['thumbnail_filename']}",
                    cand["jersey_color_hex"], cand["avg_confidence"], cand["detection_count"],
                    cand.get("detected_jersey_number")
                ))
            
            cursor.execute("UPDATE matches SET status = 'detecting_players', error_message = '' WHERE id = ?", (match_id,))
            conn.commit()
    except Exception as e:
        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute("UPDATE matches SET status = 'failed', error_message = ? WHERE id = ?", (str(e), match_id))
            conn.commit()

def process_link_download_and_detection(match_id: str, user_id: str, video_url: str, output_path_no_ext: str, target_jersey_number: Optional[int] = None, sport: str = "Football", title: str = ""):
    """
    Zero-Download Online Stream Ingestion:
    Extracts live stream descriptor and feeds directly to OpenCV without filling disk or requiring ffmpeg merging!
    """
    try:
        # 1. Resolve live stream URL
        stream_url = extract_live_stream_url(video_url)

        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                UPDATE matches SET video_filename = 'online_stream.mp4', video_path = ?, file_size_bytes = 0, status = 'detecting_players'
                WHERE id = ?
            """, (stream_url, match_id))
            conn.commit()

        # 2. Run computer vision player & jersey detection directly over stream
        user_matches_storage = get_user_storage_path(user_id, f"matches/{match_id}")
        candidates = sports_cv_engine.detect_players_in_video(stream_url, user_matches_storage, target_jersey_number, sport=sport, video_title=title)

        with get_db() as conn:
            cursor = conn.cursor()
            for cand in candidates:
                cand_id = str(uuid.uuid4())
                cursor.execute("""
                    INSERT INTO detected_players (id, match_id, user_id, track_id, thumbnail_url, jersey_color_hex, avg_confidence, detection_count, detected_jersey_number)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, (
                    cand_id, match_id, user_id, cand["track_id"],
                    f"/api/matches/{match_id}/thumbnails/{cand['thumbnail_filename']}",
                    cand["jersey_color_hex"], cand["avg_confidence"], cand["detection_count"],
                    cand.get("detected_jersey_number")
                ))
            cursor.execute("UPDATE matches SET status = 'detecting_players', error_message = '' WHERE id = ?", (match_id,))
            conn.commit()

    except Exception as e:
        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute("UPDATE matches SET status = 'failed', error_message = ? WHERE id = ?", (str(e), match_id))
            conn.commit()

@router.post("/upload")
async def upload_match(
    background_tasks: BackgroundTasks,
    title: str = Form(...),
    sport: str = Form("Football"),
    match_date: str = Form(...),
    opponent: str = Form(""),
    notes: str = Form(""),
    jersey_number: Optional[int] = Form(None),
    video: UploadFile = File(...),
    current_user: dict = Depends(get_current_user)
):
    user_id = current_user["id"]
    
    # 1. Sanitize file name and validate extension
    original_name = os.path.basename(video.filename or "video.mp4")
    ext = os.path.splitext(original_name)[1].lower()
    if ext not in SUPPORTED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported format: {ext}. Allowed formats: {', '.join(sorted(SUPPORTED_EXTENSIONS))}"
        )

    # 2. Check Content-Type header if provided
    if video.content_type and video.content_type not in SUPPORTED_MIME_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid MIME content type: {video.content_type}. Video files only."
        )

    match_id = str(uuid.uuid4())
    user_video_dir = get_user_storage_path(user_id, "videos")
    save_filename = f"{match_id}{ext}"
    save_path = os.path.join(user_video_dir, save_filename)

    # 3. Stream and enforce size limit
    total_bytes = 0
    max_size = 500 * 1024 * 1024  # 500MB
    chunk_size = 1024 * 1024       # 1MB chunks

    with open(save_path, "wb") as buffer:
        while True:
            chunk = await video.read(chunk_size)
            if not chunk:
                break
            total_bytes += len(chunk)
            if total_bytes > max_size:
                buffer.close()
                if os.path.exists(save_path):
                    os.remove(save_path)
                raise HTTPException(status_code=413, detail="Video exceeds maximum allowed size (500MB)")
            buffer.write(chunk)

    if total_bytes < 100:
        if os.path.exists(save_path):
            os.remove(save_path)
        raise HTTPException(status_code=400, detail="Uploaded file is empty or corrupted")

    # 4. Binary magic signature inspection
    with open(save_path, "rb") as check_f:
        header = check_f.read(32)
        valid_magic = any(magic in header for magic in VIDEO_MAGIC_BYTES)
        if not valid_magic and not (header.startswith(b"\x00") or b"ftyp" in header or b"moov" in header):
            check_f.close()
            if os.path.exists(save_path):
                os.remove(save_path)
            raise HTTPException(status_code=400, detail="Uploaded file header does not match valid video signatures.")

    file_size = total_bytes

    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO matches (id, user_id, title, sport, match_date, opponent, notes, video_filename, video_path, file_size_bytes, target_jersey_number, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'uploaded')
        """, (match_id, user_id, title, sport, match_date, opponent, notes, save_filename, save_path, file_size, jersey_number))
        conn.commit()

    # Trigger background player detection
    background_tasks.add_task(process_video_detection_background, match_id, user_id, save_path, jersey_number, sport, title)

    return {
        "message": "Match video uploaded successfully. Candidate player detection started.",
        "match_id": match_id,
        "jersey_number": jersey_number,
        "status": "uploaded"
    }

@router.post("/import-link")
async def import_match_link(
    req: ImportLinkRequest,
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(get_current_user)
):
    user_id = current_user["id"]
    if not req.video_url.startswith(("http://", "https://")):
        raise HTTPException(status_code=400, detail="Invalid video link URL")

    match_id = str(uuid.uuid4())
    user_video_dir = get_user_storage_path(user_id, "videos")
    output_path_no_ext = os.path.join(user_video_dir, match_id)

    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO matches (id, user_id, title, sport, match_date, opponent, notes, video_filename, video_path, file_size_bytes, source_url, target_jersey_number, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, '', '', 0, ?, ?, 'downloading')
        """, (match_id, user_id, req.title, req.sport, req.match_date, req.opponent, req.notes, req.video_url, req.jersey_number))
        conn.commit()

    background_tasks.add_task(
        process_link_download_and_detection,
        match_id,
        user_id,
        req.video_url,
        output_path_no_ext,
        req.jersey_number,
        req.sport,
        req.title
    )

    return {
        "message": "Video link queued for download and jersey detection.",
        "match_id": match_id,
        "jersey_number": req.jersey_number,
        "status": "downloading"
    }

@router.get("")
def list_matches(current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM matches WHERE user_id = ? ORDER BY created_at DESC", (user_id,))
        rows = cursor.fetchall()
        
        matches = []
        for r in rows:
            m = dict(r)
            # Fetch analysis if completed
            cursor.execute("SELECT * FROM analysis_results WHERE match_id = ?", (m["id"],))
            ar = cursor.fetchone()
            if ar:
                m["has_analysis"] = True
                m["overall_score"] = ar["overall_score"]
            else:
                m["has_analysis"] = False
                m["overall_score"] = None
            matches.append(m)

    return {"matches": matches}

@router.get("/{match_id}")
def get_match_detail(match_id: str, current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    with get_db() as conn:
        cursor = conn.cursor()
        # Enforce server-side user ownership validation
        cursor.execute("SELECT * FROM matches WHERE id = ? AND user_id = ?", (match_id, user_id))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Match not found or unauthorized")
        
        match_data = dict(row)
        
        cursor.execute("SELECT * FROM detected_players WHERE match_id = ? AND user_id = ?", (match_id, user_id))
        candidates = [dict(c) for c in cursor.fetchall()]
        match_data["candidates"] = candidates

        cursor.execute("SELECT * FROM analysis_results WHERE match_id = ? AND user_id = ?", (match_id, user_id))
        analysis_row = cursor.fetchone()
        if analysis_row:
            import json
            ar = dict(analysis_row)
            ar["strengths"] = json.loads(ar["strengths_json"])
            ar["weaknesses"] = json.loads(ar["weaknesses_json"])
            ar["mistakes"] = json.loads(ar["mistakes_json"])
            ar["recommendations"] = json.loads(ar["recommendations_json"])
            ar["timestamped_events"] = json.loads(ar["timestamped_events_json"])
            ar["metrics"] = json.loads(ar["metrics_json"])
            match_data["analysis"] = ar
        else:
            match_data["analysis"] = None

    return {"match": match_data}

@router.delete("/{match_id}")
def delete_match(match_id: str, current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT video_path FROM matches WHERE id = ? AND user_id = ?", (match_id, user_id))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Match not found or unauthorized")
        
        video_path = row["video_path"]
        if os.path.exists(video_path):
            try:
                os.remove(video_path)
            except Exception:
                pass
        
        match_folder = get_user_storage_path(user_id, f"matches/{match_id}")
        if os.path.exists(match_folder):
            shutil.rmtree(match_folder, ignore_errors=True)

        cursor.execute("DELETE FROM matches WHERE id = ? AND user_id = ?", (match_id, user_id))
        conn.commit()

    return {"message": "Match deleted successfully"}

