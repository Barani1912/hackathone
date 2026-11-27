import uuid
import logging
from typing import Dict, Any, Optional, List
try:
    from sarvamai import AsyncSarvamAI
except ImportError:
    AsyncSarvamAI = None
from app.core.config import settings
from app.services.budget import budget_guard

logger = logging.getLogger("sarvam_service")

class SarvamClient:
    """
    Unified Client for Sarvam AI Models using official sarvamai SDK:
    - Saaras v4 (ASR & Speech Translation: 'saaras:v4')
    - Mayura v1 (Text Translation: 'mayura:v1')
    - Bulbul v4 Flash (Tamil & Indian Text-to-Speech: 'bulbul:v4-flash')
    - Sarvam 105B Conversations (Clinical Chat & Consultation Summary: 'sarvam-105b-conversations')
    
    Includes automatic graceful mock fallback mode when no key or on invalid credentials/network errors.
    """
    def __init__(self):
        self.api_key = settings.SARVAM_API_KEY
        self.base_url = settings.SARVAM_BASE_URL
        self.is_mock = not bool(self.api_key) or AsyncSarvamAI is None
        self.client: Optional[Any] = None
        
        if not self.is_mock and AsyncSarvamAI is not None:
            self.client = AsyncSarvamAI(api_subscription_key=self.api_key)

    def _mock_stt(self, language_code: str, estimated_duration_sec: float) -> Dict[str, Any]:
        if language_code.startswith("ta"):
            transcript = "எனக்கு மூன்று நாட்களாக இடது பக்க தலைவலி இருக்கிறது, காய்ச்சல் இல்லை."
        else:
            transcript = "Do you have any chest pain or difficulty breathing?"
        cost = budget_guard.record_usage(audio_duration_sec=estimated_duration_sec)
        return {
            "transcript": transcript,
            "language_code": language_code,
            "duration_sec": estimated_duration_sec,
            "cost_inr": cost,
            "mock": True
        }

    async def speech_to_text(
        self,
        audio_bytes: bytes,
        filename: str = "audio.wav",
        mode: str = "transcribe",
        language_code: str = "ta-IN"
    ) -> Dict[str, Any]:
        """
        Saaras v4 speech recognition or direct speech translation.
        - mode='transcribe': Tamil speech -> Tamil transcript (enables deterministic verification)
        - mode='translate': Tamil speech -> direct English translation
        """
        estimated_duration_sec = min(settings.MAX_RECORDING_DURATION_SEC, max(3.0, len(audio_bytes) / 32000.0))
        
        if self.is_mock or not self.client:
            return self._mock_stt(language_code, estimated_duration_sec)

        ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else "wav"
        mime_map = {"m4a": "audio/mp4", "mp4": "audio/mp4", "mp3": "audio/mpeg", "webm": "audio/webm"}
        file_mime = mime_map.get(ext, "audio/wav")
        file_tuple = (filename, audio_bytes, file_mime)
        
        try:
            if mode == "translate":
                resp = await self.client.speech_to_text.translate(
                    file=file_tuple,
                    model=settings.SARVAM_STT_MODEL
                )
                transcript = resp.transcript or ""
            else:
                resp = await self.client.speech_to_text.transcribe(
                    file=file_tuple,
                    model=settings.SARVAM_STT_MODEL,
                    mode="transcribe",
                    language_code=language_code
                )
                transcript = resp.transcript or ""

            cost = budget_guard.record_usage(audio_duration_sec=estimated_duration_sec)
            return {
                "transcript": transcript,
                "language_code": language_code,
                "duration_sec": estimated_duration_sec,
                "cost_inr": cost,
                "mock": False,
                "request_id": getattr(resp, "request_id", None)
            }
        except Exception as e:
            logger.warning(f"Sarvam STT failed: {e}. Falling back to mock response.")
            return self._mock_stt(language_code, estimated_duration_sec)

    def _mock_translate(self, source_lang: str, target_lang: str, char_count: int) -> Dict[str, Any]:
        if source_lang.startswith("en") and target_lang.startswith("ta"):
            translation = "உங்களுக்கு மார்பு வலி அல்லது மூச்சுத்திணறல் இருக்கிறதா?"
        else:
            translation = "I have had a left-side headache for three days, no fever."
            
        cost = budget_guard.record_usage(translation_chars=char_count)
        return {
            "translated_text": translation,
            "char_count": char_count,
            "cost_inr": cost,
            "mock": True
        }

    async def translate_text(
        self,
        input_text: str,
        source_lang: str = "en-IN",
        target_lang: str = "ta-IN",
        mode: str = "modern-colloquial"
    ) -> Dict[str, Any]:
        """
        Mayura v1 text translation between English and Indian languages (Tamil).
        Used for Flow A, Flow B, and back-translation verification checks.
        """
        char_count = len(input_text)
        
        if self.is_mock or not self.client:
            return self._mock_translate(source_lang, target_lang, char_count)

        try:
            resp = await self.client.text.translate(
                input=input_text,
                source_language_code=source_lang,
                target_language_code=target_lang,
                model=settings.SARVAM_TRANSLATE_MODEL,
                mode=mode
            )

            translated_text = resp.translated_text or ""
            cost = budget_guard.record_usage(translation_chars=char_count)
            return {
                "translated_text": translated_text,
                "char_count": char_count,
                "cost_inr": cost,
                "mock": False,
                "request_id": getattr(resp, "request_id", None)
            }
        except Exception as e:
            logger.warning(f"Sarvam Translate failed: {e}. Falling back to mock response.")
            return self._mock_translate(source_lang, target_lang, char_count)

    def _mock_tts(self, char_count: int) -> Dict[str, Any]:
        cost = budget_guard.record_usage(tts_chars=char_count)
        return {
            "audio_url": f"/api/v1/audio/mock_{uuid.uuid4().hex[:8]}.wav",
            "audio_base64": "",
            "char_count": char_count,
            "cost_inr": cost,
            "mock": True
        }

    async def text_to_speech(
        self,
        text: str,
        target_lang: str = "ta-IN",
        speaker: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Bulbul v4 Flash Tamil TTS.
        Synthesizes human-like speech for doctor instructions to patient.
        """
        clean_text = (text or "").strip()
        if not clean_text:
            return {"audio_url": "", "audio_base64": "", "char_count": 0, "cost_inr": 0.0, "mock": True}

        # Sarvam Bulbul TTS expects <= 500 characters per request
        if len(clean_text) > 490:
            clean_text = clean_text[:490]

        char_count = len(clean_text)
        chosen_speaker = speaker or settings.SARVAM_TTS_DEFAULT_SPEAKER
        if chosen_speaker in ("meera", "arvind"):
            chosen_speaker = settings.SARVAM_TTS_DEFAULT_SPEAKER

        if self.is_mock or not self.client:
            return self._mock_tts(char_count)

        try:
            resp = await self.client.text_to_speech.convert(
                text=clean_text,
                language_code=target_lang,
                model=settings.SARVAM_TTS_MODEL,
                speaker=chosen_speaker
            )

            audio_base64 = resp.audios[0] if resp.audios else ""
            cost = budget_guard.record_usage(tts_chars=char_count)
            
            return {
                "audio_base64": audio_base64,
                "audio_url": "",
                "char_count": char_count,
                "cost_inr": cost,
                "mock": False,
                "request_id": getattr(resp, "request_id", None)
            }
        except Exception as e:
            logger.warning(f"Sarvam TTS failed: {e}. Falling back to mock response.")
            return self._mock_tts(char_count)

    async def chat_completion(
        self,
        messages: List[Dict[str, str]],
        model: Optional[str] = None,
        temperature: float = 0.5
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
                "mock": True
            }

        try:
            chosen_model = model or settings.SARVAM_CHAT_MODEL
            resp = await self.client.chat.completions(
                model=chosen_model,
                messages=messages,
                temperature=temperature
            )
            content = resp.choices[0].message.content if resp.choices else ""
            return {
                "content": content,
                "model": chosen_model,
                "mock": False
            }
        except RuntimeError as e:
            if "Event loop is closed" in str(e) and AsyncSarvamAI is not None:
                try:
                    fresh_client = AsyncSarvamAI(api_subscription_key=self.api_key)
                    chosen_model = model or settings.SARVAM_CHAT_MODEL
                    resp = await fresh_client.chat.completions(
                        model=chosen_model,
                        messages=messages,
                        temperature=temperature
                    )
                    content = resp.choices[0].message.content if resp.choices else ""
                    return {
                        "content": content,
                        "model": chosen_model,
                        "mock": False
                    }
                except Exception as retry_err:
                    logger.warning(f"Sarvam Chat retry failed: {retry_err}. Falling back to mock response.")
            else:
                logger.warning(f"Sarvam Chat runtime failed: {e}. Falling back to mock response.")
        except Exception as e:
            logger.warning(f"Sarvam Chat failed: {e}. Falling back to mock response.")
        return {
            "content": (
                "**CHIEF COMPLAINT:** Unilateral left-side headache for 3 days.\n"
                "**SYMPTOMS:** Severe pulsing pain, exacerbated by light.\n"
                "**PERTINENT NEGATIVES:** No fever, no nausea, no vision blurring.\n"
                "**SAFETY FLAGS:** None detected."
            ),
            "model": "sarvam-105b-conversations-mock",
            "mock": True
        }

sarvam_client = SarvamClient()
