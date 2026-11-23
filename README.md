# Doctor–Patient Voice Communication App (Tamil ↔ English)

> **India Runs on Voice Hackathon** (Scaler × Wispr Flow)  
> Real-time, safety-verified voice consultation app bridging English-speaking healthcare providers and Tamil-speaking patients with zero data retention (100% DPDP Act 2023 compliant).

---

## 🌟 Key Features

1. **Dual-Microphone Turn-Taking:**
   - **Doctor:** Speaks in English → Translated into natural spoken Tamil with instant audio playback.
   - **Patient:** Speaks in Tamil → Translated into clinical English text with confidence score.
2. **Deterministic Clinical Verification Layer:**
   - Catches catastrophic translation shifts before they reach the physician:
     - Negation inversion (*"no fever"* → *"fever"*)
     - Number/dosage mismatch (*"3 tablets"* → *"2 tablets"*)
     - Body side swaps (*"left leg"* → *"right leg"*)
3. **Zero-Cost Offline Predefined Intake Questions:**
   - 22 medically vetted intake questions.
   - Pre-generated colloquial spoken Tamil audio files bundled offline in the app (₹0.00 API cost during consultations).
   - Multi-variation dialect support (featuring colloquial spoken Tamil phrasings).
4. **Privacy & DPDP Act 2023 Compliance (Zero-DB):**
   - RAM-only ephemeral consultation sessions.
   - All patient speech and medical data auto-wipes immediately upon consultation end.
   - Strict budget kill-switch protecting API quota.

---

## 🏗 System Architecture

```
├── backend/                      # Python FastAPI API Gateway & Safety Engine
│   ├── app/
│   │   ├── api/v1/endpoints.py   # REST API routes (session, speech, verification, summary)
│   │   ├── core/config.py        # Settings & environment variables
│   │   ├── services/
│   │   │   ├── sarvam.py         # Sarvam AI Client (Saaras v4, Mayura v1, Bulbul v3/v4)
│   │   │   ├── verifier.py       # Deterministic Clinical Verification Engine
│   │   │   ├── budget.py         # BudgetGuard (hard-cap ceiling & spend tracker)
│   │   │   └── session.py        # Ephemeral in-memory session store
│   │   └── static/index.html     # Web dashboard / browser demo
│   ├── data/                     # Medical dictionaries, scenario bank, questions JSON
│   ├── scripts/                  # Pre-generation & benchmark utilities
│   ├── tests/                    # 11 unit & integration tests (pytest)
│   └── requirements.txt
│
├── frontend/                     # React Native Expo Mobile App (TypeScript)
│   ├── src/
│   │   ├── screens/              # QueueScreen, ConsultationScreen, SummaryScreen
│   │   ├── components/           # MicButton, TurnCard, PredefinedDrawer
│   │   ├── constants/            # Colors, questions, audio asset mappings
│   │   └── services/             # Audio recording (expo-av) & REST client
│   └── assets/audio/             # Pre-rendered offline Tamil audio (predefined & char_zarina)
│
└── render.yaml                   # Cloud deployment blueprint (Render.com)
```

---

## 🚀 Quick Start

### 1. Backend Setup
```powershell
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
- API Docs: `http://localhost:8000/docs`
- Health check: `http://localhost:8000/health`
- Run Tests: `pytest tests/ -v`

### 2. Frontend Setup (Expo Go)
```powershell
cd frontend
npm install
npx expo start
```
- Scan the displayed QR code with the **Expo Go** app on your physical Android/iOS phone.

---

## ☁️ Deployment

- **Backend (Render.com):**
  - Create a Web Service connected to this repository.
  - Set **Root Directory** to `backend`.
  - Build Command: `pip install -r requirements.txt`
  - Start Command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
  - Add Environment Variable: `SARVAM_API_KEY=<your-key>`
- **Frontend Configuration:**
  - In `frontend/.env`, set:
    ```env
    EXPO_PUBLIC_API_URL=https://your-backend.onrender.com/api/v1
    ```

---

## 🛡️ Hackathon Evaluation Moats
- **Clinical Safety First:** Real-time flagging of false translations.
- **Offline Asset Cost Optimization:** 47 colloquial voice variations pre-synthesized.
- **DPDP Act Aligned:** Ephemeral in-memory state; zero cloud database storage of clinical interactions.
