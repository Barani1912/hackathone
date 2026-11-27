import pytest
from httpx import AsyncClient, ASGITransport
from app.main import app
import io

@pytest.mark.asyncio
async def test_health_check():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.get("/health")
        assert resp.status_code == 200
        assert resp.json()["status"] == "healthy"

@pytest.mark.asyncio
async def test_predefined_questions():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.get("/api/v1/questions/predefined")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total_questions"] == 22
        assert data["api_cost_inr"] == 0.0

@pytest.mark.asyncio
async def test_full_queue_session_lifecycle():
    """
    Tests the complete user workflow:
    1. Start new session for Patient in Queue
    2. Patient speaks
    3. Doctor speaks
    4. Fetch turns list
    5. Generate AI Consultation Summary
    6. End session & auto-purge memory
    """
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # 1. Start Session
        start_res = await client.post("/api/v1/session/start", data={"patient_label": "Patient #1"})
        assert start_res.status_code == 200
        sess_data = start_res.json()
        session_id = sess_data["session_id"]
        assert sess_data["status"] == "STARTED"

        # 2. Patient speaks
        fake_audio = io.BytesIO(b"RIFF....WAVEfmt ....data....")
        files = {"audio_file": ("test.wav", fake_audio, "audio/wav")}
        p_res = await client.post("/api/v1/patient/speech", files=files, data={"session_id": session_id})
        assert p_res.status_code == 200

        # 3. Doctor speaks
        fake_audio2 = io.BytesIO(b"RIFF....WAVEfmt ....data....")
        files2 = {"audio_file": ("doctor.wav", fake_audio2, "audio/wav")}
        d_res = await client.post("/api/v1/doctor/speech", files=files2, data={"session_id": session_id})
        assert d_res.status_code == 200

        # 4. Fetch Turns
        turns_res = await client.get(f"/api/v1/session/turns?session_id={session_id}")
        assert turns_res.status_code == 200
        assert turns_res.json()["turn_count"] == 2

        # 5. Generate AI Consultation Summary
        sum_res = await client.post("/api/v1/session/summary", data={"session_id": session_id})
        assert sum_res.status_code == 200
        summary_data = sum_res.json()
        assert summary_data["total_turns"] == 2
        assert "clinical_summary" in summary_data
        assert "chief_complaint" in summary_data["clinical_summary"]
        assert "pertinent_negatives" in summary_data["clinical_summary"]

        # 6. End Consultation & Purge Data
        end_res = await client.post("/api/v1/session/end", data={"session_id": session_id})
        assert end_res.status_code == 200
        assert end_res.json()["status"] == "PURGED"
        assert end_res.json()["turns_cleared"] == 2


@pytest.mark.asyncio
async def test_realistic_opd_fall_conversation_summary():
    """
    Reproduces the full 4-turn stair slip / leg & knee pain / 10 AM / planned scan conversation
    from device testing and verifies that:
    1. 'ஒரு பத்து' ('around ten') does not create a false quantity mismatch alert.
    2. Chief complaint is specific (not generic 'General Consultation').
    3. Key takeaways, symptoms, and doctor's scan plan are extracted cleanly.
    4. Empty boilerplate like 'None specifically noted' is omitted.
    """
    from app.services.session import session_store
    from app.services.verifier import verifier

    sid = session_store.get_or_create_session(patient_label="Test OPD")

    t1_tam = "படிக்கட்டி ஏறிட்டு இருக்கும்போது, தண்ணீர் வழுக்கிடுச்சும்மா. அப்படியே கீழே விழுந்துட்டேன். இந்த கால்ல இந்த முட்டி கிட்ட இடிச்சிருச்சு. நல்லா வலிக்குது."
    t1_eng = "While ascending the steps, water slipped. I fell down. Hurt near the knee on my leg. It hurts a lot."
    session_store.record_turn(sid, {
        "turn_id": "t1",
        "speaker": "patient",
        "tamil_transcript": t1_tam,
        "english_text": t1_eng,
        "verification": verifier.verify_turn(t1_tam, t1_eng, "ta", "en"),
        "cost_inr": 0.1,
    })

    t2_eng = "When did you fall down? Yesterday or today morning?"
    session_store.record_turn(sid, {
        "turn_id": "t2",
        "speaker": "doctor",
        "english_transcript": t2_eng,
        "tamil_text": "நீங்க எப்போ விழுந்தீங்க? நேத்து இல்ல இன்னைக்கு morning-ஆ?",
        "verification": verifier.verify_turn(t2_eng, t2_eng, "en", "en"),
        "cost_inr": 0.1,
    })

    t3_tam = "இன்னைக்கு காலைலதான்மா விழுந்தேன். காலைல காலைலதான் ஒரு பத்து மணி போல இருக்கும். ஏறிட்டு இருந்தேன். டக்குன்னு வழுக்கிடுச்சு. விழுந்துட்டேன். காலைல வலி இருக்கு."
    t3_eng = "I fell this morning around ten. I was climbing, slipped suddenly, and fell. I have pain in my leg."
    session_store.record_turn(sid, {
        "turn_id": "t3",
        "speaker": "patient",
        "tamil_transcript": t3_tam,
        "english_text": t3_eng,
        "verification": verifier.verify_turn(t3_tam, t3_eng, "ta", "en"),
        "cost_inr": 0.1,
    })

    t4_eng = "After tomorrow, then we can take a scan, then we can check it."
    session_store.record_turn(sid, {
        "turn_id": "t4",
        "speaker": "doctor",
        "english_transcript": t4_eng,
        "tamil_text": "நாளைக்கு அப்புறம், நம்ம scan எடுத்து check பண்ணலாம்.",
        "verification": verifier.verify_turn(t4_eng, t4_eng, "en", "en"),
        "cost_inr": 0.1,
    })

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        sum_res = await client.post("/api/v1/session/summary", json={"session_id": sid})
        assert sum_res.status_code == 200
        cs = sum_res.json()["clinical_summary"]

        assert cs["chief_complaint"] != "General Consultation"
        assert len(cs["key_points"]) >= 2
        assert any("scan" in p.lower() for p in cs["doctor_plan"])
        assert "Fall Injury" in cs["reported_symptoms"]
        assert "Leg Pain" in cs["reported_symptoms"]
        assert cs["pertinent_negatives"] == []
        assert cs["flagged_verification_alerts"] == []

        session_store.end_session(sid)
