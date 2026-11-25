/**
 * Ephemeral in-memory session store.
 *
 * Patient data NEVER persists to disk or any database.
 * This module is intentionally a plain mutable singleton — no AsyncStorage,
 * no SQLite — so all data lives only in RAM and is wiped when the session ends.
 *
 * DPDP Act 2023 compliance: clearSession() must be called when the doctor
 * confirms the consultation end.
 */

import { AISummary, Turn } from '../services/api';

export interface SessionState {
  sessionId: string | null;
  patientNumber: number;
  turns: Turn[];
  totalCostInr: number;
  aiSummary: AISummary | null;
  isActive: boolean;
}

// Shared mutable state — React contexts consume this via setters
let _state: SessionState = {
  sessionId: null,
  patientNumber: 0,
  turns: [],
  totalCostInr: 0,
  aiSummary: null,
  isActive: false,
};

// Listeners (React setState callbacks) registered by screens
const _listeners: Array<(state: SessionState) => void> = [];

export const subscribe = (cb: (state: SessionState) => void): (() => void) => {
  _listeners.push(cb);
  return () => {
    const idx = _listeners.indexOf(cb);
    if (idx >= 0) _listeners.splice(idx, 1);
  };
};

const _notify = () => {
  const snap = { ..._state, turns: [..._state.turns] };
  _listeners.forEach((cb) => cb(snap));
};

export const getState = (): SessionState => ({ ..._state, turns: [..._state.turns] });

export const initSession = (sessionId: string, patientNumber: number): void => {
  _state = {
    sessionId,
    patientNumber,
    turns: [],
    totalCostInr: 0,
    aiSummary: null,
    isActive: true,
  };
  _notify();
};

export const appendTurn = (turn: Turn): void => {
  _state.turns = [..._state.turns, turn];
  const turnCost = Number(turn.cost_inr ?? 0);
  _state.totalCostInr = parseFloat(((_state.totalCostInr || 0) + turnCost).toFixed(4));
  _notify();
};

export const updateTurn = (turnId: string, updates: Partial<Turn>): void => {
  _state.turns = _state.turns.map((t) => (t.turn_id === turnId ? { ...t, ...updates } : t));
  if (updates.cost_inr) {
    const addCost = Number(updates.cost_inr ?? 0);
    _state.totalCostInr = parseFloat(((_state.totalCostInr || 0) + addCost).toFixed(4));
  }
  _notify();
};

export const setAiSummary = (summary: AISummary): void => {
  _state.aiSummary = summary;
  _state.totalCostInr = Number(summary?.session_cost_inr ?? _state.totalCostInr ?? 0);
  _notify();
};

/**
 * Wipe ALL patient data from memory.
 * Called AFTER the backend /session/end has successfully responded.
 */
export const clearSession = (): void => {
  const nextPatient = _state.patientNumber + 1;
  _state = {
    sessionId: null,
    patientNumber: nextPatient,
    turns: [],
    totalCostInr: 0,
    aiSummary: null,
    isActive: false,
  };
  _notify();
};

