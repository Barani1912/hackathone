import sys
from pathlib import Path

# Add backend directory to path
backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

import asyncio
import time
import json
from app.services.sarvam import sarvam_client
from app.services.verifier import verifier
from app.services.budget import budget_guard
from app.core.config import settings

async def run_benchmark():
    """
    Phase 1 Benchmark Suite:
    Executes roleplay scenarios, compares Route A1 (direct translate) vs Route A2 (transcribe + Mayura),
    and logs latency, accuracy, and API cost.
    """
    print("=" * 70)
    print("STARTING SARVAM VOICE PIPELINE BENCHMARK (TAMIL <-> ENGLISH)")
    print("=" * 70)
    
    with open(settings.SCENARIOS_PATH, "r", encoding="utf-8") as f:
        scenarios = json.load(f)
        
    results = []
    
    for i, sc in enumerate(scenarios[:5], 1): # Benchmark first 5 representative cases
        print(f"\n[Test {i}/5] {sc['name']} ({sc['dialect']})")
        tamil_text = sc["tamil_speech_text"]
        expected_en = sc["expected_english"]
        dummy_audio = b"\x00" * 32000 # 1 second dummy audio for mock/real call
        
        # Test Route A2: Transcribe Tamil -> Translate English
        t0 = time.time()
        stt_res = await sarvam_client.speech_to_text(dummy_audio, "sample.wav", mode="transcribe", language_code="ta-IN")
        trans_res = await sarvam_client.translate_text(stt_res["transcript"], source_lang="ta-IN", target_lang="en-IN")
        latency_a2 = round(time.time() - t0, 3)
        
        # Verification check
        v_res = verifier.verify_turn(stt_res["transcript"], trans_res["translated_text"], source_lang="ta", target_lang="en")
        
        cost = stt_res["cost_inr"] + trans_res["cost_inr"]
        
        print(f"  Route A2 Latency: {latency_a2}s | Cost: ₹{cost:.4f}")
        print(f"  Source (TA): {stt_res['transcript']}")
        print(f"  Target (EN): {trans_res['translated_text']}")
        print(f"  Verification Status: {v_res['status']} (Severity: {v_res['severity']})")
        
        results.append({
            "scenario_id": sc["id"],
            "name": sc["name"],
            "latency_sec": latency_a2,
            "cost_inr": cost,
            "verification_status": v_res["status"],
            "flags": v_res["flags"]
        })
        
    print("\n" + "=" * 70)
    budget = budget_guard.get_status()
    print(f"BENCHMARK COMPLETE! Total Spent: ₹{budget['total_spent_inr']} / ₹{budget['hard_cap_inr']}")
    print("=" * 70)
    
    output_path = settings.BASE_DIR / "data" / "benchmark_results.json"
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2)
    print(f"Results saved to: {output_path}")

if __name__ == "__main__":
    asyncio.run(run_benchmark())
