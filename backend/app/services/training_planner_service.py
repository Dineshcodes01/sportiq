import json
import uuid
from typing import Dict, List

class TrainingPlannerService:
    @staticmethod
    def generate_plan_from_analysis(sport: str, weaknesses: List[str], target_weakness: str = None) -> Dict:
        """
        Dynamically generates structured training schedules tailored to real sports weakness metrics.
        """
        sport_clean = sport.lower()
        weakness_target = target_weakness if target_weakness else (weaknesses[0] if weaknesses else "Overall Conditioning")
        
        drills = []
        if "speed" in weakness_target.lower() or "acceleration" in weakness_target.lower():
            drills = [
                {"name": "Resisted Sprint Accelerations", "duration_min": 20, "sets": 5, "reps": "20m", "intensity": "High", "focus": "Initial drive phase and ground contact time"},
                {"name": "Flying 30m Speed Runs", "duration_min": 15, "sets": 4, "reps": "30m", "intensity": "Maximal", "focus": "Top-end speed mechanics & hip height"},
                {"name": "Plyometric Box Drop Jumps", "duration_min": 15, "sets": 4, "reps": "6 reps", "intensity": "High", "focus": "Reactive stretch-shortening cycle"}
            ]
        elif "stamina" in weakness_target.lower() or "endurance" in weakness_target.lower() or "fatigue" in weakness_target.lower():
            drills = [
                {"name": "15s On / 15s Off Interval Shuttles", "duration_min": 25, "sets": 3, "reps": "8 intervals", "intensity": "High", "focus": "Match-specific aerobic power"},
                {"name": "Tempo Box-to-Box Runs", "duration_min": 20, "sets": 4, "reps": "4 mins", "intensity": "Moderate-High", "focus": "Lactate threshold endurance"},
                {"name": "Active Recovery Core Circuit", "duration_min": 15, "sets": 3, "reps": "45s holds", "intensity": "Low-Moderate", "focus": "Trunk posture under fatigue"}
            ]
        elif "position" in weakness_target.lower() or "lane" in weakness_target.lower() or "spatial" in weakness_target.lower():
            drills = [
                {"name": "Reactive 4-Cone Transition Grid", "duration_min": 20, "sets": 4, "reps": "45s", "intensity": "Moderate", "focus": "Body orientation and quick hip turns"},
                {"name": "Shadow Defensive Stance Shuffles", "duration_min": 15, "sets": 5, "reps": "30s", "intensity": "High", "focus": "Center of gravity and lane denial"},
                {"name": "Scanning Under Pressure Drill", "duration_min": 20, "sets": 4, "reps": "10 passes", "intensity": "Moderate", "focus": "Pre-receipt awareness checks"}
            ]
        else: # General sport-specific conditioning
            drills = [
                {"name": f"{sport} Agility Ladder Footwork", "duration_min": 15, "sets": 5, "reps": "5 patterns", "intensity": "Moderate", "focus": "Foot speed & coordination"},
                {"name": "Sport-Specific Kinetic Reaction Sprints", "duration_min": 20, "sets": 6, "reps": "15m", "intensity": "High", "focus": "Visual cue acceleration"},
                {"name": "Mobility & Dynamic Cool Down", "duration_min": 15, "sets": 1, "reps": "Full Body", "intensity": "Low", "focus": "Injury prevention & flexibility"}
            ]

        return {
            "title": f"Personalized {sport} Improvement Plan: {weakness_target[:35]}",
            "sport": sport,
            "target_weakness": weakness_target,
            "duration_weeks": 4,
            "difficulty": "Intermediate",
            "schedule_days": "Monday, Wednesday, Friday",
            "drills": drills
        }

training_planner_service = TrainingPlannerService()

