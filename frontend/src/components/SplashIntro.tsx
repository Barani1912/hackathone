import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Animated, Easing } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/colors';

interface SplashIntroProps {
  onFinish: () => void;
}

const BRAND_NAME = 'Nalampesu';

/**
 * Silky-smooth 60fps launch intro for Nalampesu.
 * Reserves full text width invisibly to eliminate horizontal layout jitter during typing,
 * animates cursor via native driver, and fades cleanly into the Home Screen.
 */
export const SplashIntro: React.FC<SplashIntroProps> = ({ onFinish }) => {
  const [typedCount, setTypedCount] = useState(0);
  const [fadingOut, setFadingOut] = useState(false);

  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const containerOpacity = useRef(new Animated.Value(1)).current;
  const containerScale = useRef(new Animated.Value(1)).current;
  const badgeOpacity = useRef(new Animated.Value(0)).current;
  const badgeScale = useRef(new Animated.Value(0.86)).current;
  const subtitleOpacity = useRef(new Animated.Value(0)).current;
  const subtitleTranslateY = useRef(new Animated.Value(8)).current;
  const cursorOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    let isMounted = true;
    let holdTimer: ReturnType<typeof setTimeout> | null = null;
    let typeTimer: ReturnType<typeof setInterval> | null = null;

    // 1. Smooth emblem entrance
    Animated.parallel([
      Animated.timing(badgeOpacity, {
        toValue: 1,
        duration: 320,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(badgeScale, {
        toValue: 1,
        friction: 7,
        tension: 60,
        useNativeDriver: true,
      }),
    ]).start();

    // 2. Native-driver blinking cursor (zero React re-renders)
    const cursorLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(cursorOpacity, {
          toValue: 0,
          duration: 380,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(cursorOpacity, {
          toValue: 1,
          duration: 380,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    cursorLoop.start();

    // 3. Smooth typewriter reveal inside fixed-width container
    let current = 0;
    typeTimer = setInterval(() => {
      if (!isMounted) return;
      current += 1;
      setTypedCount(current);

      if (current >= BRAND_NAME.length) {
        if (typeTimer) clearInterval(typeTimer);

        // Reveal subtitle with smooth upward glide
        Animated.parallel([
          Animated.timing(subtitleOpacity, {
            toValue: 1,
            duration: 360,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(subtitleTranslateY, {
            toValue: 0,
            duration: 360,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]).start();

        // Hold briefly, then smoothly fade + scale out
        holdTimer = setTimeout(() => {
          if (!isMounted) return;
          cursorLoop.stop();
          setFadingOut(true);

          Animated.parallel([
            Animated.timing(containerOpacity, {
              toValue: 0,
              duration: 420,
              easing: Easing.inOut(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.timing(containerScale, {
              toValue: 1.03,
              duration: 420,
              easing: Easing.inOut(Easing.cubic),
              useNativeDriver: true,
            }),
          ]).start(() => {
            if (isMounted) onFinishRef.current();
          });
        }, 550);
      }
    }, 75);

    return () => {
      isMounted = false;
      if (typeTimer) clearInterval(typeTimer);
      if (holdTimer) clearTimeout(holdTimer);
      cursorLoop.stop();
    };
  }, [badgeOpacity, badgeScale, containerOpacity, containerScale, cursorOpacity, subtitleOpacity, subtitleTranslateY]);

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
        <Animated.View
          style={[
            styles.logoBadge,
            {
              opacity: badgeOpacity,
              transform: [{ scale: badgeScale }],
            },
          ]}
        >
          <Ionicons name="pulse" size={32} color={Colors.primary} />
        </Animated.View>

        {/* Fixed-width wrapper prevents horizontal jitter while typing */}
        <View style={styles.typewriterBox}>
          <Text style={[styles.brandText, styles.ghostText]} aria-hidden>
            {BRAND_NAME}
          </Text>
          <View style={styles.visibleTypeRow}>
            <Text style={styles.brandText}>{BRAND_NAME.slice(0, typedCount)}</Text>
            <Animated.Text style={[styles.cursor, { opacity: cursorOpacity }]}>|</Animated.Text>
          </View>
        </View>

        <Animated.Text
          style={[
            styles.subtitle,
            {
              opacity: subtitleOpacity,
              transform: [{ translateY: subtitleTranslateY }],
            },
          ]}
        >
          Tamil ↔ English Clinical Voice Bridge
        </Animated.Text>
      </View>

      <Animated.View
        style={[
          styles.bottomTag,
          {
            opacity: subtitleOpacity,
            transform: [{ translateY: subtitleTranslateY }],
          },
        ]}
      >
        <Ionicons name="shield-checkmark-outline" size={14} color={Colors.primary} />
        <Text style={styles.bottomTagText}>Private • Ephemeral Session</Text>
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
  typewriterBox: {
    position: 'relative',
    justifyContent: 'center',
    minHeight: 46,
  },
  ghostText: {
    opacity: 0,
  },
  visibleTypeRow: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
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
