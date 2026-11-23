import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  SafeAreaView, Alert, ActivityIndicator,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Colors } from '../constants/colors';
import { endSession, VerificationFlag } from '../services/api';
import { getState, clearSession } from '../store/sessionStore';
import { RootStackParamList } from '../../App';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Summary'>;
};

const SectionCard = ({
  title, children, color = Colors.textSecondary,
}: { title: string; children: React.ReactNode; color?: string }) => (
  <View style={styles.sectionCard}>
    <Text style={[styles.sectionTitle, { color }]}>{title}</Text>
    {children}
  </View>
);

const BulletItem = ({ text, color = Colors.textPrimary }: { text: string; color?: string }) => (
  <View style={styles.bulletRow}>
    <Text style={[styles.bullet, { color }]}>•</Text>
    <Text style={[styles.bulletText, { color }]}>{text}</Text>
  </View>
);

const FlagCard = ({ flag }: { flag: VerificationFlag }) => (
  <View style={[styles.flagCard, { borderLeftColor: flag.severity === 'error' ? Colors.error : Colors.amber }]}>
    <Text style={styles.flagField}>{flag.field}</Text>
    <Text style={styles.flagMessage}>{flag.message}</Text>
  </View>
);

export const SummaryScreen: React.FC<Props> = ({ navigation }) => {
  const [wiping, setWiping] = useState(false);
  const state = getState();
  const summary = state.aiSummary;

  if (!summary) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.errorState}>
          <Text style={styles.errorText}>No summary data found.</Text>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Text style={styles.backLink}>← Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const handleConfirmWipe = () => {
    Alert.alert(
      'Confirm & Auto-Wipe Patient Data',
      'This will permanently delete all patient data from this device as required by DPDP Act 2023. This action cannot be undone.\n\nProceed?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes, Wipe & Next Patient',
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
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>AI Clinical Summary</Text>
        <Text style={styles.headerSub}>Patient #{state.patientNumber}</Text>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {/* DPDP Warning */}
        <View style={styles.dpdpBanner}>
          <Text style={styles.dpdpIcon}>🔒</Text>
          <Text style={styles.dpdpText}>
            Patient data is stored only in device RAM. It will be permanently wiped when you confirm below (DPDP Act 2023).
          </Text>
        </View>

        {/* Chief Complaint */}
        <SectionCard title="Chief Complaint" color={Colors.primaryLight}>
          <Text style={styles.chiefText}>{summary.chief_complaint || 'Not specified'}</Text>
        </SectionCard>

        {/* Reported Symptoms */}
        {summary.reported_symptoms?.length > 0 && (
          <SectionCard title="Reported Symptoms" color={Colors.amber}>
            {summary.reported_symptoms.map((s, i) => (
              <BulletItem key={i} text={s} />
            ))}
          </SectionCard>
        )}

        {/* Body Sides */}
        {summary.body_sides?.length > 0 && (
          <SectionCard title="Body Sides / Locations" color={Colors.doctorLight}>
            {summary.body_sides.map((s, i) => (
              <BulletItem key={i} text={s} color={Colors.doctorLight} />
            ))}
          </SectionCard>
        )}

        {/* Pertinent Negatives */}
        {summary.pertinent_negatives?.length > 0 && (
          <SectionCard title="Pertinent Negatives" color={Colors.textSecondary}>
            {summary.pertinent_negatives.map((s, i) => (
              <BulletItem key={i} text={s} color={Colors.textSecondary} />
            ))}
          </SectionCard>
        )}

        {/* Verification Flags */}
        {summary.verification_flags?.length > 0 && (
          <SectionCard title={`⚠ Verification Alerts (${summary.verification_flags.length})`} color={Colors.amber}>
            {summary.verification_flags.map((f, i) => (
              <FlagCard key={i} flag={f} />
            ))}
          </SectionCard>
        )}

        {/* Session stats */}
        <View style={styles.statsRow}>
          <StatBox label="Turns" value={String(summary.total_turns)} />
          <StatBox label="Session Cost" value={`₹${summary.session_cost_inr.toFixed(4)}`} />
          <StatBox label="Generated" value={new Date(summary.generated_at).toLocaleTimeString()} />
        </View>

        {/* Disclaimer */}
        <View style={styles.disclaimerBox}>
          <Text style={styles.disclaimerText}>
            ⚕ This is a communication aid only. Not for medical diagnosis, triage, or prescriptions. All clinical decisions rest with the qualified doctor.
          </Text>
        </View>

        {/* Spacer for button */}
        <View style={{ height: 20 }} />
      </ScrollView>

      {/* Wipe button */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.wipeBtn, wiping && styles.wipeBtnDisabled]}
          onPress={handleConfirmWipe}
          disabled={wiping}
        >
          {wiping ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Text style={styles.wipeIcon}>🗑</Text>
              <Text style={styles.wipeBtnText}>Confirm &amp; Auto-Wipe — Next Patient</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const StatBox = ({ label, value }: { label: string; value: string }) => (
  <View style={styles.statBox}>
    <Text style={styles.statValue}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  errorState: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorText: { color: Colors.textSecondary, fontSize: 16, marginBottom: 16 },
  backLink: { color: Colors.doctor, fontSize: 14 },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.bgCard,
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: Colors.textPrimary },
  headerSub: { fontSize: 12, color: Colors.textMuted, marginTop: 2 },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, gap: 12 },
  dpdpBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#1c2a1c',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  dpdpIcon: { fontSize: 18, marginTop: 1 },
  dpdpText: { flex: 1, fontSize: 12, color: Colors.primaryLight, lineHeight: 18 },
  sectionCard: {
    backgroundColor: Colors.bgCard,
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  chiefText: { fontSize: 16, color: Colors.textPrimary, fontWeight: '500', lineHeight: 24 },
  bulletRow: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  bullet: { fontSize: 16, lineHeight: 22 },
  bulletText: { fontSize: 14, lineHeight: 22, flex: 1 },
  flagCard: {
    borderLeftWidth: 3,
    paddingLeft: 10,
    paddingVertical: 6,
    marginBottom: 8,
    backgroundColor: Colors.bgCardAlt,
    borderRadius: 4,
  },
  flagField: { fontSize: 11, fontWeight: '800', color: Colors.amber, textTransform: 'uppercase' },
  flagMessage: { fontSize: 13, color: Colors.textSecondary, marginTop: 2 },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statBox: {
    flex: 1,
    backgroundColor: Colors.bgCard,
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statValue: { fontSize: 15, fontWeight: '800', color: Colors.textPrimary, marginBottom: 2 },
  statLabel: { fontSize: 11, color: Colors.textMuted },
  disclaimerBox: {
    backgroundColor: Colors.disclaimer,
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  disclaimerText: { fontSize: 11, color: Colors.disclaimerText, lineHeight: 17, textAlign: 'center' },
  footer: {
    padding: 16,
    backgroundColor: Colors.bgCard,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  wipeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.danger,
    borderRadius: 14,
    paddingVertical: 18,
    gap: 10,
  },
  wipeBtnDisabled: { opacity: 0.6 },
  wipeIcon: { fontSize: 20 },
  wipeBtnText: { fontSize: 16, fontWeight: '800', color: '#fff' },
});
