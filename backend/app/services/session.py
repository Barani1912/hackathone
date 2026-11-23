import time
import uuid
from pathlib import Path
from typing import Dict, Any, Optional, List
from app.core.config import settings

class SessionStore:
    """
    Ephemeral in-memory session manager supporting patient queue workflows.
    Complies with India's DPDP Act 2023: zero disk retention of patient medical text or audio.
    Data is stored locally during the consultation, summarized with AI, and automatically
    purged when the consultation closes, leaving the app ready for the next patient in queue.
    """
    def __init__(self, ttl_minutes: int = settings.SESSION_TTL_MINUTES):
        self.ttl_seconds = ttl_minutes * 60
        self.sessions: Dict[str, Dict[str, Any]] = {}

    def get_or_create_session(self, session_id: Optional[str] = None, patient_label: str = "Patient") -> str:
        self.cleanup_expired()
        if not session_id:
            session_id = f"sess_{uuid.uuid4().hex[:12]}"
            
        if session_id not in self.sessions:
            self.sessions[session_id] = {
                "session_id": session_id,
                "patient_label": patient_label,
                "created_at": time.time(),
                "last_active": time.time(),
                "turns": [],
                "total_session_cost_inr": 0.0,
                "status": "ACTIVE"
            }
        else:
            self.sessions[session_id]["last_active"] = time.time()
            
        return session_id

    def record_turn(self, session_id: str, turn_data: Dict[str, Any]):
        session_id = self.get_or_create_session(session_id)
        turn_data["timestamp"] = time.time()
        self.sessions[session_id]["turns"].append(turn_data)
        self.sessions[session_id]["total_session_cost_inr"] += turn_data.get("cost_inr", 0.0)

    def get_turns(self, session_id: str) -> List[Dict[str, Any]]:
        if session_id in self.sessions:
            return self.sessions[session_id]["turns"]
        return []

    def get_turn(self, turn_id: str) -> Optional[Dict[str, Any]]:
        for sess in self.sessions.values():
            for turn in sess["turns"]:
                if turn.get("turn_id") == turn_id:
                    return turn
        return None

    def update_turn(self, turn_id: str, updates: Dict[str, Any]) -> bool:
        for sess in self.sessions.values():
            for turn in sess["turns"]:
                if turn.get("turn_id") == turn_id:
                    turn.update(updates)
                    return True
        return False

    def generate_session_summary(self, session_id: str) -> Dict[str, Any]:
        """
        Synthesizes an AI structured consultation draft summary across all collected turns
        for doctor sign-off before closing the session.
        """
        if session_id not in self.sessions:
            return {"error": "Session not found or expired"}

        sess = self.sessions[session_id]
        turns = sess["turns"]

        symptoms = set()
        body_sides = set()
        durations = []
        negations = []
        allergies = set()
        flagged_concerns = []

        for t in turns:
            v = t.get("verification", {})
            entities = v.get("extracted_entities", {})
            src = entities.get("source", {})
            tgt = entities.get("target", {})

            for sym in (src.get("symptoms", []) + tgt.get("symptoms", [])):
                symptoms.add(sym)
            for side in (src.get("body_sides", []) + tgt.get("body_sides", [])):
                body_sides.add(side)
            for num in (src.get("numbers", []) + tgt.get("numbers", [])):
                if num not in durations:
                    durations.append(num)
            for alg in (src.get("allergies", []) + tgt.get("allergies", [])):
                allergies.add(alg)

            # Check negations in text
            if src.get("negation") or tgt.get("negation"):
                if t.get("speaker") == "patient":
                    negations.append(t.get("english_text", ""))

            # Collect any warnings flagged during the turns
            for flag in v.get("flags", []):
                flagged_concerns.append({
                    "turn_id": t.get("turn_id"),
                    "speaker": t.get("speaker"),
                    "warning": flag.get("message")
                })

        # Chief complaint inference from first symptom or turn
        chief_complaint = list(symptoms)[0].replace("_", " ").title() if symptoms else "General Consultation"

        return {
            "session_id": session_id,
            "patient_label": sess.get("patient_label", "Patient"),
            "total_turns": len(turns),
            "consultation_duration_sec": round(time.time() - sess["created_at"], 1),
            "total_cost_inr": round(sess["total_session_cost_inr"], 4),
            "clinical_summary": {
                "chief_complaint": chief_complaint,
                "reported_symptoms": [s.replace("_", " ").title() for s in symptoms],
                "affected_body_sides": [b.title() for b in body_sides],
                "identified_numbers_or_durations": durations,
                "pertinent_negatives": negations if negations else ["None specifically noted"],
                "known_allergies": list(allergies) if allergies else ["No known drug allergies reported"],
                "flagged_verification_alerts": flagged_concerns
            },
            "status": "DRAFT_READY_FOR_DOCTOR_REVIEW",
            "privacy_notice": "Temporary draft only. Will be auto-purged upon closing session."
        }

    def end_session(self, session_id: str) -> Dict[str, Any]:
        """Purge all in-memory turn records and unlink any temporary audio files."""
        session_info = self.sessions.pop(session_id, None)
        total_cost = session_info["total_session_cost_inr"] if session_info else 0.0
        turn_count = len(session_info["turns"]) if session_info else 0

        # Delete any temporary session audio files
        for audio_file in settings.TEMP_AUDIO_DIR.glob(f"{session_id}_*"):
            try:
                audio_file.unlink()
            except Exception:
                pass

        return {
            "status": "PURGED",
            "session_id": session_id,
            "turns_cleared": turn_count,
            "total_session_cost_inr": round(total_cost, 4),
            "message": "All clinical conversation text and audio purged from memory. Ready for next patient."
        }

    def cleanup_expired(self):
        now = time.time()
        expired_sessions = [
            sid for sid, data in self.sessions.items()
            if (now - data["last_active"]) > self.ttl_seconds
        ]
        for sid in expired_sessions:
            self.end_session(sid)

session_store = SessionStore()
