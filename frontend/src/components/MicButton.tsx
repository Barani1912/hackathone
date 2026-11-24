import React, { useEffect, useRef } from 'react';
import { TouchableOpacity, Text, StyleSheet, Animated, View, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/colors';

export type RecordingState = 'idle' | 'recording' | 'uploading' | 'processing';

interface MicButtonProps {
  label: string;
  sublabel: string;
  speakerType: 'patient' | 'doctor';
  state: RecordingState;
  onPress: () => void;
  disabled?: boolean;
}

export const MicButton: React.FC<MicButtonProps> = ({
  label,
  sublabel,
  speakerType,
  state,
  onPress,
  disabled = false,
}) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const isRecording = state === 'recording';
  const isLoading = state === 'uploading' || state === 'processing';

  // Cohesive medical blues: Primary Sky Blue for Patient, Royal Blue for Doctor
  const buttonColor = speakerType === 'patient' ? Colors.primary : Colors.doctor;

  useEffect(() => {
    if (isRecording) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.04, duration: 500, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
        ]),
      );
      pulse.start();
      return () => pulse.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isRecording]);

  const renderIcon = () => {
    if (isLoading) {
      return <ActivityIndicator size="small" color="#FFFFFF" />;
    }
    if (isRecording) {
      return <Ionicons name="square" size={18} color="#FFFFFF" />;
    }
    return <Ionicons name="mic" size={20} color="#FFFFFF" />;
  };

  const getMainText = () => {
    if (isRecording) return 'Stop Recording';
    if (state === 'uploading') return 'Uploading…';
    if (state === 'processing') return 'Processing…';
    return label;
  };

  return (
    <Animated.View style={[styles.wrap, { transform: [{ scale: pulseAnim }] }]}>
      <TouchableOpacity
        style={[
          styles.button,
          { backgroundColor: isRecording ? Colors.danger : buttonColor },
          (disabled || isLoading) && styles.disabled,
        ]}
        onPress={onPress}
        disabled={disabled || isLoading}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${sublabel}`}
      >
        <View style={styles.iconCircle}>
          {renderIcon()}
        </View>
        <View style={styles.textContainer}>
          <Text style={styles.label}>{getMainText()}</Text>
          <Text style={styles.sublabel}>
            {isRecording ? 'Tap to complete' : sublabel}
          </Text>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 14,
    gap: 10,
    elevation: 3,
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
  },
  disabled: {
    opacity: 0.5,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textContainer: {
    flex: 1,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  sublabel: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: 2,
    fontWeight: '500',
  },
});
