import uuid
import json
import base64
from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Request
from typing import Optional, Dict, Any, List
from app.services.sarvam import sarvam_client
from app.services.verifier import verifier
from app.services.session import session_store
from app.services.budget import budget_guard
from app.core.config import settings
from pydantic import BaseModel

router = APIRouter()

class CorrectionRequest(BaseModel):
    turn_id: str
    corrected_text: str
    session_id: Optional[str] = None
    target_language: str = "ta"
    regenerate_audio: bool = True
    strict_live: bool = False


class PredefinedTurnRequest(BaseModel):
    session_id: Optional[str] = None
    question_id: str
    english_text: str
    tamil_text: str
    audio_url: Optional[str] = ""

async def _extract_payload_and_audio(request: Request, fallback_audio: Optional[UploadFile] = None):
    """
    Extracts session_id, audio bytes, mime type, and strict_live flag from either:
    1. JSON body with base64 audio_data / audio_base64
    2. Multipart form data with audio_file
    """
    content_type = request.headers.get("content-type", "")
    
    if "application/json" in content_type:
        try:
            body = await request.json()
        except Exception:
            body = {}
        raw_b64 = body.get("audio_data") or body.get("audio_base64") or ""
        try:
            audio_bytes = base64.b64decode(raw_b64) if raw_b64 else b""
        except Exception:
            audio_bytes = b""
        session_id = body.get("session_id")
        eval_mode = body.get("evaluation_mode", "two_stage")
        mime = body.get("mime_type", "audio/wav")
        demo_scenario = body.get("demo_scenario")
        spoken_text = (body.get("spoken_text") or "").strip() or None
        strict_live = bool(body.get("strict_live", False))
        return audio_bytes, session_id, eval_mode, mime, demo_scenario, spoken_text, strict_live

    # Multipart or form-data
    form = await request.form()
    session_id = form.get("session_id")
    eval_mode = form.get("evaluation_mode", "two_stage")
    mime = "audio/wav"
    demo_scenario = form.get("demo_scenario")
    spoken_text = (form.get("spoken_text") or "").strip() or None if isinstance(form.get("spoken_text"), str) else None
    strict_live = str(form.get("strict_live", "")).lower() in ("1", "true", "yes")

    audio_bytes = b""
    uploaded = form.get("audio_file") or fallback_audio
    if uploaded and hasattr(uploaded, "read"):
        audio_bytes = await uploaded.read()
        mime = getattr(uploaded, "content_type", "audio/wav")
    
    return audio_bytes, session_id, eval_mode, mime, demo_scenario, spoken_text, strict_live


def _audio_ext(mime: str) -> str:
    clean = (mime or "audio/wav").split(";")[0].strip()
    ext = clean.split("/")[-1].strip().lower() if "/" in clean else "wav"
    return ext if ext in ("wav", "mp3", "m4a", "mp4", "webm", "ogg", "aac", "flac") else "wav"

