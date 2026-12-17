import type { ReactNode } from 'react';
import type { AccessibleSpace } from '@/application/spaces/active-space';
import { radius, space, typeScale } from '@/constants/theme';
import { ListSkeleton } from '@/components/skeleton';
import { Image } from 'expo-image';
import { LogOut, Mail, UsersRound } from 'lucide-react-native';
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
        {!loaded ? <ListSkeleton label="Loading Profile" rows={0} /> : <View style={{ alignItems: 'center', gap: 10, paddingTop: 8, paddingBottom: 18 }}>
          {photoUrl ? (
            <Image
              source={{ uri: photoUrl }}
              cachePolicy="none"
              accessibilityLabel={`${name} photo`}
              style={{ width: 84, height: 84, borderRadius: 42, borderWidth: 3, borderColor: palette.sharedCardBorder }}
            />
          ) : (
            <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: 84, height: 84, borderRadius: 42, borderWidth: 3, borderColor: palette.sharedCardBorder, backgroundColor: palette.profileAvatar, alignItems: 'center', justifyContent: 'center' }}>
              <Text maxFontSizeMultiplier={1.5} style={{ color: palette.brandPrimary, fontFamily: fonts.medium, fontSize: 34 }}>{name.trim().slice(0, 1).toUpperCase()}</Text>
            </View>
          )}
          <Text style={{ color: palette.textPrimary, fontFamily: fonts.semibold, fontSize: typeScale.pageTitle, textAlign: 'center' }}>{name}</Text>
          {email ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <Mail accessible={false} size={15} color={palette.textSecondary} />
              <Text selectable style={{ flexShrink: 1, color: palette.textSecondary, fontFamily: fonts.regular, fontSize: typeScale.metadata, textAlign: 'center' }}>{email}</Text>
            </View>
          ) : null}
        </View>
        }
        <SecondaryButton label="Edit profile" onPress={onEdit} />
        <SecondaryButton label="Account settings" onPress={onSettings} />
        <View style={{ gap: space.cardGap }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><UsersRound accessible={false} size={18} color={palette.brandPrimary} /><Text accessibilityRole="header" style={{ color: palette.textPrimary, fontFamily: fonts.semibold, fontSize: typeScale.body }}>Shared Space</Text></View>
          {loading && !error ? <ListSkeleton label="Loading Shared Space" rows={2} /> : error && !sharedSpace ? <View><BodyText>{error}</BodyText><SecondaryButton label="Retry" onPress={onRefresh} /></View> : sharedSpace ? (
            <SharedSpaceCard space={sharedSpace} ownMemberId={ownMemberId} onManage={onSharing} />
          ) : (
            <View style={{ gap: space.cardGap }}>
              <SupportingText>You do not belong to an active Shared Space. Invite someone or join with an Invite Code.</SupportingText>
              <SecondaryButton label="Manage Shared Spaces" onPress={onSharing} />
            </View>
          )}
        </View>
        <Text accessibilityRole="header" style={{ color: palette.textPrimary, fontFamily: fonts.semibold, fontSize: typeScale.body }}>Appearance</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, padding: 4, borderRadius: radius.control, backgroundColor: palette.segmentedTrack }}>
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
          icon={<LogOut size={17} color={palette.textSecondary} />}
          onPress={onSignOut}
        />
      </StackGap>
    </Screen>
  );
}
