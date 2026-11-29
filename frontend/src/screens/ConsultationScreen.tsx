import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Alert, ActivityIndicator, Modal, TextInput, Image,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Colors } from '../constants/colors';
import { MicButton, RecordingState } from '../components/MicButton';
import { TurnCard } from '../components/TurnCard';
import { PredefinedDrawer } from '../components/PredefinedDrawer';
import { ConfirmModal } from '../components/ConfirmModal';
import {
  startSession, submitPatientAudio, submitDoctorAudio, generateSummary,
  correctTurn, endSession, synthesizeTamilTts, recordPredefinedTurn,
  Turn, PatientSpeechResponse, DoctorSpeechResponse,
} from '../services/api';
import {
  startRecording, stopRecording, requestMicPermission, playBase64Audio, playLocalAudio,
} from '../services/audioUtils';
import {
  getState, initSession, appendTurn, updateTurn, setAiSummary, clearSession,
} from '../store/sessionStore';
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
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [permissionGranted, setPermissionGranted] = useState<boolean | null>(null);
  const [recordTimerSecs, setRecordTimerSecs] = useState(0);

  // Correction Modal State
  const [editingTurn, setEditingTurn] = useState<Turn | null>(null);
  const [editText, setEditText] = useState('');
  const [isSavingCorrection, setIsSavingCorrection] = useState(false);
  const [replayingTurnId, setReplayingTurnId] = useState<string | null>(null);

  // Custom Branded Confirm / Alert Modals
  const [confirmResetVisible, setConfirmResetVisible] = useState(false);
  const [infoModal, setInfoModal] = useState<{ title: string; message: string } | null>(null);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const scrollRef = useRef<any>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const activeRecorder = useRef<'patient' | 'doctor' | null>(null);
  const sessionInitPromiseRef = useRef<Promise<string> | null>(null);

  // Ensure an active backend session ID exists (silently initialized on mount, or created on demand)
  const ensureSessionId = useCallback(async (): Promise<string> => {
    const existing = getState().sessionId;
    if (existing) return existing;

    if (!sessionInitPromiseRef.current) {
      sessionInitPromiseRef.current = startSession()
        .then((res) => {
          initSession(res.session_id, res.patient_number ?? 1);
          return res.session_id;
        })
        .finally(() => {
          sessionInitPromiseRef.current = null;
        });
    }
    return sessionInitPromiseRef.current;
  }, []);

  // ── Permission check & silent session warmup on mount ───────────────────────
  useEffect(() => {
    requestMicPermission().then(setPermissionGranted);
    ensureSessionId().catch(() => {
      // Silently ignore background warmup failure; will retry cleanly on user action
    });
  }, [ensureSessionId]);

  // ── Sync store changes ──────────────────────────────────────────────────────
  useEffect(() => {
    const snap = getState();
    setTurns([...snap.turns]);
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
    if (activeRecorder.current === 'patient') handlePatientPressRef.current();
    else if (activeRecorder.current === 'doctor') handleDoctorPressRef.current();
  };

  // ── Append turn helper ─────────────────────────────────────────────────────
  const addTurn = (turn: Turn) => {
    appendTurn(turn);
    setTurns([...getState().turns]);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 150);
  };

  // ── Patient mic handler ────────────────────────────────────────────────────
  const handlePatientPress = useCallback(async () => {
    if (!permissionGranted) {
      const granted = await requestMicPermission();
      setPermissionGranted(granted);
      if (!granted) {
        Alert.alert('Microphone Permission', 'Please allow microphone access in device settings.');
        return;
      }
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
        const sid = await ensureSessionId();
        const resp: PatientSpeechResponse = await submitPatientAudio(
          sid, result.base64, result.mimeType,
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
        Alert.alert('Connection Error', err?.response?.data?.detail ?? 'Failed to process patient speech. Please try again.');
      } finally {
        setPatientState('idle');
      }
    }
  }, [patientState, permissionGranted, ensureSessionId]);

  // ── Doctor mic handler ─────────────────────────────────────────────────────
  const handleDoctorPress = useCallback(async () => {
    if (!permissionGranted) {
      const granted = await requestMicPermission();
      setPermissionGranted(granted);
      if (!granted) {
        Alert.alert('Microphone Permission', 'Please allow microphone access in device settings.');
        return;
      }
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
        const sid = await ensureSessionId();
        const resp: DoctorSpeechResponse = await submitDoctorAudio(
          sid, result.base64, result.mimeType,
        );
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

        if (resp.tts_audio_b64) {
          playBase64Audio(resp.tts_audio_b64, 'audio/wav').catch((err) => {
            console.warn('Auto-play Tamil audio failed:', err);
          });
        }
      } catch (err: any) {
        Alert.alert('Connection Error', err?.response?.data?.detail ?? 'Failed to process doctor speech. Please try again.');
      } finally {
        setDoctorState('idle');
      }
    }
  }, [doctorState, permissionGranted, ensureSessionId]);

  const handlePatientPressRef = useRef(handlePatientPress);
  handlePatientPressRef.current = handlePatientPress;
  const handleDoctorPressRef = useRef(handleDoctorPress);
  handleDoctorPressRef.current = handleDoctorPress;

  // ── Replay Audio ───────────────────────────────────────────────────────────
  const handleReplayTurn = async (turn: Turn) => {
    if (replayingTurnId === turn.turn_id) return;
    setReplayingTurnId(turn.turn_id);
    try {
      if (turn.local_audio_asset && !turn.is_manually_corrected) {
        await playLocalAudio(turn.local_audio_asset);
        return;
      }
      let audioB64 = turn.tts_audio_b64;
      if (!audioB64 && turn.target_text) {
        audioB64 = await synthesizeTamilTts(turn.target_text);
        if (audioB64) {
          updateTurn(turn.turn_id, { tts_audio_b64: audioB64 });
          setTurns([...getState().turns]);
        }
      }
      if (!audioB64) {
        Alert.alert('Audio Unavailable', 'Could not load Tamil speech audio for this turn.');
        return;
      }
      await playBase64Audio(audioB64, 'audio/wav');
    } catch (e: any) {
      console.warn('Playback error', e);
      Alert.alert('Playback Error', e?.message ?? 'Unable to play Tamil audio on this device.');
    } finally {
      setReplayingTurnId(null);
    }
  };

  // ── Record Predefined Question into Live Consultation Feed ──────────────────
  const handlePredefinedAsked = async ({
    question,
    tamilText,
    localAudioAsset,
    audioB64,
  }: {
    question: { id: string; english_text: string };
    tamilText: string;
    localAudioAsset: any;
    audioB64?: string;
  }) => {
    let loggedTurnId = `predef_${question.id}_${Date.now()}`;
    try {
      const sid = await ensureSessionId();
      const res = await recordPredefinedTurn(sid, question.id, question.english_text, tamilText);
      if (res?.turn_id) loggedTurnId = res.turn_id;
    } catch {
      // Offline fallback: local turn record still preserved seamlessly for summary & display
    }

    const turn: Turn = {
      turn_id: loggedTurnId,
      speaker: 'doctor',
      source_text: question.english_text,
      target_text: tamilText,
      verification_status: 'VERIFIED',
      flags: [],
      tts_audio_b64: audioB64,
      local_audio_asset: localAudioAsset,
      cost_inr: 0,
      timestamp: new Date().toISOString(),
    };
    addTurn(turn);
    setDrawerVisible(false);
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
      const sid = await ensureSessionId();
      const targetLang = editingTurn.speaker === 'doctor' ? 'ta' : 'en';
      const res = await correctTurn(sid, editingTurn.turn_id, editText.trim(), targetLang);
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

  // ── Quick Clear / Start Fresh ──────────────────────────────────────────────
  const handleClearSession = () => {
    setConfirmResetVisible(true);
  };

  const handleConfirmReset = async () => {
    setConfirmResetVisible(false);
    const sid = getState().sessionId;
    clearSession();
    setTurns([]);
    if (sid) {
      endSession(sid).catch(() => {});
    }
    ensureSessionId().catch(() => {});
  };

  // ── Generate summary ───────────────────────────────────────────────────────
  const handleGenerateSummary = async () => {
    if (turns.length === 0) {
      setInfoModal({
        title: 'No Turns Recorded',
        message: 'Please record at least one patient or doctor turn before generating a clinical summary.',
      });
      return;
    }
    setGenerating(true);
    try {
      const sid = await ensureSessionId();
      const summary = await generateSummary(sid, turns);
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

      {/* Clean Branded Top Bar */}
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 14) + 6 }]}>
        <View style={styles.brandGroup}>
          <Image
            source={require('../../assets/splash-icon.png')}
            style={styles.brandLogo}
            resizeMode="contain"
          />
          <View>
            <Text style={styles.brandTitle}>Nalampesu</Text>
            <Text style={styles.brandSub}>Tamil ↔ English Voice Bridge</Text>
          </View>
        </View>

        <View style={styles.topRight}>
          {isAnyRecording ? (
            <View style={styles.timerBadge}>
              <View style={styles.pulsingDot} />
              <Text style={styles.timerText}>{MAX_RECORD_SECS - recordTimerSecs}s</Text>
            </View>
          ) : turns.length > 0 ? (
            <TouchableOpacity
              style={styles.resetPill}
              onPress={handleClearSession}
              activeOpacity={0.75}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="refresh-outline" size={14} color={Colors.primaryDark} />
              <Text style={styles.resetPillText}>New</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Safety Alert Banner */}
      {flaggedCount > 0 && (
        <View style={styles.safetyAlertBanner}>
          <Ionicons name="warning-outline" size={16} color={Colors.flagged} />
          <Text style={styles.safetyAlertText}>
            {flaggedCount} turn{flaggedCount > 1 ? 's' : ''} flagged for clinical verification.
          </Text>
        </View>
      )}

      {/* Permission warning */}
      {permissionGranted === false && (
        <View style={styles.permWarning}>
          <Ionicons name="alert-circle-outline" size={16} color={Colors.danger} />
          <Text style={styles.permWarningText}>
            Microphone access needed to record speech.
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
              <Ionicons name="mic-outline" size={32} color={Colors.primary} />
            </View>
            <Text style={styles.emptyText}>Ready for Consultation</Text>
            <Text style={styles.emptySubtext}>
              Tap Patient Speaking (Tamil) or Doctor Speaking (English) below, or ask a predefined question.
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

      {/* Bottom Controls Area */}
      <View style={[styles.controls, { paddingBottom: Math.max(insets.bottom, 12) + 6 }]}>
        {/* Dual Mic Action Buttons */}
        <View style={styles.micRow}>
          <MicButton
            label="Patient Speaking"
            sublabel="Tamil → English"
            speakerType="patient"
            state={patientState}
            onPress={handlePatientPress}
            disabled={doctorState !== 'idle' || generating}
          />
          <MicButton
            label="Doctor Speaking"
            sublabel="English → Tamil"
            speakerType="doctor"
            state={doctorState}
            onPress={handleDoctorPress}
            disabled={patientState !== 'idle' || generating}
          />
        </View>

        {/* Predefined Questions Drawer CTA */}
        <TouchableOpacity
          style={[styles.predefinedBtn, (isAnyRecording || generating) && { opacity: 0.5 }]}
          onPress={() => setDrawerVisible(true)}
          disabled={isAnyRecording || generating}
          activeOpacity={0.8}
        >
          <View style={styles.predefinedLeft}>
            <Ionicons name="chatbubbles-outline" size={18} color={Colors.primaryDark} />
            <Text style={styles.predefinedBtnText}>Ask Predefined Questions</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={Colors.primaryDark} />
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
              <Ionicons
                name="document-text-outline"
                size={18}
                color={turns.length === 0 ? Colors.textMuted : '#FFFFFF'}
              />
              <Text style={[styles.summaryBtnText, turns.length === 0 && styles.summaryBtnTextDisabled]}>
                Generate Clinical Summary
              </Text>
            </>
          )}
        </TouchableOpacity>

        <Text style={styles.disclaimer}>
          Private ephemeral session • Data clears automatically when finished
        </Text>
      </View>

      {/* Predefined Questions Sheet */}
      <PredefinedDrawer
        visible={drawerVisible}
        onClose={() => setDrawerVisible(false)}
        onQuestionAsked={handlePredefinedAsked}
      />

      {/* Manual Turn Correction Modal */}
      <Modal visible={Boolean(editingTurn)} transparent animationType="fade">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleGroup}>
                <Ionicons name="create-outline" size={18} color={Colors.primary} />
                <Text style={styles.modalTitle}>
                  {editingTurn?.speaker === 'doctor' ? 'Edit English Text' : 'Edit Tamil Text'}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setEditingTurn(null)}>
                <Ionicons name="close" size={20} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSub}>
              {editingTurn?.speaker === 'doctor'
                ? 'Updates the Tamil translation and plays the corrected voice to the patient.'
                : 'Updates the English clinical translation.'}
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
                style={[
                  styles.modalSaveBtn,
                  (isSavingCorrection || !editText.trim()) && styles.modalSaveDisabled,
                ]}
                onPress={handleSaveCorrection}
                disabled={isSavingCorrection || !editText.trim()}
              >
                {isSavingCorrection ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalSaveText}>Save & Re-translate</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Branded Confirm Reset Modal */}
      <ConfirmModal
        visible={confirmResetVisible}
        title="Start New Consultation?"
        message="This will clear the current conversation from device memory."
        confirmText="Clear & Reset"
        cancelText="Cancel"
        isDestructive={true}
        icon="refresh-outline"
        complianceNote="DPDP 2023 Compliant • Ephemeral Memory Wipe"
        onConfirm={handleConfirmReset}
        onCancel={() => setConfirmResetVisible(false)}
      />

      {/* Branded Info Modal (e.g., No turns recorded) */}
      <ConfirmModal
        visible={infoModal !== null}
        title={infoModal?.title ?? ''}
        message={infoModal?.message ?? ''}
        confirmText="Got It"
        cancelText={null}
        isDestructive={false}
        icon="information-circle-outline"
        onConfirm={() => setInfoModal(null)}
        onCancel={() => setInfoModal(null)}
      />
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
    paddingHorizontal: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.bgCard,
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandLogo: {
    width: 30,
    height: 30,
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -0.4,
  },
  brandSub: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  topRight: {
    alignItems: 'flex-end',
  },
  resetPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.primaryMuted,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  resetPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  timerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.dangerLight,
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pulsingDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Colors.danger,
  },
  timerText: {
    fontSize: 12,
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
    paddingVertical: 12,
    flexGrow: 1,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: Colors.primaryMuted,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 18,
    color: Colors.textPrimary,
    fontWeight: '700',
    marginBottom: 6,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  emptySubtext: {
    fontSize: 13.5,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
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
    shadowOpacity: 0.04,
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
    justifyContent: 'space-between',
    backgroundColor: Colors.primaryMuted,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  predefinedLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  predefinedBtnText: {
    fontSize: 13.5,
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
    paddingVertical: 14,
    shadowColor: Colors.doctor,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 2,
  },
  summaryBtnDisabled: {
    backgroundColor: Colors.bgCardAlt,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowOpacity: 0,
    elevation: 0,
  },
  summaryBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  summaryBtnTextDisabled: {
    color: Colors.textMuted,
  },
  disclaimer: {
    fontSize: 11,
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
