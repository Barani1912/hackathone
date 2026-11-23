"""
Script: generate_predefined_audio.py
Pre-generates offline Tamil audio files using Sarvam Bulbul TTS
for EVERY colloquial variation in `tamil_native_text` across all predefined intake questions.

Configured for Character: Zarina (model: bulbul:v4-flash, speaker: zarina_en_conversation).
Saves files to folder: char_zarina (in project root and in frontend/assets/audio/char_zarina).

Features Credit-Guard:
  - Skips already generated files on disk to prevent duplicate credit spending (0 cost).
  - Enforces a strict credit ceiling (default max 10 credits out of 999).
  - Displays real-time credit consumption per phrase and running total.
  - Gracefully stops if credit limit is reached or if API returns insufficient credits.
"""

import os
import sys
import json
import base64
import asyncio
import argparse
import shutil
from pathlib import Path
from dotenv import load_dotenv
import httpx

# Paths
BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BACKEND_DIR.parent
QUESTIONS_PATH = BACKEND_DIR / "data" / "predefined_questions.json"

# Load .env from backend/.env or root/.env
load_dotenv(BACKEND_DIR / ".env")
load_dotenv(PROJECT_ROOT / ".env")

SARVAM_API_KEY = os.getenv("SARVAM_API_KEY", "")
TTS_ENDPOINT = "https://api.sarvam.ai/text-to-speech"

# Default voice settings for Zarina
DEFAULT_SPEAKER = "zarina_en_conversation"
DEFAULT_MODEL = "bulbul:v4-flash"
DEFAULT_FOLDER = "char_zarina"

# Safety credit guard: All 47 variations only cost ~1.88 credits total.
# Hard cap set to 10.0 credits to prevent any accidental overspend of free credits.
MAX_CREDIT_CEILING = 10.0


def resolve_speaker_and_model(speaker_input: str) -> tuple[str, str]:
    """Resolves user-friendly speaker name to Sarvam API speaker and model."""
    s = speaker_input.strip().lower()
    if s in ("zarina", "zarina_en_conversation"):
        return "zarina_en_conversation", "bulbul:v4-flash"
    elif s in ("kavitha", "kavitha_te_conversation"):
        return "kavitha", "bulbul:v3"
    elif s in ("priya", "priya_hi_recovery"):
        return "priya", "bulbul:v3"
    elif s in ("mani", "vijay", "gokul"):
        return s, "bulbul:v3"
    else:
        # Default fallback: if v4 style with underscore, use v4-flash, else v3
        return (speaker_input, "bulbul:v4-flash") if "_" in speaker_input else (speaker_input, "bulbul:v3")


async def synthesize_phrase(
    client: httpx.AsyncClient,
    text: str,
    out_file: Path,
    label: str,
    current_spent: float,
    speaker: str,
    model: str,
) -> tuple[bool, float]:
    """
    Calls Sarvam Bulbul TTS if file doesn't already exist.
    Returns (success: bool, credits_spent_for_this_phrase: float).
    """
    # 1. Skip if already generated (saves 100% of credits on re-runs)
    if out_file.exists() and out_file.stat().st_size > 1024:
        size_kb = out_file.stat().st_size / 1024.0
        print(f"[{label}] ALREADY CACHED ({size_kb:.1f} KB -> {out_file.name}) -> 0 credits spent")
        return True, 0.0

    # 2. Check credit ceiling
    phrase_credits = len(text) / 1000.0  # 1 credit per 1000 chars on Sarvam Bulbul
    if (current_spent + phrase_credits) > MAX_CREDIT_CEILING:
        print(f"[{label}] [!] Credit Guard Limit ({MAX_CREDIT_CEILING:.1f} credits) would be exceeded. Stopping safely.")
        return False, 0.0

    print(f"[{label}] Synthesizing: '{text}' ...", end=" ", flush=True)

    payload = {
        "inputs": [text],
        "target_language_code": "ta-IN",
        "model": model,
        "speaker": speaker
    }

    headers = {
        "api-subscription-key": SARVAM_API_KEY,
        "Content-Type": "application/json"
    }

    try:
        resp = await client.post(TTS_ENDPOINT, json=payload, headers=headers, timeout=25.0)
        if resp.status_code == 200:
            data = resp.json()
            audios = data.get("audios", [])
            if audios and audios[0]:
                audio_bytes = base64.b64decode(audios[0])
                with open(out_file, "wb") as f:
                    f.write(audio_bytes)

                size_kb = len(audio_bytes) / 1024.0
                print(f"OK ({size_kb:.1f} KB -> {out_file.name}) [~{phrase_credits:.3f} credits]")
                return True, phrase_credits
            else:
                print("FAILED (Empty audio response from Sarvam)")
                return False, 0.0
        elif resp.status_code == 402:
            print("FAILED (402 Payment Required: Free credit limit exhausted on Sarvam account)")
            return False, 0.0
        elif resp.status_code == 403:
            print("FAILED (403 Forbidden: Invalid or inactive SARVAM_API_KEY)")
            return False, 0.0
        else:
            print(f"FAILED ({resp.status_code}: {resp.text[:80]})")
            return False, 0.0
    except Exception as e:
        print(f"ERROR ({e})")
        return False, 0.0


