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
import { PredefinedDrawer } from '../components/PredefinedDrawer';
import { RootStackParamList } from '../../App';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Queue'>;
};

export const QueueScreen: React.FC<Props> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(false);
  const [budget, setBudget] = useState<BudgetStatus | null>(null);
  const [patientNumber, setPatientNumber] = useState(getState().patientNumber + 1);
  const [drawerVisible, setDrawerVisible] = useState(false);

  useEffect(() => {
    const fetchBudget = async () => {
      try {
        const b = await getBudgetStatus();
        setBudget(b);
      } catch {
        // Backend unavailable or cold-starting; silently skip budget pill
      }
    };
    fetchBudget();

    const timer = setInterval(() => {
      setPatientNumber(getState().patientNumber + 1);
    }, 2000);
    return () => clearInterval(timer);
  }, []);

  const handleStart = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const session = await startSession();
      initSession(session.session_id, session.patient_number ?? patientNumber);
      navigation.navigate('Consultation');
    } catch (err: any) {
      const msg = err?.response?.data?.detail ?? err?.message ?? 'Could not reach backend';
      Alert.alert('Connection Error', msg + '\n\nPlease check your internet connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const totalCostInr = Number(budget?.total_cost_inr ?? 0);
  const ceilingInr = Number(budget?.budget_ceiling_inr ?? 400);
  const budgetPct = Math.min(Number(budget?.percentage_used ?? 0), 100);
  const budgetColor =
    budgetPct > 80 ? Colors.danger : budgetPct > 60 ? Colors.flagged : Colors.primary;

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      {/* Top Navigation Bar */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 14) + 8 }]}>
        <View style={styles.brandRow}>
          <View style={styles.brandIcon}>
            <Ionicons name="pulse" size={18} color={Colors.primary} />
          </View>
          <View>
            <Text style={styles.brandTitle}>Nalampesu</Text>
            <Text style={styles.brandSub}>Clinical Voice Bridge</Text>
          </View>
        </View>

        <View style={styles.patientPill}>
          <View style={styles.activeDot} />
          <Text style={styles.patientPillText}>Patient #{patientNumber}</Text>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Primary Voice Translation Section */}
        <View style={styles.heroCard}>
          <Text style={styles.heroTitle}>Two-Way Voice Translation</Text>
          <Text style={styles.heroSub}>
            Tap a speaker below to start a live Tamil ↔ English consultation immediately.
          </Text>

          {/* Direct Tamil <-> English Action Buttons */}
          <View style={styles.voiceGrid}>
            <TouchableOpacity
              style={[styles.voiceCard, styles.patientCard, loading && styles.disabledBtn]}
              onPress={handleStart}
              disabled={loading}
              activeOpacity={0.85}
            >
              <View style={styles.voiceIconCircle}>
                {loading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Ionicons name="mic" size={24} color="#FFFFFF" />
                )}
              </View>
              <Text style={styles.voiceCardTitle}>Patient Speaks</Text>
              <View style={styles.langPill}>
                <Text style={styles.langPillText}>Tamil → English</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.voiceCard, styles.doctorCard, loading && styles.disabledBtn]}
              onPress={handleStart}
              disabled={loading}
              activeOpacity={0.85}
            >
              <View style={styles.voiceIconCircle}>
                {loading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Ionicons name="mic" size={24} color="#FFFFFF" />
                )}
              </View>
              <Text style={styles.voiceCardTitle}>Doctor Speaks</Text>
              <View style={styles.langPill}>
                <Text style={styles.langPillText}>English → Tamil</Text>
              </View>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.startFullBtn, loading && styles.disabledBtn]}
            onPress={handleStart}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color={Colors.primaryDark} size="small" />
            ) : (
              <>
                <Text style={styles.startFullLabel}>Open Consultation Workspace</Text>
                <Ionicons name="arrow-forward" size={18} color={Colors.primaryDark} />
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Instant Offline Predefined Questions Access */}
        <TouchableOpacity
          style={styles.quickQuestionsCard}
          onPress={() => setDrawerVisible(true)}
          activeOpacity={0.82}
        >
          <View style={styles.quickLeft}>
            <View style={styles.quickIconCircle}>
              <Ionicons name="chatbubbles-outline" size={22} color={Colors.primary} />
            </View>
            <View style={styles.quickTextGroup}>
              <Text style={styles.quickTitle}>Predefined Tamil Questions</Text>
              <Text style={styles.quickSub}>
                22 instant clinical intake phrases • Works offline at 0 cost
              </Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={20} color={Colors.primary} />
        </TouchableOpacity>

        {/* Safety & Budget Strip */}
        {budget && (
          <View style={styles.budgetCard}>
            <View style={styles.budgetHeader}>
              <View style={styles.budgetTitleRow}>
                <Ionicons name="wallet-outline" size={14} color={Colors.textSecondary} />
                <Text style={styles.budgetLabel}>Session API Usage</Text>
              </View>
              <Text style={[styles.budgetValue, { color: budgetColor }]}>
                ₹{totalCostInr.toFixed(2)} / ₹{ceilingInr}
              </Text>
            </View>
            <View style={styles.budgetTrack}>
              <View
                style={[
                  styles.budgetFill,
                  { width: `${budgetPct}%` as any, backgroundColor: budgetColor },
                ]}
              />
            </View>
            {budget.is_locked && (
              <View style={styles.lockedRow}>
                <Ionicons name="lock-closed" size={12} color={Colors.danger} />
                <Text style={styles.lockedWarning}>Budget limit reached</Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* Quiet DPDP Compliance Footer */}
      <View style={[styles.disclaimer, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}>
        <Ionicons name="shield-checkmark-outline" size={13} color={Colors.textMuted} />
        <Text style={styles.disclaimerText}>
          RAM-only ephemeral sessions • Auto-wiped on completion
        </Text>
      </View>

      {/* Direct Offline Questions Sheet */}
      <PredefinedDrawer visible={drawerVisible} onClose={() => setDrawerVisible(false)} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.bgCard,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: Colors.primaryLight,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -0.4,
  },
  brandSub: {
    fontSize: 11.5,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  patientPill: {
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
  activeDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Colors.verified,
  },
  patientPillText: {
    fontSize: 12,
    color: Colors.primaryDark,
    fontWeight: '700',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 18,
    gap: 14,
  },
  heroCard: {
    backgroundColor: Colors.bgCard,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  heroSub: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 19,
    marginBottom: 18,
  },
  voiceGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  voiceCard: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 18,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 3,
  },
  patientCard: {
    backgroundColor: Colors.primary,
  },
  doctorCard: {
    backgroundColor: Colors.doctor,
  },
  disabledBtn: {
    opacity: 0.6,
  },
  voiceIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  voiceCardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 6,
    textAlign: 'center',
  },
  langPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  langPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  startFullBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryMuted,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  startFullLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  quickQuestionsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.bgCard,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  quickLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  quickIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickTextGroup: {
    flex: 1,
  },
  quickTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  quickSub: {
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 16,
  },
  budgetCard: {
    backgroundColor: Colors.bgCard,
    borderRadius: 14,
    padding: 14,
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
    height: 5,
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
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
