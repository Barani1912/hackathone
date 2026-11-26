import React, { useEffect, useRef, useState } from 'react';
import { Text, StyleSheet, Animated, Easing, Image } from 'react-native';
import { Colors } from '../constants/colors';

interface SplashIntroProps {
  ready: boolean;
  onFinish: () => void;
}

/**
 * WhatsApp / YouTube style seamless launch overlay.
 * Matches the native splash canvas pixel-for-pixel at opacity 1 on frame 0
 * (zero blink or spinner), holds briefly while the workspace mounts underneath,
 * then smoothly fades out.
 */
export const SplashIntro: React.FC<SplashIntroProps> = ({ ready, onFinish }) => {
  const [fadingOut, setFadingOut] = useState(false);
  const startedFadeRef = useRef(false);
  const minHoldElapsedRef = useRef(false);

  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const containerOpacity = useRef(new Animated.Value(1)).current;
  const logoScale = useRef(new Animated.Value(1)).current;
  const wordmarkOpacity = useRef(new Animated.Value(0)).current;

  const triggerFadeOut = () => {
    if (startedFadeRef.current) return;
    startedFadeRef.current = true;
    setFadingOut(true);

    Animated.parallel([
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(logoScale, {
        toValue: 0.94,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      onFinishRef.current();
    });
  };

  useEffect(() => {
    let mounted = true;

    // Gentle subtle reveal of the wordmark under the already-centered logo
    Animated.timing(wordmarkOpacity, {
      toValue: 1,
      duration: 280,
      delay: 120,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    const holdTimer = setTimeout(() => {
      if (!mounted) return;
      minHoldElapsedRef.current = true;
      if (ready) {
        triggerFadeOut();
      }
    }, 750);

    return () => {
      mounted = false;
      clearTimeout(holdTimer);
    };
    // Run strictly once on mount so parent renders never reset the launch animation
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
      style={[
        styles.overlay,
        { opacity: containerOpacity },
      ]}
    >
      <Animated.View style={[styles.centerGroup, { transform: [{ scale: logoScale }] }]}>
        <Image
          source={require('../../assets/splash-icon.png')}
          style={styles.logoImage}
          resizeMode="contain"
        />
        <Animated.Text style={[styles.brandName, { opacity: wordmarkOpacity }]}>
          Nalampesu
        </Animated.Text>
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
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
  },
  centerGroup: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: {
    width: 112,
    height: 112,
  },
  brandName: {
    marginTop: 14,
    fontSize: 24,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -0.5,
  },
});
