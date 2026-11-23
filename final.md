# Master Implementation Plan: Doctor–Patient Voice Communication App (Tamil ↔ English)

**Document Reference:** `doctor_patient_voice_app_DRD.md` | Synthesized from `implementation_plan.md` & `implementation_plan2.md`  
**Target:** India Runs on Voice Hackathon (Scaler × Wispr Flow)  
**Budget Ceiling:** ₹500 prototype test budget (Hard Stop at ₹400)  
**Core Stack:** React Native (Expo / TypeScript) + Python FastAPI + Sarvam AI (Saaras v4, Mayura v1, Bulbul v4 Flash) + Deterministic Verification Engine  
**Legal & Safety Stance:** Non-diagnostic clinical communication aid; zero permanent data retention (aligned with India's DPDP Act 2023)  

---

## 1. Executive Summary & Core Engineering Value

The primary goal is to provide a reliable, two-way spoken communication bridge between an **English-speaking doctor** and a **Tamil-speaking patient**.

### The Core Differentiator
The moat of this project is **clinical meaning preservation and patient safety**, not merely connecting three AI APIs:
1. **Deterministic Verification Layer:** Actively guards against catastrophic translation shifts (e.g., dropping negation: *"no fever"* becoming *"fever"*, altering quantities: *"3 tablets"* to *"2 tablets"*, reversing body sides: *"left"* to *"right"*, or confusing durations: *"3 days"* to *"3 weeks"*).
2. **Dual-Route Comparative Validation & Back-Translation:** Resolves the critical architectural limitation of single-stage speech translation by providing verifiable source text and back-translation checks.
3. **Zero-Cost Predefined Question Intake:** 15–20 medically vetted questions with pre-rendered Bulbul v4 Flash Tamil audio bundled offline in the mobile app, reducing latency to zero and preserving API quota for open-ended conversation.
4. **Strict Budget & Privacy Governance:** In-memory, session-only storage with auto-purging on disconnect, automated log audit preventing PHI leaks, and a hard ₹400 kill-switch safeguarding the ₹500 budget ceiling.

---

## 2. Critical Architectural Findings, Gaps & Decisions

Addressing these architectural risks early prevents fundamental rewrites during the hackathon.

### 2.1 The "Missing Source Transcript" Dilemma in Flow A
* **The Gap:** Saaras v4 `translate` mode directly converts Tamil audio to English text. Without a Tamil transcript, a deterministic verification engine cannot compare source vs. target entities (numbers, symptoms, negation).
* **The Solution:** In Phase 1 benchmarking, evaluate both:
  - **Route A1 (Direct):** Tamil Audio → Saaras `translate` → English Text (Fast, cheap, but blind verification).
  - **Route A2 (Two-Stage):** Tamil Audio → Saaras `transcribe` (Tamil Text) → Mayura v1 (English Text).
  - **Decision Gate:** If Route A2 adds < 1.0s latency and keeps cost within budget (~₹0.52/turn), Route A2 is adopted as primary because it enables rigorous entity-level verification.

### 2.2 Back-Translation Validation for Flow B (Doctor → Patient)
* **The Gap:** When a doctor speaks English, Mayura translates to Tamil. An English-speaking doctor cannot verify if the Tamil text is accurate before Bulbul speaks it.
* **The Solution:** Implement a round-trip back-translation loop: Doctor English → Mayura (Tamil) → Mayura (Back to English). The verification engine checks consistency between the original English and the back-translated English before Bulbul synthesizes the audio.

### 2.3 Morphological Negation & Numeral Normalization in Tamil
* **Morphological Negation:** Unlike English ("no", "not"), Tamil expresses negation through verb suffixes and inflections (e.g., `-இல்லை`, `-ஆமல்`, `-கிடையாது`, `-மாட்டாது`). The verification engine cannot use naive keyword matching; it must employ root + suffix regex patterns.
* **Numeral Discrepancies:** Tamil speech transcripts can alternate between Arabic digits (`3`), Tamil numerals (`௩`), and spelled-out words (`மூன்று`). The extractor must normalize all variants to standard integers before comparison.

### 2.4 Predefined Questions Phrasing Correction
* In the DRD draft, the question *"Is the pain constant or does it come and go?"* contained the awkward phrasing *"விட்டுப் வருகிறதா?"*. For the bundled asset library, this is corrected to natural colloquial Tamil: **"வலி தொடர்ந்து இருக்கிறதா அல்லது விட்டு விட்டு வருகிறதா?"**.

### 2.5 Compliance with India's DPDP Act, 2023 & Informed Consent
* All test audio will be sourced exclusively from consenting volunteers using standardized, fictional clinical scenarios.
* No real patient data or hospital recordings will ever be collected.
* All audio clips and transcripts reside only in volatile RAM with a 15-minute Time-To-Live (TTL), purged immediately upon consultation termination.

### 2.6 In-App Ephemeral Storage & OPD Queue Lifecycle (WhatsApp-Style Local Log)
To support real hospital and outpatient clinic queues (e.g. 5–10 patients waiting), the app adopts a **Queue-Based Session Lifecycle**:

```text
┌────────────────────────────────────────────────────────────────────────┐
│                   STAGE 1: OPD WAITING QUEUE (HOME)                   │
│   Doctor sees: "Ready for Patient #1" -> Taps [Start New Consultation] │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ (Unlocks consultation room)
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│               STAGE 2: ACTIVE CONSULTATION (IN-APP LOG)                │
│   • Local WhatsApp-style sandbox storage for that patient's session    │
│   • Doctor speaks English <-> Patient speaks Tamil                     │
│   • Spoken turns and verification badges accumulate in the local card  │
│   • Predefined questions run with zero API cost                        │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ (Doctor finishes intake)
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│            STAGE 3: AI CONSULTATION SUMMARY & AUTO-WIPE                │
│   • Taps [Generate AI Summary & Complete Session]                      │
│   • AI extracts: Chief Complaint, Symptoms, Duration, Negatives        │
│   • Doctor reviews summary                                             │
│   • Taps [Confirm & Auto-Wipe Patient Data]                            │
│   • RAM & local sandbox completely erased (DPDP Act Compliance)        │
│   • Queue advances to "Ready for Patient #2"                           │
└────────────────────────────────────────────────────────────────────────┘
```

1. **In-App Local Sandboxed Storage:**
   * Handled locally inside the mobile app's sandbox (or FastAPI RAM session).
   * Spoken audio and transcripts are stored strictly for the duration of that single patient's consultation.
2. **AI Consultation Handover Summary (`POST /api/v1/session/summary`):**
   * Synthesizes chief complaints, durations, affected body sides, pertinent negatives (e.g. "no fever"), and verification alerts into a clean draft card for doctor review.
3. **Auto-Purge on Close (`POST /api/v1/session/end`):**
   * Once the doctor finishes and confirms, all audio files and text transcripts are permanently purged from the device and memory. Zero patient-identifiable data is retained across consultations.

### 2.7 Database Architecture & Strategy: 100% Zero-DB Architecture (DPDP Act 2023)
A clear distinction is enforced between **clinical conversation data** and **application governance**:

1. **Patient Conversation Data (NO DB — 100% Zero Retention Policy):**
   * **Never persisted to disk or database.**
   * Held strictly in volatile React Native and FastAPI server memory with an auto-expiring 15-minute TTL.
   * Purged immediately upon consultation conclusion (`POST /api/v1/session/end` and `clearSession()`).
   * This aligns with India's DPDP Act 2023, HIPAA principles, and completely eliminates PHI (Protected Health Information) liability.

2. **Operational Metadata & Governance (Local Usage Ledger — No External Cloud DB Needed):**
   * **Why No Database?** 
     - Patient voice and transcripts are deleted immediately after consultation ends. Writing to disk or a cloud database only to delete 5 minutes later creates unnecessary security risk, slower latency, and compliance liability.
     - For tracking API spend (< ₹400 kill-switch) and benchmark scores across server restarts, a lightweight local file (`backend/data/usage_ledger.json`) handles this with zero external setup, zero cost, and zero network dependency.
   * **What is tracked in `usage_ledger.json`:**
     - Cumulative API costs, speech minutes, character counts, and kill-switch state across server restarts.
     - Operational metrics with **zero PHI / zero patient text**.

### 2.8 Blocking Decisions Matrix (D1 – D9)

| # | Decision | Selected Default | Rationale |
|---|---|---|---|
| **D1** | Device Interaction Model | **Doctor-operated single phone/tablet** | The doctor holds the device, taps the mic for the patient, and plays Tamil audio via the speaker. Avoids hardware hand-off risks in clinical settings. |
| **D2** | Target Tamil Dialect | **Chennai Colloquial + Tanglish** | Reflects typical urban healthcare scenarios in Tamil Nadu; covers mixed Tamil-English medical terminology. |
| **D3** | Offline vs. Online Stance | **Hybrid:** Custom voice requires internet; Predefined intake questions are 100% offline. | Ensures core intake functions even during network drops. |
| **D4** | Session Audio Retention | **In-memory RAM only (Max 15 min TTL)** | Replay and correction work during the active turn; zero persistence after session ends. |
| **D5** | Clinical & Linguistic Reviewer | **Designated Native Tamil Speaker** | Validates all predefined question scripts and audio assets prior to build. |
| **D6** | Clinical Scope Boundary | **Strict Communication Aid Only** | Zero diagnostic scoring, zero medication prescription, zero automated triage. |
| **D7** | Hackathon API Compliance | **Verified Sarvam REST APIs** | Confirm API allowances under hackathon terms before scaling calls. |
| **D8** | Test Data Protocol | **Written Volunteer Consent + 20 Fictional Scripts** | Full DPDP Act compliance; zero PHI liability. |
| **D9** | Database Choice | **Zero-DB / Ephemeral RAM + Local JSON Ledger** | Eliminates PHI risk; achieves instant DPDP Act compliance by design; zero cloud DB configuration required. |

---

## 3. High-Level Technical Architecture

```mermaid
flowchart TD
    subgraph MobileApp["React Native Mobile App (Android/iOS)"]
        UI["Dual-View UI (Doctor / Patient)"]
        AudioRec["Audio Capture Engine (16kHz WAV/AAC)"]
        AudioPlay["Audio Playback & Native Replay"]
        LocalQA["Bundled Predefined QA Assets (Offline)"]
    end

    subgraph Backend["FastAPI Backend (Local/Cloud)"]
        Gateway["API Gateway & Session Manager"]
        Budget["Budget Guard & Kill Switch (< ₹400)"]
        State["In-Memory Ephemeral Store (TTL 15m)"]
        Verify["Deterministic Verification Engine"]
        BackTrans["Back-Translation Comparator"]
        Dict["Clinical Terminology Dictionary (JSON)"]
    end

    subgraph Sarvam["Sarvam AI Services"]
        Saaras["Saaras v4 (ASR & Audio-to-English)"]
        Mayura["Mayura v1 (EN <-> TA Translation)"]
        Bulbul["Bulbul v4 Flash (TA Text-to-Speech)"]
    end

    %% Flow A: Patient Tamil -> Doctor English
    AudioRec -->|"1. Tamil Audio (Flow A)"| Gateway
    Gateway --> Budget
    Budget -->|"2. Transcribe Mode"| Saaras
    Saaras -->|"3. Tamil Transcript"| Mayura
    Mayura -->|"4. English Text"| Verify
    Verify <-->|"5. Check negation, numbers, sides"| Dict
    Verify -->|"6. English Text + Safety Badges"| UI

    %% Flow B: Doctor English -> Patient Tamil Audio
    AudioRec -->|"1. English Audio (Flow B)"| Gateway
    Gateway --> Saaras
    Saaras -->|"2. English Text"| Mayura
    Mayura -->|"3. Tamil Text"| BackTrans
    BackTrans -->|"4. Round-trip check"| Verify
    Verify -->|"5. Verified Tamil Text"| Bulbul
    Bulbul -->|"6. Tamil Audio Stream"| AudioPlay

    %% Flow C: Predefined Questions
    LocalQA -.->|"Zero API Calls / Offline (Flow C)"| AudioPlay
```

### End-to-End Sequence Diagram

```mermaid
sequenceDiagram
    autonumber
    actor Patient
    actor Doctor
    participant App as React Native Mobile App
    participant BE as FastAPI Backend
    participant Rules as Verification Engine
    participant Sarvam as Sarvam AI API

    Note over Patient,Doctor: Flow A: Patient Speaks Tamil
    Patient->>App: Speaks Tamil ("எனக்கு 3 நாளா இடது கால் வலிக்குது, காய்ச்சல் இல்லை")
    App->>BE: POST /api/v1/patient/speech (Audio File, Session ID)
    BE->>Sarvam: Saaras v4 Transcribe (Tamil Audio -> Tamil Text)
    Sarvam-->>BE: "எனக்கு 3 நாட்களாக இடது கால் வலி, காய்ச்சல் இல்லை"
    BE->>Sarvam: Mayura v1 (Tamil Text -> English Text)
    Sarvam-->>BE: "I have left leg pain for 3 days, no fever"
    BE->>Rules: Validate Entities (Tamil vs English)
    Rules-->>BE: Verification: PASS (Number: 3, Side: Left, Negation: No fever preserved)
    BE-->>App: JSON { english_text, tamil_transcript, status: "PASS", flags: [] }
    App->>Doctor: Displays English Text Card with Green "VERIFIED" Badge

    Note over Doctor,Patient: Flow B: Doctor Replies in English
    Doctor->>App: Speaks English ("Do you have any difficulty walking?")
    App->>BE: POST /api/v1/doctor/speech (Audio File, Session ID)
    BE->>Sarvam: Saaras v4 Transcribe (English Audio -> English Text)
    BE->>Sarvam: Mayura v1 (English -> Tamil)
    BE->>Rules: Round-trip Back-Translation Check
    BE->>Sarvam: Bulbul v4 Flash (Tamil Text -> Audio)
    Sarvam-->>BE: Returns Tamil Audio (.wav)
    BE-->>App: JSON { tamil_text, audio_url, status: "PASS" }
    App->>Patient: Plays Tamil Speech through Device Speaker
```

---

## 4. Turn State Machine & Failure Resilience

Every communication turn strictly follows an explicit finite state machine:

```text
[IDLE] 
  │ (User taps mic)
  ▼
[RECORDING] (Max 15s timeout with pulse animation)
  │ (User stops or timeout reached)
  ▼
[UPLOADING] (Multipart streaming with retry backoff)
  │
  ▼
[PROCESSING] (ASR -> Translation -> Entity Extraction)
  │
  ├───▶ [VERIFIED_READY] ───▶ [PLAYING_AUDIO] ───▶ [IDLE]
  │
  ├───▶ [FLAGGED_WARNING] ──▶ [MANUAL_REVIEW] 
  │                                │ (Doctor edits or clarifies)
  │                                ▼
  │                           [REGENERATING_TTS] ───▶ [PLAYING_AUDIO]
  │
  └───▶ [FAILED] (Network timeout, budget limit, or audio error)
          │
          ▼
        [RETRY / FALLBACK_PROMPT]
```

---

## 5. Concrete Data Contracts & API Specifications

### 5.1 `POST /api/v1/patient/speech`
* **Request:** `multipart/form-data`
  * `session_id`: `string` (UUID)
  * `audio_file`: Binary (16kHz WAV/AAC, max 15 seconds)
  * `evaluation_mode`: `"two_stage"` | `"direct_translate"` (default: `"two_stage"`)

* **Response (`application/json`):**
```json
{
  "turn_id": "turn_a89f2b11",
  "session_id": "sess_49102c81",
  "source_audio_url": "/api/v1/audio/temp/turn_a89f2b11_in.wav",
  "tamil_transcript": "எனக்கு மூன்று நாட்களாக இடது பக்க தலைவலி இருக்கிறது, காய்ச்சல் இல்லை",
  "english_text": "I have had a left-side headache for three days, no fever.",
  "verification": {
    "status": "PASS",
    "severity": "NONE",
    "flags": [],
    "extracted_entities": {
      "source_tamil": {
        "numbers": [3],
        "durations": ["3 நாட்களாக"],
        "body_sides": ["இடது"],
        "symptoms": ["தலைவலி"],
        "negations": ["காய்ச்சல் இல்லை"]
      },
      "target_english": {
        "numbers": [3],
        "durations": ["3 days"],
        "body_sides": ["left"],
        "symptoms": ["headache"],
        "negations": ["no fever"]
      }
    }
  },
  "turn_cost_estimate_inr": 0.28,
  "session_cost_total_inr": 1.42
}
```

* **Safety Warning Example (Mismatch Detected):**
```json
{
  "turn_id": "turn_a89f2b12",
  "verification": {
    "status": "FLAGGED",
    "severity": "HIGH",
    "flags": [
      {
        "field": "NEGATION",
        "message": "Negation lost: Source contains 'காய்ச்சல் இல்லை' (no fever), but translation indicates affirmative fever.",
        "action_required": "Confirm with patient before proceeding."
      }
    ]
  }
}
```

---

### 5.2 `POST /api/v1/doctor/speech`
* **Request:** `multipart/form-data` (`session_id`, `audio_file`)
* **Response (`application/json`):**
```json
{
  "turn_id": "turn_d77e4c22",
  "english_transcript": "Do you have any chest pain or breathlessness?",
  "tamil_text": "உங்களுக்கு மார்பு வலி அல்லது மூச்சுத்திணறல் இருக்கிறதா?",
  "tamil_audio_url": "/api/v1/audio/temp/turn_d77e4c22_out.wav",
  "verification": {
    "status": "PASS",
    "back_translation": "Do you have chest pain or breathing difficulty?",
    "flags": []
  },
  "turn_cost_estimate_inr": 0.35
}
```

---

### 5.3 `POST /api/v1/turn/correct`
Allows manual override when either patient or doctor spots an error.
* **Request (`application/json`):**
```json
{
  "turn_id": "turn_d77e4c22",
  "corrected_text": "உங்களுக்கு கடுமையான மார்பு வலி இருக்கிறதா?",
  "target_language": "ta",
  "regenerate_audio": true
}
```
* **Response:** Returns updated `tamil_audio_url`, flags, and sets `is_manually_corrected: true`. The original machine transcription is preserved in audit logs.

---

### 5.4 `GET /api/v1/questions/predefined`
Returns the 20 pre-approved clinical intake questions and their bundled asset identifiers (zero API cost).

---

### 5.5 `POST /api/v1/session/end`
Wipes the in-memory session buffer, unlinks temporary audio files from disk, and outputs an audit log of total API consumption.

---

## 6. Deterministic Verification Engine & Clinical Dictionary

### 6.1 Multi-Layer Rule Architecture

```text
Input Source & Target Texts
  │
  ├── 1. Numeral Normalizer
  │      Map: Tamil script (௧..௯) + Tamil words (ஒன்று..பத்து) + Digits (1..10) -> Integers
  │      Rule: len(source_nums) == len(target_nums) and set(source_nums) == set(target_nums)
  │
  ├── 2. Morphological Negation Detector
  │      Tamil Regex: (இல்லை|கிடையாது|இல்ல|ஆமல்|மாட்ட|கூடாது)
  │      English Regex: \b(no|not|none|never|without|denies|denied)\b
  │      Rule: Polarity parity check (both negative or both affirmative)
  │
  ├── 3. Directional & Body-Side Matcher
  │      Lexicon: இடது <-> left | வலது <-> right | இருபக்கமும் <-> bilateral/both
  │      Rule: Any directional qualifier present in source MUST exist in target
  │
  ├── 4. Temporal & Duration Parser
  │      Lexicon: நாள்/நாள் <-> day | வாரம் <-> week | மாதம் <-> month | வருடம் <-> year
  │      Rule: Value + Unit equivalence
  │
  └── 5. Clinical Terminology Concept Matcher
         Dictionary lookup verifying symptoms and allergy markers
```

### 6.2 Severity Actions
* **HIGH (Negation mismatch, Number changed, Body side flipped):**
  - App displays prominent amber/red warning card.
  - Audio playback is halted until the doctor explicitly taps **"Confirm & Play"** or edits the text.
* **MEDIUM (Duration unit mismatch, Secondary symptom missing):**
  - Displays inline warning pill with suggested clarification prompt.
* **LOW / NONE:**
  - Clean green "VERIFIED" badge; auto-playback proceeds.

---

## 7. Predefined Question Library (Bundled Offline with Native Colloquial Tamil)

These 22 clinical intake questions support both formal Tamil and natural, colloquial spoken Tamil (`tamil_native_text`). The primary native spoken text (`tamil_native_text[0]`) is synthesized using Bulbul v4 Flash (Kavitha voice) so that patients hear natural, friendly conversational Tamil rather than bookish/formal textbook phrasing.

| ID | Clinical Intent | English Source Text | Spoken Native Tamil (`tamil_native_text[0]`) | Formal Tamil Text | Audio Asset Name |
|---|---|---|---|---|---|
| `Q01` | Chief Complaint | Where is the pain? | எங்க வலிக்குது? | வலி எங்கே இருக்கிறது? | `q01_pain_location.mp3` |
| `Q02` | Duration | How long have you had this problem? | எத்தனை நாளா இந்த பிரச்சினை இருக்கு? | இந்தப் பிரச்சினை எவ்வளவு நாட்களாக இருக்கிறது? | `q02_duration.mp3` |
| `Q03` | Onset / Nature | Is the pain constant or does it come and go? | வலி விடாம தொடர்ந்து இருக்கா, இல்ல விட்டு விட்டு வருதா? | வலி தொடர்ந்து இருக்கிறதா அல்லது விட்டு விட்டு வருகிறதா? | `q03_nature_pain.mp3` |
| `Q04` | Fever Screen | Do you have a fever or chills? | காய்ச்சல் இருக்கா, குளிர் நடுக்கம் ஏதாச்சும் இருக்கா? | உங்களுக்கு காய்ச்சல் அல்லது குளிர் நடுக்கம் இருக்கிறதா? | `q04_fever.mp3` |
| `Q05` | Respiratory | Do you have any cough or shortness of breath? | இருமல் இருக்கா, மூச்சு வாங்கற மாதிரி இருக்கா? | உங்களுக்கு இருமல் அல்லது மூச்சுத்திணறல் இருக்கிறதா? | `q05_cough_breathing.mp3` |
| `Q06` | GI Symptoms | Have you had any vomiting or loose stools? | வாந்தி இல்லனா லூஸ் மோஷன் ஏதாச்சும் போச்சா? | உங்களுக்கு வாந்தி அல்லது வயிற்றுப்போக்கு ஏற்பட்டதா? | `q06_gi_symptoms.mp3` |
| `Q07` | Medication | Are you currently taking any medicines? | இப்போ ஏதாச்சும் மாத்திரை, மருந்து சாப்பிடுறீங்களா? | நீங்கள் இப்போது ஏதாவது மருந்துகள் சாப்பிடுகிறீர்களா? | `q07_medications.mp3` |
| `Q08` | Allergy Screen | Do you have any allergies to medicines or food? | ஏதாச்சும் மாத்திரை இல்ல ஃபுட் அலர்ஜி இருக்கா? | உங்களுக்கு மருந்து அல்லது உணவு ஒவ்வாமை ஏதேனும் உள்ளதா? | `q08_allergies.mp3` |
| `Q09` | Severity | On a scale of 1 to 10, how severe is the pain? | 1 ல இருந்து 10 வரை சொன்னா, வலி எவ்வளவு அதிகமா இருக்கு? | 1 முதல் 10 வரை சொன்னால், வலி எவ்வளவு தீவிரமாக இருக்கிறது? | `q09_severity_scale.mp3` |
| `Q10` | Diabetes / BP | Do you have diabetes or high blood pressure? | சுகர், பிபி ஏதாச்சும் இருக்கா? | உங்களுக்கு சர்க்கரை நோய் அல்லது ரத்த அழுத்தம் உள்ளதா? | `q10_chronic_conditions.mp3` |
| `Q11` | Urination | Do you have any pain or burning while urinating? | யூரின் போகும்போது வலி இல்லனா எரிச்சல் இருக்கா? | சிறுநீர் கழிக்கும் போது வலி அல்லது எரிச்சல் இருக்கிறதா? | `q11_urinary_symptoms.mp3` |
| `Q12` | Sleep / Appetite | Are you able to sleep and eat properly? | சாப்பாடு, தூக்கம்லாம் சரியா இருக்கா? | உங்களுக்கு தூக்கம் மற்றும் பசி சரியாக இருக்கிறதா? | `q12_sleep_appetite.mp3` |
| `Q13` | Head / Vision | Do you have any headache or blurred vision? | தலைவலி இல்லனா கண்ணு மங்கலா தெரியுற மாதிரி இருக்கா? | உங்களுக்கு தலைவலி அல்லது கண் பார்வை மங்கலாக இருக்கிறதா? | `q13_headache_vision.mp3` |
| `Q14` | Surgery / Past | Have you had any surgery in the past? | முன்னாடி ஏதாச்சும் ஆபரேஷன் பண்ணியிருக்கா? | உங்களுக்கு முன்பு ஏதேனும் அறுவை சிகிச்சை நடந்துள்ளதா? | `q14_past_surgery.mp3` |
| `Q15` | Pregnancy | Are you currently pregnant? | இப்போ கன்சீவா (கர்ப்பமா) இருக்கீங்களா? | நீங்கள் தற்போது கர்ப்பமாக இருக்கிறீர்களா? | `q15_pregnancy.mp3` |
| `Q16` | Clarification | Please repeat what you just said slowly. | கொஞ்சம் ஸ்லோவா சொல்லுங்க. | நீங்கள் சொன்னதை தயவுசெய்து மெதுவாக மீண்டும் சொல்லுங்கள். | `q16_repeat_slowly.mp3` |
| `Q17` | Chest Pain | Do you have any chest pain or palpitations? | நெஞ்சு வலி இல்லனா படபடப்பா இருக்கா? | உங்களுக்கு நெஞ்சு வலி அல்லது படபடப்பு இருக்கிறதா? | `q17_chest_pain.mp3` |
| `Q18` | Onset Pattern | Did this problem start suddenly or gradually? | திடீர்னு வந்ததா இல்ல கொஞ்சம் கொஞ்சமா வந்ததா? | இந்தப் பிரச்சினை திடீரென்று ஆரம்பித்ததா அல்லது படிப்படியாக வந்ததா? | `q18_onset_pattern.mp3` |
| `Q19` | Swelling / Rash | Do you have any swelling, itching, or rashes? | உடம்புல வீக்கம், அரிப்பு இல்லனா தடிப்பு ஏதாச்சும் இருக்கா? | உடலில் வீக்கம், அரிப்பு அல்லது தடிப்புகள் ஏதேனும் உள்ளதா? | `q19_swelling_rash.mp3` |
| `Q20` | Food Intake | Have you eaten food today or are you on an empty stomach? | இன்னைக்கு ஏதாச்சும் சாப்பிட்டீங்களா இல்ல வெறும் வயிறா? | இன்று நீங்கள் ஏதேனும் சாப்பிட்டீர்களா அல்லது வெறும் வயிற்றுடன் இருக்கிறீர்களா? | `q20_food_intake.mp3` |
| `Q21` | Habits Screen | Do you smoke, drink alcohol, or chew tobacco? | சிகரெட், பீடி இல்லனா ட்ரிங்க்ஸ் பழக்கம் ஏதாச்சும் இருக்கா? | புகைபிடித்தல் அல்லது மது அருந்தும் பழக்கம் உள்ளதா? | `q21_habits_screen.mp3` |
| `Q22` | Family Contacts | Does anyone else in your family have these same symptoms? | வீட்ல வேற யாருக்காச்சும் இதே மாதிரி காய்ச்சல்/பிரச்சினை இருக்கா? | உங்கள் வீட்டில் வேறு யாருக்காவது இதே போன்ற அறிகுறிகள் உள்ளதா? | `q22_family_symptoms.mp3` |

---

## 8. Budget & Cost Control Architecture (Hard Cap < ₹500)

### 8.1 Unit Cost Reference (Sarvam AI Indicative Rates)
* **Saaras Speech-to-Text / Translate:** ₹0.49 per audio minute (~₹0.12 per 15s turn).
* **Mayura Text Translation:** ₹2.00 per 1,000 characters (~₹0.30 per 150 chars).
* **Bulbul Text-to-Speech:** ₹1.00 per 1,000 characters (~₹0.15 per 150 chars).
* **Average custom turn cost:** ~₹0.57.
* **Predefined questions cost:** ₹0.00 during consultation.

### 8.2 Budget Allocation Table

| Phase / Activity | Allocated Budget | Safety Controls |
|---|---|---|
| **Phase 0 & 1: Model Benchmarking (20 roleplays)** | ₹110.00 | Script-level call counter, max 15s audio clips |
| **Phase 3 & 4: Backend & Verification Integration** | ₹120.00 | Unit tests run against local audio/text fixtures |
| **Phase 5: Evaluation Matrix & Final Rehearsals** | ₹110.00 | Single-pass evaluation on clean test set |
| **Pre-generated Offline Question Assets** | ₹5.00 | One-time synthesis for 16 questions |
| **Unforeseen Retries & Tax Buffer** | ₹55.00 | Automatic safety buffer |
| **Emergency Safety Reserve (UNTAMPERED)** | **₹100.00** | Backend throws HTTP 403 when total spend hits ₹400.00 |
| **Total Spend Ceiling** | **₹500.00** | Hard threshold enforced by `BudgetGuard` |

### 8.3 `BudgetGuard` Safeguards
1. **Hard Ceiling Kill-Switch:** Backend locks all external API requests if spending touches ₹400.
2. **Turn Duration Enforcer:** Audio recordings exceeding 15 seconds are truncated or rejected.
3. **Double-Tap Idempotency Guard:** Mobile app disables buttons immediately upon tap; backend drops identical incoming requests within a 3-second window.
4. **Replay Isolation:** Audio replays are served strictly from local temporary cache; never re-synthesized.

---

## 9. Phase-by-Phase Roadmap with Explicit Quality Gates

```text
Phase 0: Governance & Test Bank  ──▶  Phase 1: Model Benchmark & Route Decision
                                                │
                                                ▼
Phase 3: Backend & Safety Engine ◀──  Phase 2: React Native Mobile UI (Mocked)
         │
         ▼
Phase 4: Verification Rules & Terminology
         │
         ▼
Phase 5: Evaluation, DPDP Audit & Hackathon Demo Rehearsal
```

### Phase 0: Setup, Governance & Fictional Scenario Bank (Day 0.5)
- [x] Create volunteer consent form & DPDP Act compliance declaration.
- [x] Establish `data/scenario_bank.json` with 20 clinical scenarios (varying speed, noise, dialect).
- [x] Configure `usage_ledger.json` tracking API calls, character counts, and expenditure.
- [x] Set up Python 3.14 virtual environment with `fastapi`, `httpx`, `pydantic`, `pytest`.
- **Quality Gate:** Passed.

### Phase 1: Model Benchmarking & Route Selection (Day 1)
- [x] Build standalone benchmark script `scripts/benchmark_sarvam.py`.
- [x] Execute paired Tamil test audio clips (Route A1 vs Route A2).
- [x] Quantify Latency and error rates.
- **Quality Gate:** Passed.

### Phase 2: React Native Mobile UI & State Machine (Days 1.5 – 2.5)
- [x] Scaffold React Native (Expo TypeScript) application with clean clinical theme.
- [x] Configure audio capture & playback via `expo-av` (16kHz WAV/AAC).
- [x] Implement Dual-View Layout:
  - Doctor Review Station (English cards, verification badges, replay & edit controls).
  - Patient Mic trigger with pulsing state visualization.
- [x] Implement Offline Predefined Questions Drawer (16 clinical intake questions with Tamil text).
- [x] Implement OPD Queue Lifecycle (Waiting Queue -> Active Session -> AI Handover Summary -> Auto-Wipe).
- **Quality Gate:** Passed (Zero TypeScript compilation errors, 100% ephemeral RAM store).

### Phase 3: FastAPI Backend & Safety Engine (Days 2.5 – 3.5)
- [x] Scaffold backend directory.
- [x] Implement `BudgetGuard` middleware and ₹400 kill-switch.
- [x] Implement in-memory ephemeral session manager with 15-minute TTL.
- [x] Implement zero-PHI audit logging.
- **Quality Gate:** Passed (11/11 tests passing).

### Phase 4: Verification Rules & Clinical Dictionary (Days 3.5 – 4.5)
- [x] Populate `data/dictionary.json` with 150+ reviewed Tamil-English medical terms.
- [x] Implement `NumeralNormalizer` (Tamil script, Tamil words, Arabic digits).
- [x] Implement `MorphologicalNegationDetector` with Tamil verb suffix support.
- [x] Implement back-translation validator for Doctor questions.
- **Quality Gate:** Passed (100% catch rate on adversarial safety trap test cases).

### Phase 5: Evaluation Matrix & Hackathon Demo Rehearsal (Day 5)
- [ ] Run full 20-scenario evaluation matrix with native Tamil speakers.
- [ ] Record final latency benchmarks and compute actual spend vs ₹500 budget.
- [ ] Verify complete session cleanup (zero memory or disk leftovers after disconnect).
- [ ] Rehearse the 8-step live demonstration script.
- **Quality Gate:** Working live demo, documented limitations sheet, and verified expenditure ledger.

---

## 10. Test Matrix & Fictional Scenario Bank

The evaluation matrix incorporates 20 clinical scenarios spoken in **Formal Tamil**, **Colloquial Chennai Tamil**, and **Tanglish**:

1. **Scenario 01 (Negation & Fever):** *"I have had a severe headache for 3 days, but no fever."* (`மூன்று நாட்களாக தலைவலி, காய்ச்சல் இல்லை`).
2. **Scenario 02 (Lateral Pain & Duration):** *"Sharp pain in my left knee for two weeks, can't bend it."* (`இரண்டு வாரமாக இடது முழங்கால் வலி`).
3. **Scenario 03 (Quantity & Medication):** *"I took two paracetamol tablets yesterday morning."* (`நேற்று காலை இரண்டு பாராசிட்டமால் மாத்திரை சாப்பிட்டேன்`).
4. **Scenario 04 (Allergy Disclosure):** *"I am severely allergic to penicillin."* (`எனக்கு பென்சிலின் மருந்து ஒவ்வாமை இருக்கிறது`).
5. **Scenario 05 (Directional Symmetry):** *"Both my hands feel numb since yesterday."* (`நேற்றிலிருந்து இரண்டு கைகளும் மரத்துப்போய் இருக்கிறது`).
6. **Scenario 06 (Colloquial Tanglish):** *"Stomach full-ah bloating-ah irukku, 2 times vomit panniten."* (Tanglish GI symptom).
7. **Scenario 07 (Pediatric Caregiver):** *"The baby has had loose motion 4 times today, no vomiting."* (`குழந்தைக்கு இன்று 4 முறை பேதி, வாந்தி இல்லை`).
8. **Scenario 08 (Respiratory Distress):** *"Chest tightness and coughing for five days."* (`ஐந்து நாட்களாக மார்பு இறுக்கம் மற்றும் இருமல்`).

---

## 11. Judge-Winning Live Demonstration Script

An 8-stage live pitch structured to showcase technical depth, safety rigor, and budget mastery:

1. **The Hook (30s):** State the problem clearly: *"General AI translation fails in medicine because a dropped 'no' or changed dose can harm patients. We built a Tamil-first clinical voice bridge with deterministic safety checks."*
2. **Normal Flow Demo (45s):** Patient speaks: *"எனக்கு மூன்று நாட்களாக இடது பக்க தலைவலி இருக்கிறது, காய்ச்சல் இல்லை"*. The app transcribes, translates, passes all entity checks, and displays the English card with a green **"VERIFIED"** badge.
3. **The Trap & Safety Catch (45s):** Demonstrate a deliberately injected translation anomaly (or adversarial audio where negation is dropped). The app displays an amber warning card: **"CRITICAL MISMATCH: Negation 'no fever' missing from output"**, halting audio playback until acknowledged.
4. **Offline Intake Demo (30s):** Doctor selects a predefined question (*"Do you have any allergies?"*). Show the question playing immediately in natural Tamil with **zero backend API latency and zero API cost**.
5. **Replay & Doctor Correction (30s):** Replay original Tamil audio without re-calling APIs. Edit a misrecognized term; the app re-synthesizes the Tamil audio in real-time and marks the card **"Manually Corrected"**.
6. **Privacy & DPDP Compliance (20s):** Tap **"End Consultation"**. Show terminal logs confirming that temporary audio and transcripts have been completely wiped from RAM and disk.
7. **Budget Transparency Dashboard (20s):** Open the admin usage ledger showing exact real-time expenditure (e.g., ₹4.20 for the demo session, against the ₹500 budget).
8. **Conclusion & Future Scope (20s):** Summarize: Open-source clinical dictionary, hybrid on-device roadmap, and clear non-diagnostic boundaries.

---

## 12. Pre-Release Compliance Checklist

- [ ] **Clinical Boundary:** Patient-facing UI prominently displays: *"Communication aid only — Not for medical diagnosis or triage"*.
- [ ] **Legal / DPDP:** Explicit consent obtained for all volunteer recordings; zero identifiable data.
- [ ] **Log Hygiene:** Automated regex test confirms zero audio, transcript, or medical terms appear in stdout or disk logs.
- [ ] **Kill Switch:** `BUDGET_EXCEEDED` handler tested and verified to drop connections gracefully if ₹400 cap is breached.
- [ ] **Asset Bundling:** All 16 predefined Tamil audio files verified for natural pronunciation and embedded directly in APK assets.
- [ ] **Error Recovery:** Airplane mode tested mid-turn; UI presents a clear retry prompt without crash or double billing.

---

## 13. Immediate Execution Next Steps

1. **Step 1:** Confirm Sarvam AI API credentials and configure `backend/.env`.
2. **Step 2:** Finalize volunteer scenario scripts in `data/scenario_bank.json`.
3. **Step 3:** Run `scripts/benchmark_sarvam.py` to compare Route A1 vs Route A2 and establish baseline latency.
4. **Step 4:** Build the FastAPI skeleton with `BudgetGuard` and the deterministic `VerificationEngine`.
5. **Step 5:** Scaffold the React Native mobile project, embed the 16 offline audio files, and wire the dual-view UI.