@router.post("/patient/speech")
async def patient_speech_intake(
    request: Request,
    audio_file: Optional[UploadFile] = File(None),
    session_id: Optional[str] = Form(None),
    evaluation_mode: str = Form("two_stage")
):
    """
    Flow A: Patient speaks Tamil.
    Accepts both multipart audio_file AND base64 JSON payload.
    1. Saaras v4 transcribes Tamil audio to Tamil text (or direct translates).
    2. Mayura v1 translates Tamil text to English text.
    3. VerificationEngine checks negation, numbers, sides, symptoms.
    4. Records turn in ephemeral session store.
    """
    audio_bytes, req_session_id, eval_mode, mime, demo_scenario, spoken_text, strict_live = await _extract_payload_and_audio(request, audio_file)
    active_session_id = session_store.get_or_create_session(req_session_id or session_id)
    turn_id = f"turn_{uuid.uuid4().hex[:10]}"
    ext = _audio_ext(mime)

    try:
        if spoken_text:
            stt_res = {"transcript": spoken_text, "cost_inr": 0.0, "mock": sarvam_client.is_mock}
            tamil_transcript = spoken_text
            trans_res = await sarvam_client.translate_text(
                tamil_transcript,
                source_lang="ta-IN",
                target_lang="en-IN",
                demo_scenario=demo_scenario,
                strict_live=strict_live,
            )
            english_text = trans_res["translated_text"]
            trans_cost = trans_res.get("cost_inr", 0.0)
        elif eval_mode == "two_stage":
            stt_res = await sarvam_client.speech_to_text(
                audio_bytes,
                filename=f"patient.{ext}",
                mode="transcribe",
                language_code="ta-IN",
                demo_scenario=demo_scenario,
                strict_live=strict_live,
            )
            tamil_transcript = stt_res["transcript"]
            
            trans_res = await sarvam_client.translate_text(
                tamil_transcript,
                source_lang="ta-IN",
                target_lang="en-IN",
                demo_scenario=demo_scenario,
                strict_live=strict_live,
            )
            english_text = trans_res["translated_text"]
            trans_cost = trans_res.get("cost_inr", 0.0)
        else:
            stt_res = await sarvam_client.speech_to_text(
                audio_bytes,
                filename=f"patient.{ext}",
                mode="translate",
                language_code="ta-IN",
                strict_live=strict_live,
            )
            english_text = stt_res["transcript"]
            tamil_transcript = "[Direct Speech Translation Mode - No Source Transcript]"
            trans_cost = 0.0
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e))

    verification_res = verifier.verify_turn(
        source_text=tamil_transcript,
        target_text=english_text,
        source_lang="ta",
        target_lang="en"
    )

    cost = stt_res.get("cost_inr", 0.0) + trans_cost
    turn_data = {
        "turn_id": turn_id,
        "speaker": "patient",
        "tamil_transcript": tamil_transcript,
        "english_text": english_text,
        "verification": verification_res,
        "is_manually_corrected": False,
        "cost_inr": cost
    }

    session_store.record_turn(active_session_id, turn_data)
    budget_status = budget_guard.get_status()

    return {
        "turn_id": turn_id,
        "session_id": active_session_id,
        "tamil_transcript": tamil_transcript,
        "original_tamil": tamil_transcript,
        "english_text": english_text,
        "demo_mode": bool(stt_res.get("mock") or sarvam_client.is_mock),
        "verification_status": verification_res.get("status", "VERIFIED"),
        "flags": verification_res.get("flags", []),
        "verification": verification_res,
        "confidence": 0.95,
        "cost_inr": round(cost, 4),
        "turn_cost_inr": round(cost, 4),
        "total_budget_spent_inr": budget_status["total_spent_inr"],
        "remaining_budget_inr": budget_status["remaining_budget_inr"]
    }

