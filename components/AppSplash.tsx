import React, { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import { Typography } from '../constants/theme';
import { useTheme } from '../hooks/useTheme';
import { LogoMark } from './LogoMark';

const DOT_DIM    = '#C4C0E8';
const DOT_ACTIVE = '#5B52D8';

interface AppSplashProps {
  onDone: () => void;
}

export function AppSplash({ onDone }: AppSplashProps) {
  const { colors } = useTheme();
  const logoOpacity   = useRef(new Animated.Value(0)).current;
  const logoScale     = useRef(new Animated.Value(0.72)).current;
  const tagOpacity    = useRef(new Animated.Value(0)).current;
  const screenOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.sequence([
      // ① Logo pops in
      Animated.parallel([
        Animated.timing(logoOpacity, { toValue: 1, duration: 420, useNativeDriver: true }),
        Animated.spring(logoScale, { toValue: 1, friction: 6, tension: 85, useNativeDriver: true }),
      ]),
      // ② Tagline fades in
      Animated.timing(tagOpacity, { toValue: 1, duration: 260, useNativeDriver: true }),
      // ③ Hold
      Animated.delay(700),
      // ④ Screen fades out
      Animated.timing(screenOpacity, { toValue: 0, duration: 320, useNativeDriver: true }),
    ]).start(() => onDone());
  }, []);

  return (
    <Animated.View
      style={{
        flex: 1,
        backgroundColor: colors.bg,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: screenOpacity,
      }}
    >
      {/* Logo mark */}
      <Animated.View
        style={{
          opacity: logoOpacity,
          transform: [{ scale: logoScale }],
          marginBottom: 20,
        }}
      >
        <LogoMark size={88} />
      </Animated.View>

      {/* Wordmark */}
      <Animated.Text
        style={{
          opacity: tagOpacity,
          fontSize: 28,
          fontFamily: Typography.bodyMedium,
          color: colors.textPrimary,
          letterSpacing: -0.5,
        }}
      >
        metastock
      </Animated.Text>

      {/* Tagline */}
      <Animated.Text
        style={{
          opacity: tagOpacity,
          fontSize: 13,
          fontFamily: Typography.body,
          color: colors.textTertiary,
          marginTop: 8,
          letterSpacing: 0.2,
        }}
      >
        AI metadata for microstock
      </Animated.Text>

      {/* Staggered bouncing dots */}
      <View style={{ position: 'absolute', bottom: 52, flexDirection: 'row', gap: 7 }}>
        {[0, 1, 2].map((i) => (
          <BounceDot key={i} delay={i * 160} />
        ))}
      </View>
    </Animated.View>
  );
}

// ── Animated bounce dot ───────────────────────────────────────
function BounceDot({ delay }: { delay: number }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(anim, { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0, duration: 300, useNativeDriver: true }),
        Animated.delay(500 - delay),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  const translateY  = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -7] });
  const bg          = anim.interpolate({ inputRange: [0, 1], outputRange: [DOT_DIM, DOT_ACTIVE] });

  return (
    <Animated.View
      style={{
        width: 7,
        height: 7,
        borderRadius: 3.5,
        backgroundColor: bg as any,
        transform: [{ translateY }],
      }}
    />
  );
}
