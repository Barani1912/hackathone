from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent.parent

_PLACEHOLDER_KEYS = {
    "",
    "your_sarvam_api_key_here",
    "your_sarvam_api_key_here_optional",
    "your-sarvam-api-key",
    "placeholder",
    "changeme",
}


class Settings(BaseSettings):
    PROJECT_NAME: str = "Doctor-Patient Voice Communication App"
    VERSION: str = "1.0.0"
    API_V1_PREFIX: str = "/api/v1"

    # Base directory
    BASE_DIR: Path = ROOT_DIR

    # Provider Settings
    SARVAM_API_KEY: Optional[str] = None
    SARVAM_BASE_URL: str = "https://api.sarvam.ai"

    # Configured Sarvam AI Models
    SARVAM_STT_MODEL: str = "saaras:v4"
    SARVAM_TRANSLATE_MODEL: str = "mayura:v1"
    SARVAM_TTS_MODEL: str = "bulbul:v3"
    SARVAM_TTS_DEFAULT_SPEAKER: str = "kavitha"
    SARVAM_CHAT_MODEL: str = "sarvam-105b-conversations"

    # Cost & Budget Guardrails (INR)
    BUDGET_HARD_CAP_INR: float = 400.0  # ₹400 hard cap (leaves ₹100 emergency safety cushion)
    SARVAM_STT_COST_PER_MIN: float = 0.49
    SARVAM_TRANSLATE_COST_PER_1K_CHARS: float = 2.00
    SARVAM_TTS_COST_PER_1K_CHARS: float = 1.00

    # Operational Thresholds
    MAX_RECORDING_DURATION_SEC: int = 15
    SESSION_TTL_MINUTES: int = 15

    # Optional Database URL (Neon PostgreSQL or SQLite fallback)
    DATABASE_URL: Optional[str] = "sqlite+aiosqlite:///./data/operational.db"

    # File Paths
    DICTIONARY_PATH: Path = ROOT_DIR / "data" / "dictionary.json"
    QUESTIONS_PATH: Path = ROOT_DIR / "data" / "predefined_questions.json"
    SCENARIOS_PATH: Path = ROOT_DIR / "data" / "scenario_bank.json"
    DEMO_CONVERSATION_PATH: Path = ROOT_DIR / "data" / "demo_conversation.json"
    TEMP_AUDIO_DIR: Path = ROOT_DIR / "temp"

    model_config = SettingsConfigDict(
        env_file=(str(ROOT_DIR / ".env"), str(ROOT_DIR.parent / ".env"), ".env"),
        case_sensitive=True,
        extra="allow",
    )

    @property
    def has_live_sarvam_key(self) -> bool:
        key = (self.SARVAM_API_KEY or "").strip()
        return bool(key) and key.lower() not in _PLACEHOLDER_KEYS


settings = Settings()
settings.TEMP_AUDIO_DIR.mkdir(parents=True, exist_ok=True)
