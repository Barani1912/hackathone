import base64
import uuid
import logging
from pathlib import Path
from typing import Dict, Any, Optional, List
try:
    from sarvamai import AsyncSarvamAI
except ImportError:
    AsyncSarvamAI = None
from app.core.config import settings
from app.services.budget import budget_guard

logger = logging.getLogger("sarvam_service")

# Predefined demo scenarios when SARVAM_API_KEY is unset (zero-key local/Docker mode)
_DEMO_PATIENT_TURNS = [
    {
        "id": "demo_pat_1",
        "tamil": "எனக்கு மூன்று நாட்களாக இடது பக்க தலைவலி இருக்கிறது, காய்ச்சல் இல்லை.",
        "english": "I have had a left-side headache for three days, no fever.",
    },
    {
        "id": "demo_pat_2",
        "tamil": "இரண்டு வாரமாக இடது முழங்கால் வலி அதிகமாக இருக்கிறது.",
        "english": "I have severe left knee pain for two weeks.",
    },
    {
        "id": "demo_pat_3",
        "tamil": "குழந்தைக்கு இன்று 4 முறை பேதி ஆனது, ஆனால் வாந்தி இல்லை.",
        "english": "The child had loose stools 4 times today, but no vomiting.",
    },
]

_DEMO_DOCTOR_TURNS = [
    {
        "id": "demo_doc_1",
        "english": "Do you have any cough or shortness of breath?",
        "tamil": "இருமல் இருக்கா, மூச்சு வாங்கற மாதிரி இருக்கா?",
        "back_english": "Do you have a cough, or feel short of breath?",
        "audio_file": "q05_cough_breathing_v1.mp3",
    },
    {
        "id": "demo_doc_2",
        "english": "Are you currently taking any medicines?",
        "tamil": "இப்போ ஏதாச்சும் மாத்திரை, மருந்து சாப்பிடுறீங்களா?",
        "back_english": "Are you taking any tablets or medicine at the moment?",
        "audio_file": "q07_medications_v1.mp3",
    },
    {
        "id": "demo_doc_3",
        "english": "Do you have any allergies to medicines or food?",
        "tamil": "ஏதாச்சும் மாத்திரை இல்ல ஃபுட் அலர்ஜி இருக்கா?",
        "back_english": "Do you have any medicine or food allergy?",
        "audio_file": "q08_allergies_v1.mp3",
    },
]

_DEMO_SAFETY_TRAP = {
    "id": "safety_trap",
    "tamil": "எனக்கு மூன்று நாட்களாக காய்ச்சல் இல்லை, இரண்டு மாத்திரை சாப்பிட்டேன்.",
    "english": "I have had fever for three days and took 3 tablets.",
}


def _find_predefined_audio_dir() -> Optional[Path]:
    candidates = [
        settings.BASE_DIR / "app" / "static" / "assets" / "audio" / "char_zarina",
        settings.BASE_DIR.parent / "frontend" / "assets" / "audio" / "char_zarina",
        settings.BASE_DIR / "app" / "static" / "assets" / "audio" / "predefined",
        settings.BASE_DIR.parent / "frontend" / "assets" / "audio" / "predefined",
    ]
    for c in candidates:
        if c.exists() and c.is_dir():
            return c
    return None


def _pick_demo_audio_b64(tamil_text: str) -> str:
    """Return real pre-synthesized Tamil MP3 audio as base64 in demo/no-key mode."""
    audio_dir = _find_predefined_audio_dir()
    if not audio_dir:
        return ""

    t = (tamil_text or "").lower()
    preferred = "q05_cough_breathing_v1.mp3"
    if "மாத்திரை" in t or "மருந்து" in t:
        preferred = "q07_medications_v1.mp3"
    elif "அலர்ஜி" in t or "ஒவ்வாமை" in t:
        preferred = "q08_allergies_v1.mp3"
    elif "காய்ச்சல்" in t:
        preferred = "q04_fever_v1.mp3"
    elif "நெஞ்சு" in t or "மார்பு" in t:
        preferred = "q17_chest_pain_v1.mp3"
    elif "வலி" in t:
        preferred = "q01_pain_location_v1.mp3"
    elif "ஓய்வு" in t or "தூக்கம்" in t or "சாப்பாடு" in t:
        preferred = "q12_sleep_appetite_v1.mp3"

    file_path = audio_dir / preferred
    if not file_path.exists():
        mp3s = sorted(audio_dir.glob("*.mp3"))
        if not mp3s:
            return ""
        file_path = mp3s[0]

    try:
        return base64.b64encode(file_path.read_bytes()).decode("ascii")
    except Exception:
        return ""


