import * as Linking from 'expo-linking';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { Screen, SupportingText } from '@/components/screen';
import { fontFamily, paletteFor } from '@/constants/theme';
import { AppThemeProvider, useAppFonts } from '@/navigation/app-theme';

import { FixtureReport } from './fixture-report';
import { fixtureMarker, parseFixtureRequest, type FixtureRequest } from './request';

export default function FixtureRoot() {
  if (!__DEV__ || process.env.EXPO_PUBLIC_UI_FIXTURES !== '1') return null;
  return <FixtureSession />;
}

function FixtureSession() {
  const [request, setRequest] = useState<FixtureRequest | null>(null);
  const [fontsLoaded, fontError] = useAppFonts();
  const { width, height, fontScale } = useWindowDimensions();
  const scheme = request?.theme ?? 'light';
  const ready = fontsLoaded;
  const theme = {
    ready,
    scheme,
    palette: paletteFor(scheme),
    preference: scheme,
    setPreference: async () => false,
    fonts: fontFamily,
  };

  useEffect(() => {
    let active = true;
    let receivedRequest = false;
    function receive(url: string | null) {
      const next = parseFixtureRequest(url);
      if (!active || !next) return;
      receivedRequest = true;
      setRequest(current => current?.requestId === next.requestId ? current : next);
    }

    const subscription = Linking.addEventListener('url', ({ url }) => receive(url));
    void Linking.getInitialURL().then(url => {
      if (!receivedRequest) receive(url);
    }).catch(() => {});
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (ready || fontError) SplashScreen.hide();
  }, [ready, fontError]);

  return <AppThemeProvider theme={theme}>
    <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
    {request && ready
      ? <ReadyFrame key={[request.requestId, width, height, fontScale].join(':')} request={request} />
      : <Screen title="UI fixtures">
        <SupportingText>{fontError ? 'Could not load app fonts.' : 'Waiting for a fixture request.'}</SupportingText>
      </Screen>}
  </AppThemeProvider>;
}

function ReadyFrame({ request }: { request: FixtureRequest }) {
  const [laidOut, setLaidOut] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!laidOut) return;
    let nextFrame: number;
    const frame = requestAnimationFrame(() => {
      nextFrame = requestAnimationFrame(() => setReady(true));
    });
    return () => {
      cancelAnimationFrame(frame);
      if (nextFrame !== undefined) cancelAnimationFrame(nextFrame);
    };
  }, [laidOut]);

  const label = fixtureMarker(request);
  return <View style={styles.frame} onLayout={() => setLaidOut(true)}>
    <FixtureReport scenario={request.scenario} />
    {ready && <View
      accessible
      accessibilityLabel={label}
      accessibilityRole="text"
      collapsable={false}
      importantForAccessibility="yes"
      pointerEvents="none"
      style={styles.marker}
      testID={label}
    />}
  </View>;
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  // A pixel-sized, transparent native node exposes readiness without changing the captured screen.
  marker: { position: 'absolute', top: '50%', left: 0, width: 1, height: 1 },
});
