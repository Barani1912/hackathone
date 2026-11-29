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
  verification_status: 'VERIFIED' | 'PASS' | 'FLAGGED' | 'SKIPPED';
  flags: VerificationFlag[];
  tts_audio_b64?: string;
  local_audio_asset?: any;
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
  key_points: string[];
  reported_symptoms: string[];
  pertinent_negatives: string[];
  body_sides: string[];
  known_allergies: string[];
  doctor_plan: string[];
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
  targetLanguage: 'ta' | 'en' = 'ta',
): Promise<{
  turn_id: string;
  status: string;
  updated_text: string;
  verification_status?: 'VERIFIED' | 'PASS' | 'FLAGGED';
  flags?: VerificationFlag[];
  tts_audio_b64: string;
  cost_inr: number;
  is_manually_corrected: boolean;
}> => {
  const { data } = await client.post('/turn/correct', {
    session_id: sessionId,
    turn_id: turnId,
    corrected_text: correctedText,
    target_language: targetLanguage,
    regenerate_audio: targetLanguage === 'ta',
  });
  return data;
};

export const generateSummary = async (
  sessionId: string,
  localTurns?: Turn[],
): Promise<AISummary> => {
  const { data } = await client.post('/session/summary', {
    session_id: sessionId,
    turns: localTurns?.map((t) => ({
      turn_id: t.turn_id,
      speaker: t.speaker,
      source_text: t.source_text,
      target_text: t.target_text,
      verification_status: t.verification_status,
      flags: t.flags,
      cost_inr: t.cost_inr,
    })),
  });
  const cs = data?.clinical_summary ?? {};
  const rawFlags = Array.isArray(cs.flagged_verification_alerts)
    ? cs.flagged_verification_alerts
    : Array.isArray(data?.verification_flags)
    ? data.verification_flags
    : [];

  const rawNegatives: string[] = Array.isArray(cs.pertinent_negatives)
    ? cs.pertinent_negatives
    : Array.isArray(data?.pertinent_negatives)
    ? data.pertinent_negatives
    : [];

  const rawAllergies: string[] = Array.isArray(cs.known_allergies)
    ? cs.known_allergies
    : Array.isArray(data?.known_allergies)
    ? data.known_allergies
    : [];

  return {
    chief_complaint: cs.chief_complaint ?? data?.chief_complaint ?? 'Consultation Summary',
    key_points: Array.isArray(cs.key_points)
      ? cs.key_points
      : Array.isArray(data?.key_points)
      ? data.key_points
      : [],
    reported_symptoms: Array.isArray(cs.reported_symptoms)
      ? cs.reported_symptoms
      : Array.isArray(data?.reported_symptoms)
      ? data.reported_symptoms
      : [],
    pertinent_negatives: rawNegatives.filter(
      (n) => !n.toLowerCase().includes('none specifically noted'),
    ),
    body_sides: Array.isArray(cs.affected_body_sides)
      ? cs.affected_body_sides
      : Array.isArray(data?.body_sides)
      ? data.body_sides
      : [],
    known_allergies: rawAllergies.filter(
      (a) => !a.toLowerCase().includes('no known drug allergies'),
    ),
    doctor_plan: Array.isArray(cs.doctor_plan)
      ? cs.doctor_plan
      : Array.isArray(data?.doctor_plan)
      ? data.doctor_plan
      : [],
    verification_flags: rawFlags.map((f: any) => ({
      field: f.field ?? f.speaker ?? 'Check',
      message: f.message ?? f.warning ?? '',
      severity: f.severity ?? 'warning',
    })),
    total_turns: Number(data?.total_turns ?? 0),
    session_cost_inr: Number(data?.total_cost_inr ?? data?.session_cost_inr ?? 0),
    generated_at: data?.generated_at ?? new Date().toISOString(),
  };
};

export const endSession = async (sessionId: string): Promise<void> => {
  await client.post('/session/end', { session_id: sessionId });
};

export const getBudgetStatus = async (): Promise<BudgetStatus> => {
  const { data } = await client.get('/budget/status');
  const totalSpent = Number(data?.total_spent_inr ?? data?.total_cost_inr ?? 0);
  const hardCap = Number(data?.hard_cap_inr ?? data?.budget_ceiling_inr ?? 400);
  const remaining = Number(data?.remaining_budget_inr ?? data?.remaining_inr ?? Math.max(0, hardCap - totalSpent));
  const pct = hardCap > 0 ? Math.min((totalSpent / hardCap) * 100, 100) : 0;

  return {
    total_cost_inr: totalSpent,
    budget_ceiling_inr: hardCap,
    kill_switch_inr: hardCap,
    remaining_inr: remaining,
    percentage_used: Number(data?.percentage_used ?? pct),
    is_locked: Boolean(data?.kill_switch_active ?? data?.is_locked ?? totalSpent >= hardCap),
  };
};

export const getSessionTurns = async (sessionId: string): Promise<Turn[]> => {
  const { data } = await client.get(`/session/turns?session_id=${sessionId}`);
  return data;
};

export const synthesizeTamilTts = async (text: string): Promise<string> => {
  const { data } = await client.post('/tts/speak', {
    text,
    language_code: 'ta-IN',
  });
  return data?.audio_b64 ?? '';
};

export const recordPredefinedTurn = async (
  sessionId: string,
  questionId: string,
  englishText: string,
  tamilText: string,
): Promise<{ turn_id: string }> => {
  const { data } = await client.post('/session/predefined-turn', {
    session_id: sessionId,
    question_id: questionId,
    english_text: englishText,
    tamil_text: tamilText,
  });
  return data;
};