class SarvamClient:
    """
    Unified Client for Sarvam AI Models using official sarvamai SDK:
    - Saaras v4 (ASR & Speech Translation: 'saaras:v4')
    - Mayura v1 (Text Translation: 'mayura:v1')
    - Bulbul v3/v4 (Tamil & Indian Text-to-Speech: 'bulbul:v3')
    - Sarvam 105B Conversations (Clinical Chat & Consultation Summary: 'sarvam-105b-conversations')

    Includes automatic graceful demo fallback mode when SARVAM_API_KEY is unset
    or invalid, backed by pre-synthesized colloquial Tamil MP3 clips.
    """

    def __init__(self):
        self.api_key = (settings.SARVAM_API_KEY or "").strip() if settings.has_live_sarvam_key else ""
        self.base_url = settings.SARVAM_BASE_URL
        self.is_mock = not settings.has_live_sarvam_key or AsyncSarvamAI is None
        self.key_rejected = False
        self._key_checked = False
        self.client: Optional[Any] = None
        self._patient_demo_idx = 0
        self._doctor_demo_idx = 0

        if not self.is_mock and AsyncSarvamAI is not None:
            self.client = AsyncSarvamAI(api_subscription_key=self.api_key)

    async def validate_key_once(self) -> bool:
        """Verify once per process whether a configured SARVAM_API_KEY is accepted by Sarvam AI."""
        if self.is_mock or not self.client or not settings.has_live_sarvam_key:
            return False
        if self._key_checked:
            return not self.key_rejected
        self._key_checked = True
        try:
            await self.client.text.translate(
                input="ok",
                source_language_code="en-IN",
                target_language_code="ta-IN",
                model=settings.SARVAM_TRANSLATE_MODEL,
            )
            self.key_rejected = False
            return True
        except Exception as e:
            err_str = str(e)
            if "403" in err_str or "invalid_api_key" in err_str.lower() or "401" in err_str:
                logger.warning("Configured SARVAM_API_KEY rejected by Sarvam AI; treating as not set.")
                self.key_rejected = True
                self.is_mock = True
                return False
            return True

    def _mock_stt(
        self,
        language_code: str,
        estimated_duration_sec: float,
        demo_scenario: Optional[str] = None,
    ) -> Dict[str, Any]:
        if demo_scenario == "safety_trap":
            transcript = _DEMO_SAFETY_TRAP["tamil"]
        elif language_code.startswith("ta"):
            item = _DEMO_PATIENT_TURNS[self._patient_demo_idx % len(_DEMO_PATIENT_TURNS)]
            self._patient_demo_idx += 1
            transcript = item["tamil"]
        else:
            item = _DEMO_DOCTOR_TURNS[self._doctor_demo_idx % len(_DEMO_DOCTOR_TURNS)]
            self._doctor_demo_idx += 1
            transcript = item["english"]

        cost = budget_guard.record_usage(audio_duration_sec=estimated_duration_sec)
        return {
            "transcript": transcript,
            "language_code": language_code,
            "duration_sec": estimated_duration_sec,
            "cost_inr": cost,
            "mock": True,
        }

    async def speech_to_text(
        self,
        audio_bytes: bytes,
        filename: str = "audio.wav",
        mode: str = "transcribe",
        language_code: str = "ta-IN",
        demo_scenario: Optional[str] = None,
        strict_live: bool = False,
    ) -> Dict[str, Any]:
        """
        Saaras v4 speech recognition or direct speech translation.
        - mode='transcribe': Tamil speech -> Tamil transcript (enables deterministic verification)
        - mode='translate': Tamil speech -> direct English translation
        - strict_live=True: Live web mic recording; never silently substitute fake sample phrases.
        """
        estimated_duration_sec = min(
            settings.MAX_RECORDING_DURATION_SEC,
            max(3.0, len(audio_bytes) / 32000.0),
        )

        if (self.is_mock or not self.client or demo_scenario) and not strict_live:
            return self._mock_stt(language_code, estimated_duration_sec, demo_scenario=demo_scenario)

        if strict_live and (self.is_mock or not self.client):
            raise RuntimeError("SARVAM_API_KEY is not set.")

        clean_name = filename.split(";")[0].strip()
        ext = clean_name.rsplit(".", 1)[-1].lower() if "." in clean_name else "wav"
        if ext not in ("wav", "mp3", "m4a", "mp4", "webm", "ogg", "aac", "flac"):
            ext = "wav"
        mime_map = {
            "m4a": "audio/mp4",
            "mp4": "audio/mp4",
            "mp3": "audio/mpeg",
            "webm": "audio/webm",
            "ogg": "audio/ogg",
            "aac": "audio/aac",
            "flac": "audio/flac",
        }
        file_mime = mime_map.get(ext, "audio/wav")
        file_tuple = (f"audio.{ext}", audio_bytes, file_mime)

        try:
            if mode == "translate":
                resp = await self.client.speech_to_text.translate(
                    file=file_tuple,
                    model=settings.SARVAM_STT_MODEL,
                )
                transcript = (resp.transcript or "").strip()
            else:
                resp = await self.client.speech_to_text.transcribe(
                    file=file_tuple,
                    model=settings.SARVAM_STT_MODEL,
                    mode="transcribe",
                    language_code=language_code,
                )
                transcript = (resp.transcript or "").strip()

            if strict_live and not transcript:
                raise RuntimeError("No speech detected. Please speak clearly closer to the microphone.")

            cost = budget_guard.record_usage(audio_duration_sec=estimated_duration_sec)
            return {
                "transcript": transcript,
                "language_code": language_code,
                "duration_sec": estimated_duration_sec,
                "cost_inr": cost,
                "mock": False,
                "request_id": getattr(resp, "request_id", None),
            }
        except Exception as e:
            logger.warning(f"Sarvam STT failed: {e}.")
            if strict_live:
                err_str = str(e)
                if "403" in err_str or "invalid_api_key" in err_str.lower():
                    self.key_rejected = True
                    self.is_mock = True
                    raise RuntimeError("API key not set. Use Demo Conversation above to preview.")
                raise RuntimeError(f"Live speech recognition failed: {err_str}")
            return self._mock_stt(language_code, estimated_duration_sec, demo_scenario=demo_scenario)

    def _mock_translate(
        self,
        input_text: str,
        source_lang: str,
        target_lang: str,
        char_count: int,
        demo_scenario: Optional[str] = None,
    ) -> Dict[str, Any]:
        src = (input_text or "").strip()

        if demo_scenario == "safety_trap" and source_lang.startswith("ta"):
            translation = _DEMO_SAFETY_TRAP["english"]
        elif source_lang.startswith("en") and target_lang.startswith("ta"):
            # Match known English doctor turns first, then common clinical edits
            matched = next((d["tamil"] for d in _DEMO_DOCTOR_TURNS if d["english"] == src), None)
            if not matched:
                low = src.lower()
                if ("two" in low or "2" in low) and "tablet" in low and ("three" in low or "rest" in low):
                    matched = "சாப்பிட்ட பிறகு இரண்டு மாத்திரை எடுத்து, மூன்று நாள் ஓய்வு எடுங்க."
                elif ("two" in low or "2" in low) and "tablet" in low:
                    matched = "சாப்பிட்ட பிறகு இரண்டு மாத்திரை எடுத்துக்கோங்க."
                elif "three" in low or "rest" in low or "water" in low:
                    matched = "மூன்று நாள் நல்லா ஓய்வு எடுத்து, நிறைய தண்ணி குடிங்க."
                elif "scan" in low:
                    matched = "நாளைக்கு ஒரு ஸ்கேன் எடுத்து பார்க்கலாம்."
                elif "no fever" in low:
                    matched = "மூன்று நாட்களாக தலைவலி இருக்கிறது, காய்ச்சல் இல்லை."
                else:
                    matched = "உங்களுக்கு மார்பு வலி அல்லது மூச்சுத்திணறல் இருக்கிறதா?"
            translation = matched
        else:
            # Tamil -> English (check demo table & back-translations)
            matched = next((p["english"] for p in _DEMO_PATIENT_TURNS if p["tamil"] == src), None)
            if not matched:
                matched = next((d["back_english"] for d in _DEMO_DOCTOR_TURNS if d["tamil"] == src), None)
            if not matched:
                if "காய்ச்சல் இல்லை" in src and ("இரண்டு" in src or "2" in src):
                    matched = "I have had no fever for three days, took 2 tablets."
                elif "காய்ச்சல்" in src and "இல்லை" not in src:
                    matched = "I have had fever for three days."
                elif ("இரண்டு மாத்திரை" in src or "two tablet" in src.lower()) and ("மூன்று" in src or "ஓய்வு" in src):
                    matched = "Take 2 tablets after dinner and rest for three days."
                elif "இரண்டு மாத்திரை" in src or "two tablet" in src.lower():
                    matched = "Take two tablets after dinner."
                elif "ஓய்வு" in src or "தண்ணி" in src:
                    matched = "Rest well for three days and drink water."
                elif "காய்ச்சல் இல்லை" in src:
                    matched = "I have had no fever for three days."
                else:
                    matched = "I have had a left-side headache for three days, no fever."
            translation = matched

        cost = budget_guard.record_usage(translation_chars=char_count)
        return {
            "translated_text": translation,
            "char_count": char_count,
            "cost_inr": cost,
            "mock": True,
        }

    async def translate_text(
        self,
        input_text: str,
        source_lang: str = "en-IN",
        target_lang: str = "ta-IN",
        mode: str = "modern-colloquial",
        demo_scenario: Optional[str] = None,
        strict_live: bool = False,
    ) -> Dict[str, Any]:
        """
        Mayura v1 text translation between English and Indian languages (Tamil).
        Used for Flow A, Flow B, and back-translation verification checks.
        """
        char_count = len(input_text)

        if (self.is_mock or not self.client or demo_scenario) and not strict_live:
            return self._mock_translate(input_text, source_lang, target_lang, char_count, demo_scenario=demo_scenario)

        if strict_live and (self.is_mock or not self.client):
            raise RuntimeError("SARVAM_API_KEY is not set.")

        try:
            resp = await self.client.text.translate(
                input=input_text,
                source_language_code=source_lang,
                target_language_code=target_lang,
                model=settings.SARVAM_TRANSLATE_MODEL,
                mode=mode,
            )

            translated_text = resp.translated_text or ""
            cost = budget_guard.record_usage(translation_chars=char_count)
            return {
                "translated_text": translated_text,
                "char_count": char_count,
                "cost_inr": cost,
                "mock": False,
                "request_id": getattr(resp, "request_id", None),
            }
        except Exception as e:
            logger.warning(f"Sarvam Translate failed: {e}.")
            if strict_live:
                err_str = str(e)
                if "403" in err_str or "invalid_api_key" in err_str.lower():
                    self.key_rejected = True
                    self.is_mock = True
                    raise RuntimeError("API key not set. Use Demo Conversation above to preview.")
                raise RuntimeError(f"Live translation failed: {err_str}")
            return self._mock_translate(input_text, source_lang, target_lang, char_count, demo_scenario=demo_scenario)

    def _mock_tts(self, text: str, char_count: int) -> Dict[str, Any]:
        cost = budget_guard.record_usage(tts_chars=char_count)
        demo_b64 = _pick_demo_audio_b64(text)
        return {
            "audio_url": f"/api/v1/audio/mock_{uuid.uuid4().hex[:8]}.mp3",
            "audio_base64": demo_b64,
            "audio_mime": "audio/mpeg" if demo_b64 else "audio/wav",
            "char_count": char_count,
            "cost_inr": cost,
            "mock": True,
        }

    async def text_to_speech(
        self,
        text: str,
        target_lang: str = "ta-IN",
        speaker: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Bulbul Tamil TTS.
        Synthesizes human-like speech for doctor instructions to patient.
        """
        clean_text = (text or "").strip()
        if not clean_text:
            return {"audio_url": "", "audio_base64": "", "audio_mime": "audio/wav", "char_count": 0, "cost_inr": 0.0, "mock": True}

        # Sarvam Bulbul TTS expects <= 500 characters per request
        if len(clean_text) > 490:
            clean_text = clean_text[:490]

        char_count = len(clean_text)
        chosen_speaker = speaker or settings.SARVAM_TTS_DEFAULT_SPEAKER
        if chosen_speaker in ("meera", "arvind"):
            chosen_speaker = settings.SARVAM_TTS_DEFAULT_SPEAKER

        if self.is_mock or not self.client:
            return self._mock_tts(clean_text, char_count)

        try:
            resp = await self.client.text_to_speech.convert(
                text=clean_text,
                language_code=target_lang,
                model=settings.SARVAM_TTS_MODEL,
                speaker=chosen_speaker,
            )

            audio_base64 = resp.audios[0] if resp.audios else ""
            cost = budget_guard.record_usage(tts_chars=char_count)

            return {
                "audio_base64": audio_base64,
                "audio_mime": "audio/wav",
                "audio_url": "",
                "char_count": char_count,
                "cost_inr": cost,
                "mock": False,
                "request_id": getattr(resp, "request_id", None),
            }
        except Exception as e:
            logger.warning(f"Sarvam TTS failed: {e}. Falling back to demo audio.")
            return self._mock_tts(clean_text, char_count)

    async def chat_completion(
        self,
        messages: List[Dict[str, str]],
        model: Optional[str] = None,
        temperature: float = 0.5,
    ) -> Dict[str, Any]:
        """
        Sarvam 105B Conversations model ('sarvam-105b-conversations').
        Used for consultation handover notes and structured summaries.
        """
        if self.is_mock or not self.client:
            return {
                "content": (
                    "**CHIEF COMPLAINT:** Unilateral left-side headache for 3 days.\n"
                    "**SYMPTOMS:** Severe pulsing pain, exacerbated by light.\n"
                    "**PERTINENT NEGATIVES:** No fever, no nausea, no vision blurring.\n"
                    "**SAFETY FLAGS:** None detected."
                ),
                "model": "sarvam-105b-conversations-mock",
                "mock": True,
            }

        try:
            chosen_model = model or settings.SARVAM_CHAT_MODEL
            resp = await self.client.chat.completions(
                model=chosen_model,
                messages=messages,
                temperature=temperature,
            )
            content = resp.choices[0].message.content if resp.choices else ""
            return {
                "content": content,
                "model": chosen_model,
                "mock": False,
            }
        except RuntimeError as e:
            if "Event loop is closed" in str(e) and AsyncSarvamAI is not None:
                try:
                    fresh_client = AsyncSarvamAI(api_subscription_key=self.api_key)
                    chosen_model = model or settings.SARVAM_CHAT_MODEL
                    resp = await fresh_client.chat.completions(
                        model=chosen_model,
                        messages=messages,
                        temperature=temperature,
                    )
                    content = resp.choices[0].message.content if resp.choices else ""
                    return {
                        "content": content,
                        "model": chosen_model,
                        "mock": False,
                    }
                except Exception as retry_err:
                    logger.warning(f"Sarvam Chat retry failed: {retry_err}. Falling back to demo response.")
            else:
                logger.warning(f"Sarvam Chat runtime failed: {e}. Falling back to demo response.")
        except Exception as e:
            logger.warning(f"Sarvam Chat failed: {e}. Falling back to demo response.")
        return {
            "content": (
                "**CHIEF COMPLAINT:** Unilateral left-side headache for 3 days.\n"
                "**SYMPTOMS:** Severe pulsing pain, exacerbated by light.\n"
                "**PERTINENT NEGATIVES:** No fever, no nausea, no vision blurring.\n"
                "**SAFETY FLAGS:** None detected."
            ),
            "model": "sarvam-105b-conversations-mock",
            "mock": True,
        }


sarvam_client = SarvamClient()
