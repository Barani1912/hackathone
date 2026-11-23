from app.core.config import settings
from fastapi import HTTPException
from typing import Dict, Any
import json
from pathlib import Path

class BudgetGuard:
    def __init__(self, ledger_file: Path = settings.BASE_DIR / "data" / "usage_ledger.json"):
        self.ledger_file = ledger_file
        self.hard_cap = settings.BUDGET_HARD_CAP_INR
        self.total_spent = 0.0
        self.total_speech_seconds = 0.0
        self.total_translation_chars = 0
        self.total_tts_chars = 0
        self.load_ledger()

    def load_ledger(self):
        if self.ledger_file.exists():
            try:
                with open(self.ledger_file, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    self.total_spent = data.get("total_spent_inr", 0.0)
                    self.total_speech_seconds = data.get("total_speech_seconds", 0.0)
                    self.total_translation_chars = data.get("total_translation_chars", 0)
                    self.total_tts_chars = data.get("total_tts_chars", 0)
            except Exception:
                pass

    def save_ledger(self):
        self.ledger_file.parent.mkdir(parents=True, exist_ok=True)
        with open(self.ledger_file, "w", encoding="utf-8") as f:
            json.dump({
                "total_spent_inr": round(self.total_spent, 4),
                "total_speech_seconds": round(self.total_speech_seconds, 2),
                "total_translation_chars": self.total_translation_chars,
                "total_tts_chars": self.total_tts_chars,
                "hard_cap_inr": self.hard_cap,
                "remaining_budget_inr": round(max(0.0, self.hard_cap - self.total_spent), 4)
            }, f, indent=2)

    def calculate_cost(
        self,
        audio_duration_sec: float = 0.0,
        translation_chars: int = 0,
        tts_chars: int = 0
    ) -> float:
        stt_cost = (audio_duration_sec / 60.0) * settings.SARVAM_STT_COST_PER_MIN
        trans_cost = (translation_chars / 1000.0) * settings.SARVAM_TRANSLATE_COST_PER_1K_CHARS
        tts_cost = (tts_chars / 1000.0) * settings.SARVAM_TTS_COST_PER_1K_CHARS
        return round(stt_cost + trans_cost + tts_cost, 4)

    def record_usage(
        self,
        audio_duration_sec: float = 0.0,
        translation_chars: int = 0,
        tts_chars: int = 0
    ) -> float:
        cost = self.calculate_cost(audio_duration_sec, translation_chars, tts_chars)
        
        # Hard kill-switch check
        if (self.total_spent + cost) > self.hard_cap:
            raise HTTPException(
                status_code=403,
                detail={
                    "error": "BUDGET_EXCEEDED",
                    "message": f"Operation halted: Spending would exceed ₹{self.hard_cap} budget threshold.",
                    "total_spent_inr": self.total_spent,
                    "attempted_cost_inr": cost
                }
            )

        self.total_spent += cost
        self.total_speech_seconds += audio_duration_sec
        self.total_translation_chars += translation_chars
        self.total_tts_chars += tts_chars
        self.save_ledger()
        return cost

    def get_status(self) -> Dict[str, Any]:
        return {
            "total_spent_inr": round(self.total_spent, 2),
            "remaining_budget_inr": round(max(0.0, self.hard_cap - self.total_spent), 2),
            "hard_cap_inr": self.hard_cap,
            "total_speech_seconds": round(self.total_speech_seconds, 1),
            "total_translation_chars": self.total_translation_chars,
            "total_tts_chars": self.total_tts_chars,
            "kill_switch_active": self.total_spent >= self.hard_cap
        }

budget_guard = BudgetGuard()
