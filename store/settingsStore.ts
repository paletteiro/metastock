import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface SettingsStore {
  plan: 'free' | 'pro';
  credits: number;
  selectedPlatforms: string[];
  availablePlatforms: string[];
  autoKeywords: boolean;
  releaseDetect: boolean;
  colorPalette: boolean;
  exportFormat: 'csv' | 'json' | 'xml';
  keywordCount: '25' | '40' | '49';
  csvPlatform: 'adobe' | 'shutterstock' | null;
  themeMode: 'system' | 'dark' | 'light';
  hasSeenOnboarding: boolean;
  setPlan: (val: 'free' | 'pro') => void;
  addCredits: (amount: number) => void;
  spendCredits: (amount: number) => void;
  togglePlatform: (platform: string) => void;
  addAvailablePlatform: (platform: string) => void;
  setAutoKeywords: (val: boolean) => void;
  setReleaseDetect: (val: boolean) => void;
  setColorPalette: (val: boolean) => void;
  setExportFormat: (val: 'csv' | 'json' | 'xml') => void;
  setKeywordCount: (val: '25' | '40' | '49') => void;
  setCsvPlatform: (val: 'adobe' | 'shutterstock' | null) => void;
  setThemeMode: (val: 'system' | 'dark' | 'light') => void;
  setHasSeenOnboarding: (val: boolean) => void;
  /** Last server-side credits value we synced (tracks purchased credits baseline). */
  serverCreditsRef: number;
  /** Syncs plan + credits from Supabase (used on web after Stripe payment). */
  loadSubscription: () => Promise<void>;
  /** Resets account-specific state (plan, credits) — call on account deletion or sign-out to new account. */
  resetAccount: () => void;
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      plan: 'free',
      credits: 30,
      serverCreditsRef: 0,
      selectedPlatforms: ['Shutterstock', 'Adobe Stock', 'Getty Images'],
      availablePlatforms: ['Adobe Stock', 'Shutterstock', 'Depositphotos', 'Dreamstime'],
      autoKeywords: true,
      releaseDetect: true,
      colorPalette: true,
      exportFormat: 'csv',
      keywordCount: '40',
      csvPlatform: null,
      themeMode: 'system',
      hasSeenOnboarding: false,
      setPlan: (val) => set({ plan: val }),
      addCredits: (amount) => set((s) => ({ credits: s.credits + amount })),
      spendCredits: (amount) => set((s) => ({ credits: Math.max(0, s.credits - amount) })),
      resetAccount: () => set({ plan: 'free', credits: 30, serverCreditsRef: 0 }),
      togglePlatform: (platform) =>
        set((s) => ({
          selectedPlatforms: s.selectedPlatforms.includes(platform)
            ? s.selectedPlatforms.filter((p) => p !== platform)
            : [...s.selectedPlatforms, platform],
        })),
      addAvailablePlatform: (platform) =>
        set((s) => ({
          availablePlatforms: s.availablePlatforms.includes(platform)
            ? s.availablePlatforms
            : [...s.availablePlatforms, platform],
        })),
      setAutoKeywords: (val) => set({ autoKeywords: val }),
      setReleaseDetect: (val) => set({ releaseDetect: val }),
      setColorPalette: (val) => set({ colorPalette: val }),
      setExportFormat: (val) => set({ exportFormat: val }),
      setKeywordCount: (val: '25' | '40' | '49') => set({ keywordCount: val }),
      setCsvPlatform: (val) => set({ csvPlatform: val }),
      setThemeMode: (val) => set({ themeMode: val }),
      setHasSeenOnboarding: (val) => set({ hasSeenOnboarding: val }),
      loadSubscription: async () => {
        try {
          const { supabase } = await import('../lib/supabase');
          const { data, error } = await supabase
            .from('user_subscriptions')
            .select('plan, credits')
            .single();
          if (error || !data) return;
          set((s) => {
            const serverCredits = data.credits as number;
            const ref = s.serverCreditsRef ?? 0;
            // Only add credits from server for NEW purchases (delta above last-known server value).
            // This prevents loadSubscription from resetting locally-spent credits.
            const delta = Math.max(0, serverCredits - ref);
            return {
              plan: data.plan === 'pro' ? 'pro' : s.plan,
              credits: s.credits + delta,
              serverCreditsRef: Math.max(ref, serverCredits),
            };
          });
        } catch {
          // Silently ignore — local state stays
        }
      },
    }),
    {
      name: 'metastock-settings',
      storage: createJSONStorage(() => AsyncStorage),
      version: 5,
      migrate: (state: any, fromVersion: number) => {
        let s = state;
        // v1→v2: introduce credits system with 10 free coins
        if (fromVersion < 2) {
          s = { ...s, credits: 10 };
        }
        // v2→v3: introduce onboarding — existing users skip it
        if (fromVersion < 3) {
          s = { ...s, hasSeenOnboarding: true };
        }
        // v3→v4: unlock platforms that have CSV templates bundled in the app
        if (fromVersion < 4) {
          const bundled = ['Adobe Stock', 'Shutterstock', 'Depositphotos', 'Dreamstime'];
          const existing: string[] = s.availablePlatforms ?? [];
          const merged = [...new Set([...existing, ...bundled])];
          s = { ...s, availablePlatforms: merged };
        }
        // v4→v5: bump free coins from 10 to 30 for existing users who haven't spent any
        if (fromVersion < 5) {
          if ((s.credits ?? 0) <= 10 && s.plan !== 'pro') {
            s = { ...s, credits: 30 };
          }
        }
        return s;
      },
    }
  )
);
