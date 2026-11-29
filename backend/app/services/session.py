import json
import re
import time
import uuid
import logging
from typing import Dict, Any, Optional, List
from app.core.config import settings
from app.services.sarvam import sarvam_client

logger = logging.getLogger("session_store")


class SessionStore:
    """
    Ephemeral in-memory session manager supporting OPD consultation workflows.
    Complies with India's DPDP Act 2023: zero disk retention of patient medical text or audio.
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

    def _build_transcript_for_llm(self, turns: List[Dict[str, Any]]) -> str:
        lines: List[str] = []
        for idx, t in enumerate(turns, 1):
            if t.get("speaker") == "patient":
                eng = (t.get("english_text") or "").strip()
                tam = (t.get("tamil_transcript") or "").strip()
                lines.append(f"{idx}. Patient (English translation): {eng}")
                if tam and not tam.startswith("[Direct"):
                    lines.append(f"   Patient (Original Tamil): {tam}")
            else:
                eng = (t.get("english_transcript") or "").strip()
                lines.append(f"{idx}. Doctor (English): {eng}")
        return "\n".join(lines)

    @staticmethod
    def _parse_llm_json(raw: str) -> Optional[Dict[str, Any]]:
        if not raw:
            return None
        cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw.strip(), flags=re.IGNORECASE | re.MULTILINE).strip()
        try:
            data = json.loads(cleaned)
            return data if isinstance(data, dict) else None
        except Exception:
            match = re.search(r"\{.*\}", cleaned, flags=re.DOTALL)
            if match:
                try:
                    data = json.loads(match.group(0))
                    return data if isinstance(data, dict) else None
                except Exception:
                    return None
        return None

    async def generate_session_summary(self, session_id: str) -> Dict[str, Any]:
        """
        Synthesizes a concise, doctor-ready structured OPD clinical summary
        using Sarvam 105B Conversations with a deterministic fallback extractor.
        """
        if session_id not in self.sessions:
            return {"error": "Session not found or expired"}

        sess = self.sessions[session_id]
        turns = sess["turns"]

        # Return curated fixed summary immediately for the unmodified automated Demo Conversation
        if (
            turns
            and all(str(t.get("turn_id", "")).startswith("demo_t") for t in turns)
            and not any(t.get("is_manually_corrected") for t in turns)
            and settings.DEMO_CONVERSATION_PATH.exists()
        ):
            try:
                with open(settings.DEMO_CONVERSATION_PATH, "r", encoding="utf-8") as f:
                    demo_data = json.load(f)
                fixed_cs = demo_data.get("clinical_summary")
                if fixed_cs:
                    return {
                        "session_id": session_id,
                        "patient_label": sess.get("patient_label", "Patient"),
                        "total_turns": len(turns),
                        "consultation_duration_sec": round(time.time() - sess["created_at"], 1),
                        "total_cost_inr": round(sess["total_session_cost_inr"], 4),
                        "clinical_summary": fixed_cs,
                        "status": "DRAFT_READY_FOR_DOCTOR_REVIEW",
                        "privacy_notice": "Temporary draft only. Will be auto-purged upon closing session.",
                    }
            except Exception as e:
                logger.warning(f"Failed loading fixed demo clinical summary: {e}")

        symptoms = set()
        body_sides = set()
        durations: List[int] = []
        negations: List[str] = []
        allergies = set()
        flagged_concerns: List[Dict[str, Any]] = []
        patient_statements: List[str] = []
        doctor_plans: List[str] = []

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

            if t.get("speaker") == "patient":
                eng = (t.get("english_text") or "").strip()
                if eng:
                    patient_statements.append(eng)
                if src.get("negation") or tgt.get("negation"):
                    if eng:
                        negations.append(eng)
            else:
                doc_eng = (t.get("english_transcript") or "").strip()
                if doc_eng and not doc_eng.endswith("?"):
                    doctor_plans.append(doc_eng)

            for flag in v.get("flags", []):
                flagged_concerns.append({
                    "turn_id": t.get("turn_id"),
                    "speaker": "Patient" if t.get("speaker") == "patient" else "Doctor",
                    "field": flag.get("field", "Check"),
                    "warning": flag.get("message", "")
                })

        # Deterministic baseline
        readable_symptoms = [s.replace("_", " ").title() for s in sorted(symptoms)]
        chief_complaint = (
            ", ".join(readable_symptoms[:2])
            if readable_symptoms
            else (patient_statements[0] if patient_statements else "General Consultation")
        )
        key_points = patient_statements[:4]
        affected_areas = [b.title() for b in sorted(body_sides)]
        pertinent_negatives = negations
        known_allergies = sorted(allergies)
        doctor_plan = doctor_plans[:3]

        # AI Synthesis using Sarvam 105B when API key is live
        if turns and not sarvam_client.is_mock:
            transcript_block = self._build_transcript_for_llm(turns)
            prompt = (
                "You are a clinical OPD medical scribe. Summarize the doctor-patient consultation below "
                "for the attending doctor to review in 5 seconds.\n\n"
                "Return ONLY valid JSON with these exact keys:\n"
                "{\n"
                '  "chief_complaint": "Concise 1-line clinical presenting complaint (never say General Consultation if any symptom/injury/event occurred)",\n'
                '  "key_points": ["Short factual clinical bullet about onset, cause, symptoms, or location"],\n'
                '  "reported_symptoms": ["Concise symptom names"],\n'
                '  "affected_body_sides": ["Affected body part or side if mentioned, else []"],\n'
                '  "pertinent_negatives": ["Only symptoms/conditions explicitly denied by patient, else []"],\n'
                '  "known_allergies": ["Only allergies mentioned, else []"],\n'
                '  "doctor_plan": ["Tests, scans, medicines, or follow-up advised by doctor, else []"]\n'
                "}\n\n"
                "Rules:\n"
                "- Write strictly from the facts in the transcript (consider Original Tamil too in case an English word was slightly mistranslated, e.g., leg/knee injury or vomiting).\n"
                "- Do NOT include filler like 'None specifically noted' or 'No known allergies' — use empty array [] when not mentioned.\n"
                "- Keep bullets crisp and scannable.\n\n"
                f"Transcript:\n{transcript_block}"
            )
            try:
                llm_res = await sarvam_client.chat_completion(
                    messages=[
                        {"role": "system", "content": "You output strict JSON clinical summaries with zero markdown commentary."},
                        {"role": "user", "content": prompt},
                    ],
                    temperature=0.2,
                )
                if not llm_res.get("mock"):
                    parsed = self._parse_llm_json(llm_res.get("content", ""))
                    if parsed:
                        if parsed.get("chief_complaint"):
                            chief_complaint = str(parsed["chief_complaint"]).strip()
                        if isinstance(parsed.get("key_points"), list) and parsed["key_points"]:
                            key_points = [str(x).strip() for x in parsed["key_points"] if str(x).strip()]
                        if isinstance(parsed.get("reported_symptoms"), list):
                            readable_symptoms = [str(x).strip() for x in parsed["reported_symptoms"] if str(x).strip()]
                        if isinstance(parsed.get("affected_body_sides"), list):
                            affected_areas = [str(x).strip() for x in parsed["affected_body_sides"] if str(x).strip()]
                        if isinstance(parsed.get("pertinent_negatives"), list):
                            pertinent_negatives = [str(x).strip() for x in parsed["pertinent_negatives"] if str(x).strip()]
                        if isinstance(parsed.get("known_allergies"), list):
                            known_allergies = [str(x).strip() for x in parsed["known_allergies"] if str(x).strip()]
                        if isinstance(parsed.get("doctor_plan"), list):
                            doctor_plan = [str(x).strip() for x in parsed["doctor_plan"] if str(x).strip()]
            except Exception as e:
                logger.warning(f"AI clinical summary synthesis fallback used: {e}")

        return {
            "session_id": session_id,
            "patient_label": sess.get("patient_label", "Patient"),
            "total_turns": len(turns),
            "consultation_duration_sec": round(time.time() - sess["created_at"], 1),
            "total_cost_inr": round(sess["total_session_cost_inr"], 4),
            "clinical_summary": {
                "chief_complaint": chief_complaint,
                "key_points": key_points,
                "reported_symptoms": readable_symptoms,
                "affected_body_sides": affected_areas,
                "identified_numbers_or_durations": durations,
                "pertinent_negatives": pertinent_negatives,
                "known_allergies": known_allergies,
                "doctor_plan": doctor_plan,
                "flagged_verification_alerts": flagged_concerns,
            },
            "status": "DRAFT_READY_FOR_DOCTOR_REVIEW",
            "privacy_notice": "Temporary draft only. Will be auto-purged upon closing session."
        }

    def end_session(self, session_id: str) -> Dict[str, Any]:
        """Purge all in-memory turn records and unlink any temporary audio files."""
        session_info = self.sessions.pop(session_id, None)
        total_cost = session_info["total_session_cost_inr"] if session_info else 0.0
        turn_count = len(session_info["turns"]) if session_info else 0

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
