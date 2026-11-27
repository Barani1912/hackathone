import io
import base64
import pytest
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.services.session import session_store
from app.services.verifier import verifier
from app.services.sarvam import sarvam_client


@pytest.mark.asyncio
async def test_doctor_and_patient_edit_turn_flows():
    """Verify Edit Turn re-translates English->Tamil (doctor) and Tamil->English (patient)."""
    sid = session_store.get_or_create_session(patient_label="QA Edit")
    session_store.record_turn(sid, {
        "turn_id": "qa_doc_1",
        "speaker": "doctor",
        "english_transcript": "Take one tablet.",
        "tamil_text": "ஒரு மாத்திரை போடுங்க.",
        "tts_audio_b64": "",
        "verification": {"status": "PASS", "flags": []},
        "cost_inr": 0.05,
    })
    session_store.record_turn(sid, {
        "turn_id": "qa_pat_1",
        "speaker": "patient",
        "tamil_transcript": "தலைவலி இருக்கு.",
        "english_text": "I have a headache.",
        "verification": {"status": "PASS", "flags": []},
        "cost_inr": 0.05,
    })

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # Doctor edit -> target_language='ta'
        d_edit = await client.post("/api/v1/turn/correct", json={
            "session_id": sid,
            "turn_id": "qa_doc_1",
            "corrected_text": "Take two tablets after dinner.",
            "target_language": "ta",
            "regenerate_audio": True,
        })
        assert d_edit.status_code == 200
        d_data = d_edit.json()
        assert d_data["is_manually_corrected"] is True
        assert d_data["updated_text"] != "Take two tablets after dinner."

        # Patient edit -> target_language='en'
        p_edit = await client.post("/api/v1/turn/correct", json={
            "session_id": sid,
            "turn_id": "qa_pat_1",
            "corrected_text": "மூன்று நாட்களாக காய்ச்சல் இருக்கிறது.",
            "target_language": "en",
            "regenerate_audio": False,
        })
        assert p_edit.status_code == 200
        p_data = p_edit.json()
        assert p_data["tts_audio_b64"] == ""
        assert p_data["updated_text"] != ""

        # Stateless fallback when session/turn not in RAM (e.g. after server restart)
        ghost_edit = await client.post("/api/v1/turn/correct", json={
            "session_id": "sess_missing_from_ram",
            "turn_id": "turn_missing",
            "corrected_text": "Come back tomorrow morning.",
            "target_language": "ta",
            "regenerate_audio": True,
        })
        assert ghost_edit.status_code == 200
        assert ghost_edit.json()["status"] == "CORRECTED"

    session_store.end_session(sid)


@pytest.mark.asyncio
async def test_tts_speak_fallback_and_validation():
    """Verify /tts/speak validation on empty input and clipping guard > 500 chars."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        bad = await client.post("/api/v1/tts/speak", json={"text": "   "})
        assert bad.status_code == 400

        long_res = await client.post("/api/v1/tts/speak", json={"text": "வலி " * 200})
        assert long_res.status_code == 200
        assert "audio_b64" in long_res.json()

    empty_tts = await sarvam_client.text_to_speech("")
    assert empty_tts["char_count"] == 0
    assert empty_tts["audio_base64"] == ""


@pytest.mark.asyncio
async def test_summary_rehydration_and_dpdp_purge():
    """Verify summary works even if server restarted (rehydrated from client turns), and explicit end purges."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        rehydrated = await client.post("/api/v1/session/summary", json={
            "session_id": "sess_restarted_render",
            "turns": [
                {
                    "turn_id": "t1",
                    "speaker": "patient",
                    "source_text": "எனக்கு மூன்று நாட்களாக காய்ச்சல் மற்றும் தலைவலி இருக்கிறது, வாந்தி இல்லை.",
                    "target_text": "I have fever and headache for 3 days, no vomiting.",
                    "cost_inr": 0.1,
                },
                {
                    "turn_id": "t2",
                    "speaker": "doctor",
                    "source_text": "Take paracetamol after food and rest for 2 days.",
                    "target_text": "சாப்பிட்ட பிறகு பாராசிட்டமால் எடுத்துக்கொண்டு 2 நாள் ஓய்வு எடுங்க.",
                    "cost_inr": 0.1,
                },
            ],
        })
        assert rehydrated.status_code == 200
        body = rehydrated.json()
        cs = body["clinical_summary"]
        assert body["total_turns"] == 2
        assert cs["chief_complaint"] != "General Consultation"
        assert len(cs["key_points"]) >= 1
        assert len(cs["doctor_plan"]) >= 1
        assert len(cs["pertinent_negatives"]) >= 1
        assert cs["flagged_verification_alerts"] == []

        # Explicitly end session -> RAM wiped -> subsequent summary without fallback returns 404
        end_resp = await client.post("/api/v1/session/end", json={"session_id": "sess_restarted_render"})
        assert end_resp.status_code == 200
        assert end_resp.json()["status"] == "PURGED"

        after_purge = await client.post("/api/v1/session/summary", json={"session_id": "sess_restarted_render"})
        assert after_purge.status_code == 404


@pytest.mark.asyncio
async def test_edge_case_doctor_only_and_base64_m4a_upload():
    """Verify doctor-only session summary & JSON base64 M4A audio upload work cleanly."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        s_res = await client.post("/api/v1/session/start")
        sid = s_res.json()["session_id"]

        fake_m4a = base64.b64encode(b"\x00\x00\x00\x20ftypM4A \x00\x00\x00\x00").decode("ascii")
        p_res = await client.post("/api/v1/patient/speech", json={
            "session_id": sid,
            "audio_data": fake_m4a,
            "mime_type": "audio/m4a",
        })
        assert p_res.status_code == 200
        assert p_res.json()["english_text"] != ""

        d_res = await client.post("/api/v1/doctor/speech", json={
            "session_id": sid,
            "audio_data": fake_m4a,
            "mime_type": "audio/m4a",
        })
        assert d_res.status_code == 200
        assert d_res.json()["tamil_text"] != ""

        end_res = await client.post("/api/v1/session/end", json={"session_id": sid})
        assert end_res.status_code == 200


def test_verifier_messages_are_doctor_friendly():
    """Ensure no raw Python brackets or bracketed enum tags appear in user-facing verifier warnings."""
    res = verifier.verify_turn(
        "இரண்டு மாத்திரை போடுங்க, காய்ச்சல் இல்லை.",
        "Take 3 tablets, you have fever.",
        source_lang="ta",
        target_lang="en",
    )
    assert res["status"] == "FLAGGED"
    for flag in res["flags"]:
        assert "[" not in flag["message"]
        assert "]" not in flag["message"]
        assert "Source detected" not in flag["message"]
