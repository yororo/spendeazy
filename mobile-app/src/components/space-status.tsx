import { avatarSize, controlSize, iconSize, radius, space as spacing, stroke, typeScale } from '@/constants/theme';
import { Pressable } from '@/components/pressable';
import { ChevronDown, ChevronRight, ChevronUp, CircleCheck, UserRound } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useRef, useState, useSyncExternalStore, type ElementRef } from 'react';
import { session } from '@/application/session-runtime';
import { Text, View } from 'react-native';

import { SecondaryButton } from '@/components/buttons';
import { ChoiceSheet } from '@/components/choice-sheet';
import { Popover } from '@/components/popover';
import { PersonAvatar } from '@/components/person-avatar';
import { BodyText, StackGap, SupportingText } from '@/components/screen';
import { SkeletonBlock, SkeletonRegion } from '@/components/skeleton';
import { spaceIdentityLabel, type AccessibleSpace } from '@/application/spaces/active-space';
import { useSpaces } from '@/application/spaces/provider';
import { useAppTheme } from '@/navigation/app-theme';

function SpaceAvatars({ space, compact = false }: { space: AccessibleSpace; compact?: boolean }) {
  const { palette } = useAppTheme();
  const size = compact ? avatarSize.compact : avatarSize.standard;
  const members = space.members.slice(0, space.kind === 'personal' ? 1 : 2);
  return <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: compact ? size + (members.length - 1) * 18 : controlSize.minimumTarget, height: size }}>
    {members.map((member, index) => <View key={member.id} style={{ position: 'absolute', left: index * (compact ? 18 : 16), width: size, height: size, borderRadius: size / 2, backgroundColor: palette.avatar, borderWidth: stroke.emphasis, borderColor: palette.spaceOption, alignItems: 'center', justifyContent: 'center' }}>
      <PersonAvatar name={member.name} photoUrl={member.photoUrl} size={size - 4} />
    </View>)}
  </View>;
}

