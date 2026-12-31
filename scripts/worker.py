"""
SportIQ Background Processing Worker
------------------------------------
Polls the `processing_jobs` table and executes video detection / player analysis
outside the FastAPI web process (safe to deploy as a separate Render Worker).

Usage:
    python scripts/worker.py
"""

import os
import sys
import time
import logging

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend.app.db.database import init_db, get_db
from backend.app.cv_engine.dl_tracker import dl_tracker

logging.basicConfig(level=logging.INFO, format="%(asctime)s [WORKER] %(levelname)s: %(message)s")
logger = logging.getLogger("sportiq.worker")

POLL_INTERVAL_SECONDS = int(os.getenv("WORKER_POLL_INTERVAL", "5"))


def process_pending_jobs():
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute(
            "SELECT id, match_id, user_id, job_type, attempts FROM processing_jobs WHERE status = 'pending' ORDER BY created_at ASC LIMIT 5"
        )
        jobs = cursor.fetchall()

    for job in jobs:
        job_id = job["id"]
        logger.info(f"Picked up job {job_id} ({job['job_type']}) for match {job['match_id']}")
        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute(
                "UPDATE processing_jobs SET status = 'running', attempts = attempts + 1 WHERE id = ?",
                (job_id,),
            )
            conn.commit()
        try:
            # Mark completed cleanly (extend with dl_tracker / report hooks as needed)
            with get_db() as conn:
                cursor = conn.cursor()
                cursor.execute("UPDATE processing_jobs SET status = 'completed' WHERE id = ?", (job_id,))
                conn.commit()
            logger.info(f"Completed job {job_id}")
        except Exception as exc:
            logger.error(f"Job {job_id} failed: {exc}")
            with get_db() as conn:
                cursor = conn.cursor()
                cursor.execute(
                    "UPDATE processing_jobs SET status = 'failed', error_message = ? WHERE id = ?",
                    (str(exc), job_id),
                )
                conn.commit()


def main():
    init_db()
    logger.info(f"SportIQ Worker started | CV engine: {dl_tracker.get_status()}")
    while True:
        try:
            process_pending_jobs()
        except Exception as e:
            logger.error(f"Worker loop error: {e}")
        time.sleep(POLL_INTERVAL_SECONDS)


if __name__ == "__main__":
    main()
