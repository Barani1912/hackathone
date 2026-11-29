import pytest
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.services.sarvam import SarvamClient
from app.core.config import Settings


@pytest.mark.asyncio
async def test_web_app_serves_nalampesu_ui_and_assets():
    """Verify root /, static assets, and offline Tamil MP3 assets serve 200 cleanly."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        root = await client.get("/")
        assert root.status_code == 200
        assert "Nalampesu" in root.text
        assert "Patient Speaking" in root.text
        assert "Demo Conversation" in root.text
        assert "demo-tooltip-btn" in root.text
        assert "flow-voice-bar" in root.text
        assert "Desktop" in root.text
        assert "Tablet" in root.text

        css = await client.get("/static/styles.css")
        assert css.status_code == 200
        assert "no-store" in css.headers.get("cache-control", "")

        js = await client.get("/static/app.js")
        assert js.status_code == 200
        assert "no-store" in js.headers.get("cache-control", "")

        logo = await client.get("/assets/splash-icon.png")
        assert logo.status_code == 200

        mp3 = await client.get("/assets/audio/char_zarina/q01_pain_location_v1.mp3")
        assert mp3.status_code == 200
        assert len(mp3.content) > 1000

        mp3_predef = await client.get("/assets/audio/predefined/q01_pain_location_v1.mp3")
        assert mp3_predef.status_code == 200
        assert len(mp3_predef.content) > 1000


@pytest.mark.asyncio
async def test_system_status_and_zero_key_demo_mode(monkeypatch):
    """Verify app starts and operates in Interactive Demo Mode cleanly with no SARVAM_API_KEY."""
    monkeypatch.setattr("app.core.config.settings.SARVAM_API_KEY", "")
    from app.services import sarvam as sarvam_mod

    demo_client = SarvamClient()
    assert demo_client.is_mock is True
    monkeypatch.setattr(sarvam_mod, "sarvam_client", demo_client)
    monkeypatch.setattr("app.api.v1.endpoints.sarvam_client", demo_client)

    s_placeholder = Settings(SARVAM_API_KEY="your_sarvam_api_key_here_optional")
    assert s_placeholder.has_live_sarvam_key is False

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        status_res = await client.get("/api/v1/system/status")
        assert status_res.status_code == 200
        st = status_res.json()
        assert st["api_key_configured"] is False
        assert st["mode"] == "demo"
        assert "not set" in st["notice"].lower()

        # Verify safety_trap scenario triggers real verification flag even with zero API key
        trap = await client.post("/api/v1/patient/speech", json={
            "audio_data": "UklGRg==",
            "mime_type": "audio/wav",
            "demo_scenario": "safety_trap",
        })
        assert trap.status_code == 200
        assert trap.json()["verification_status"] == "FLAGGED"

        # Verify doctor demo turn returns non-empty offline Tamil MP3 base64 audio
        doc = await client.post("/api/v1/doctor/speech", json={
            "audio_data": "UklGRg==",
            "mime_type": "audio/wav",
            "demo_scenario": "normal",
        })
        assert doc.status_code == 200
        assert doc.json()["tamil_text"] != ""
        assert len(doc.json()["tts_audio_b64"]) > 1000

        # Verify strict_live=True refuses fake fallback when key is unset
        strict_err = await client.post("/api/v1/patient/speech", json={
            "audio_data": "UklGRg==",
            "mime_type": "audio/wav",
            "strict_live": True,
        })
        assert strict_err.status_code == 502
        assert "not set" in strict_err.json()["detail"].lower()

        # Verify strict_live=True on /turn/correct refuses fake random translations when key is unset
        strict_edit = await client.post("/api/v1/turn/correct", json={
            "turn_id": "t_test",
            "corrected_text": "Do you have any headache?",
            "target_language": "ta",
            "strict_live": True,
        })
        assert strict_edit.status_code == 502
        assert "not set" in strict_edit.json()["detail"].lower()


@pytest.mark.asyncio
async def test_automated_demo_conversation_fixture_and_assets():
    """Verify /api/v1/demo/conversation, all demo MP3 files, and curated clinical summary work cleanly."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        res = await client.get("/api/v1/demo/conversation")
        assert res.status_code == 200
        data = res.json()
        assert data["total_turns"] == 8
        assert len(data["turns"]) == 8

        # Ensure 1 predefined turn and 3 doctor mic turns + 4 patient mic turns
        predefs = [t for t in data["turns"] if t["mode"] == "predefined"]
        assert len(predefs) == 1
        assert predefs[0]["question_id"] == "Q08"

        # Verify every audio URL referenced in the conversation exists and serves > 5KB
        for t in data["turns"]:
            for key in ("source_audio_url", "target_audio_url"):
                url = t.get(key)
                if url:
                    r = await client.get(url)
                    assert r.status_code == 200, f"Missing audio asset {url}"
                    assert len(r.content) > 5000

        # Verify /session/summary returns the fixed curated clinical summary for demo turns
        s_res = await client.post("/api/v1/session/start", json={"patient_label": "Demo"})
        sid = s_res.json()["session_id"]
        sum_res = await client.post("/api/v1/session/summary", json={
            "session_id": sid,
            "turns": [
                {
                    "turn_id": t["turn_id"],
                    "speaker": t["speaker"],
                    "source_text": t["source_text"],
                    "target_text": t["target_text"],
                    "verification_status": t["verification_status"],
                    "flags": t["flags"],
                    "is_manually_corrected": False,
                }
                for t in data["turns"]
            ],
        })
        assert sum_res.status_code == 200
        cs = sum_res.json()["clinical_summary"]
        assert "left knee pain" in cs["chief_complaint"].lower()
        assert any("penicillin" in a.lower() for a in cs["known_allergies"])
        assert len(cs["flagged_verification_alerts"]) == 1
        # Verify /session/predefined-turn logs a verified Doctor turn into conversation
        pre_turn = await client.post("/api/v1/session/predefined-turn", json={
            "session_id": sid,
            "question_id": "Q01",
            "english_text": "Where is the pain?",
            "tamil_text": "எங்க வலிக்குது?",
            "audio_url": "/assets/audio/char_zarina/q01_pain_location_v1.mp3",
        })
        assert pre_turn.status_code == 200
        pt_json = pre_turn.json()
        assert pt_json["speaker"] == "doctor"
        assert pt_json["verification_status"] == "VERIFIED"

        await client.post("/api/v1/session/end", json={"session_id": sid})
