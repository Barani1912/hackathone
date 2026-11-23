import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  SafeAreaView, Alert, ActivityIndicator, Modal, TextInput,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Colors } from '../constants/colors';
import { MicButton, RecordingState } from '../components/MicButton';
import { TurnCard } from '../components/TurnCard';
import { PredefinedDrawer } from '../components/PredefinedDrawer';
import {
  submitPatientAudio, submitDoctorAudio, generateSummary, correctTurn, Turn,
  PatientSpeechResponse, DoctorSpeechResponse,
} from '../services/api';
import {
  startRecording, stopRecording, requestMicPermission, playBase64Audio,
} from '../services/audioUtils';
import { getState, appendTurn, updateTurn, setAiSummary } from '../store/sessionStore';
import { RootStackParamList } from '../../App';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Consultation'>;
};

const MAX_RECORD_SECS = 15;

export const ConsultationScreen: React.FC<Props> = ({ navigation }) => {
  const [patientState, setPatientState] = useState<RecordingState>('idle');
  const [doctorState, setDoctorState] = useState<RecordingState>('idle');
  const [turns, setTurns] = useState<Turn[]>(getState().turns);
  const [totalCost, setTotalCost] = useState(getState().totalCostInr);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [permissionGranted, setPermissionGranted] = useState<boolean | null>(null);
  const [recordTimerSecs, setRecordTimerSecs] = useState(0);

  // Correction Modal State
  const [editingTurn, setEditingTurn] = useState<Turn | null>(null);
  const [editText, setEditText] = useState('');
  const [isSavingCorrection, setIsSavingCorrection] = useState(false);
  const [replayingTurnId, setReplayingTurnId] = useState<string | null>(null);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const scrollRef = useRef<any>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const activeRecorder = useRef<'patient' | 'doctor' | null>(null);

  const sessionId = getState().sessionId!;
  const patientNumber = getState().patientNumber;

  // ── Permission check on mount ───────────────────────────────────────────────
  useEffect(() => {
    requestMicPermission().then(setPermissionGranted);
  }, []);

  // ── Sync store changes to local state ──────────────────────────────────────
  useEffect(() => {
    const snap = getState();
    setTurns([...snap.turns]);
    setTotalCost(snap.totalCostInr);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
  }, []);

  // ── Recording timer ────────────────────────────────────────────────────────
  const startTimer = () => {
    setRecordTimerSecs(0);
    timerRef.current = setInterval(() => {
      setRecordTimerSecs((s) => {
        if (s + 1 >= MAX_RECORD_SECS) {
          handleStopAny();
          return 0;
        }
        return s + 1;
      });
    }, 1000);
  };

  const clearTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRecordTimerSecs(0);
  };

  const handleStopAny = () => {
    if (activeRecorder.current === 'patient') handlePatientPress();
    else if (activeRecorder.current === 'doctor') handleDoctorPress();
  };

  // ── Append turn helper ─────────────────────────────────────────────────────
  const addTurn = (turn: Turn) => {
    appendTurn(turn);
    setTurns([...getState().turns]);
    setTotalCost(getState().totalCostInr);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 150);
  };

  // ── Patient mic handler ────────────────────────────────────────────────────
  const handlePatientPress = useCallback(async () => {
    if (!permissionGranted) {
      Alert.alert('Microphone Permission', 'Please allow microphone access in settings.');
      return;
    }
    if (patientState === 'idle') {
      setPatientState('recording');
      setDoctorState('idle');
      activeRecorder.current = 'patient';
      await startRecording();
      startTimer();
    } else if (patientState === 'recording') {
      clearTimer();
      setPatientState('uploading');
      activeRecorder.current = null;
      const result = await stopRecording();
      if (!result) {
        setPatientState('idle');
        return;
      }
      setPatientState('processing');
      try {
        const resp: PatientSpeechResponse = await submitPatientAudio(
          sessionId, result.base64, result.mimeType,
        );
        const turn: Turn = {
          turn_id: resp.turn_id,
          speaker: 'patient',
          source_text: resp.original_tamil,
          target_text: resp.english_text,
          verification_status: resp.verification_status,
          flags: resp.flags,
          cost_inr: resp.cost_inr,
          timestamp: new Date().toISOString(),
        };
        addTurn(turn);
      } catch (err: any) {
        Alert.alert('Error', err?.response?.data?.detail ?? 'Failed to process patient speech.');
      } finally {
        setPatientState('idle');
      }
    }
  }, [patientState, permissionGranted, sessionId]);

  // ── Doctor mic handler ─────────────────────────────────────────────────────
  const handleDoctorPress = useCallback(async () => {
    if (!permissionGranted) {
      Alert.alert('Microphone Permission', 'Please allow microphone access in settings.');
      return;
    }
    if (doctorState === 'idle') {
      setDoctorState('recording');
      setPatientState('idle');
      activeRecorder.current = 'doctor';
      await startRecording();
      startTimer();
    } else if (doctorState === 'recording') {
      clearTimer();
      setDoctorState('uploading');
      activeRecorder.current = null;
      const result = await stopRecording();
      if (!result) {
        setDoctorState('idle');
        return;
      }
      setDoctorState('processing');
      try {
        const resp: DoctorSpeechResponse = await submitDoctorAudio(
          sessionId, result.base64, result.mimeType,
        );
        if (resp.tts_audio_b64) {
          playBase64Audio(resp.tts_audio_b64, 'audio/wav').catch(() => {});
        }
        const turn: Turn = {
          turn_id: resp.turn_id,
          speaker: 'doctor',
          source_text: resp.original_english,
          target_text: resp.tamil_text,
          verification_status: resp.verification_status,
          flags: resp.flags,
          tts_audio_b64: resp.tts_audio_b64,
          cost_inr: resp.cost_inr,
          timestamp: new Date().toISOString(),
        };
        addTurn(turn);
      } catch (err: any) {
        Alert.alert('Error', err?.response?.data?.detail ?? 'Failed to process doctor speech.');
      } finally {
        setDoctorState('idle');
      }
    }
  }, [doctorState, permissionGranted, sessionId]);

  // ── Replay Audio ───────────────────────────────────────────────────────────
  const handleReplayTurn = async (turn: Turn) => {
    if (!turn.tts_audio_b64) return;
    setReplayingTurnId(turn.turn_id);
    try {
      await playBase64Audio(turn.tts_audio_b64, 'audio/wav');
    } catch (e) {
      console.warn('Playback error', e);
    } finally {
      setReplayingTurnId(null);
    }
  };

  // ── Edit / Correct Turn Flow ───────────────────────────────────────────────
  const handleOpenEdit = (turn: Turn) => {
    setEditingTurn(turn);
    setEditText(turn.source_text);
  };

  const handleSaveCorrection = async () => {
    if (!editingTurn || !editText.trim()) return;
    setIsSavingCorrection(true);
    try {
      const res = await correctTurn(sessionId, editingTurn.turn_id, editText.trim());
      updateTurn(editingTurn.turn_id, {
        source_text: editText.trim(),
        target_text: res.updated_text || editingTurn.target_text,
        tts_audio_b64: res.tts_audio_b64 || editingTurn.tts_audio_b64,
        cost_inr: (editingTurn.cost_inr || 0) + (res.cost_inr || 0),
        is_manually_corrected: true,
      });
      setTurns([...getState().turns]);
      setTotalCost(getState().totalCostInr);

      if (res.tts_audio_b64) {
        playBase64Audio(res.tts_audio_b64, 'audio/wav').catch(() => {});
      }
      setEditingTurn(null);
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.detail ?? 'Failed to update turn.');
    } finally {
      setIsSavingCorrection(false);
    }
  };

  // ── Generate summary ───────────────────────────────────────────────────────
  const handleGenerateSummary = async () => {
    if (turns.length === 0) {
      Alert.alert('No turns recorded', 'Please record at least one patient or doctor turn before generating a summary.');
      return;
    }
    setGenerating(true);
    try {
      const summary = await generateSummary(sessionId);
      setAiSummary(summary);
      navigation.navigate('Summary');
    } catch (err: any) {
      Alert.alert('Summary Error', err?.response?.data?.detail ?? 'Failed to generate AI summary.');
    } finally {
      setGenerating(false);
    }
  };

  const isAnyRecording = patientState === 'recording' || doctorState === 'recording';
  const flaggedCount = turns.filter((t) => t.verification_status === 'FLAGGED').length;

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />

      {/* Top bar */}
      <View style={styles.topBar}>
        <View>
          <Text style={styles.topTitle}>Patient #{patientNumber}</Text>
          <Text style={styles.topSub}>Active Consultation (RAM Session)</Text>
        </View>
        <View style={styles.topRight}>
          <Text style={styles.costLabel}>₹{totalCost.toFixed(4)}</Text>
          {isAnyRecording && (
            <View style={styles.timerBadge}>
              <Text style={styles.timerText}>{MAX_RECORD_SECS - recordTimerSecs}s</Text>
            </View>
          )}
        </View>
      </View>

      {/* Safety Alert Banner */}
      {flaggedCount > 0 && (
        <View style={styles.safetyAlertBanner}>
          <Text style={styles.safetyAlertIcon}>⚠</Text>
          <Text style={styles.safetyAlertText}>
            {flaggedCount} turn{flaggedCount > 1 ? 's' : ''} flagged for clinical verification mismatch. Tap card to review.
          </Text>
        </View>
      )}

      {/* Permission warning */}
      {permissionGranted === false && (
        <View style={styles.permWarning}>
          <Text style={styles.permWarningText}>
            ⚠ Microphone permission denied. Grant access in device settings to record audio.
          </Text>
        </View>
      )}

      {/* Turn cards list */}
      <ScrollView ref={scrollRef} style={styles.turnList} contentContainerStyle={styles.turnListContent}>
        {turns.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>🎙</Text>
            <Text style={styles.emptyText}>Ready for Consultation</Text>
            <Text style={styles.emptySubtext}>
              Tap the green button for Patient (Tamil) or blue for Doctor (English).
            </Text>
          </View>
        ) : (
          turns.map((t) => (
            <TurnCard
              key={t.turn_id}
              turn={t}
              onEdit={handleOpenEdit}
              onReplay={handleReplayTurn}
              isReplaying={replayingTurnId === t.turn_id}
            />
          ))
        )}
      </ScrollView>

      {/* Controls */}
      <View style={styles.controls}>
        {/* Mic buttons */}
        <View style={styles.micRow}>
          <View style={styles.micWrap}>
            <MicButton
              label="Patient Speaking"
              speakerType="patient"
              state={patientState}
              onPress={handlePatientPress}
              disabled={doctorState === 'recording' || generating}
            />
          </View>
          <View style={styles.micWrap}>
            <MicButton
              label="Doctor Speaking"
              speakerType="doctor"
              state={doctorState}
              onPress={handleDoctorPress}
              disabled={patientState === 'recording' || generating}
            />
          </View>
        </View>

        {/* Secondary buttons */}
        <View style={styles.secondaryRow}>
          <TouchableOpacity
            style={styles.predefinedBtn}
            onPress={() => setDrawerVisible(true)}
            disabled={isAnyRecording}
          >
            <Text style={styles.predefinedBtnText}>📋 Ask Predefined Intake Question (0 Cost)</Text>
          </TouchableOpacity>
        </View>

        {/* Summary button */}
        <TouchableOpacity
          style={[styles.summaryBtn, (generating || isAnyRecording) && styles.summaryBtnDisabled]}
          onPress={handleGenerateSummary}
          disabled={generating || isAnyRecording}
        >
          {generating ? (
            <ActivityIndicator color="#000" />
          ) : (
            <Text style={styles.summaryBtnText}>✦ Generate AI Summary &amp; Complete</Text>
          )}
        </TouchableOpacity>

        {/* Disclaimer */}
        <Text style={styles.disclaimer}>
          Communication aid only — Not for medical diagnosis or triage
        </Text>
      </View>

      {/* Predefined drawer */}
      <PredefinedDrawer visible={drawerVisible} onClose={() => setDrawerVisible(false)} />

      {/* Edit / Correct Turn Modal */}
      <Modal
        visible={editingTurn !== null}
        animationType="slide"
        transparent
        onRequestClose={() => setEditingTurn(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>✏️ Edit &amp; Correct Turn</Text>
              <TouchableOpacity onPress={() => setEditingTurn(null)}>
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSub}>
              Fix speech recognition typos or adjust medical phrasing. For doctor turns, Tamil audio will be re-synthesized for the patient.
            </Text>

            <TextInput
              style={styles.modalInput}
              value={editText}
              onChangeText={setEditText}
              multiline
              numberOfLines={4}
              placeholder="Edit recognized text…"
              placeholderTextColor={Colors.textMuted}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setEditingTurn(null)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalSaveBtn, isSavingCorrection && styles.modalSaveDisabled]}
                onPress={handleSaveCorrection}
                disabled={isSavingCorrection}
              >
                {isSavingCorrection ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.modalSaveText}>Save &amp; Re-Translate</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.bgCard,
  },
  topTitle: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary },
  topSub: { fontSize: 11, color: Colors.textMuted },
  topRight: { alignItems: 'flex-end', gap: 4 },
  costLabel: { fontSize: 12, color: Colors.amber, fontWeight: '600' },
  timerBadge: {
    backgroundColor: Colors.danger,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  timerText: { fontSize: 11, color: '#fff', fontWeight: '700' },
  safetyAlertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3b2505',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.amber,
    gap: 8,
  },
  safetyAlertIcon: { fontSize: 15, color: Colors.amber },
  safetyAlertText: { fontSize: 12, color: Colors.amber, fontWeight: '600', flex: 1 },
  permWarning: {
    backgroundColor: '#7c2d12',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.danger,
  },
  permWarningText: { fontSize: 12, color: '#fca5a5' },
  turnList: { flex: 1 },
  turnListContent: { paddingVertical: 10, flexGrow: 1 },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 60 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyText: { fontSize: 18, color: Colors.textSecondary, fontWeight: '600', marginBottom: 6 },
  emptySubtext: { fontSize: 13, color: Colors.textMuted, textAlign: 'center', paddingHorizontal: 40 },
  controls: {
    backgroundColor: Colors.bgCard,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
    gap: 10,
  },
  micRow: { flexDirection: 'row', gap: 10 },
  micWrap: { flex: 1 },
  secondaryRow: { flexDirection: 'row', gap: 10 },
  predefinedBtn: {
    flex: 1,
    backgroundColor: Colors.bgCardAlt,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  predefinedBtnText: { fontSize: 13, color: Colors.textSecondary, fontWeight: '600' },
  summaryBtn: {
    backgroundColor: Colors.amber,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  summaryBtnDisabled: { opacity: 0.5 },
  summaryBtnText: { fontSize: 15, fontWeight: '800', color: '#000' },
  disclaimer: { fontSize: 10, color: Colors.textMuted, textAlign: 'center' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContainer: {
    backgroundColor: Colors.bgCard,
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  modalTitle: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary },
  modalCloseText: { fontSize: 18, color: Colors.textSecondary },
  modalSub: { fontSize: 12, color: Colors.textMuted, marginBottom: 14, lineHeight: 17 },
  modalInput: {
    backgroundColor: Colors.bgCardAlt,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    color: Colors.textPrimary,
    fontSize: 14,
    padding: 12,
    minHeight: 90,
    textAlignVertical: 'top',
    marginBottom: 16,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  modalCancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modalCancelText: { fontSize: 13, color: Colors.textSecondary },
  modalSaveBtn: {
    backgroundColor: Colors.doctor,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 8,
  },
  modalSaveDisabled: { opacity: 0.5 },
  modalSaveText: { fontSize: 13, color: '#fff', fontWeight: '700' },
});
