import { controlSize, iconSize, radius, space, typeScale } from '@/constants/theme';
import { Pressable } from '@/components/pressable';
import { FileUp, PenLine } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';

import { Popover } from '@/components/popover';
import { BodyText } from '@/components/screen';
import { useAppTheme } from '@/navigation/app-theme';

function AddChoice({ title, icon, onPress, order }: { title: string; icon: ReactNode; onPress: () => void; order: number }) {
  const { palette, fonts } = useAppTheme();
  return <Animated.View entering={FadeInUp.delay(60 + order * 40).duration(180).withInitialValues({ opacity: 0, transform: [{ translateY: 4 }] })}>
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={{ minHeight: controlSize.minimumTarget, flexDirection: 'row', alignItems: 'center', gap: space.fieldLabelGap, padding: space.inline, borderRadius: radius.badge }}>
      <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{icon}</View>
      <Text style={{ flex: 1, color: palette.textPrimary, fontFamily: fonts.medium, fontSize: typeScale.body }}>{title}</Text>
    </Pressable>
  </Animated.View>;
}

export function AddMenu({ writable, onDismiss, onExpense, onImport }: {
  writable: boolean; onDismiss(): void; onExpense(): void; onImport(): void;
}) {
  const { palette } = useAppTheme();
  return (
    <View style={{ flex: 1 }}>
      <Popover title="Add" presentation="inline" visible onDismiss={onDismiss} showHeader={false} width={240}>
        {writable ? <>
          <AddChoice title="Add expense" icon={<PenLine size={iconSize.standard} color={palette.brandPrimary} />} onPress={onExpense} order={0} />
          <AddChoice title="Import statement" icon={<FileUp size={iconSize.standard} color={palette.brandPrimary} />} onPress={onImport} order={1} />
        </> : <BodyText>This Space is read-only. Its existing Expenses and import history remain available.</BodyText>}
      </Popover>
    </View>
  );
}
