import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Radius, Typography, ColorPalette } from '../constants/theme';
import { useTheme } from '../hooks/useTheme';
import { useSettingsStore } from '../store/settingsStore';

const SLIDES = [
  {
    icon: '✦',
    iconColor: 'violet' as const,
    title: 'AI metadata\nin seconds',
    body: 'Upload a photo, video, or vector. The AI writes titles, descriptions, and keywords — optimized for Shutterstock, Adobe Stock, and Getty.',
  },
  {
    icon: '⊞',
    iconColor: 'green' as const,
    title: 'Single or batch,\nyour choice',
    body: 'Generate one file at a time, or drop an entire ZIP. All metadata is formatted to each platform\'s exact requirements.',
  },
  {
    icon: '◈',
    iconColor: 'amber' as const,
    title: '10 free coins\nto get you started',
    body: 'Each generation costs 1 coin. Start free, buy more anytime, or upgrade to Pro for unlimited generations with enhanced AI quality.',
  },
];

export default function OnboardingScreen() {
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const styles = React.useMemo(() => createStyles(colors, width), [colors, width]);
  const { setHasSeenOnboarding } = useSettingsStore();
  const flatListRef = useRef<FlatList>(null);
  const [current, setCurrent] = useState(0);

  const finish = () => {
    setHasSeenOnboarding(true);
    router.replace('/(tabs)');
  };

  const next = () => {
    if (current < SLIDES.length - 1) {
      flatListRef.current?.scrollToIndex({ index: current + 1, animated: true });
      setCurrent(current + 1);
    } else {
      finish();
    }
  };

  const iconColor = (kind: 'violet' | 'green' | 'amber') =>
    kind === 'violet' ? colors.violetLight
    : kind === 'green' ? colors.green
    : colors.amber;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* Skip */}
      <TouchableOpacity style={styles.skipBtn} onPress={finish} activeOpacity={0.7}>
        <Text style={styles.skipText}>Skip</Text>
      </TouchableOpacity>

      {/* Slides */}
      <FlatList
        ref={flatListRef}
        data={SLIDES}
        keyExtractor={(_, i) => String(i)}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEnabled={false}
        renderItem={({ item }) => (
          <View style={styles.slide}>
            <View style={[styles.iconRing, { borderColor: iconColor(item.iconColor) + '33' }]}>
              <Text style={[styles.icon, { color: iconColor(item.iconColor) }]}>{item.icon}</Text>
            </View>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.body}>{item.body}</Text>
          </View>
        )}
        onMomentumScrollEnd={(e) => {
          const idx = Math.round(e.nativeEvent.contentOffset.x / width);
          setCurrent(idx);
        }}
      />

      {/* Dots + button */}
      <View style={styles.footer}>
        <View style={styles.dots}>
          {SLIDES.map((_, i) => (
            <View
              key={i}
              style={[styles.dot, i === current && styles.dotActive]}
            />
          ))}
        </View>

        <TouchableOpacity style={styles.nextBtn} onPress={next} activeOpacity={0.85}>
          <Text style={styles.nextBtnText}>
            {current === SLIDES.length - 1 ? 'Get started' : 'Next'}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

function createStyles(c: ColorPalette, width: number) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },

    skipBtn: { alignSelf: 'flex-end', paddingHorizontal: 24, paddingVertical: 12 },
    skipText: { fontSize: 14, fontFamily: Typography.body, color: c.textTertiary },

    slide: {
      width,
      flex: 1,
      paddingHorizontal: 36,
      justifyContent: 'center',
      alignItems: 'center',
      gap: 20,
    },

    iconRing: {
      width: 96,
      height: 96,
      borderRadius: Radius.full,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 8,
    },
    icon: { fontSize: 36 },

    title: {
      fontSize: 34,
      fontFamily: Typography.displayItalic,
      color: c.textPrimary,
      textAlign: 'center',
      lineHeight: 40,
    },
    body: {
      fontSize: 15,
      fontFamily: Typography.body,
      color: c.textSecondary,
      textAlign: 'center',
      lineHeight: 23,
    },

    footer: {
      paddingHorizontal: 24,
      paddingBottom: 16,
      gap: 20,
      alignItems: 'center',
    },

    dots: { flexDirection: 'row', gap: 6 },
    dot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: c.border,
    },
    dotActive: {
      width: 20,
      backgroundColor: c.violet,
    },

    nextBtn: {
      width: '100%',
      paddingVertical: 16,
      borderRadius: Radius.lg,
      backgroundColor: c.violet,
      alignItems: 'center',
    },
    nextBtnText: {
      fontSize: 15,
      fontFamily: Typography.bodyMedium,
      color: '#fff',
    },
  });
}
