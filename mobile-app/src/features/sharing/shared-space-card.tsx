import { avatarSize, controlSize, glassSurface, iconSize, radius, space as spacing, stroke, typeScale } from '@/constants/theme';
import { Pressable } from '@/components/pressable';
import { PersonAvatar } from '@/components/person-avatar';
import { ChevronRight, UserRoundCheck } from 'lucide-react-native';
import { Text, View } from 'react-native';

import type { AccessibleSpace } from '@/application/spaces/active-space';
import { SupportingText } from '@/components/screen';
import { useAppTheme } from '@/navigation/app-theme';

export function SharedSpaceCard({ space, ownMemberId, onManage }: {
  space: AccessibleSpace;
  ownMemberId?: string;
  onManage?: () => void;
}) {
  const { palette, fonts } = useAppTheme();
  const partners = space.members.filter((member) => member.id !== ownMemberId);
  const title = space.members.map((member) => member.name).join(' & ');
  const heading = <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.group }}>
    <View style={{ flex: 1, gap: spacing.rowGap }}>
      <Text style={{ color: palette.textPrimary, fontFamily: fonts.semibold, fontSize: typeScale.compactTitle }}>{title}</Text>
      <Text style={{ color: palette.textSecondary, fontFamily: fonts.regular, fontSize: typeScale.metadata }}>{`${space.members.length} members · ${space.status === 'archived' ? 'Archived · Read-only' : 'Shared Space'}`}</Text>
    </View>
    {onManage ? <ChevronRight accessible={false} size={iconSize.standard} color={palette.textSecondary} /> : null}
  </View>;

  return <View style={{ ...glassSurface(palette), backgroundColor: palette.sharedCard, borderColor: palette.sharedCardBorder, borderWidth: stroke.thin, borderRadius: radius.summaryCard, padding: spacing.section, gap: spacing.section }}>
    {onManage ? <Pressable accessibilityRole="button" accessibilityLabel={`Manage Shared Spaces: ${title}`} onPress={onManage} style={{ minHeight: controlSize.minimumTarget, justifyContent: 'center' }}>{heading}</Pressable> : heading}
    {partners.length ? <View style={{ height: stroke.thin, backgroundColor: palette.divider }} /> : null}
    {partners.map((member) => <View key={member.id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.group }}>
      <PersonAvatar name={member.name} photoUrl={member.photoUrl} size={avatarSize.member} />
      <View style={{ flex: 1, gap: spacing.rowGap }}>
        <Text style={{ color: palette.textPrimary, fontFamily: fonts.medium, fontSize: typeScale.body }}>{member.name}</Text>
        <Text style={{ color: palette.textSecondary, fontFamily: fonts.regular, fontSize: typeScale.supporting }}>Shared member</Text>
      </View>
      <UserRoundCheck accessible={false} size={iconSize.button} color={palette.statePositive} />
    </View>)}
    {space.status === 'archived' ? <SupportingText>This Shared Space and its history are read-only.</SupportingText> : null}
  </View>;
}