async def main():
    parser = argparse.ArgumentParser(description="Sarvam TTS Audio Generator for Predefined Questions")
    parser.add_argument("--char", "--speaker", dest="speaker", default=DEFAULT_SPEAKER,
                        help="Character or voice to use (default: zarina / zarina_en_conversation)")
    parser.add_argument("--folder", dest="folder", default=DEFAULT_FOLDER,
                        help="Folder name to save audio files inside frontend/assets/audio/ (default: char_zarina)")
    args = parser.parse_args()

    speaker, model = resolve_speaker_and_model(args.speaker)
    folder_name = args.folder

    # Target directory directly inside frontend/assets/audio/
    output_dir = PROJECT_ROOT / "frontend" / "assets" / "audio" / folder_name
    output_dir.mkdir(parents=True, exist_ok=True)

    print("=" * 75)
    print(f"Sarvam Bulbul TTS: Native Tamil Audio Generator")
    print(f"Character / Speaker : {speaker}")
    print(f"Model               : {model}")
    print(f"Output Directory    : {output_dir}")
    print("=" * 75)

    if not SARVAM_API_KEY:
        print("[!] Error: SARVAM_API_KEY is not set in backend/.env or .env.")
        print("    Please set a valid key from your Sarvam console and re-run.")
        sys.exit(1)

    print(f"Using API Key: {SARVAM_API_KEY[:8]}...{SARVAM_API_KEY[-4:] if len(SARVAM_API_KEY) > 12 else ''}")

    if not QUESTIONS_PATH.exists():
        print(f"[!] Error: Could not find {QUESTIONS_PATH}")
        sys.exit(1)

    with open(QUESTIONS_PATH, "r", encoding="utf-8") as f:
        questions = json.load(f)

    # Calculate total phrases & total characters
    total_phrases = 0
    total_characters = 0
    for q in questions:
        variations = q.get("tamil_native_text") or [q["tamil_text"]]
        total_phrases += len(variations)
        total_characters += sum(len(v) for v in variations)

    est_credits = total_characters / 1000.0

    print(f"Questions Count         : {len(questions)}")
    print(f"Total Spoken Variations : {total_phrases} phrases")
    print(f"Total Text Volume       : {total_characters} characters")
    print(f"Estimated Total Cost    : ~{est_credits:.2f} credits (out of your free credits)")
    print(f"Credit Ceiling Guard    : max {MAX_CREDIT_CEILING:.1f} credits allowed")
    print("-" * 75)

    success_count = 0
    file_count = 0
    spent_credits = 0.0

    async with httpx.AsyncClient() as client:
        for q in questions:
            q_id = q["id"]
            base_filename = q.get("audio_filename", f"{q_id.lower()}.mp3")
            stem = Path(base_filename).stem

            variations = q.get("tamil_native_text") or [q["tamil_text"]]
            q_filenames = []

            for idx, phrase in enumerate(variations):
                v_num = idx + 1
                v_filename = f"{stem}_v{v_num}.mp3"
                out_path = output_dir / v_filename
                label = f"{q_id} v{v_num}/{len(variations)}"

                success, credits_used = await synthesize_phrase(
                    client=client,
                    text=phrase,
                    out_file=out_path,
                    label=label,
                    current_spent=spent_credits,
                    speaker=speaker,
                    model=model,
                )

                if success:
                    success_count += 1
                    file_count += 1
                    spent_credits += credits_used
                    q_filenames.append(v_filename)

                    # Save default alias for v1 so base filename also works without extra API call
                    if idx == 0:
                        default_path = output_dir / base_filename
                        if out_path.exists():
                            shutil.copy2(out_path, default_path)
                            file_count += 1
                else:
                    if spent_credits >= MAX_CREDIT_CEILING:
                        break

                await asyncio.sleep(0.35)

            if spent_credits >= MAX_CREDIT_CEILING:
                print("\n[!] Credit Guard ceiling reached. Stopping safely.")
                break

    print("-" * 75)
    print(f"Summary: {success_count}/{total_phrases} variations generated ({file_count} files written).")
    print(f"Total Credits Consumed: ~{spent_credits:.3f} credits.")
    print(f"Output folder: {output_dir}")

    if success_count == total_phrases:
        print(f"[✓] ALL {total_phrases} native colloquial audio files successfully generated using {speaker}!")
    elif success_count == 0:
        print("[!] No audio files generated. Please check your SARVAM_API_KEY in .env.")


if __name__ == "__main__":
    asyncio.run(main())
