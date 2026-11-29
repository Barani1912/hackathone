# Nalampesu — Clinical Voice Communication App (Tamil ↔ English)

> **India Runs on Voice Hackathon — Round 2 Submission**  
> Real-time, safety-verified voice consultation aid bridging English-speaking medical professionals (doctors, nurses, clinical staff) and Tamil-speaking patients, with deterministic clinical entity checks and zero-retention RAM-only privacy.

---

## 🐳 1-Command Docker Quick Start (No `.env` or API Keys Needed)

```bash
docker compose up --build
```

Then open **`http://localhost:3000`** in your browser.

- **Zero Secrets Required:** Starts immediately without any `.env` file or API keys. Turn on the **Demo Conversation** toggle in the top bar (next to the `?` info tooltip) to watch an automated two-way consultation with deterministic clinical safety flags, or tap **Ask Predefined Questions** to play 22 starter OPD questions (up to 3 natural Tamil variations each in Zarina's voice) offline and log them into the live feed. Tapping **Patient Speaking**, **Doctor Speaking**, or **Edit Turn** without an API key shows an auto-closing **`API key not set`** toast prompting the Demo Conversation preview.
- **Viewport Switcher & Voice Visualizer:** Defaults to a crisp mobile app frame on desktop with an external `Mobile | Tablet | Desktop` switcher and an audio-synced voice visualizer pill during speech turns.
- **Optional Live AI Mode:** Copy `.env.example` to `.env` and add `SARVAM_API_KEY` to enable live microphone speech-to-text, English↔Tamil translation, inline turn editing/re-translation, and Bulbul Tamil synthesis via Sarvam AI.

---

## 🌟 Core Features

1. **Two-Way Clinical Voice Bridge:**
   - **Patient Speaking (`Tamil → English`):** Transcribes Tamil speech, translates to clinical English, and verifies medical entities.
   - **Doctor Speaking (`English → Tamil`):** Translates English instructions to colloquial Tamil, checks round-trip back-translation parity, and plays Tamil audio aloud (`Replay Tamil`).
2. **Deterministic Clinical Verification Engine:**
   - Rule-based safety guard (zero LLM hallucinations) catching translation errors before they cause harm:
     - **Negation shifts** (*"no fever"* vs *"fever"*)
     - **Dosage/number mismatches** (*"2 tablets"* vs *"3 tablets"*)
     - **Body-side swaps** (*"left leg"* vs *"right leg"*)
     - **Symptom / Allergy omissions**
   - Supports inline **`Edit Turn`** correction with instant re-translation and Tamil audio regeneration.
3. **Offline Predefined Intake Questions:**
   - 22 starter OPD intake questions organized into 6 clinical categories (`General`, `Vital Signs`, `Symptom Detail`, `Neuro`, `Medical History`, `Red Flags & Safety`) — easily expandable for additional specialties.
   - Pre-synthesized colloquial Tamil audio by Zarina (up to 3 natural conversational variations per question) playing instantaneously offline and logging each asked question into the live conversation feed.
4. **AI Clinical Summary & Privacy-by-Design Auto-Wipe:**
   - Generates structured handover notes (*Chief Complaint*, *Key Takeaways*, *Symptoms*, *Denied Symptoms*, *Doctor Plan*, *Items to Confirm*).
   - Collects zero personal identifiers (no name, phone, or ID) and stores nothing in any database — all audio and text reside strictly in volatile RAM (15-min TTL) and wipe permanently on **"New"** / **"Done & Clear Session"** (aligned with DPDP & GDPR Art. 5 data minimization).
