import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/colors';
import { Turn, VerificationFlag } from '../services/api';

interface TurnCardProps {
  turn: Turn;
  onEdit?: (turn: Turn) => void;
  onReplay?: (turn: Turn) => void;
  isReplaying?: boolean;
}

const StatusBadge = ({
  status,
  isCorrected,
}: {
  status: Turn['verification_status'];
  isCorrected?: boolean;
}) => {
  if (isCorrected) {
    return (
      <View style={[styles.badge, { backgroundColor: '#EEF2FF', borderColor: '#C7D2FE' }]}>
        <Ionicons name="create-outline" size={12} color="#4F46E5" />
        <Text style={[styles.badgeText, { color: '#4F46E5' }]}>Corrected</Text>
      </View>
    );
  }
  if (status === 'VERIFIED' || status === 'PASS') {
    return (
      <View style={[styles.badge, { backgroundColor: Colors.verifiedLight, borderColor: Colors.verifiedBorder }]}>
        <Ionicons name="checkmark-circle" size={12} color={Colors.verified} />
        <Text style={[styles.badgeText, { color: Colors.verified }]}>Verified</Text>
      </View>
    );
  }
  if (status === 'FLAGGED') {
    return (
      <View style={[styles.badge, { backgroundColor: Colors.flaggedLight, borderColor: Colors.flaggedBorder }]}>
        <Ionicons name="alert-circle" size={12} color={Colors.flagged} />
        <Text style={[styles.badgeText, { color: Colors.flagged }]}>Flagged</Text>
      </View>
    );
  }
  return (
    <View style={[styles.badge, { backgroundColor: Colors.bgCardAlt, borderColor: Colors.border }]}>
      <Text style={[styles.badgeText, { color: Colors.textMuted }]}>Skipped</Text>
    </View>
  );
};

const FlagItem = ({ flag }: { flag: VerificationFlag }) => (
  <View style={styles.flagItem}>
    <Ionicons name="alert-circle-outline" size={14} color={Colors.flagged} style={styles.flagIcon} />
    <View style={styles.flagTextContainer}>
      <Text style={styles.flagField}>[{flag.field}]</Text>
      <Text style={styles.flagMessage}>{flag.message}</Text>
    </View>
  </View>
);

export const TurnCard: React.FC<TurnCardProps> = ({
  turn,
  onEdit,
  onReplay,
  isReplaying = false,
}) => {
  const isPatient = turn.speaker === 'patient';
  const accentColor =
    turn.verification_status === 'FLAGGED'
      ? Colors.flagged
      : isPatient
      ? Colors.primary
      : Colors.doctor;

  const hasAudio = Boolean(turn.tts_audio_b64);

  return (
    <View style={[styles.card, { borderLeftColor: accentColor }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.speakerRow}>
          <View
            style={[
              styles.speakerIconCircle,
              { backgroundColor: isPatient ? Colors.primaryLight : Colors.doctorLight },
            ]}
          >
            <Ionicons
              name={isPatient ? 'person' : 'medical'}
              size={14}
              color={isPatient ? Colors.primaryDark : Colors.doctorDark}
            />
          </View>
          <Text
            style={[
              styles.speaker,
              { color: isPatient ? Colors.primaryDark : Colors.doctorDark },
            ]}
          >
            {isPatient ? 'Patient (Tamil)' : 'Doctor (English)'}
          </Text>
        </View>
        <StatusBadge
          status={turn.verification_status}
          isCorrected={turn.is_manually_corrected}
        />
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
          {isPatient ? 'English Translation' : 'Tamil Translation'}
        </Text>
        <Text style={styles.targetText}>{turn.target_text}</Text>
      </View>

      {/* Safety Flags Warning Box */}
      {turn.flags.length > 0 && (
        <View style={styles.flagsContainer}>
          <Text style={styles.flagsWarningTitle}>Clinical Safety Verification Mismatch:</Text>
          {turn.flags.map((flag, i) => (
            <FlagItem key={i} flag={flag} />
          ))}
        </View>
      )}

      {/* Action Footer */}
      <View style={styles.footerRow}>
        <View style={styles.actionsLeft}>
          {hasAudio && onReplay && (
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => onReplay(turn)}
              disabled={isReplaying}
              activeOpacity={0.7}
            >
              {isReplaying ? (
                <ActivityIndicator size="small" color={Colors.primary} />
              ) : (
                <Ionicons name="volume-medium-outline" size={15} color={Colors.primary} />
              )}
              <Text style={styles.actionBtnText}>
                {isReplaying ? 'Playing…' : 'Replay Tamil'}
              </Text>
            </TouchableOpacity>
          )}

          {onEdit && (
            <TouchableOpacity
              style={[styles.actionBtn, styles.editBtn]}
              onPress={() => onEdit(turn)}
              activeOpacity={0.7}
            >
              <Ionicons name="create-outline" size={15} color={Colors.textSecondary} />
              <Text style={styles.editBtnText}>Edit Turn</Text>
            </TouchableOpacity>
          )}
        </View>

        <Text style={styles.metaText}>
          {new Date(turn.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.bgCard,
    borderRadius: 14,
    borderLeftWidth: 4,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 6,
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  speakerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  speakerIconCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  speaker: {
    fontSize: 14,
    fontWeight: '700',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  textBlock: {
    marginBottom: 10,
  },
  textLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textMuted,
    marginBottom: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  sourceText: {
    fontSize: 15,
    color: Colors.textPrimary,
    fontWeight: '600',
    lineHeight: 21,
  },
  targetText: {
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  flagsContainer: {
    backgroundColor: Colors.flaggedLight,
    borderWidth: 1,
    borderColor: Colors.flaggedBorder,
    borderRadius: 8,
    padding: 10,
    marginTop: 6,
    marginBottom: 8,
    gap: 6,
  },
  flagsWarningTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.flagged,
  },
  flagItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  flagIcon: {
    marginTop: 2,
  },
  flagTextContainer: {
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
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  actionsLeft: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.primaryMuted,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primaryDark,
  },
  editBtn: {
    backgroundColor: Colors.bgCardAlt,
    borderColor: Colors.border,
  },
  editBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  metaText: {
    fontSize: 11,
    color: Colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
});
