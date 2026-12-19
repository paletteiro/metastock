import { useColorScheme } from 'react-native';
import { DarkColors, LightColors, ColorPalette } from '../constants/theme';
import { useSettingsStore } from '../store/settingsStore';

export function useTheme(): { colors: ColorPalette; isDark: boolean } {
  const themeMode = useSettingsStore((s) => s.themeMode);
  const systemScheme = useColorScheme();

  const isDark =
    themeMode === 'dark' ? true :
    themeMode === 'light' ? false :
    systemScheme === 'dark';

  return { colors: isDark ? DarkColors : LightColors, isDark };
}
