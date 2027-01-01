import { iconSize, profileAvatarSize, radius, space, typeScale } from '@/constants/theme';
import { LoadError } from '@/components/inline-alert';
import type { ReactNode } from 'react';
import type { AccessibleSpace } from '@/application/spaces/active-space';
import { ListSkeleton } from '@/components/skeleton';
import { PersonAvatar } from '@/components/person-avatar';
import { Pencil, Settings, LogOut, Mail, UsersRound } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { CompactAction, SecondaryButton } from '@/components/buttons';
import { BodyText, Screen, StackGap, SupportingText } from '@/components/screen';
import { SharedSpaceCard } from '@/features/sharing/shared-space-card';
import { type AppearancePreference } from '@/navigation/appearance';
import { useAppTheme } from '@/navigation/app-theme';

const appearanceOptions: { value: AppearancePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export function ProfileView({
  name, photoUrl, email, loaded, sharedSpace, ownMemberId, loading, error, appearanceError,
  onBack, onEdit, onSettings, onSharing, onRefresh, onAppearance, onSignOut, spaceStatus,
}: {
  name: string; photoUrl?: string; email?: string; loaded: boolean;
  sharedSpace?: AccessibleSpace; ownMemberId?: string; loading: boolean; error: string | null;
  appearanceError: string | null; spaceStatus: ReactNode;
  onBack(): void; onEdit(): void; onSettings(): void; onSharing(): void; onRefresh(): void;
  onAppearance(value: AppearancePreference): void; onSignOut(): void;
}) {
  const { preference, palette, fonts } = useAppTheme();
  return (
    <Screen title="Profile" onBack={onBack} headerAccessory={spaceStatus}>
      <StackGap>
        {!loaded ? <ListSkeleton label="Loading Profile" rows={0} /> : <View style={{ alignItems: 'center', gap: space.contentGap, paddingVertical: space.sheetPaddingTop }}>
          <PersonAvatar name={name} photoUrl={photoUrl} size={profileAvatarSize} />
          <Text style={{ color: palette.textPrimary, fontFamily: fonts.semibold, fontSize: typeScale.pageTitle, textAlign: 'center' }}>{name}</Text>
          {email ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.compactInset }}>
              <Mail accessible={false} size={iconSize.inline} color={palette.textSecondary} />
              <Text selectable style={{ flexShrink: 1, color: palette.textSecondary, fontFamily: fonts.regular, fontSize: typeScale.metadata, textAlign: 'center' }}>{email}</Text>
            </View>
          ) : null}
        </View>
        }
        <SecondaryButton icon={Pencil} label="Edit profile" onPress={onEdit} />
        <SecondaryButton icon={Settings} label="Account settings" onPress={onSettings} />
        <View style={{ gap: space.cardGap }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.inline }}><UsersRound accessible={false} size={iconSize.button} color={palette.brandPrimary} /><Text accessibilityRole="header" style={{ color: palette.textPrimary, fontFamily: fonts.semibold, fontSize: typeScale.body }}>Shared Space</Text></View>
          {loading && !error ? <ListSkeleton label="Loading Shared Space" rows={2} /> : error && !sharedSpace ? <LoadError title="Shared Space unavailable" message={error} onRetry={onRefresh} /> : sharedSpace ? (
            <SharedSpaceCard space={sharedSpace} ownMemberId={ownMemberId} onManage={onSharing} />
          ) : (
            <View style={{ gap: space.cardGap }}>
              <SupportingText>Invite someone or join a Shared Space with an Invite Code.</SupportingText>
              <SecondaryButton label="Manage sharing" onPress={onSharing} />
            </View>
          )}
        </View>
        <Text accessibilityRole="header" style={{ color: palette.textPrimary, fontFamily: fonts.semibold, fontSize: typeScale.body }}>Appearance</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.rowGap, padding: space.rowGap, borderRadius: radius.control, backgroundColor: palette.segmentedTrack }}>
          {appearanceOptions.map((option) => (
            <View key={option.value} style={{ flexGrow: 1, flexBasis: 80 }}>
              <CompactAction
                variant="segmented"
                label={option.label}
                selected={preference === option.value}
                onPress={() => onAppearance(option.value)}
              />
            </View>
          ))}
        </View>
        {appearanceError ? <BodyText>{appearanceError}</BodyText> : null}
        <CompactAction
          label="Sign out"
          variant="quiet"
          icon={<LogOut size={iconSize.button} color={palette.textSecondary} />}
          onPress={onSignOut}
        />
      </StackGap>
    </Screen>
  );
}
