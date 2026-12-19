import React from 'react';
import { View, Text } from 'react-native';
import { Typography } from '../constants/theme';
import { useTheme } from '../hooks/useTheme';

// Brand colours extracted from the official metastock logo
const BRAND_PURPLE = '#5B52D8';
const BRAND_TEAL   = '#2ECFB0';

// ── App icon mark ─────────────────────────────────────────────
// Recreated as RN primitives — no background bleed, any size/theme.
//   • Purple rounded square
//   • White lowercase "m"
//   • Teal ✦ sparkle in the top-right corner
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.265,
        backgroundColor: BRAND_PURPLE,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {/* Teal sparkle — top-right corner */}
      <Text
        style={{
          position: 'absolute',
          top: size * 0.09,
          right: size * 0.1,
          fontSize: size * 0.21,
          color: BRAND_TEAL,
          lineHeight: size * 0.24,
          includeFontPadding: false,
        }}
      >
        ✦
      </Text>

      {/* Lowercase m */}
      <Text
        style={{
          fontSize: size * 0.57,
          fontFamily: Typography.bodyMedium,
          color: '#ffffff',
          includeFontPadding: false,
          marginTop: size * 0.02,
        }}
      >
        m
      </Text>
    </View>
  );
}

// ── Horizontal lockup: mark + wordmark ───────────────────────
export function LogoLockup({ size = 30 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.3 }}>
      <LogoMark size={size} />
      <Text
        style={{
          fontSize: size * 0.56,
          fontFamily: Typography.bodyMedium,
          color: colors.textPrimary,
          includeFontPadding: false,
          letterSpacing: -0.3,
        }}
      >
        metastock
      </Text>
    </View>
  );
}
