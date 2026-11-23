import axios, { AxiosInstance } from 'axios';
import { Platform } from 'react-native';

// Use EXPO_PUBLIC_API_URL from .env when deployed (e.g. Render / ngrok).
// Falls back to emulator or localhost for local testing.
const DEFAULT_HOST = Platform.OS === 'android' ? '10.0.2.2' : 'localhost';
export const BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || `http://${DEFAULT_HOST}:8000/api/v1`;

const client: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// ─── Types (mirror backend Pydantic models) ───────────────────────────────────

export interface StartSessionResponse {
  session_id: string;
  patient_number: number;
  started_at: string;
  status: string;
}

export interface VerificationFlag {
  field: string;
  message: string;
  severity: 'warning' | 'error';
}

export interface Turn {
  turn_id: string;
  speaker: 'patient' | 'doctor';
  source_text: string;
  target_text: string;
  verification_status: 'VERIFIED' | 'FLAGGED' | 'SKIPPED';
  flags: VerificationFlag[];
  tts_audio_b64?: string;
  cost_inr: number;
  timestamp: string;
  is_manually_corrected?: boolean;
}

export interface PatientSpeechResponse {
  turn_id: string;
  original_tamil: string;
  english_text: string;
  verification_status: 'VERIFIED' | 'FLAGGED';
  flags: VerificationFlag[];
  confidence: number;
  cost_inr: number;
}

export interface DoctorSpeechResponse {
  turn_id: string;
  original_english: string;
  tamil_text: string;
  back_translation: string;
  verification_status: 'VERIFIED' | 'FLAGGED';
  flags: VerificationFlag[];
  tts_audio_b64: string;
  cost_inr: number;
}

export interface AISummary {
  chief_complaint: string;
  reported_symptoms: string[];
  pertinent_negatives: string[];
  body_sides: string[];
  verification_flags: VerificationFlag[];
  total_turns: number;
  session_cost_inr: number;
  generated_at: string;
}

export interface BudgetStatus {
  total_cost_inr: number;
  budget_ceiling_inr: number;
  kill_switch_inr: number;
  remaining_inr: number;
  percentage_used: number;
  is_locked: boolean;
}

// ─── API Functions ─────────────────────────────────────────────────────────────

export const startSession = async (): Promise<StartSessionResponse> => {
  const { data } = await client.post('/session/start');
  return data;
};

export const submitPatientAudio = async (
  sessionId: string,
  audioBase64: string,
  mimeType: string = 'audio/wav',
): Promise<PatientSpeechResponse> => {
  const { data } = await client.post('/patient/speech', {
    session_id: sessionId,
    audio_data: audioBase64,
    mime_type: mimeType,
  });
  return data;
};

export const submitDoctorAudio = async (
  sessionId: string,
  audioBase64: string,
  mimeType: string = 'audio/wav',
): Promise<DoctorSpeechResponse> => {
  const { data } = await client.post('/doctor/speech', {
    session_id: sessionId,
    audio_data: audioBase64,
    mime_type: mimeType,
  });
  return data;
};

export const correctTurn = async (
  sessionId: string,
  turnId: string,
  correctedText: string,
): Promise<{
  turn_id: string;
  status: string;
  updated_text: string;
  tts_audio_b64: string;
  cost_inr: number;
  is_manually_corrected: boolean;
}> => {
  const { data } = await client.post('/turn/correct', {
    session_id: sessionId,
    turn_id: turnId,
    corrected_text: correctedText,
    target_language: 'ta',
    regenerate_audio: true,
  });
  return data;
};

export const generateSummary = async (sessionId: string): Promise<AISummary> => {
  const { data } = await client.post('/session/summary', {
    session_id: sessionId,
  });
  return data;
};

export const endSession = async (sessionId: string): Promise<void> => {
  await client.post('/session/end', { session_id: sessionId });
};

export const getBudgetStatus = async (): Promise<BudgetStatus> => {
  const { data } = await client.get('/budget/status');
  return data;
};

export const getSessionTurns = async (sessionId: string): Promise<Turn[]> => {
  const { data } = await client.get(`/session/turns?session_id=${sessionId}`);
  return data;
};