export function SpaceStatus({ readOnly = false, spaceId, profile }: {
  readOnly?: boolean;
  spaceId?: string;
  profile?: { name: string; photoUrl: string | null };
} = {}) {
  const router = useRouter();
  const { spaces, active, loading, error, memoryError, refresh, selectSpace, hasUnsavedWork, hasImportWork, discardUnsavedWork } = useSpaces();
  const { palette, fonts } = useAppTheme();
  const [open, setOpen] = useState(false);
  const switchTrigger = useRef<ElementRef<typeof View>>(null);
  const [pendingSpaceId, setPendingSpaceId] = useState<string | null>(null);
  const recovering = useSyncExternalStore(session.confirmation.subscribe, session.confirmation.hasReceipt, () => false);
  const destination = readOnly && spaceId ? spaces.find(space => space.id === spaceId) : active;

  if (loading && !active) {
    return (
      <SkeletonRegion label="Loading Spaces">
        <SkeletonBlock width={readOnly ? 50 : 70} height={44} />
      </SkeletonRegion>
    );
  }
  if (readOnly && spaceId && !destination) return <SupportingText>Original Space unavailable</SupportingText>;
  if (error || !active) return <StackGap><BodyText>{error ?? 'Personal Space is unavailable.'}</BodyText><SecondaryButton label="Retry" onPress={() => void refresh()} /></StackGap>;
  const badgeSpace = destination ?? active;
  const expanded = !recovering && open && pendingSpaceId === null;
  const Chevron = expanded ? ChevronUp : ChevronDown;

  const badge = <View pointerEvents="none" style={{ minHeight: controlSize.segment, paddingHorizontal: spacing.contentGap, paddingVertical: spacing.fieldLabelGap, borderRadius: radius.summaryCard, borderWidth: stroke.thin, borderColor: palette.selectedSpaceBorder, backgroundColor: palette.selectedSpace, flexDirection: 'row', alignItems: 'center', gap: spacing.fieldLabelGap }}>
    {profile ? (
      <>
        <PersonAvatar {...profile} />
        <Text style={{ flexShrink: 1, color: palette.textPrimary, fontFamily: fonts.semibold, fontSize: typeScale.supporting }}>
          {badgeSpace.kind === 'personal' ? 'Personal' : 'Shared'}
        </Text>
      </>
    ) : <SpaceAvatars space={badgeSpace} compact />}
    {readOnly ? null : <Chevron color={palette.textSecondary} size={iconSize.small} />}
  </View>;

  if (readOnly) return <View accessible accessibilityLabel={`Destination Space: ${spaceIdentityLabel(badgeSpace)}`} style={{ alignSelf: 'flex-start', flexShrink: 1 }}>{badge}</View>;

  return (
    <View style={{ flexShrink: 1, gap: spacing.fieldLabelGap, alignItems: 'flex-end' }}>
      <Pressable ref={switchTrigger} accessibilityRole="button" accessibilityLabel={`Active Space: ${spaceIdentityLabel(active)}.${recovering ? ' Fixed until import acknowledgment. Check import status' : profile ? ' View profile or switch Space' : ' Switch Space'}`} accessibilityState={{ expanded }} onPress={() => recovering ? router.push('/import-statement') : setOpen(true)} style={{ minHeight: controlSize.minimumTarget, maxWidth: '100%', alignSelf: 'flex-end', justifyContent: 'center' }}>
        {badge}
      </Pressable>
      {active.status === 'archived' ? <SupportingText>Archived · Read-only</SupportingText> : null}
      {memoryError ? <SupportingText>{memoryError}</SupportingText> : null}
      <Popover title={profile ? 'Profile and Spaces' : 'Spaces'} visible={expanded} onDismiss={() => setOpen(false)} anchorRef={switchTrigger} restoreFocusOnDismiss={pendingSpaceId === null} showHeader={false}>
        {profile ? (
          <>
            <Pressable accessibilityRole="button" accessibilityLabel="View profile" onPress={() => {
              setOpen(false);
              router.push('/profile');
            }} style={{ minHeight: controlSize.minimumTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.contentGap, paddingHorizontal: spacing.contentGap, borderBottomWidth: stroke.thin, borderBottomColor: palette.divider }}>
              <UserRound accessible={false} color={palette.textPrimary} size={iconSize.standard} />
              <Text style={{ flex: 1, color: palette.textPrimary, fontFamily: fonts.semibold, fontSize: typeScale.body }}>View profile</Text>
              <ChevronRight accessible={false} color={palette.textSecondary} size={iconSize.standard} />
            </Pressable>
            <Text accessibilityRole="header" style={{ color: palette.textSecondary, fontFamily: fonts.medium, fontSize: typeScale.supporting, marginHorizontal: spacing.contentGap, marginTop: spacing.contentGap }}>Switch Space</Text>
          </>
        ) : null}
        {spaces.map((space) => {
          const selected = space.id === active.id;
          return <Pressable key={space.id} accessibilityRole="button" accessibilityLabel={spaceIdentityLabel(space)} accessibilityState={{ selected }} onPress={() => {
            if (selected) setOpen(false);
            else if (hasUnsavedWork) setPendingSpaceId(space.id);
            else { void selectSpace(space); setOpen(false); }
          }} style={{ minHeight: controlSize.minimumTarget, paddingVertical: spacing.inline, paddingHorizontal: spacing.inline, borderRadius: radius.innerControl, backgroundColor: selected ? palette.selectedSpace : 'transparent', flexDirection: 'row', alignItems: 'center', gap: spacing.contentGap }}>
            <SpaceAvatars space={space} />
            <View style={{ flex: 1, gap: spacing.rowGap }}>
              <Text style={{ color: palette.textPrimary, fontFamily: fonts.medium, fontSize: typeScale.button }}>{space.kind === 'personal' ? 'Personal' : space.members.map((member) => member.name).join(' & ')}</Text>
              {space.status === 'archived' ? <Text style={{ color: palette.textSecondary, fontFamily: fonts.regular, fontSize: typeScale.metadata }}>Archived · Read-only</Text> : null}
            </View>
            <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{selected ? <CircleCheck color={palette.brandPrimary} size={iconSize.standard} /> : null}</View>
          </Pressable>;
        })}
      </Popover>
      <ChoiceSheet title={hasImportWork ? 'Statement Import in progress' : 'Unsaved Expense'} visible={pendingSpaceId !== null} onDismiss={() => setPendingSpaceId(null)}>
        <BodyText>{hasImportWork ? 'This Statement Import belongs to the current Space. Discard unsaved work before switching, then select the file again in the destination Space.' : 'Save this Expense first, or discard it before switching Spaces. Its Category selection clears when you switch.'}</BodyText>
        <SecondaryButton label="Keep editing" onPress={() => setPendingSpaceId(null)} />
        <SecondaryButton label="Discard" onPress={() => {
          const nextSpaceId = pendingSpaceId;
          setPendingSpaceId(null);
          setOpen(false);
          discardUnsavedWork();
          if (nextSpaceId) {
            const nextSpace = spaces.find((space) => space.id === nextSpaceId);
            if (nextSpace) void selectSpace(nextSpace);
          }
        }} />
      </ChoiceSheet>
    </View>
  );
}
