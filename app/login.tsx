import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Platform,
  Alert,
  TextInput,
  KeyboardAvoidingView,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as WebBrowser from 'expo-web-browser';
import { router } from 'expo-router';
import { supabase } from '../lib/supabase';
import { Radius, Typography, ColorPalette } from '../constants/theme';
import { useTheme } from '../hooks/useTheme';
import { LogoMark } from '../components/LogoMark';

WebBrowser.maybeCompleteAuthSession();

type Mode = 'signin' | 'signup' | 'check_email' | 'forgot';

function getRedirectUrl() {
  if (Platform.OS === 'web') {
    return typeof window !== 'undefined' ? (window as any).location.origin : '';
  }
  return 'metastock://auth/callback';
}

export default function LoginScreen() {
  const { colors } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);

  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = () => setError(null);

  // ── Google OAuth ──────────────────────────────────────────────
  const signInWithGoogle = async () => {
    setLoading(true);
    clearError();
    try {
      const redirectTo = getRedirectUrl();
      if (Platform.OS === 'web') {
        const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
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
      setError(e?.message ?? 'Google sign in failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // ── Email sign in ─────────────────────────────────────────────
  const handleEmailSignIn = async () => {
    if (!email.trim() || !password) { setError('Please enter your email and password.'); return; }
    setLoading(true);
    clearError();
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      // AuthGate handles redirect
    } catch (e: any) {
      setError(e?.message ?? 'Sign in failed. Check your email and password.');
    } finally {
      setLoading(false);
    }
  };

  // ── Email sign up ─────────────────────────────────────────────
  const handleEmailSignUp = async () => {
    if (!email.trim() || !password) { setError('Please enter your email and password.'); return; }
    if (password.length < 6) { setError('Password must be at least 6 characters.'); return; }
    setLoading(true);
    clearError();
    try {
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: getRedirectUrl() },
      });
      if (error) throw error;
      setMode('check_email');
    } catch (e: any) {
      setError(e?.message ?? 'Sign up failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // ── Forgot password ───────────────────────────────────────────
  const handleForgotPassword = async () => {
    if (!email.trim()) { setError('Enter your email address first.'); return; }
    setLoading(true);
    clearError();
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: getRedirectUrl(),
      });
      if (error) throw error;
      setMode('check_email');
    } catch (e: any) {
      setError(e?.message ?? 'Failed to send reset email.');
    } finally {
      setLoading(false);
    }
  };

  // ── Check email screen ────────────────────────────────────────
  if (mode === 'check_email') {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.container}>
          <View style={styles.hero}>
            <LogoMark size={72} />
          </View>
          <View style={styles.card}>
            <Text style={styles.checkIcon}>✉</Text>
            <Text style={styles.cardTitle}>Check your email</Text>
            <Text style={styles.cardSub}>
              We sent a link to{'\n'}<Text style={styles.emailHighlight}>{email}</Text>
            </Text>
            <TouchableOpacity style={styles.outlineBtn} onPress={() => setMode('signin')} activeOpacity={0.8}>
              <Text style={styles.outlineBtnText}>Back to sign in</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">

          <View style={styles.hero}>
            <LogoMark size={72} />
            <Text style={styles.logo}>metastock</Text>
            <Text style={styles.tagline}>AI-powered metadata for stock creators</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              {mode === 'forgot' ? 'Reset password' : mode === 'signup' ? 'Create account' : 'Sign in'}
            </Text>
            {mode === 'signin' && (
              <Text style={styles.cardSub}>Your metadata history syncs across devices</Text>
            )}

            {/* Error */}
            {error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {/* Google button — only on signin/signup */}
            {mode !== 'forgot' && (
              <>
                <TouchableOpacity
                  style={[styles.googleBtn, loading && styles.btnDisabled]}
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

                <View style={styles.divider}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>or</Text>
                  <View style={styles.dividerLine} />
                </View>
              </>
            )}

            {/* Email input */}
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={(t) => { setEmail(t); clearError(); }}
              placeholder="Email address"
              placeholderTextColor={colors.textTertiary}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />

            {/* Password input — not shown on forgot */}
            {mode !== 'forgot' && (
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={(t) => { setPassword(t); clearError(); }}
                placeholder="Password"
                placeholderTextColor={colors.textTertiary}
                secureTextEntry
              />
            )}

            {/* Primary action button */}
            <TouchableOpacity
              style={[styles.primaryBtn, loading && styles.btnDisabled]}
              onPress={mode === 'signup' ? handleEmailSignUp : mode === 'forgot' ? handleForgotPassword : handleEmailSignIn}
              activeOpacity={0.85}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.primaryBtnText}>
                  {mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Sign in'}
                </Text>
              )}
            </TouchableOpacity>

            {/* Forgot password link */}
            {mode === 'signin' && (
              <TouchableOpacity onPress={() => { setMode('forgot'); clearError(); }} activeOpacity={0.7} style={styles.forgotBtn}>
                <Text style={styles.forgotText}>Forgot password?</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Toggle signin/signup */}
          {mode !== 'forgot' ? (
            <TouchableOpacity onPress={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); clearError(); }} activeOpacity={0.7} style={styles.toggleBtn}>
              <Text style={styles.toggleText}>
                {mode === 'signin' ? "Don't have an account? " : 'Already have an account? '}
                <Text style={styles.toggleLink}>{mode === 'signin' ? 'Sign up' : 'Sign in'}</Text>
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity onPress={() => { setMode('signin'); clearError(); }} activeOpacity={0.7} style={styles.toggleBtn}>
              <Text style={styles.toggleText}>
                <Text style={styles.toggleLink}>‹ Back to sign in</Text>
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity onPress={() => router.replace('/(tabs)')} activeOpacity={0.7} style={styles.skipBtn}>
            <Text style={styles.skipText}>Skip for now</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => router.push('/privacy')} activeOpacity={0.7}>
            <Text style={styles.terms}>
              By signing in, you agree to our{' '}
              <Text style={styles.termsLink}>Privacy Policy</Text>
            </Text>
          </TouchableOpacity>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function createStyles(c: ColorPalette) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    container: { flexGrow: 1, paddingHorizontal: 28, paddingVertical: 40, justifyContent: 'center', gap: 16 },

    hero: { alignItems: 'center', gap: 8, marginBottom: 4 },
    logo: { fontSize: 30, fontFamily: Typography.bodyMedium, color: c.textPrimary, marginTop: 6, letterSpacing: -0.5 },
    tagline: { fontSize: 14, fontFamily: Typography.body, color: c.textTertiary, textAlign: 'center', lineHeight: 20 },

    card: { backgroundColor: c.surface, borderRadius: Radius.xl, borderWidth: 0.5, borderColor: c.border, padding: 24, gap: 12 },
    cardTitle: { fontSize: 18, fontFamily: Typography.bodyMedium, color: c.textPrimary, textAlign: 'center' },
    cardSub: { fontSize: 13, fontFamily: Typography.body, color: c.textTertiary, textAlign: 'center' },

    errorBox: { backgroundColor: c.redBg, borderRadius: Radius.md, borderWidth: 0.5, borderColor: c.redDim, padding: 10 },
    errorText: { fontSize: 13, fontFamily: Typography.body, color: c.red, textAlign: 'center' },

    googleBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: c.surfaceHigh, borderRadius: Radius.lg, borderWidth: 0.5, borderColor: c.border, paddingVertical: 14 },
    googleIcon: { fontSize: 17, fontFamily: Typography.bodyMedium, color: c.textPrimary },
    googleBtnText: { fontSize: 15, fontFamily: Typography.bodyMedium, color: c.textPrimary },

    divider: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    dividerLine: { flex: 1, height: 0.5, backgroundColor: c.border },
    dividerText: { fontSize: 12, fontFamily: Typography.body, color: c.textTertiary },

    input: { height: 48, borderRadius: Radius.lg, borderWidth: 0.5, borderColor: c.border, backgroundColor: c.surfaceHigh, paddingHorizontal: 14, fontSize: 15, fontFamily: Typography.body, color: c.textPrimary },

    primaryBtn: { backgroundColor: c.violet, borderRadius: Radius.lg, paddingVertical: 14, alignItems: 'center' },
    primaryBtnText: { fontSize: 15, fontFamily: Typography.bodyMedium, color: '#fff' },
    btnDisabled: { opacity: 0.6 },

    outlineBtn: { borderRadius: Radius.lg, borderWidth: 0.5, borderColor: c.border, paddingVertical: 14, alignItems: 'center' },
    outlineBtnText: { fontSize: 15, fontFamily: Typography.bodyMedium, color: c.textPrimary },

    forgotBtn: { alignItems: 'center', paddingVertical: 2 },
    forgotText: { fontSize: 12, fontFamily: Typography.body, color: c.textTertiary },

    checkIcon: { fontSize: 32, textAlign: 'center' },
    emailHighlight: { color: c.violet, fontFamily: Typography.bodyMedium },

    toggleBtn: { alignItems: 'center', paddingVertical: 4 },
    toggleText: { fontSize: 13, fontFamily: Typography.body, color: c.textSecondary, textAlign: 'center' },
    toggleLink: { color: c.violet, fontFamily: Typography.bodyMedium },

    skipBtn: { paddingVertical: 4, alignItems: 'center' },
    skipText: { fontSize: 13, fontFamily: Typography.body, color: c.textTertiary },
    terms: { fontSize: 11, fontFamily: Typography.body, color: c.textTertiary, textAlign: 'center' },
    termsLink: { color: c.violet },
  });
}
