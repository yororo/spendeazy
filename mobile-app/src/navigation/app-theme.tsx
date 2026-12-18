import {
  Manrope_500Medium,
  Manrope_600SemiBold,
  useFonts,
} from '@expo-google-fonts/manrope';
import { createContext, use, type ReactNode } from 'react';

import { type fontFamily, type AppPalette } from '@/constants/theme';
import { type AppearancePreference, type ColorScheme } from '@/navigation/appearance';

type AppTheme = {
  ready: boolean;
  scheme: ColorScheme;
  palette: AppPalette;
  preference: AppearancePreference;
  setPreference: (preference: AppearancePreference) => Promise<boolean>;
  fonts: typeof fontFamily;
};

const AppThemeContext = createContext<AppTheme | null>(null);

export function useAppFonts() {
  return useFonts({ Manrope_500Medium, Manrope_600SemiBold });
}

export function AppThemeProvider({ theme, children }: { theme: AppTheme; children: ReactNode }) {
  return <AppThemeContext value={theme}>{children}</AppThemeContext>;
}

export function useAppTheme(): AppTheme {
  const theme = use(AppThemeContext);
  if (!theme) throw new Error('useAppTheme must be used within AppearanceGate');
  return theme;
}
