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
import { ConfirmModal } from '../components/ConfirmModal';
import { RootStackParamList } from '../../App';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Summary'>;
};

const SectionCard = ({
  icon, title, children, highlight = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  children: React.ReactNode;
  highlight?: boolean;
}) => (
  <View style={[styles.sectionCard, highlight && styles.sectionCardHighlight]}>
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

const ChipList = ({ items }: { items: string[] }) => (
  <View style={styles.chipRow}>
    {items.map((item, i) => (
      <View key={i} style={styles.chip}>
        <Text style={styles.chipText}>{item}</Text>
      </View>
    ))}
  </View>
);

const FlagCard = ({ flag }: { flag: VerificationFlag }) => (
  <View style={styles.flagCard}>
    <Ionicons name="alert-circle-outline" size={15} color={Colors.flagged} style={{ marginTop: 2 }} />
    <Text style={styles.flagMessage}>{flag.message}</Text>
  </View>
);

export const SummaryScreen: React.FC<Props> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [wiping, setWiping] = useState(false);
  const [confirmWipeVisible, setConfirmWipeVisible] = useState(false);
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
    setConfirmWipeVisible(true);
  };

  const handleExecuteWipe = async () => {
    setConfirmWipeVisible(false);
    await doWipe();
  };

  const doWipe = async () => {
    setWiping(true);
    try {
      if (state.sessionId) {
        await endSession(state.sessionId);
      }
    } catch {
      // Wipe locally even if network fails
    } finally {
      clearSession();
      navigation.reset({ index: 0, routes: [{ name: 'Consultation' }] });
    }
  };

  const hasKeyPoints = summary.key_points?.length > 0;
  const hasDoctorPlan = summary.doctor_plan?.length > 0;
  const hasSymptoms = summary.reported_symptoms?.length > 0;
  const hasBodySides = summary.body_sides?.length > 0;
  const hasNegatives = summary.pertinent_negatives?.length > 0;
  const hasAllergies = summary.known_allergies?.length > 0;
  const hasFlags = summary.verification_flags?.length > 0;

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 14) + 6 }]}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.headerBackBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="arrow-back" size={20} color={Colors.textPrimary} />
        </TouchableOpacity>

        <View style={styles.headerTitleGroup}>
          <Text style={styles.headerTitle}>Clinical Summary</Text>
          <Text style={styles.headerSub}>Consultation Handover Notes</Text>
        </View>

        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Chief Complaint */}
        <SectionCard icon="medkit-outline" title="Chief Complaint" highlight>
          <Text style={styles.chiefText}>{summary.chief_complaint || 'Consultation Recorded'}</Text>
        </SectionCard>

        {/* Key Clinical Points (History of Present Illness) */}
        {hasKeyPoints && (
          <SectionCard icon="list-outline" title="Key Takeaways">
            {summary.key_points.map((pt, i) => (
              <BulletItem key={i} text={pt} />
            ))}
          </SectionCard>
        )}

        {/* Doctor's Plan / Next Steps */}
        {hasDoctorPlan && (
          <SectionCard icon="clipboard-outline" title="Plan & Next Steps">
            {summary.doctor_plan.map((plan, i) => (
              <BulletItem key={i} text={plan} />
            ))}
          </SectionCard>
        )}

        {/* Reported Symptoms */}
        {hasSymptoms && (
          <SectionCard icon="fitness-outline" title="Symptoms Mentioned">
            <ChipList items={summary.reported_symptoms} />
          </SectionCard>
        )}

        {/* Affected Body Sides / Locations */}
        {hasBodySides && (
          <SectionCard icon="body-outline" title="Affected Area">
            <ChipList items={summary.body_sides} />
          </SectionCard>
        )}

        {/* Pertinent Negatives (only shown if patient denied something) */}
        {hasNegatives && (
          <SectionCard icon="close-circle-outline" title="Patient Denied">
            {summary.pertinent_negatives.map((s, i) => (
              <BulletItem key={i} text={s} />
            ))}
          </SectionCard>
        )}

        {/* Known Allergies (only shown if reported) */}
        {hasAllergies && (
          <SectionCard icon="alert-outline" title="Allergies Mentioned">
            <ChipList items={summary.known_allergies} />
          </SectionCard>
        )}

        {/* Items to Double-Check (plain clinical notes only) */}
        {hasFlags && (
          <SectionCard icon="alert-circle-outline" title="Items to Confirm">
            {summary.verification_flags.map((f, i) => (
              <FlagCard key={i} flag={f} />
            ))}
          </SectionCard>
        )}

        {/* Compact Meta Row */}
        <View style={styles.statsRow}>
          <StatBox label="Spoken Turns" value={String(summary.total_turns ?? 0)} />
          <StatBox
            label="Generated"
            value={
              summary.generated_at
                ? new Date(summary.generated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                : 'Now'
            }
          />
        </View>

        <Text style={styles.disclaimerText}>
          Communication aid only • Verify clinical decisions directly with the patient
        </Text>
      </ScrollView>

      {/* Footer Clear Action */}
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
              <Ionicons name="checkmark-done-outline" size={18} color="#FFFFFF" />
              <Text style={styles.wipeBtnText}>Done & Clear Session</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Branded Confirm Wipe Modal */}
      <ConfirmModal
        visible={confirmWipeVisible}
        title="Finish & Clear Consultation?"
        message="All conversation text and audio will be permanently wiped from device memory so you are ready for the next patient."
        confirmText="Clear & Next Patient"
        cancelText="Cancel"
        isDestructive={true}
        icon="trash-outline"
        complianceNote="DPDP 2023 Compliant • Ephemeral Memory Wipe"
        isLoading={wiping}
        onConfirm={handleExecuteWipe}
        onCancel={() => setConfirmWipeVisible(false)}
      />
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
    fontSize: 11.5,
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
  sectionCardHighlight: {
    backgroundColor: Colors.primaryMuted,
    borderColor: '#BAE6FD',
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
    fontSize: 16,
    color: Colors.textPrimary,
    fontWeight: '700',
    lineHeight: 23,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginVertical: 4,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.primary,
    marginTop: 7,
  },
  bulletText: {
    fontSize: 14,
    color: Colors.textPrimary,
    flex: 1,
    lineHeight: 20,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: Colors.primaryMuted,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 16,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primaryDark,
  },
  flagCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: Colors.flaggedLight,
    borderWidth: 1,
    borderColor: Colors.flaggedBorder,
    borderRadius: 10,
    padding: 11,
    marginVertical: 4,
  },
  flagMessage: {
    flex: 1,
    fontSize: 13,
    color: Colors.textPrimary,
    lineHeight: 19,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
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
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  disclaimerText: {
    fontSize: 11,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 6,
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
    paddingVertical: 15,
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
