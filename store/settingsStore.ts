import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface SettingsStore {
  selectedPlatforms: string[];
  availablePlatforms: string[];
  autoKeywords: boolean;
  releaseDetect: boolean;
  colorPalette: boolean;
  exportFormat: 'csv' | 'json' | 'xml';
  keywordCount: '25' | '40' | '49';
  csvPlatform: 'adobe' | 'shutterstock' | null;
  themeMode: 'system' | 'dark' | 'light';
  togglePlatform: (platform: string) => void;
  addAvailablePlatform: (platform: string) => void;
  setAutoKeywords: (val: boolean) => void;
  setReleaseDetect: (val: boolean) => void;
  setColorPalette: (val: boolean) => void;
  setExportFormat: (val: 'csv' | 'json' | 'xml') => void;
  setKeywordCount: (val: '25' | '40' | '49') => void;
  setCsvPlatform: (val: 'adobe' | 'shutterstock' | null) => void;
  setThemeMode: (val: 'system' | 'dark' | 'light') => void;
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      selectedPlatforms: ['Shutterstock', 'Adobe Stock', 'Getty Images'],
      availablePlatforms: ['Adobe Stock', 'Shutterstock', 'Depositphotos'],
      autoKeywords: true,
      releaseDetect: true,
      colorPalette: true,
      exportFormat: 'csv',
      keywordCount: '40',
      csvPlatform: null,
      themeMode: 'system',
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
    }),
    {
      name: 'metastock-settings',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
