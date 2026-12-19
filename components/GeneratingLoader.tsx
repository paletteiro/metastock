import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Animated, StyleSheet } from 'react-native';
import { Radius, Typography } from '../constants/theme';
import { useTheme } from '../hooks/useTheme';

const MESSAGES = [
  'Reading your image…',
  'Discovering the best keywords…',
  'Crafting a compelling title…',
  'Scoring commercial potential…',
  'Analysing composition & mood…',
  'Optimising for stock platforms…',
  'Detecting subjects & themes…',
  'Almost ready…',
];

interface Props {
  progress: number;   // 0–100
  fileCount?: number; // total files in batch
}

export function GeneratingLoader({ progress, fileCount = 1 }: Props) {
  const { colors } = useTheme();
  const [msgIdx, setMsgIdx] = useState(0);

  // Sparkle pulse
  const pulse = useRef(new Animated.Value(1)).current;
  // Message fade
  const msgOpacity = useRef(new Animated.Value(1)).current;
  // Shimmer slide on bar
  const shimmer = useRef(new Animated.Value(-1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.25, duration: 900, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.9, duration: 900, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  useEffect(() => {
    Animated.loop(
      Animated.timing(shimmer, { toValue: 1, duration: 1600, useNativeDriver: true })
    ).start();
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      Animated.timing(msgOpacity, { toValue: 0, duration: 250, useNativeDriver: true }).start(() => {
        setMsgIdx((i) => (i + 1) % MESSAGES.length);
        Animated.timing(msgOpacity, { toValue: 1, duration: 250, useNativeDriver: true }).start();
      });
    }, 2800);
    return () => clearInterval(id);
  }, []);

  const shimmerTranslate = shimmer.interpolate({
    inputRange: [-1, 1],
    outputRange: ['-100%' as any, '200%' as any],
  });

  const currentFile = fileCount > 1 ? Math.min(Math.ceil((progress / 100) * fileCount), fileCount) : null;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.violetDim }]}>
      {/* Sparkle */}
      <Animated.Text style={[styles.sparkle, { transform: [{ scale: pulse }], color: colors.violet }]}>
        ✦
      </Animated.Text>

      {/* Title */}
      <Text style={[styles.title, { color: colors.textPrimary }]}>
        {fileCount > 1 ? `Analysing ${fileCount} files` : 'Analysing with AI'}
      </Text>

      {/* Cycling message */}
      <Animated.Text style={[styles.message, { opacity: msgOpacity, color: colors.textTertiary }]}>
        {MESSAGES[msgIdx]}
      </Animated.Text>

      {/* Progress bar */}
      <View style={[styles.barBg, { backgroundColor: colors.surfaceHigh }]}>
        <View style={[styles.barFill, { width: `${Math.max(4, progress)}%` as any, backgroundColor: colors.violet }]}>
          {/* Shimmer overlay */}
          <Animated.View
            style={[styles.shimmer, { transform: [{ translateX: shimmerTranslate }] }]}
          />
        </View>
      </View>

      {/* Footer row */}
      <View style={styles.footer}>
        <Text style={[styles.pct, { color: colors.violet }]}>{progress}%</Text>
        {currentFile != null && (
          <Text style={[styles.fileCount, { color: colors.textTertiary }]}>
            file {currentFile} of {fileCount}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.xl ?? 20,
    borderWidth: 1,
    paddingVertical: 28,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 10,
  },
  sparkle: {
    fontSize: 36,
    fontFamily: Typography.display,
    lineHeight: 44,
  },
  title: {
    fontSize: 15,
    fontFamily: Typography.bodyMedium,
  },
  message: {
    fontSize: 12,
    fontFamily: Typography.body,
    textAlign: 'center',
    minHeight: 18,
    lineHeight: 18,
  },
  barBg: {
    width: '100%',
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: 4,
  },
  barFill: {
    height: '100%',
    borderRadius: 3,
    overflow: 'hidden',
  },
  shimmer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.25)',
    width: '50%',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: 2,
  },
  pct: {
    fontSize: 12,
    fontFamily: Typography.bodyMedium,
  },
  fileCount: {
    fontSize: 11,
    fontFamily: Typography.body,
  },
});
