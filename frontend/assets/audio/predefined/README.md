# Predefined Audio Files

This directory will contain 16 MP3 files for the predefined Tamil intake questions.
They are generated offline using **Sarvam Bulbul TTS** (zero API cost at runtime).

## Generate Audio Files

Once you have a `SARVAM_API_KEY`, run from the backend directory:

```powershell
cd d:\Work\learnings\Antigravity\hackathone\backend
venv\Scripts\python.exe scripts\generate_predefined_audio.py
```

The script will call Bulbul TTS for each question and save files here as:
- `q01_pain_location.mp3`
- `q02_duration.mp3`
- `q03_nature_pain.mp3`
- `q04_fever.mp3`
- `q05_cough_breathing.mp3`
- `q06_gi_symptoms.mp3`
- `q07_medications.mp3`
- `q08_allergies.mp3`
- `q09_severity_scale.mp3`
- `q10_chronic_conditions.mp3`
- `q11_urinary_symptoms.mp3`
- `q12_sleep_appetite.mp3`
- `q13_headache_vision.mp3`
- `q14_past_surgery.mp3`
- `q15_pregnancy.mp3`
- `q16_repeat_slowly.mp3`

## Fallback

Without audio files, the **PredefinedDrawer** will still display the Tamil text
so the doctor can read it aloud (zero API cost).

