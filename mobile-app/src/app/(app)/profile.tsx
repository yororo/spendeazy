import { useUser } from '@clerk/expo';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { SpaceStatus } from '@/components/space-status';
import { useSpaces } from '@/application/spaces/provider';
import { type AppearancePreference } from '@/navigation/appearance';
import { useAppTheme } from '@/navigation/app-theme';
import { useSessionTransport } from '@/application/authorized-client';
import { ProfileView } from '@/features/profile/profile-view';

export default function ProfileScreen() {
  const router = useRouter();
  const { signOut } = useSessionTransport();
  const { user, isLoaded } = useUser();
  const { setPreference } = useAppTheme();
  const { spaces, active, refresh, loading, error } = useSpaces();
  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));
  const sharedSpace = active?.kind === 'shared' ? active : spaces.find((space) => space.kind === 'shared' && space.status === 'active');
  const ownMemberId = spaces.find((space) => space.kind === 'personal')?.members[0]?.id;
  const [appearanceError, setAppearanceError] = useState<string | null>(null);
  const name = user?.fullName ?? user?.username ?? 'Signed-in User';
  const email = user?.primaryEmailAddress?.emailAddress;

  async function chooseAppearance(next: AppearancePreference) {
    const saved = await setPreference(next);
    setAppearanceError(saved ? null : 'This device could not remember Appearance.');
  }

  return <ProfileView
    name={name} photoUrl={user?.imageUrl} email={email} loaded={isLoaded}
    sharedSpace={sharedSpace} ownMemberId={ownMemberId} loading={loading} error={error}
    appearanceError={appearanceError} spaceStatus={<SpaceStatus />}
    onBack={router.back}
    onEdit={() => router.push('/edit-profile')}
    onSettings={() => router.push('/account-settings')}
    onSharing={() => router.push('/sharing')}
    onRefresh={() => { void refresh(); }}
    onAppearance={next => { void chooseAppearance(next); }}
    onSignOut={() => { void signOut().catch(() => setAppearanceError('Sign-out did not finish. Retry sign out.')); }}
  />;
}
