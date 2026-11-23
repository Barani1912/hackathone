import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Colors } from '../constants/colors';
import { Turn, VerificationFlag } from '../services/api';

interface TurnCardProps {
  turn: Turn;
  onEdit?: (turn: Turn) => void;
  onReplay?: (turn: Turn) => void;
  isReplaying?: boolean;
}

const SpeakerLabel: Record<string, string> = {
  patient: '🩺 Patient (Tamil)',
  doctor: '👨‍⚕️ Doctor (English)',
};

const StatusBadge = ({
  status,
  isCorrected,
}: {
  status: Turn['verification_status'];
  isCorrected?: boolean;
}) => {
  if (isCorrected) {
    return (
      <View style={[styles.badge, { borderColor: '#8957e5', backgroundColor: '#8957e520' }]}>
        <Text style={[styles.badgeText, { color: '#a371f7' }]}>✎ CORRECTED</Text>
      </View>
    );
  }
  const color =
    status === 'VERIFIED'
      ? Colors.verified
      : status === 'FLAGGED'
      ? Colors.flagged
      : Colors.textSecondary;
  const label =
    status === 'VERIFIED'
      ? '✓ VERIFIED'
      : status === 'FLAGGED'
      ? '⚠ FLAGGED'
      : 'SKIPPED';
  return (
    <View style={[styles.badge, { borderColor: color }]}>
      <Text style={[styles.badgeText, { color }]}>{label}</Text>
    </View>
  );
};

const FlagItem = ({ flag }: { flag: VerificationFlag }) => (
  <View
    style={[
      styles.flagItem,
      { borderLeftColor: flag.severity === 'error' ? Colors.error : Colors.flagged },
    ]}
  >
    <Text style={styles.flagField}>[{flag.field}]</Text>
    <Text style={styles.flagMessage}>{flag.message}</Text>
  </View>
);

export const TurnCard: React.FC<TurnCardProps> = ({
  turn,
  onEdit,
  onReplay,
  isReplaying = false,
}) => {
  const isPatient = turn.speaker === 'patient';
  const borderColor =
    turn.verification_status === 'FLAGGED'
      ? Colors.amber
      : isPatient
      ? Colors.primary
      : Colors.doctor;

  const hasAudio = Boolean(turn.tts_audio_b64);

  return (
    <View style={[styles.card, { borderLeftColor: borderColor }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text
          style={[
            styles.speaker,
            { color: isPatient ? Colors.primaryLight : Colors.doctorLight },
          ]}
        >
          {SpeakerLabel[turn.speaker]}
        </Text>
        <View style={styles.headerBadges}>
          <StatusBadge
            status={turn.verification_status}
            isCorrected={turn.is_manually_corrected}
          />
        </View>
      </View>

      {/* Source text */}
      <View style={styles.textBlock}>
        <Text style={styles.textLabel}>
          {isPatient ? 'Tamil (Patient Original)' : 'English (Doctor Original)'}
        </Text>
        <Text style={styles.sourceText}>{turn.source_text}</Text>
      </View>

      {/* Target text */}
      <View style={styles.textBlock}>
        <Text style={styles.textLabel}>
          {isPatient ? 'English (Translated for Doctor)' : 'Tamil (Spoken to Patient)'}
        </Text>
        <Text style={styles.targetText}>{turn.target_text}</Text>
      </View>

      {/* Safety Flags Warning Box */}
      {turn.flags.length > 0 && (
        <View style={styles.flagsContainer}>
          <Text style={styles.flagsWarningTitle}>⚠ Clinical Safety Check Mismatches:</Text>
          {turn.flags.map((flag, i) => (
            <FlagItem key={i} flag={flag} />
          ))}
        </View>
      )}

      {/* Action Footer */}
      <View style={styles.footerRow}>
        <View style={styles.actionsLeft}>
          {/* Replay Tamil Audio (for doctor turns that generated Tamil speech) */}
          {hasAudio && onReplay && (
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => onReplay(turn)}
              disabled={isReplaying}
              activeOpacity={0.7}
            >
              <Text style={styles.actionBtnText}>
                {isReplaying ? '🔊 Playing…' : '🔊 Replay Tamil'}
              </Text>
            </TouchableOpacity>
          )}

          {/* Edit / Correct Turn (Allows doctor to fix recognition errors) */}
          {onEdit && (
            <TouchableOpacity
              style={[styles.actionBtn, styles.editBtn]}
              onPress={() => onEdit(turn)}
              activeOpacity={0.7}
            >
              <Text style={styles.editBtnText}>✏️ Edit Turn</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Cost & Timestamp */}
        <View style={styles.metaRight}>
          <Text style={styles.cost}>₹{turn.cost_inr.toFixed(4)}</Text>
          <Text style={styles.timestamp}>
            {turn.timestamp ? new Date(turn.timestamp).toLocaleTimeString() : ''}
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.bgCard,
    borderLeftWidth: 4,
    borderRadius: 10,
    padding: 14,
    marginVertical: 6,
    marginHorizontal: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  headerBadges: {
    flexDirection: 'row',
    gap: 6,
  },
  speaker: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  badge: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  textBlock: {
    marginBottom: 8,
  },
  textLabel: {
    fontSize: 11,
    color: Colors.textMuted,
    marginBottom: 3,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontWeight: '600',
  },
  sourceText: {
    fontSize: 15,
    color: Colors.textPrimary,
    lineHeight: 22,
    fontWeight: '500',
  },
  targetText: {
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  flagsContainer: {
    marginTop: 8,
    padding: 10,
    backgroundColor: '#271c08',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.amber,
    gap: 6,
  },
  flagsWarningTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.amber,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  flagItem: {
    borderLeftWidth: 3,
    paddingLeft: 8,
    paddingVertical: 3,
    backgroundColor: Colors.bgCardAlt,
    borderRadius: 4,
  },
  flagField: {
    fontSize: 11,
    color: Colors.amber,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  flagMessage: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  actionsLeft: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    backgroundColor: Colors.bgCardAlt,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  actionBtnText: {
    fontSize: 11,
    color: Colors.doctorLight,
    fontWeight: '600',
  },
  editBtn: {
    borderColor: Colors.border,
  },
  editBtnText: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  metaRight: {
    alignItems: 'flex-end',
  },
  cost: {
    fontSize: 10,
    color: Colors.textMuted,
  },
  timestamp: {
    fontSize: 9,
    color: Colors.textMuted,
    marginTop: 1,
  },
});
