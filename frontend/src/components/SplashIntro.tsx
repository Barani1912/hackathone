import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/colors';

interface SplashIntroProps {
  onFinish: () => void;
}

const BRAND_NAME = 'Nalampesu';

/**
 * Smooth typewriter launch overlay for Nalampesu.
 * Uses native-driver opacity/scale transitions and zero external animation dependencies.
 */
export const SplashIntro: React.FC<SplashIntroProps> = ({ onFinish }) => {
  const [typedCount, setTypedCount] = useState(0);
  const [cursorVisible, setCursorVisible] = useState(true);
  const [fadingOut, setFadingOut] = useState(false);

  const containerOpacity = useRef(new Animated.Value(1)).current;
  const containerScale = useRef(new Animated.Value(1)).current;
  const subtitleOpacity = useRef(new Animated.Value(0)).current;
  const badgeOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Fade in the clinical pulse emblem immediately
    Animated.timing(badgeOpacity, {
      toValue: 1,
      duration: 280,
      useNativeDriver: true,
    }).start();

    // Blinking cursor during typing
    const cursorTimer = setInterval(() => {
      setCursorVisible((v) => !v);
    }, 360);

    // Typewriter character reveal
    let current = 0;
    const typeTimer = setInterval(() => {
      current += 1;
      setTypedCount(current);

      if (current >= BRAND_NAME.length) {
        clearInterval(typeTimer);

        // Reveal subtitle gently
        Animated.timing(subtitleOpacity, {
          toValue: 1,
          duration: 320,
          useNativeDriver: true,
        }).start();

        // Hold briefly, then smoothly fade + scale out
        setTimeout(() => {
          clearInterval(cursorTimer);
          setCursorVisible(false);
          setFadingOut(true);

          Animated.parallel([
            Animated.timing(containerOpacity, {
              toValue: 0,
              duration: 450,
              useNativeDriver: true,
            }),
            Animated.timing(containerScale, {
              toValue: 1.04,
              duration: 450,
              useNativeDriver: true,
            }),
          ]).start(() => {
            onFinish();
          });
        }, 650);
      }
    }, 90);

    return () => {
      clearInterval(typeTimer);
      clearInterval(cursorTimer);
    };
  }, [badgeOpacity, containerOpacity, containerScale, onFinish, subtitleOpacity]);

  return (
    <Animated.View
      pointerEvents={fadingOut ? 'none' : 'auto'}
      style={[
        styles.overlay,
        {
          opacity: containerOpacity,
          transform: [{ scale: containerScale }],
        },
      ]}
    >
      <View style={styles.centerContent}>
        <Animated.View style={[styles.logoBadge, { opacity: badgeOpacity }]}>
          <Ionicons name="pulse" size={32} color={Colors.primary} />
        </Animated.View>

        <View style={styles.titleRow}>
          <Text style={styles.brandText}>{BRAND_NAME.slice(0, typedCount)}</Text>
          <Text style={[styles.cursor, !cursorVisible && styles.cursorHidden]}>|</Text>
        </View>

        <Animated.Text style={[styles.subtitle, { opacity: subtitleOpacity }]}>
          Tamil ↔ English Clinical Voice Bridge
        </Animated.Text>
      </View>

      <Animated.View style={[styles.bottomTag, { opacity: subtitleOpacity }]}>
        <Ionicons name="shield-checkmark-outline" size={14} color={Colors.primary} />
        <Text style={styles.bottomTagText}>Ephemeral RAM • Instant Access</Text>
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.bgCard,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
  },
  centerContent: {
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  logoBadge: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: Colors.primaryLight,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
  },
  brandText: {
    fontSize: 36,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -0.8,
  },
  cursor: {
    fontSize: 34,
    fontWeight: '300',
    color: Colors.primary,
    marginLeft: 2,
    marginTop: -2,
  },
  cursorHidden: {
    opacity: 0,
  },
  subtitle: {
    fontSize: 14,
    fontWeight: '500',
    color: Colors.textSecondary,
    marginTop: 8,
    textAlign: 'center',
  },
  bottomTag: {
    position: 'absolute',
    bottom: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primaryMuted,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  bottomTagText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primaryDark,
  },
});