@router.post("/doctor/speech")
async def doctor_speech_intake(
    request: Request,
    audio_file: Optional[UploadFile] = File(None),
    session_id: Optional[str] = Form(None)
):
    """
    Flow B: Doctor speaks English.
    Accepts both multipart audio_file AND base64 JSON payload.
    1. Saaras v4 transcribes English audio.
    2. Mayura v1 translates English text to Tamil.
    3. Round-trip back-translation verifies meaning.
    4. Bulbul v4 Flash synthesizes Tamil speech.
    """
    audio_bytes, req_session_id, _, mime, demo_scenario, spoken_text, strict_live = await _extract_payload_and_audio(request, audio_file)
    active_session_id = session_store.get_or_create_session(req_session_id or session_id)
    turn_id = f"turn_{uuid.uuid4().hex[:10]}"
    ext = _audio_ext(mime)

    try:
        # 1. Transcribe Doctor's English speech (or accept explicit spoken_text in web fallback)
        if spoken_text:
            stt_res = {"transcript": spoken_text, "cost_inr": 0.0, "mock": sarvam_client.is_mock}
            english_transcript = spoken_text
        else:
            stt_res = await sarvam_client.speech_to_text(
                audio_bytes,
                filename=f"doctor.{ext}",
                mode="transcribe",
                language_code="en-IN",
                demo_scenario=demo_scenario,
                strict_live=strict_live,
            )
            english_transcript = stt_res["transcript"]

        # 2. Translate English to Tamil
        trans_res = await sarvam_client.translate_text(
            english_transcript,
            source_lang="en-IN",
            target_lang="ta-IN",
            demo_scenario=demo_scenario,
            strict_live=strict_live,
        )
        tamil_text = trans_res["translated_text"]

        # 3. Back-translation verification check
        back_trans = await sarvam_client.translate_text(
            tamil_text,
            source_lang="ta-IN",
            target_lang="en-IN",
            strict_live=strict_live,
        )
        back_english = back_trans["translated_text"]
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e))
    
    verification_res = verifier.verify_turn(
        source_text=english_transcript,
        target_text=back_english,
        source_lang="en",
        target_lang="en"
    )

    # 4. Synthesize spoken Tamil audio with Bulbul
    tts_res = await sarvam_client.text_to_speech(tamil_text, target_lang="ta-IN")

    total_cost = (
        stt_res.get("cost_inr", 0.0) +
        trans_res.get("cost_inr", 0.0) +
        back_trans.get("cost_inr", 0.0) +
        tts_res.get("cost_inr", 0.0)
    )

    turn_data = {
        "turn_id": turn_id,
        "speaker": "doctor",
        "english_transcript": english_transcript,
        "tamil_text": tamil_text,
        "back_translation": back_english,
        "audio_url": tts_res.get("audio_url", ""),
        "tts_audio_b64": tts_res.get("audio_base64", ""),
        "verification": verification_res,
        "is_manually_corrected": False,
        "cost_inr": total_cost
    }

    session_store.record_turn(active_session_id, turn_data)
    budget_status = budget_guard.get_status()

    return {
        "turn_id": turn_id,
        "session_id": active_session_id,
        "original_english": english_transcript,
        "english_transcript": english_transcript,
        "tamil_text": tamil_text,
        "back_translation": back_english,
        "audio_url": tts_res.get("audio_url", ""),
        "tts_audio_b64": tts_res.get("audio_base64", ""),
        "audio_mime": tts_res.get("audio_mime", "audio/wav"),
        "demo_mode": bool(stt_res.get("mock") or sarvam_client.is_mock),
        "verification_status": verification_res.get("status", "VERIFIED"),
        "flags": verification_res.get("flags", []),
        "verification": verification_res,
        "cost_inr": round(total_cost, 4),
        "turn_cost_inr": round(total_cost, 4),
        "total_budget_spent_inr": budget_status["total_spent_inr"],
        "remaining_budget_inr": budget_status["remaining_budget_inr"]
    }

