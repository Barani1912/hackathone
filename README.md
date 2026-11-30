# Nalampesu - Clinical Voice Communication App (Tamil - English)

Real-time, safety-verified voice consultation aid bridging English-speaking medical professionals (doctors, nurses, clinical staff) and Tamil-speaking patients, with deterministic clinical entity checks and RAM-only privacy.

Live Link: https://nalampesu.onrender.com
Demo Video: https://youtu.be/XoJT46ySoEY

---

## How to Start

### Option 1: Live Web App
Open https://nalampesu.onrender.com in your browser.

### Option 2: Docker Quick Start (No .env or API Keys Needed)
```bash
docker compose up --build
```
Then open `http://localhost:3000` in your browser.

- **Zero Secrets Required:** Starts immediately without any `.env` file or API keys.
- **Optional Live AI Mode:** Copy `.env.example` to `.env` and set `SARVAM_API_KEY` to enable live microphone speech-to-text, English-to-Tamil and Tamil-to-English translation, inline turn re-translation, and Tamil voice synthesis via Sarvam AI.

---

## How It Works

1. **Demo Conversation Mode (Offline Preview):**
   Turn on the **Demo Conversation** toggle in the top bar (next to the `?` info icon) to watch an automated two-way consultation with deterministic clinical safety alerts, without needing an API key.
2. **Predefined Intake Questions (Offline):**
   Tap **Ask Predefined Questions** to play 22 starter OPD questions across 6 clinical categories (`General`, `Vital Signs`, `Symptom Detail`, `Neuro`, `Medical History`, `Red Flags & Safety`) in natural spoken Tamil and log each question directly into the conversation feed.
3. **Two-Way Clinical Voice Bridge (Live AI Mode):**
   - **Patient Speaking (Tamil to English):** Transcribes Tamil speech, translates to clinical English, and verifies medical entities.
   - **Doctor Speaking (English to Tamil):** Translates English instructions to colloquial Tamil and plays Tamil audio aloud (`Replay Tamil`).
   - Tapping **Patient Speaking**, **Doctor Speaking**, or **Edit Turn** without an API key displays an `API key not set` toast guiding you to the Demo Conversation toggle.
4. **Deterministic Clinical Verification:**
   Rule-based safety checks flag potential translation errors before they cause harm:
   - Negation shifts (`no fever` vs `fever`)
   - Dosage or number mismatches (`2 tablets` vs `3 tablets`)
   - Body-side swaps (`left` vs `right`)
   - Symptom or allergy omissions
   - Supports inline **Edit Turn** correction with instant re-translation.
5. **Clinical Summary & RAM-Only Privacy:**
   Generates structured handover notes (`Chief Complaint`, `Key Takeaways`, `Plan & Next Steps`, `Symptoms Mentioned`, `Affected Area`, `Patient Denied`) and clears all session audio and text from volatile RAM when **New** or **Done & Clear Session** is tapped.

---

## Screenshots

| Consultation & Safety Verification | Predefined Intake Questions | Clinical Handover Summary |
| :---: | :---: | :---: |
| <img src="docs/screenshots/consultation-safety-check.png" width="260" alt="Consultation and Safety Verification" /> | <img src="docs/screenshots/predefined-questions.png" width="260" alt="Predefined Intake Questions" /> | <img src="docs/screenshots/clinical-summary.png" width="260" alt="Clinical Handover Summary" /> |
