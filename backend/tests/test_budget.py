import pytest
from app.services.budget import BudgetGuard
from fastapi import HTTPException
from pathlib import Path
import tempfile

def test_budget_calculation():
    guard = BudgetGuard(ledger_file=Path(tempfile.mktemp()))
    # 30s audio = 0.5 min * 0.49 = 0.245
    # 200 chars trans = 0.2 * 2.0 = 0.40
    # 200 chars tts = 0.2 * 1.0 = 0.20
    # Total = 0.845
    cost = guard.calculate_cost(audio_duration_sec=30.0, translation_chars=200, tts_chars=200)
    assert 0.84 <= cost <= 0.85

def test_budget_kill_switch():
    guard = BudgetGuard(ledger_file=Path(tempfile.mktemp()))
    guard.hard_cap = 5.0  # Set low cap for testing
    
    # Record within budget
    guard.record_usage(audio_duration_sec=60.0) # ~0.49
    assert guard.total_spent < 5.0
    
    # Record that breaches cap
    with pytest.raises(HTTPException) as exc:
        guard.record_usage(audio_duration_sec=1000.0) # ~8.16
    assert exc.value.status_code == 403
    assert exc.value.detail["error"] == "BUDGET_EXCEEDED"
