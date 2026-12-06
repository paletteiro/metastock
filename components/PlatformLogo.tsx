import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface PlatformMeta {
  letter: string;
  bg: string;
  fg: string;
}

const PLATFORM_META: Record<string, PlatformMeta> = {
  'Shutterstock':   { letter: 'S', bg: '#EE2D2D', fg: '#fff' },
  'Adobe Stock':    { letter: 'A', bg: '#FF0000', fg: '#fff' },
  'Getty Images':   { letter: 'G', bg: '#000000', fg: '#fff' },
  'Alamy':          { letter: 'A', bg: '#00A86B', fg: '#fff' },
  'Dreamstime':     { letter: 'D', bg: '#1B61B5', fg: '#fff' },
  'Pond5':          { letter: 'P', bg: '#1A1A1A', fg: '#fff' },
  'Depositphotos':  { letter: 'D', bg: '#0070FF', fg: '#fff' },
};

export function PlatformLogo({ platform, size = 20 }: { platform: string; size?: number }) {
  const meta = PLATFORM_META[platform];
  if (!meta) return null;

  return (
    <View style={[styles.logo, { width: size, height: size, borderRadius: size * 0.28, backgroundColor: meta.bg }]}>
      <Text style={[styles.letter, { fontSize: size * 0.58, color: meta.fg }]}>{meta.letter}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  logo: { alignItems: 'center', justifyContent: 'center' },
  letter: { fontFamily: 'DMSans_700Bold', lineHeight: undefined },
});
