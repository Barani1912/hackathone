import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Alert, ActivityIndicator, Modal, TextInput,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
  const insets = useSafeAreaInsets();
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
      const targetLang = editingTurn.speaker === 'doctor' ? 'ta' : 'en';
      const res = await correctTurn(sessionId, editingTurn.turn_id, editText.trim(), targetLang);
      updateTurn(editingTurn.turn_id, {
        source_text: editText.trim(),
        target_text: res.updated_text || editingTurn.target_text,
        verification_status: res.verification_status ?? editingTurn.verification_status,
        flags: res.flags ?? editingTurn.flags,
        tts_audio_b64: res.tts_audio_b64 || editingTurn.tts_audio_b64,
        cost_inr: (editingTurn.cost_inr || 0) + (res.cost_inr || 0),
        is_manually_corrected: true,
      });
      setTurns([...getState().turns]);
      setTotalCost(getState().totalCostInr);

      if (editingTurn.speaker === 'doctor' && res.tts_audio_b64) {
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
    <View style={styles.container}>
      <StatusBar style="dark" />

      {/* Top Bar with Safe Inset Protection */}
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 14) + 6 }]}>
        <View style={styles.topLeft}>
          <View style={styles.patientBadge}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={{ marginRight: 4 }}
            >
              <Ionicons name="arrow-back" size={18} color={Colors.textPrimary} />
            </TouchableOpacity>
            <Ionicons name="medical" size={14} color={Colors.primary} />
            <Text style={styles.patientBadgeText}>Consultation</Text>
          </View>
          <Text style={styles.topSub}>Tamil ↔ English • Ephemeral Session</Text>
        </View>

        <View style={styles.topRight}>
          {isAnyRecording && (
            <View style={styles.timerBadge}>
              <View style={styles.pulsingDot} />
              <Text style={styles.timerText}>{MAX_RECORD_SECS - recordTimerSecs}s</Text>
            </View>
          )}
        </View>
      </View>

      {/* Safety Alert Banner */}
      {flaggedCount > 0 && (
        <View style={styles.safetyAlertBanner}>
          <Ionicons name="warning-outline" size={16} color={Colors.flagged} />
          <Text style={styles.safetyAlertText}>
            {flaggedCount} turn{flaggedCount > 1 ? 's' : ''} flagged for clinical safety verification.
          </Text>
        </View>
      )}

      {/* Permission warning */}
      {permissionGranted === false && (
        <View style={styles.permWarning}>
          <Ionicons name="alert-circle-outline" size={16} color={Colors.danger} />
          <Text style={styles.permWarningText}>
            Microphone permission denied. Grant access in device settings to record.
          </Text>
        </View>
      )}

      {/* Turn cards list */}
      <ScrollView
        ref={scrollRef}
        style={styles.turnList}
        contentContainerStyle={styles.turnListContent}
        showsVerticalScrollIndicator={false}
      >
        {turns.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="chatbubbles-outline" size={40} color={Colors.primary} />
            </View>
            <Text style={styles.emptyText}>Ready for Spoken Consultation</Text>
            <Text style={styles.emptySubtext}>
              Tap "Patient Speaking" for Tamil patient voice or "Doctor Speaking" for English doctor voice.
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

      {/* Bottom Controls Area with Safe Bottom Inset */}
      <View style={[styles.controls, { paddingBottom: Math.max(insets.bottom, 12) + 6 }]}>
        {/* Dual Mic Action Buttons */}
        <View style={styles.micRow}>
          <MicButton
            label="Patient Speaking"
            sublabel="Tamil Voice → English"
            speakerType="patient"
            state={patientState}
            onPress={handlePatientPress}
            disabled={doctorState === 'recording' || generating}
          />
          <MicButton
            label="Doctor Speaking"
            sublabel="English Voice → Tamil"
            speakerType="doctor"
            state={doctorState}
            onPress={handleDoctorPress}
            disabled={patientState === 'recording' || generating}
          />
        </View>

        {/* Predefined Questions Drawer CTA */}
        <TouchableOpacity
          style={styles.predefinedBtn}
          onPress={() => setDrawerVisible(true)}
          activeOpacity={0.8}
        >
          <Ionicons name="list-outline" size={18} color={Colors.primaryDark} />
          <Text style={styles.predefinedBtnText}>Ask Predefined Questions</Text>
        </TouchableOpacity>

        {/* Generate Summary CTA */}
        <TouchableOpacity
          style={[styles.summaryBtn, (generating || turns.length === 0) && styles.summaryBtnDisabled]}
          onPress={handleGenerateSummary}
          disabled={generating || turns.length === 0}
          activeOpacity={0.85}
        >
          {generating ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <>
              <Ionicons name="document-text-outline" size={18} color="#FFFFFF" />
              <Text style={styles.summaryBtnText}>Generate Clinical Summary & Complete</Text>
            </>
          )}
        </TouchableOpacity>

        <Text style={styles.disclaimer}>
          Non-diagnostic clinical communication aid • All RAM data purged upon session completion
        </Text>
      </View>

      {/* Predefined Questions Sheet */}
      <PredefinedDrawer visible={drawerVisible} onClose={() => setDrawerVisible(false)} />

      {/* Manual Turn Correction Modal */}
      <Modal visible={Boolean(editingTurn)} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleGroup}>
                <Ionicons name="create-outline" size={18} color={Colors.primary} />
                <Text style={styles.modalTitle}>Edit Spoken Turn</Text>
              </View>
              <TouchableOpacity onPress={() => setEditingTurn(null)}>
                <Ionicons name="close" size={20} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSub}>
              Correct any speech recognition mismatch. The system will re-translate and update clinical notes.
            </Text>

            <TextInput
              style={styles.modalInput}
              value={editText}
              onChangeText={setEditText}
              multiline
              autoFocus
              placeholder="Enter corrected speech text…"
              placeholderTextColor={Colors.textMuted}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setEditingTurn(null)}
                disabled={isSavingCorrection}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalSaveBtn, isSavingCorrection && styles.modalSaveDisabled]}
                onPress={handleSaveCorrection}
                disabled={isSavingCorrection}
              >
                {isSavingCorrection ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalSaveText}>Save & Re-translate</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.bgCard,
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  topLeft: {
    gap: 3,
  },
  patientBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  patientBadgeText: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  topSub: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  topRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  costBadge: {
    backgroundColor: Colors.primaryMuted,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  costLabel: {
    fontSize: 12,
    color: Colors.primaryDark,
    fontWeight: '700',
  },
  timerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.dangerLight,
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  pulsingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.danger,
  },
  timerText: {
    fontSize: 11,
    color: Colors.danger,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  safetyAlertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.flaggedLight,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: Colors.flaggedBorder,
    gap: 8,
  },
  safetyAlertText: {
    fontSize: 12,
    color: Colors.flagged,
    fontWeight: '600',
    flex: 1,
  },
  permWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.dangerLight,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#FECACA',
    gap: 8,
  },
  permWarningText: {
    fontSize: 12,
    color: Colors.danger,
    flex: 1,
    fontWeight: '500',
  },
  turnList: {
    flex: 1,
  },
  turnListContent: {
    paddingVertical: 10,
    flexGrow: 1,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 80,
    paddingHorizontal: 32,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 17,
    color: Colors.textPrimary,
    fontWeight: '700',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  controls: {
    backgroundColor: Colors.bgCard,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 10,
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 4,
  },
  micRow: {
    flexDirection: 'row',
    gap: 10,
  },
  predefinedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primaryMuted,
    borderRadius: 12,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  predefinedBtnText: {
    fontSize: 13,
    color: Colors.primaryDark,
    fontWeight: '700',
  },
  summaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.doctor,
    borderRadius: 12,
    paddingVertical: 15,
    shadowColor: Colors.doctor,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  summaryBtnDisabled: {
    opacity: 0.5,
  },
  summaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  disclaimer: {
    fontSize: 10.5,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContainer: {
    backgroundColor: Colors.bgCard,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 6,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  modalTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  modalSub: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 14,
    lineHeight: 17,
  },
  modalInput: {
    backgroundColor: Colors.bgCardAlt,
    borderRadius: 10,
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
  modalCancelText: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  modalSaveBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 8,
  },
  modalSaveDisabled: {
    opacity: 0.5,
  },
  modalSaveText: {
    fontSize: 13,
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