@router.post("/turn/correct")
async def correct_turn(payload: CorrectionRequest):
    """
    Flow D: Manual Correction.
    Re-translates edited source text (English -> Tamil for doctor, Tamil -> English for patient),
    re-runs safety verification, and regenerates Tamil TTS when speaker is doctor.
    """
    turn = session_store.get_turn(payload.turn_id)
    speaker = (
        turn.get("speaker")
        if turn
        else ("doctor" if payload.target_language == "ta" else "patient")
    )
    new_audio_url = turn.get("audio_url", "") if turn else ""
    tts_audio_b64 = ""
    cost = 0.0

    try:
        if speaker == "doctor":
            # Doctor edited English text -> translate to Tamil, verify, and synthesize Tamil audio
            trans_res = await sarvam_client.translate_text(
                payload.corrected_text,
                source_lang="en-IN",
                target_lang="ta-IN",
                strict_live=payload.strict_live,
            )
            translated_text = trans_res["translated_text"]
            cost += trans_res.get("cost_inr", 0.0)

            back_trans = await sarvam_client.translate_text(
                translated_text,
                source_lang="ta-IN",
                target_lang="en-IN",
                strict_live=payload.strict_live,
            )
            cost += back_trans.get("cost_inr", 0.0)

            verification_res = verifier.verify_turn(
                source_text=payload.corrected_text,
                target_text=back_trans["translated_text"],
                source_lang="en",
                target_lang="en"
            )

            audio_mime = "audio/wav"
            if payload.regenerate_audio:
                tts_res = await sarvam_client.text_to_speech(translated_text, target_lang="ta-IN")
                new_audio_url = tts_res.get("audio_url", new_audio_url)
                tts_audio_b64 = tts_res.get("audio_base64", "")
                audio_mime = tts_res.get("audio_mime", "audio/wav")
                cost += tts_res.get("cost_inr", 0.0)

            updates = {
                "english_transcript": payload.corrected_text,
                "tamil_text": translated_text,
                "back_translation": back_trans["translated_text"],
                "verification": verification_res,
                "corrected_text": payload.corrected_text,
                "audio_url": new_audio_url,
                "tts_audio_b64": tts_audio_b64,
                "is_manually_corrected": True
            }
        else:
            # Patient edited Tamil text -> translate to English and verify
            audio_mime = "audio/wav"
            trans_res = await sarvam_client.translate_text(
                payload.corrected_text,
                source_lang="ta-IN",
                target_lang="en-IN",
                strict_live=payload.strict_live,
            )
            translated_text = trans_res["translated_text"]
            cost += trans_res.get("cost_inr", 0.0)

            verification_res = verifier.verify_turn(
                source_text=payload.corrected_text,
                target_text=translated_text,
                source_lang="ta",
                target_lang="en"
            )

            updates = {
                "tamil_transcript": payload.corrected_text,
                "english_text": translated_text,
                "verification": verification_res,
                "corrected_text": payload.corrected_text,
                "is_manually_corrected": True
            }
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e))

    if turn:
        session_store.update_turn(payload.turn_id, updates)

    return {
        "turn_id": payload.turn_id,
        "status": "CORRECTED",
        "is_manually_corrected": True,
        "updated_text": translated_text,
        "verification_status": verification_res.get("status", "PASS"),
        "flags": verification_res.get("flags", []),
        "audio_url": new_audio_url,
        "tts_audio_b64": tts_audio_b64,
        "audio_mime": audio_mime,
        "regeneration_cost_inr": round(cost, 4),
        "cost_inr": round(cost, 4)
    }

@router.get("/questions/predefined")
async def get_predefined_questions():
    """Retrieve 16 approved offline intake questions."""
    with open(settings.QUESTIONS_PATH, "r", encoding="utf-8") as f:
        questions = json.load(f)
    return {
        "total_questions": len(questions),
        "questions": questions,
        "api_cost_inr": 0.0,
        "message": "Zero API cost: pre-generated and bundled locally."
    }

@router.post("/tts/predefined")
async def tts_predefined_question(request: Request):
    """Generates Tamil TTS on-demand for a predefined question if offline audio is not present."""
    body = await request.json()
    q_id = body.get("question_id")
    with open(settings.QUESTIONS_PATH, "r", encoding="utf-8") as f:
        questions = json.load(f)
    match = next((q for q in questions if q["id"] == q_id), None)
    if not match:
        raise HTTPException(status_code=404, detail="Question ID not found.")
    
    spoken_text = body.get("custom_text") or (
        match.get("tamil_native_text", [match["tamil_text"]])[0]
        if match.get("tamil_native_text")
        else match["tamil_text"]
    )
    tts_res = await sarvam_client.text_to_speech(spoken_text, target_lang="ta-IN")
    return {
        "question_id": q_id,
        "tamil_text": match["tamil_text"],
        "tamil_native_text": match.get("tamil_native_text", []),
        "spoken_text": spoken_text,
        "audio_b64": tts_res.get("audio_base64", ""),
        "audio_mime": tts_res.get("audio_mime", "audio/wav"),
        "audio_url": tts_res.get("audio_url", "")
    }


