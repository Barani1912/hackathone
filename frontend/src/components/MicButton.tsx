import React, { useEffect, useRef } from 'react';
import { TouchableOpacity, Text, StyleSheet, Animated, View } from 'react-native';
import { Colors } from '../constants/colors';

export type RecordingState = 'idle' | 'recording' | 'uploading' | 'processing';

interface MicButtonProps {
  label: string;
  speakerType: 'patient' | 'doctor';
  state: RecordingState;
  onPress: () => void;
  disabled?: boolean;
}

export const MicButton: React.FC<MicButtonProps> = ({
  label,
  speakerType,
  state,
  onPress,
  disabled = false,
}) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const isRecording = state === 'recording';
  const isLoading = state === 'uploading' || state === 'processing';
  const color = speakerType === 'patient' ? Colors.primary : Colors.doctor;
  const colorLight = speakerType === 'patient' ? Colors.primaryLight : Colors.doctorLight;

  useEffect(() => {
    if (isRecording) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.15, duration: 600, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        ]),
      );
      pulse.start();
      return () => pulse.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isRecording]);

  const stateLabel = (): string => {
    if (state === 'recording') return '⏹ Stop Recording';
    if (state === 'uploading') return '⬆ Uploading…';
    if (state === 'processing') return '⚙ Processing…';
    return `🎤 ${label}`;
  };

  return (
    <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
      <TouchableOpacity
        style={[
          styles.button,
          { backgroundColor: isRecording ? Colors.danger : color },
          (disabled || isLoading) && styles.disabled,
        ]}
        onPress={onPress}
        disabled={disabled || isLoading}
        activeOpacity={0.8}
      >
        <Text style={styles.icon}>
          {isLoading ? '⏳' : isRecording ? '🔴' : '🎤'}
        </Text>
        <Text style={styles.label}>{stateLabel()}</Text>
      </TouchableOpacity>
      {isRecording && (
        <View style={styles.recordingIndicator}>
          <View style={[styles.dot, { backgroundColor: Colors.danger }]} />
          <Text style={styles.recordingText}>Recording…</Text>
        </View>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    paddingHorizontal: 24,
    borderRadius: 14,
    gap: 10,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  disabled: {
    opacity: 0.5,
  },
  icon: {
    fontSize: 22,
  },
  label: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  recordingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  recordingText: {
    fontSize: 12,
    color: Colors.danger,
    fontWeight: '600',
  },
});

