import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from '../lib/supabase';
import { Radius, Typography, ColorPalette } from '../constants/theme';
import { useTheme } from '../hooks/useTheme';
import { LogoMark } from '../components/LogoMark';

WebBrowser.maybeCompleteAuthSession();

function getRedirectUrl() {
  if (Platform.OS === 'web') {
    return typeof window !== 'undefined' ? (window as any).location.origin : '';
  }
  return 'metastock://auth/callback';
}

export default function LoginScreen() {
  const [loading, setLoading] = useState(false);
  const { colors } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);

  const signInWithGoogle = async () => {
    setLoading(true);
    try {
      const redirectTo = getRedirectUrl();

      if (Platform.OS === 'web') {
        const { error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo },
        });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo, skipBrowserRedirect: true },
        });
        if (error) throw error;
        if (data?.url) {
          const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
          if (result.type === 'success' && result.url) {
            const { error: sessionError } = await supabase.auth.exchangeCodeForSession(result.url);
            if (sessionError) throw sessionError;
          }
        }
      }
    } catch (e: any) {
      Alert.alert('Sign in failed', e?.message ?? 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>

        <View style={styles.hero}>
          <LogoMark size={72} />
          <Text style={styles.logo}>metastock</Text>
          <Text style={styles.tagline}>AI-powered metadata for stock creators</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Sign in to continue</Text>
          <Text style={styles.cardSub}>Your metadata history syncs across devices</Text>

          <TouchableOpacity
            style={[styles.googleBtn, loading && styles.googleBtnDisabled]}
            onPress={signInWithGoogle}
            activeOpacity={0.85}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={colors.textPrimary} size="small" />
            ) : (
              <>
                <Text style={styles.googleIcon}>G</Text>
                <Text style={styles.googleBtnText}>Continue with Google</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        <Text style={styles.terms}>By signing in, you agree to our Terms of Service</Text>
      </View>
    </SafeAreaView>
  );
}

function createStyles(c: ColorPalette) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    container: { flex: 1, paddingHorizontal: 28, justifyContent: 'center', gap: 20 },

    hero: { alignItems: 'center', gap: 8, marginBottom: 12 },
    logo: { fontSize: 30, fontFamily: Typography.bodyMedium, color: c.textPrimary, marginTop: 6, letterSpacing: -0.5 },
    tagline: { fontSize: 14, fontFamily: Typography.body, color: c.textTertiary, textAlign: 'center', lineHeight: 20 },

    card: {
      backgroundColor: c.surface,
      borderRadius: Radius.xl,
      borderWidth: 0.5,
      borderColor: c.border,
      padding: 24,
      gap: 16,
    },
    cardTitle: { fontSize: 18, fontFamily: Typography.bodyMedium, color: c.textPrimary, textAlign: 'center' },
    cardSub: { fontSize: 13, fontFamily: Typography.body, color: c.textTertiary, textAlign: 'center' },

    googleBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      backgroundColor: c.surfaceHigh,
      borderRadius: Radius.lg,
      borderWidth: 0.5,
      borderColor: c.border,
      paddingVertical: 14,
      marginTop: 4,
    },
    googleBtnDisabled: { opacity: 0.6 },
    googleIcon: { fontSize: 17, fontFamily: Typography.bodyMedium, color: c.textPrimary },
    googleBtnText: { fontSize: 15, fontFamily: Typography.bodyMedium, color: c.textPrimary },

    terms: { fontSize: 11, fontFamily: Typography.body, color: c.textTertiary, textAlign: 'center' },
  });
}
