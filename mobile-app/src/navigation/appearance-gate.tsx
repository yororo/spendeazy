import * as SystemUI from 'expo-system-ui';
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, useColorScheme } from 'react-native';

import { fontFamily, paletteFor } from '@/constants/theme';
import { resolveColorScheme, type AppearancePreference } from '@/navigation/appearance';
import { AppThemeProvider, useAppFonts } from '@/navigation/app-theme';
import { readAppearancePreference, writeAppearancePreference } from '@/navigation/device-memory';

export function AppearanceGate({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<AppearancePreference>('system');
  const [preferenceReady, setPreferenceReady] = useState(false);
  const [fontsLoaded, fontError] = useAppFonts();
  const scheme = resolveColorScheme(preference, systemScheme);
  const [reduceTransparency, setReduceTransparency] = useState(Platform.OS === 'ios');
  const palette = paletteFor(scheme, reduceTransparency);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    let current = true;
    const listener = AccessibilityInfo.addEventListener('reduceTransparencyChanged', value => {
      current = false;
      setReduceTransparency(value);
    });
    void AccessibilityInfo.isReduceTransparencyEnabled().then(value => {
      if (current) setReduceTransparency(value);
    }).catch(() => { /* Keep surfaces opaque if the preference is unavailable. */ });
    return () => { current = false; listener.remove(); };
  }, []);

  useEffect(() => {
    let active = true;
    readAppearancePreference().then((stored) => {
      if (!active) return;
      setPreferenceState(stored);
      setPreferenceReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!preferenceReady) return;
    void SystemUI.setBackgroundColorAsync(palette.canvas);
  }, [palette.canvas, preferenceReady]);

  async function setPreference(next: AppearancePreference): Promise<boolean> {
    const saved = await writeAppearancePreference(next);
    if (saved) setPreferenceState(next);
    return saved;
  }

  const ready = preferenceReady && (fontsLoaded || fontError !== null);
  const theme = {
    ready,
    scheme,
    palette,
    preference,
    setPreference,
    fonts: fontFamily,
  };

  return <AppThemeProvider theme={theme}>{children}</AppThemeProvider>;
}
