import { useRouter } from 'expo-router';
import { UserRound } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { SpaceStatus } from '@/components/space-status';
import { controlSize } from '@/constants/theme';
import { useAppTheme } from '@/navigation/app-theme';

export function ReviewHeader({ compact = false }: { compact?: boolean }) {
  const router = useRouter();

  return (
    <ReviewHeaderView
      spaceSwitcher={<SpaceStatus showLabel={!compact} />}
      onOpenProfile={() => router.push('/profile')}
    />
  );
}

export function ReviewHeaderView({ spaceSwitcher, onOpenProfile }: {
  spaceSwitcher: ReactNode;
  onOpenProfile: () => void;
}) {
  const { palette } = useAppTheme();

  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
      {spaceSwitcher}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Profile"
        onPress={onOpenProfile}
        style={{
          width: controlSize.minimumTarget,
          height: controlSize.minimumTarget,
          borderRadius: controlSize.minimumTarget / 2,
          borderWidth: 1,
          borderColor: palette.fieldBorder,
          backgroundColor: palette.surfaceModal,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <UserRound accessible={false} color={palette.textPrimary} size={22} />
      </Pressable>
    </View>
  );
}
