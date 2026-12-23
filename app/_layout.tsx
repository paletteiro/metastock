import { useEffect, useState } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppSplash } from '../components/AppSplash';
import {
  useFonts,
  Fraunces_700Bold,
  Fraunces_700Bold_Italic,
} from '@expo-google-fonts/fraunces';
import {
  DMSans_400Regular,
  DMSans_500Medium,
} from '@expo-google-fonts/dm-sans';
import { SpaceMono_400Regular } from '@expo-google-fonts/space-mono';
import * as SplashScreen from 'expo-splash-screen';
import { useTheme } from '../hooks/useTheme';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/authStore';
import { useAppStore } from '../store/appStore';
import { useSettingsStore } from '../store/settingsStore';
import { initializePurchases } from '../lib/purchases';

SplashScreen.preventAutoHideAsync();
initializePurchases();

function AuthGate() {
  const { session, initialized, setSession } = useAuthStore();
  const loadResults = useAppStore((s) => s.loadResults);
  const hasSeenOnboarding = useSettingsStore((s) => s.hasSeenOnboarding);
  const loadSubscription = useSettingsStore((s) => s.loadSubscription);
  const segments = useSegments();
  const router = useRouter();

  // Listen to Supabase auth state changes
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) {
        loadResults();
        loadSubscription();
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) {
        loadResults();
        loadSubscription();
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Redirect based on auth state
  useEffect(() => {
    if (!initialized) return;

    const onLoginScreen = segments[0] === 'login';
    const onOnboardingScreen = segments[0] === 'onboarding';
    const onPaymentSuccess = segments[0] === 'payment-success';
    const onLandingScreen = segments[0] === 'landing';

    // Logged-in user on login screen → go to app
    if (session && onLoginScreen) {
      router.replace(hasSeenOnboarding ? '/(tabs)' : '/onboarding');
      return;
    }

    // Logged-in user already finished onboarding → skip it
    if (session && onOnboardingScreen && hasSeenOnboarding) {
      router.replace('/(tabs)');
      return;
    }

    // Logged-in user on landing → go to app
    if (session && onLandingScreen) {
      router.replace('/(tabs)');
      return;
    }

    // New user (no onboarding yet) → show landing page first
    if (!hasSeenOnboarding && !onOnboardingScreen && !onLoginScreen && !onPaymentSuccess && !onLandingScreen) {
      router.replace('/landing');
      return;
    }

    // No more forced redirect to /login — guests can browse the app freely
  }, [session, initialized, segments, hasSeenOnboarding]);

  return null;
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Fraunces_700Bold,
    Fraunces_700Bold_Italic,
    DMSans_400Regular,
    DMSans_500Medium,
    SpaceMono_400Regular,
  });

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync();
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <RootLayoutInner />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function RootLayoutInner() {
  const { colors, isDark } = useTheme();
  const [splashDone, setSplashDone] = useState(false);

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} backgroundColor={colors.bg} />

      {!splashDone ? (
        <AppSplash onDone={() => setSplashDone(true)} />
      ) : (
        <>
          <AuthGate />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.bg },
              animation: 'slide_from_right',
            }}
          >
            <Stack.Screen name="landing" />
            <Stack.Screen name="login" />
            <Stack.Screen name="onboarding" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen
              name="result/[id]"
              options={{ animation: 'slide_from_bottom', presentation: 'modal' }}
            />
            <Stack.Screen name="payment-success" />
            <Stack.Screen name="privacy" />
            <Stack.Screen name="tos" />
            <Stack.Screen name="upgrade" />
          </Stack>
        </>
      )}
    </>
  );
}
