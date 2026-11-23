import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, SafeAreaView,
  Alert, ActivityIndicator,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Colors } from '../constants/colors';
import { startSession, getBudgetStatus, BudgetStatus } from '../services/api';
import { initSession, getState } from '../store/sessionStore';
import { RootStackParamList } from '../../App';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Queue'>;
};

export const QueueScreen: React.FC<Props> = ({ navigation }) => {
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
      Alert.alert('Connection Error', msg + '\n\nMake sure the backend server is running on port 8000.');
    } finally {
      setLoading(false);
    }
  };

  const budgetPct = budget ? Math.min(budget.percentage_used, 100) : 0;
  const budgetColor =
    budgetPct > 80 ? Colors.danger : budgetPct > 60 ? Colors.amber : Colors.primary;

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />

      {/* Header badge */}
      <View style={styles.header}>
        <View style={styles.opbBadge}>
          <Text style={styles.opdText}>🏥 OPD Queue</Text>
          <View style={styles.activeDot} />
          <Text style={styles.activeText}>Active</Text>
        </View>
      </View>

      {/* Main content */}
      <View style={styles.center}>
        <Text style={styles.patientLabel}>Ready for</Text>
        <Text style={styles.patientNumber}>Patient #{patientNumber}</Text>
        <Text style={styles.patientSub}>Tamil ↔ English consultation bridge</Text>

        {/* Start button */}
        <TouchableOpacity
          style={[styles.startBtn, loading && styles.startBtnDisabled]}
          onPress={handleStart}
          disabled={loading}
          activeOpacity={0.85}
        >
          {loading ? (
            <ActivityIndicator color="#fff" size="large" />
          ) : (
            <>
              <Text style={styles.startIcon}>▶</Text>
              <Text style={styles.startLabel}>Start New Consultation</Text>
            </>
          )}
        </TouchableOpacity>

        {/* Instructions */}
        <View style={styles.instructions}>
          <InstructionRow icon="1️⃣" text="Tap Start, then select Patient or Doctor turn" />
          <InstructionRow icon="2️⃣" text="Hold mic button and speak clearly" />
          <InstructionRow icon="3️⃣" text="Tamil speech auto-translates to English" />
          <InstructionRow icon="4️⃣" text="Doctor speech plays back in Tamil for patient" />
          <InstructionRow icon="5️⃣" text="Generate AI summary, then confirm & auto-wipe" />
        </View>
      </View>

      {/* Budget bar */}
      {budget && (
        <View style={styles.budgetContainer}>
          <View style={styles.budgetHeader}>
            <Text style={styles.budgetLabel}>Session Budget</Text>
            <Text style={[styles.budgetValue, { color: budgetColor }]}>
              ₹{budget.total_cost_inr.toFixed(2)} / ₹{budget.budget_ceiling_inr}
            </Text>
          </View>
          <View style={styles.budgetTrack}>
            <View style={[styles.budgetFill, { width: `${budgetPct}%` as any, backgroundColor: budgetColor }]} />
          </View>
          {budget.is_locked && (
            <Text style={styles.lockedWarning}>⛔ Budget limit reached — backend locked</Text>
          )}
        </View>
      )}

      {/* Disclaimer */}
      <View style={styles.disclaimer}>
        <Text style={styles.disclaimerText}>
          ⚕ Communication aid only — Not for medical diagnosis or triage
        </Text>
      </View>
    </SafeAreaView>
  );
};

const InstructionRow = ({ icon, text }: { icon: string; text: string }) => (
  <View style={styles.instrRow}>
    <Text style={styles.instrIcon}>{icon}</Text>
    <Text style={styles.instrText}>{text}</Text>
  </View>
);

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  opbBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.bgCard,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 7,
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  opdText: { fontSize: 13, color: Colors.textPrimary, fontWeight: '600' },
  activeDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.primary },
  activeText: { fontSize: 12, color: Colors.primaryLight, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  patientLabel: { fontSize: 16, color: Colors.textSecondary, marginBottom: 4 },
  patientNumber: { fontSize: 48, fontWeight: '800', color: Colors.textPrimary, marginBottom: 4 },
  patientSub: { fontSize: 13, color: Colors.textMuted, marginBottom: 40 },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingVertical: 20,
    paddingHorizontal: 36,
    borderRadius: 16,
    gap: 12,
    marginBottom: 36,
    elevation: 6,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    minWidth: 280,
    justifyContent: 'center',
  },
  startBtnDisabled: { opacity: 0.6 },
  startIcon: { fontSize: 20, color: '#fff' },
  startLabel: { fontSize: 18, fontWeight: '800', color: '#fff', letterSpacing: 0.5 },
  instructions: { gap: 10, alignSelf: 'stretch' },
  instrRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  instrIcon: { fontSize: 15, width: 24 },
  instrText: { fontSize: 13, color: Colors.textSecondary, flex: 1, lineHeight: 18 },
  budgetContainer: {
    marginHorizontal: 20,
    marginBottom: 10,
    backgroundColor: Colors.bgCard,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  budgetHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  budgetLabel: { fontSize: 12, color: Colors.textSecondary },
  budgetValue: { fontSize: 12, fontWeight: '700' },
  budgetTrack: { height: 6, backgroundColor: Colors.bgCardAlt, borderRadius: 3, overflow: 'hidden' },
  budgetFill: { height: '100%', borderRadius: 3 },
  lockedWarning: { fontSize: 11, color: Colors.danger, marginTop: 6, textAlign: 'center' },
  disclaimer: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: Colors.disclaimer,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  disclaimerText: { fontSize: 11, color: Colors.disclaimerText, textAlign: 'center' },
});
