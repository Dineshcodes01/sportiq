"""
SportIQ Deep-Learning Player Tracking & Pose Estimation Module
--------------------------------------------------------------
Integrates:
  - Ultralytics YOLOv8 + ByteTrack for multi-object player tracking
  - MediaPipe Pose for skeletal joint-angle biomechanics

Gracefully reports availability so lightweight environments (e.g. Render free tier)
can fall back to the OpenCV MOG2 engine without crashing.
"""

import logging
import math
from typing import Any, Dict, List, Optional, Tuple

logger = logging.getLogger("sportiq.dl_tracker")

try:
    from ultralytics import YOLO  # type: ignore
    HAS_YOLO = True
except Exception:
    YOLO = None
    HAS_YOLO = False

try:
    import mediapipe as mp  # type: ignore
    HAS_MEDIAPIPE = True
except Exception:
    mp = None
    HAS_MEDIAPIPE = False


def _calc_angle(a: Tuple[float, float], b: Tuple[float, float], c: Tuple[float, float]) -> float:
    """Returns angle ABC in degrees (0-180)."""
    ba = (a[0] - b[0], a[1] - b[1])
    bc = (c[0] - b[0], c[1] - b[1])
    dot = ba[0] * bc[0] + ba[1] * bc[1]
    mag_a = math.hypot(*ba)
    mag_b = math.hypot(*bc)
    if mag_a == 0 or mag_b == 0:
        return 0.0
    cos_val = max(-1.0, min(1.0, dot / (mag_a * mag_b)))
    return round(math.degrees(math.acos(cos_val)), 1)


class DeepLearningTracker:
    def __init__(self, model_name: str = "yolov8n.pt"):
        self.model_name = model_name
        self._yolo = None
        self._pose = None

    def get_status(self) -> Dict[str, Any]:
        return {
            "yolo_bytetrack": HAS_YOLO,
            "mediapipe_pose": HAS_MEDIAPIPE,
            "active_mode": "deep_learning" if (HAS_YOLO and HAS_MEDIAPIPE) else "opencv_fallback",
        }

    def _load_yolo(self):
        if self._yolo is None and HAS_YOLO and YOLO is not None:
            logger.info(f"Loading YOLO model: {self.model_name}")
            self._yolo = YOLO(self.model_name)
        return self._yolo

    def _load_pose(self):
        if self._pose is None and HAS_MEDIAPIPE and mp is not None:
            self._pose = mp.solutions.pose.Pose(
                static_image_mode=False,
                model_complexity=1,
                min_detection_confidence=0.5,
                min_tracking_confidence=0.5,
            )
        return self._pose

    def track_players(self, video_path: str, max_frames: int = 180) -> List[Dict]:
        """Runs YOLOv8 + ByteTrack person tracking (COCO class 0)."""
        model = self._load_yolo()
        if model is None:
            return []

        import cv2
        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            return []

        tracks: Dict[int, Dict] = {}
        frame_idx = 0
        try:
            while cap.isOpened() and frame_idx < max_frames:
                ret, frame = cap.read()
                if not ret:
                    break
                results = model.track(frame, persist=True, tracker="bytetrack.yaml", classes=[0], verbose=False)
                if results and results[0].boxes is not None and results[0].boxes.id is not None:
                    ids = results[0].boxes.id.int().cpu().tolist()
                    boxes = results[0].boxes.xyxy.cpu().tolist()
                    confs = results[0].boxes.conf.cpu().tolist()
                    for tid, box, conf in zip(ids, boxes, confs):
                        entry = tracks.setdefault(tid, {"track_id": tid, "frames": [], "confidences": []})
                        entry["frames"].append({"frame": frame_idx, "bbox": [round(x, 1) for x in box]})
                        entry["confidences"].append(float(conf))
                frame_idx += 1
        finally:
            cap.release()

        output = []
        for tid, data in tracks.items():
            avg_conf = sum(data["confidences"]) / max(1, len(data["confidences"]))
            output.append({
                "track_id": tid,
                "detection_count": len(data["frames"]),
                "avg_confidence": round(avg_conf, 3),
                "sample_bbox": data["frames"][0]["bbox"] if data["frames"] else None,
            })
        return sorted(output, key=lambda x: int(x["detection_count"]), reverse=True)

    def estimate_pose_angles(self, frame_bgr) -> Optional[Dict[str, float]]:
        """Extracts knee and elbow flexion angles from a player crop using MediaPipe Pose."""
        pose = self._load_pose()
        if pose is None or frame_bgr is None or frame_bgr.size == 0:
            return None
        import cv2
        rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
        res = pose.process(rgb)
        if not res.pose_landmarks:
            return None

        lm = res.pose_landmarks.landmark
        pt = lambda idx: (lm[idx].x, lm[idx].y)
        return {
            "left_knee_deg": _calc_angle(pt(23), pt(25), pt(27)),
            "right_knee_deg": _calc_angle(pt(24), pt(26), pt(28)),
            "left_elbow_deg": _calc_angle(pt(11), pt(13), pt(15)),
            "right_elbow_deg": _calc_angle(pt(12), pt(14), pt(16)),
        }


dl_tracker = DeepLearningTracker()
