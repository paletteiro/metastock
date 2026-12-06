import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Radius, Typography, ColorPalette } from '../constants/theme';
import { useTheme } from '../hooks/useTheme';
import { useSettingsStore } from '../store/settingsStore';

type Status = 'loading' | 'success' | 'error';

export default function PaymentSuccessScreen() {
  const { colors } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);
  const { session_id, product_id } = useLocalSearchParams<{
    session_id: string;
    product_id: string;
  }>();

  const { addCredits, setPlan, serverCreditsRef } = useSettingsStore();
  const [status, setStatus] = useState<Status>('loading');
  const [headline, setHeadline] = useState('');
  const [sub, setSub] = useState('');

  useEffect(() => {
    // This screen is only meaningful on web (Stripe redirect)
    if (Platform.OS !== 'web') {
      router.replace('/(tabs)');
      return;
    }

    if (!session_id) {
      setStatus('error');
      setHeadline('Invalid session');
      setSub('No session ID was provided. If you just paid, please contact support.');
      return;
    }

    async function fulfill() {
      try {
        const { fulfillCheckout } = await import('../lib/stripeWeb');
        const result = await fulfillCheckout(session_id as string);

        if (result.credits_added) {
          addCredits(result.credits_added);
          setHeadline(`+${result.credits_added} coins added`);
          setSub(`Your balance has been updated. Time to generate some metadata!`);
        } else if (result.plan === 'pro') {
          setPlan('pro');
          setHeadline('Welcome to Pro!');
          setSub('Unlimited generations with enhanced AI quality. Enjoy!');
        } else {
          setHeadline('Payment confirmed');
          setSub('Your account has been updated.');
        }
        setStatus('success');
      } catch (err: any) {
        setStatus('error');
        setHeadline('Could not verify payment');
        setSub(err.message ?? 'Something went wrong. Your payment may still have been processed — please refresh or contact support.');
      }
    }

    fulfill();
  }, [session_id]);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.container}>
        {status === 'loading' && (
          <>
            <ActivityIndicator size="large" color={colors.violet} style={styles.spinner} />
            <Text style={styles.title}>Verifying payment…</Text>
            <Text style={styles.sub}>Just a moment.</Text>
          </>
        )}

        {status === 'success' && (
          <>
            <View style={styles.iconWrap}>
              <Text style={styles.icon}>✦</Text>
            </View>
            <Text style={styles.title}>{headline}</Text>
            <Text style={styles.sub}>{sub}</Text>
            <TouchableOpacity
              style={styles.btn}
              onPress={() => router.replace('/(tabs)')}
              activeOpacity={0.85}
            >
              <Text style={styles.btnText}>Go to app</Text>
            </TouchableOpacity>
          </>
        )}

        {status === 'error' && (
          <>
            <View style={[styles.iconWrap, styles.iconWrapError]}>
              <Text style={[styles.icon, styles.iconError]}>✕</Text>
            </View>
            <Text style={styles.title}>{headline}</Text>
            <Text style={styles.sub}>{sub}</Text>
            <TouchableOpacity
              style={[styles.btn, styles.btnSecondary]}
              onPress={() => router.replace('/upgrade')}
              activeOpacity={0.85}
            >
              <Text style={[styles.btnText, styles.btnTextSecondary]}>Back to upgrade</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.supportLink}
              onPress={() => router.replace('/(tabs)')}
              activeOpacity={0.7}
            >
              <Text style={styles.supportLinkText}>Go to app anyway</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

function createStyles(c: ColorPalette) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    container: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 32,
      gap: 12,
    },
    spinner: { marginBottom: 8 },
    iconWrap: {
      width: 72,
      height: 72,
      borderRadius: Radius.full,
      backgroundColor: c.violetBg,
      borderWidth: 0.5,
      borderColor: c.violetDim,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 8,
    },
    iconWrapError: { backgroundColor: c.redBg, borderColor: c.redDim },
    icon: { fontSize: 28, color: c.violet },
    iconError: { color: c.red },
    title: {
      fontSize: 22,
      fontFamily: Typography.displayItalic,
      color: c.textPrimary,
      textAlign: 'center',
    },
    sub: {
      fontSize: 14,
      fontFamily: Typography.body,
      color: c.textSecondary,
      textAlign: 'center',
      lineHeight: 20,
      maxWidth: 320,
    },
    btn: {
      marginTop: 12,
      paddingHorizontal: 32,
      paddingVertical: 14,
      borderRadius: Radius.full,
      backgroundColor: c.violet,
      minWidth: 180,
      alignItems: 'center',
    },
    btnSecondary: { backgroundColor: c.surfaceHigh, borderWidth: 0.5, borderColor: c.border },
    btnText: { fontSize: 15, fontFamily: Typography.bodyMedium, color: '#fff' },
    btnTextSecondary: { color: c.textPrimary },
    supportLink: { marginTop: 4, paddingVertical: 8 },
    supportLinkText: { fontSize: 12, fontFamily: Typography.body, color: c.textTertiary },
  });
}
