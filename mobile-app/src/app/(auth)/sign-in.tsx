import { SignInView } from '@/features/auth/sign-in-view';
import { useSignInWithGoogle } from '@clerk/expo/google';
import { useEffect, useState } from 'react';

import { useSignInTransition } from '@/features/auth/sign-in-transition';
import {
  completeGoogleSignIn,
  googleSignInConfigurationMessage,
} from '@/navigation/google-sign-in';
import { useSessionTransport } from '@/application/authorized-client';

export default function SignInScreen() {
  const { begin, finish } = useSignInTransition();
  useEffect(() => finish, [finish]);
  const { startGoogleAuthenticationFlow } = useSignInWithGoogle();
  const { prepareSignIn } = useSessionTransport();
  const [phase, setPhase] = useState<'ready' | 'loading' | 'success' | 'cancelled' | 'failed'>('ready');
  const [failure, setFailure] = useState<string | null>(null);
  const configurationMessage = googleSignInConfigurationMessage({
    os: process.env.EXPO_OS,
    webClientId: process.env.EXPO_PUBLIC_CLERK_GOOGLE_WEB_CLIENT_ID,
    iosClientId: process.env.EXPO_PUBLIC_CLERK_GOOGLE_IOS_CLIENT_ID,
    androidClientId: process.env.EXPO_PUBLIC_CLERK_GOOGLE_ANDROID_CLIENT_ID,
  });

  async function signIn() {
    if (phase === 'loading' || phase === 'success') return;
    if (configurationMessage) {
      setFailure(configurationMessage);
      setPhase('failed');
      return;
    }
    begin();
    setPhase('loading');
    setFailure(null);
    const outcome = await completeGoogleSignIn(async () => {
      await prepareSignIn();
      const result = await startGoogleAuthenticationFlow();
      return {
        createdSessionId: result.createdSessionId,
        setActive: result.setActive
          ? async ({ session: sessionId }) => {
              await result.setActive?.({ session: sessionId });
            }
          : undefined,
      };
    });
    if (outcome === 'signed-in') {
      setPhase('success');
      finish();
      return;
    }
    finish();
    setPhase(outcome);
    if (outcome === 'failed') setFailure('Google sign-in failed. Try again.');
  }

  return <SignInView phase={phase} failure={failure} onSignIn={() => void signIn()} />;
}