@router.post("/tts/speak")
async def tts_speak_text(request: Request):
    """On-demand Tamil TTS fallback for Replay Tamil if cached audio was missing."""
    body = await request.json()
    text = (body.get("text") or "").strip()
    if not text:
        raise HTTPException(status_code=400, detail="text is required")
    target_lang = body.get("language_code", "ta-IN")
    tts_res = await sarvam_client.text_to_speech(text, target_lang=target_lang)
    return {
        "audio_b64": tts_res.get("audio_base64", ""),
        "audio_mime": tts_res.get("audio_mime", "audio/wav"),
        "cost_inr": tts_res.get("cost_inr", 0.0),
    }

@router.get("/system/status")
async def get_system_status():
    """Reports whether a live Sarvam API key is configured & valid or running in zero-key Demo Mode."""
    is_live = await sarvam_client.validate_key_once() if (settings.has_live_sarvam_key and not sarvam_client.is_mock) else False
    return {
        "api_key_configured": is_live,
        "mode": "live" if is_live else "demo",
        "key_name": "SARVAM_API_KEY",
        "notice": (
            "Connected to Live Sarvam AI Speech & Translation Engine"
            if is_live
            else "SARVAM_API_KEY not set — Running in Interactive Clinical Demo Mode with offline Tamil audio & deterministic safety verification."
        ),
        "dpdp_compliant": True,
        "offline_questions_count": 22,
    }

@router.get("/demo/conversation")
async def get_demo_conversation():
    """Retrieve the fixed end-to-end clinical demo conversation with pre-recorded Sarvam audio & summary."""
    if not settings.DEMO_CONVERSATION_PATH.exists():
        raise HTTPException(status_code=404, detail="Demo conversation fixture not found.")
    with open(settings.DEMO_CONVERSATION_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)
    return {
        "title": data.get("title", "Clinical Consultation Demo"),
        "description": data.get("description", ""),
        "total_turns": len(data.get("turns", [])),
        "turns": data.get("turns", []),
        "clinical_summary": data.get("clinical_summary", {}),
    }

@router.get("/scenarios/benchmark")
async def get_benchmark_scenarios():
    """Retrieve the 20 clinical role-play scenarios for hackathon evaluation."""
    with open(settings.SCENARIOS_PATH, "r", encoding="utf-8") as f:
        scenarios = json.load(f)
    return {
        "total_scenarios": len(scenarios),
        "scenarios": scenarios
    }

@router.get("/budget/status")
async def get_budget_status():
    """Returns current real-time API expenditure against the ₹400 kill-switch."""
    return budget_guard.get_status()

@router.post("/session/start")
async def start_session(request: Request, patient_label: Optional[str] = Form(None)):
    """
    Explicitly starts a new clinical consultation for a patient in queue.
    Accepts Form parameter OR JSON body {"patient_label": "Patient 1"}.
    """
    label = patient_label
    if not label:
        content_type = request.headers.get("content-type", "")
        if "application/json" in content_type:
            try:
                body = await request.json()
                label = body.get("patient_label")
            except Exception:
                pass
    label = label or "Patient 1"
    session_id = session_store.get_or_create_session(patient_label=label)
    return {
        "status": "STARTED",
        "session_id": session_id,
        "patient_label": label,
        "patient_number": 1,
        "started_at": uuid.uuid4().hex[:8],
        "message": f"Consultation session active for {label}. Local storage ready."
    }

