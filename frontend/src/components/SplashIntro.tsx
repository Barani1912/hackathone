import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Animated, Easing, Image } from 'react-native';
import { Colors } from '../constants/colors';

interface SplashIntroProps {
  ready: boolean;
  onFinish: () => void;
}

/**
 * Seamless WhatsApp-style launch overlay:
 * - Logo remains locked at the exact screen center (never shifted by text below it).
 * - Brand name fades in gently near the bottom.
 * - Cleanly fades out once app initialization finishes, with zero double-logo overlap.
 */
export const SplashIntro: React.FC<SplashIntroProps> = ({ ready, onFinish }) => {
  const [fadingOut, setFadingOut] = useState(false);
  const startedFadeRef = useRef(false);
  const minHoldElapsedRef = useRef(false);

  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const containerOpacity = useRef(new Animated.Value(1)).current;
  const bottomTextOpacity = useRef(new Animated.Value(0)).current;
  const bottomTextTranslateY = useRef(new Animated.Value(10)).current;

  const triggerFadeOut = () => {
    if (startedFadeRef.current) return;
    startedFadeRef.current = true;
    setFadingOut(true);

    Animated.timing(containerOpacity, {
      toValue: 0,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      onFinishRef.current();
    });
  };

  useEffect(() => {
    let mounted = true;

    // Reveal wordmark cleanly at the bottom without moving the centered logo
    Animated.parallel([
      Animated.timing(bottomTextOpacity, {
        toValue: 1,
        duration: 260,
        delay: 80,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(bottomTextTranslateY, {
        toValue: 0,
        duration: 260,
        delay: 80,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    const holdTimer = setTimeout(() => {
      if (!mounted) return;
      minHoldElapsedRef.current = true;
      if (ready) {
        triggerFadeOut();
      }
    }, 600);

    return () => {
      mounted = false;
      clearTimeout(holdTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (ready && minHoldElapsedRef.current && !startedFadeRef.current) {
      triggerFadeOut();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  return (
    <Animated.View
      pointerEvents={fadingOut ? 'none' : 'auto'}
      style={[styles.overlay, { opacity: containerOpacity }]}
    >
      {/* Strictly screen-centered logo: coordinates never move */}
      <View style={styles.logoCenterWrap}>
        <Image
          source={require('../../assets/splash-icon.png')}
          style={styles.logoImage}
          resizeMode="contain"
        />
      </View>

      {/* Subtle brand footer rising gently at bottom */}
      <Animated.View
        style={[
          styles.bottomFooter,
          {
            opacity: bottomTextOpacity,
            transform: [{ translateY: bottomTextTranslateY }],
          },
        ]}
      >
        <Text style={styles.brandName}>Nalampesu</Text>
        <Text style={styles.brandTag}>Tamil ↔ English Clinical Voice Bridge</Text>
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
    backgroundColor: '#FFFFFF',
    zIndex: 999,
  },
  logoCenterWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: {
    width: 160,
    height: 160,
  },
  bottomFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 52,
    alignItems: 'center',
  },
  brandName: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -0.4,
  },
  brandTag: {
    marginTop: 3,
    fontSize: 12,
    fontWeight: '500',
    color: Colors.textSecondary,
  },
});
