import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Alert, ActivityIndicator,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Colors } from '../constants/colors';
import { endSession, VerificationFlag } from '../services/api';
import { getState, clearSession } from '../store/sessionStore';
import { RootStackParamList } from '../../App';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Summary'>;
};

const SectionCard = ({
  icon, title, children,
}: { icon: keyof typeof Ionicons.glyphMap; title: string; children: React.ReactNode }) => (
  <View style={styles.sectionCard}>
    <View style={styles.sectionHeader}>
      <Ionicons name={icon} size={16} color={Colors.primary} />
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
    {children}
  </View>
);

const BulletItem = ({ text }: { text: string }) => (
  <View style={styles.bulletRow}>
    <View style={styles.bulletDot} />
    <Text style={styles.bulletText}>{text}</Text>
  </View>
);

const FlagCard = ({ flag }: { flag: VerificationFlag }) => (
  <View style={styles.flagCard}>
    <Ionicons name="warning-outline" size={15} color={Colors.flagged} />
    <View style={styles.flagContent}>
      <Text style={styles.flagField}>[{flag.field}]</Text>
      <Text style={styles.flagMessage}>{flag.message}</Text>
    </View>
  </View>
);

export const SummaryScreen: React.FC<Props> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [wiping, setWiping] = useState(false);
  const state = getState();
  const summary = state.aiSummary;

  if (!summary) {
    return (
      <View style={[styles.container, styles.errorContainer]}>
        <Text style={styles.errorText}>No clinical summary found.</Text>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.8}
        >
          <Ionicons name="arrow-back" size={16} color={Colors.primary} />
          <Text style={styles.backLink}>Return to Consultation</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const handleConfirmWipe = () => {
    Alert.alert(
      'Confirm & Auto-Wipe Patient Data',
      'This will permanently delete all spoken turns and clinical notes from device RAM as mandated by India\'s DPDP Act 2023.\n\nProceed to next patient?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm & Wipe',
          style: 'destructive',
          onPress: doWipe,
        },
      ],
    );
  };

  const doWipe = async () => {
    setWiping(true);
    try {
      if (state.sessionId) {
        await endSession(state.sessionId);
      }
    } catch {
      // Even if backend call fails, we still wipe locally
    } finally {
      clearSession();
      navigation.reset({ index: 0, routes: [{ name: 'Queue' }] });
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      {/* Header bar with safe insets */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 14) + 6 }]}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.headerBackBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="arrow-back" size={20} color={Colors.textPrimary} />
        </TouchableOpacity>

        <View style={styles.headerTitleGroup}>
          <Text style={styles.headerTitle}>AI Clinical Summary</Text>
          <Text style={styles.headerSub}>Patient #{state.patientNumber} • Ephemeral Memory</Text>
        </View>

        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* DPDP Compliance Notice */}
        <View style={styles.dpdpBanner}>
          <Ionicons name="shield-checkmark" size={18} color={Colors.primary} />
          <Text style={styles.dpdpText}>
            DPDP Act 2023 Compliant: All consultation data resides strictly in ephemeral RAM and is wiped immediately upon completion.
          </Text>
        </View>

        {/* Chief Complaint */}
        <SectionCard icon="medkit-outline" title="Chief Complaint">
          <Text style={styles.chiefText}>{summary.chief_complaint || 'Not specified'}</Text>
        </SectionCard>

        {/* Reported Symptoms */}
        {summary.reported_symptoms?.length > 0 && (
          <SectionCard icon="fitness-outline" title="Reported Symptoms">
            {summary.reported_symptoms.map((s, i) => (
              <BulletItem key={i} text={s} />
            ))}
          </SectionCard>
        )}

        {/* Body Sides */}
        {summary.body_sides?.length > 0 && (
          <SectionCard icon="body-outline" title="Body Sides / Locations">
            {summary.body_sides.map((s, i) => (
              <BulletItem key={i} text={s} />
            ))}
          </SectionCard>
        )}

        {/* Pertinent Negatives */}
        {summary.pertinent_negatives?.length > 0 && (
          <SectionCard icon="close-circle-outline" title="Pertinent Negatives">
            {summary.pertinent_negatives.map((s, i) => (
              <BulletItem key={i} text={s} />
            ))}
          </SectionCard>
        )}

        {/* Verification Flags */}
        {summary.verification_flags?.length > 0 && (
          <SectionCard icon="alert-circle-outline" title={`Verification Alerts (${summary.verification_flags.length})`}>
            {summary.verification_flags.map((f, i) => (
              <FlagCard key={i} flag={f} />
            ))}
          </SectionCard>
        )}

        {/* Session Metrics */}
        <View style={styles.statsRow}>
          <StatBox label="Total Turns" value={String(summary.total_turns ?? 0)} />
          <StatBox label="Session Cost" value={`₹${Number(summary.session_cost_inr ?? 0).toFixed(4)}`} />
          <StatBox label="Generated" value={summary.generated_at ? new Date(summary.generated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Just now'} />
        </View>

        {/* Clinical Disclaimer */}
        <View style={styles.disclaimerBox}>
          <Ionicons name="information-circle-outline" size={16} color={Colors.textMuted} style={{ marginTop: 1 }} />
          <Text style={styles.disclaimerText}>
            Communication aid only. Not for medical diagnosis or prescription. All clinical decisions rest with the attending medical professional.
          </Text>
        </View>
      </ScrollView>

      {/* Footer Wipe Action */}
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 6 }]}>
        <TouchableOpacity
          style={[styles.wipeBtn, wiping && styles.wipeBtnDisabled]}
          onPress={handleConfirmWipe}
          disabled={wiping}
          activeOpacity={0.85}
        >
          {wiping ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <>
              <Ionicons name="trash-outline" size={18} color="#FFFFFF" />
              <Text style={styles.wipeBtnText}>Confirm & Auto-Wipe (Next Patient)</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const StatBox = ({ label, value }: { label: string; value: string }) => (
  <View style={styles.statBox}>
    <Text style={styles.statValue}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  errorContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  errorText: {
    color: Colors.textSecondary,
    fontSize: 16,
    marginBottom: 16,
    fontWeight: '600',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: Colors.primaryMuted,
  },
  backLink: {
    color: Colors.primaryDark,
    fontSize: 14,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: Colors.bgCard,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleGroup: {
    flex: 1,
    marginLeft: 8,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  headerSub: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  headerSpacer: {
    width: 36,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 12,
  },
  dpdpBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: Colors.primaryMuted,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  dpdpText: {
    flex: 1,
    fontSize: 12,
    color: Colors.primaryDark,
    lineHeight: 18,
    fontWeight: '500',
  },
  sectionCard: {
    backgroundColor: Colors.bgCard,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
    paddingBottom: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  chiefText: {
    fontSize: 15,
    color: Colors.textPrimary,
    fontWeight: '600',
    lineHeight: 22,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 4,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.primary,
  },
  bulletText: {
    fontSize: 14,
    color: Colors.textPrimary,
    flex: 1,
    lineHeight: 20,
  },
  flagCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: Colors.flaggedLight,
    borderWidth: 1,
    borderColor: Colors.flaggedBorder,
    borderRadius: 8,
    padding: 10,
    marginVertical: 4,
  },
  flagContent: {
    flex: 1,
  },
  flagField: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.flagged,
  },
  flagMessage: {
    fontSize: 12,
    color: Colors.textPrimary,
    marginTop: 1,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  statBox: {
    flex: 1,
    backgroundColor: Colors.bgCard,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statValue: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.primaryDark,
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  disclaimerBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    backgroundColor: Colors.bgCardAlt,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    marginTop: 4,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 11,
    color: Colors.textSecondary,
    lineHeight: 16,
  },
  footer: {
    backgroundColor: Colors.bgCard,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  wipeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    paddingVertical: 16,
    borderRadius: 14,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  wipeBtnDisabled: {
    opacity: 0.5,
  },
  wipeBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