@router.post("/session/predefined-turn")
async def record_predefined_turn(payload: PredefinedTurnRequest):
    """Logs an offline Predefined Triage Question asked by the clinician into the active consultation turn history."""
    active_session_id = session_store.get_or_create_session(payload.session_id)
    turn_id = f"turn_{uuid.uuid4().hex[:10]}"
    verification_res = {
        "status": "PASS",
        "severity": "NONE",
        "flags": [],
        "extracted_entities": {"source": {}, "target": {}},
    }
    turn_data = {
        "turn_id": turn_id,
        "speaker": "doctor",
        "question_id": payload.question_id,
        "english_transcript": payload.english_text.strip(),
        "tamil_text": payload.tamil_text.strip(),
        "back_translation": payload.english_text.strip(),
        "audio_url": payload.audio_url or "",
        "tts_audio_b64": "",
        "verification": verification_res,
        "is_manually_corrected": False,
        "is_predefined": True,
        "cost_inr": 0.0,
    }
    session_store.record_turn(active_session_id, turn_data)
    return {
        "turn_id": turn_id,
        "session_id": active_session_id,
        "speaker": "doctor",
        "original_english": payload.english_text.strip(),
        "tamil_text": payload.tamil_text.strip(),
        "audio_url": payload.audio_url or "",
        "verification_status": "VERIFIED",
        "flags": [],
        "cost_inr": 0.0,
    }


@router.get("/session/turns")
async def get_session_turns(session_id: str):
    """Retrieves all conversation turns logged so far in this patient's session."""
    turns = session_store.get_turns(session_id)
    return {
        "session_id": session_id,
        "turn_count": len(turns),
        "turns": turns
    }

@router.post("/session/summary")
async def get_session_summary(request: Request, session_id: Optional[str] = Form(None)):
    """
    Synthesizes an AI structured consultation draft summary across all collected turns.
    Accepts Form parameter OR JSON body {"session_id": "...", "turns": [...]}.
    If the server restarted and lost in-memory state, rehydrates transparently from client turns.
    """
    sid = session_id
    fallback_turns: Optional[List[Dict[str, Any]]] = None
    if not sid:
        content_type = request.headers.get("content-type", "")
        if "application/json" in content_type:
            try:
                body = await request.json()
                sid = body.get("session_id")
                if isinstance(body.get("turns"), list):
                    fallback_turns = body["turns"]
            except Exception:
                pass
    if not sid:
        raise HTTPException(status_code=400, detail="session_id is required")

    existing_turns = session_store.get_turns(sid) if sid in session_store.sessions else []
    if fallback_turns and (sid not in session_store.sessions or len(existing_turns) == 0):
        session_store.get_or_create_session(sid)
        for ft in fallback_turns:
            sp = ft.get("speaker", "patient")
            src = ft.get("source_text", "")
            tgt = ft.get("target_text", "")
            v_res = verifier.verify_turn(
                source_text=src,
                target_text=tgt,
                source_lang="ta" if sp == "patient" else "en",
                target_lang="en" if sp == "patient" else "ta",
            )
            turn_record = {
                "turn_id": ft.get("turn_id") or f"turn_{uuid.uuid4().hex[:8]}",
                "speaker": sp,
                "verification": v_res,
                "is_manually_corrected": bool(ft.get("is_manually_corrected", False)),
                "cost_inr": float(ft.get("cost_inr", 0.0) or 0.0),
            }
            if sp == "patient":
                turn_record["tamil_transcript"] = src
                turn_record["english_text"] = tgt
            else:
                turn_record["english_transcript"] = src
                turn_record["tamil_text"] = tgt
            session_store.record_turn(sid, turn_record)

    summary = await session_store.generate_session_summary(sid)
    if "error" in summary:
        raise HTTPException(status_code=404, detail=summary["error"])
    return summary

@router.post("/session/end")
async def end_session(request: Request, session_id: Optional[str] = Form(None)):
    """
    End consultation and auto-purge all in-memory data (DPDP Act compliance).
    Accepts Form parameter OR JSON body {"session_id": "..."}.
    """
    sid = session_id
    if not sid:
        content_type = request.headers.get("content-type", "")
        if "application/json" in content_type:
            try:
                body = await request.json()
                sid = body.get("session_id")
            except Exception:
                pass
    if not sid:
        return {"status": "PURGED", "message": "No active session to purge."}
    return session_store.end_session(sid)
