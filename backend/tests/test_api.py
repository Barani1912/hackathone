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
