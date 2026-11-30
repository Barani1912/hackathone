# Nalampesu - Clinical Voice Communication App (Tamil - English)

Real-time, safety-verified voice consultation app bridging English-speaking medical professionals (doctors, nurses, clinical staff) and Tamil-speaking patients, with deterministic clinical entity checks and RAM-only privacy.

> Note: This `main` branch contains the React Native (Expo) mobile application for physical devices (via Expo Go or APK builds) paired with the Python FastAPI backend.

---

## Features

- **Two-Way Voice Translation:** Patient speaks Tamil to clinical English; medical staff speaks English to natural spoken Tamil with audio playback.
- **Deterministic Clinical Verification:** Rule-based safety checks flag negation shifts (`no fever` vs `fever`), dosage or number mismatches (`2 tablets` vs `3 tablets`), and body-side swaps (`left` vs `right`), with inline turn editing.
- **Offline Predefined Intake Questions:** 22 starter OPD questions with pre-generated spoken Tamil audio that play offline.
- **Clinical Summary & RAM-Only Privacy:** Generates structured consultation handover notes and clears all audio and text from volatile RAM when the session ends.

---

## To Test Locally

### 1. Environment Configuration
Copy `.env.example` to `.env` and add your `SARVAM_API_KEY`:
```powershell
copy .env.example .env
```

### 2. Backend Commands
```powershell
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 3. Frontend Commands (Expo Go / Mobile App)
```powershell
cd frontend
npm install
npx expo start
```
Scan the QR code using the **Expo Go** app on your physical Android or iOS device.

---

## Screenshots

| Consultation & Safety Verification | Predefined Intake Questions | Clinical Handover Summary |
| :---: | :---: | :---: |
| <img src="docs/screenshots/consultation-safety-check.png" width="260" alt="Consultation and Safety Verification" /> | <img src="docs/screenshots/predefined-questions.png" width="260" alt="Predefined Intake Questions" /> | <img src="docs/screenshots/clinical-summary.png" width="260" alt="Clinical Handover Summary" /> |
