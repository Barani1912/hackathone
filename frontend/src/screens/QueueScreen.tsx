import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Alert, ActivityIndicator, ScrollView,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Colors } from '../constants/colors';
import { startSession, getBudgetStatus, BudgetStatus } from '../services/api';
import { initSession, getState } from '../store/sessionStore';
import { RootStackParamList } from '../../App';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Queue'>;
};

export const QueueScreen: React.FC<Props> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(false);
  const [budget, setBudget] = useState<BudgetStatus | null>(null);
  const [patientNumber, setPatientNumber] = useState(getState().patientNumber + 1);

  useEffect(() => {
    // Load budget status
    const fetchBudget = async () => {
      try {
        const b = await getBudgetStatus();
        setBudget(b);
      } catch {
        // Backend not available; show placeholder
      }
    };
    fetchBudget();

    // Update patient counter when sessions clear
    const timer = setInterval(() => {
      setPatientNumber(getState().patientNumber + 1);
    }, 2000);
    return () => clearInterval(timer);
  }, []);

  const handleStart = async () => {
    setLoading(true);
    try {
      const session = await startSession();
      initSession(session.session_id, session.patient_number);
      navigation.navigate('Consultation');
    } catch (err: any) {
      const msg = err?.response?.data?.detail ?? err?.message ?? 'Could not reach backend';
      Alert.alert('Connection Error', msg + '\n\nMake sure the backend server is running on Render.');
    } finally {
      setLoading(false);
    }
  };

  const budgetPct = budget ? Math.min(budget.percentage_used, 100) : 0;
  const budgetColor =
    budgetPct > 80 ? Colors.danger : budgetPct > 60 ? Colors.flagged : Colors.primary;

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      {/* Header bar with safe inset padding */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 14) + 6 }]}>
        <View style={styles.opbBadge}>
          <Ionicons name="pulse" size={16} color={Colors.primary} />
          <Text style={styles.opdText}>OPD Consultation Queue</Text>
          <View style={styles.activeDot} />
          <Text style={styles.activeText}>Active</Text>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Main Consultation Card */}
        <View style={styles.mainCard}>
          <View style={styles.patientBadge}>
            <Text style={styles.patientLabel}>NEXT IN QUEUE</Text>
          </View>

          <Text style={styles.patientNumber}>Patient #{patientNumber}</Text>
          <Text style={styles.patientSub}>Bilingual Spoken Consultation Bridge (Tamil ↔ English)</Text>

          {/* Start button */}
          <TouchableOpacity
            style={[styles.startBtn, loading && styles.startBtnDisabled]}
            onPress={handleStart}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <>
                <Text style={styles.startLabel}>Start New Consultation</Text>
                <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Workflow steps card */}
        <View style={styles.workflowCard}>
          <Text style={styles.workflowTitle}>Clinical Consultation Workflow</Text>

          <InstructionRow
            stepNumber="1"
            icon="mic-outline"
            title="Spoken Audio Turn"
            text="Tap Patient or Doctor mic to record speech up to 15 seconds."
          />
          <InstructionRow
            stepNumber="2"
            icon="language-outline"
            title="Real-time Translation"
            text="Tamil patient speech auto-translates to English for doctor review."
          />
          <InstructionRow
            stepNumber="3"
            icon="volume-high-outline"
            title="Tamil Speech Playback"
            text="Doctor English speech speaks in natural Tamil for the patient."
          />
          <InstructionRow
            stepNumber="4"
            icon="shield-checkmark-outline"
            title="Clinical Safety Check"
            text="Deterministic engine verifies dosage, body-side, and negation."
          />
          <InstructionRow
            stepNumber="5"
            icon="trash-bin-outline"
            title="Zero-DB DPDP Purge"
            text="Generate AI summary, then auto-wipe all patient RAM on completion."
          />
        </View>

        {/* Budget bar */}
        {budget && (
          <View style={styles.budgetContainer}>
            <View style={styles.budgetHeader}>
              <View style={styles.budgetTitleRow}>
                <Ionicons name="wallet-outline" size={15} color={Colors.textSecondary} />
                <Text style={styles.budgetLabel}>Hackathon API Budget Tracker</Text>
              </View>
              <Text style={[styles.budgetValue, { color: budgetColor }]}>
                ₹{budget.total_cost_inr.toFixed(2)} / ₹{budget.budget_ceiling_inr}
              </Text>
            </View>
            <View style={styles.budgetTrack}>
              <View style={[styles.budgetFill, { width: `${budgetPct}%` as any, backgroundColor: budgetColor }]} />
            </View>
            {budget.is_locked && (
              <View style={styles.lockedRow}>
                <Ionicons name="lock-closed" size={13} color={Colors.danger} />
                <Text style={styles.lockedWarning}>Budget limit reached — backend safety locked</Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* Disclaimer */}
      <View style={[styles.disclaimer, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}>
        <Text style={styles.disclaimerText}>
          Non-diagnostic clinical communication aid • 100% ephemeral in-app storage
        </Text>
      </View>
    </View>
  );
};

const InstructionRow = ({
  stepNumber,
  icon,
  title,
  text,
}: {
  stepNumber: string;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  text: string;
}) => (
  <View style={styles.instrRow}>
    <View style={styles.instrNumberBadge}>
      <Text style={styles.instrNumber}>{stepNumber}</Text>
    </View>
    <View style={styles.instrContent}>
      <View style={styles.instrHeader}>
        <Ionicons name={icon} size={15} color={Colors.primary} />
        <Text style={styles.instrTitle}>{title}</Text>
      </View>
      <Text style={styles.instrText}>{text}</Text>
    </View>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.bgCard,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  opbBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryMuted,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 6,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  opdText: {
    fontSize: 12.5,
    color: Colors.primaryDark,
    fontWeight: '700',
  },
  activeDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Colors.verified,
  },
  activeText: {
    fontSize: 11,
    color: Colors.verified,
    fontWeight: '700',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    gap: 16,
  },
  mainCard: {
    backgroundColor: Colors.bgCard,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  patientBadge: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 8,
  },
  patientLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.primaryDark,
    letterSpacing: 0.8,
  },
  patientNumber: {
    fontSize: 40,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginBottom: 4,
    letterSpacing: -0.5,
  },
  patientSub: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginBottom: 24,
    textAlign: 'center',
    lineHeight: 18,
  },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    paddingVertical: 16,
    paddingHorizontal: 28,
    borderRadius: 14,
    gap: 10,
    width: '100%',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  startBtnDisabled: {
    opacity: 0.6,
  },
  startLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  workflowCard: {
    backgroundColor: Colors.bgCard,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 14,
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  workflowTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  instrRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  instrNumberBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  instrNumber: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  instrContent: {
    flex: 1,
    gap: 2,
  },
  instrHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  instrTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  instrText: {
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 17,
  },
  budgetContainer: {
    backgroundColor: Colors.bgCard,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  budgetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  budgetTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  budgetLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  budgetValue: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  budgetTrack: {
    height: 6,
    backgroundColor: Colors.bgCardAlt,
    borderRadius: 3,
    overflow: 'hidden',
  },
  budgetFill: {
    height: '100%',
    borderRadius: 3,
  },
  lockedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
    justifyContent: 'center',
  },
  lockedWarning: {
    fontSize: 11,
    color: Colors.danger,
    fontWeight: '600',
  },
  disclaimer: {
    paddingHorizontal: 20,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.bgCard,
  },
  disclaimerText: {
    fontSize: 11,
    color: Colors.textMuted,
    textAlign: 'center',
  },
});
