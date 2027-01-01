import { contentColumn, space, typeScale } from '@/constants/theme';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SignInBackground } from '@/features/auth/sign-in-background';
import { SignInBrandScene } from '@/features/auth/sign-in-brand-scene';
import { useAppTheme } from '@/navigation/app-theme';

export function SignInView({ phase, failure, onSignIn }: {
  phase: 'ready' | 'loading' | 'success' | 'cancelled' | 'failed';
  failure: string | null;
  onSignIn(): void;
}) {
  const insets = useSafeAreaInsets();
  const { palette, fonts } = useAppTheme();
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: palette.canvas,
      }}>
      <SignInBackground />
      <ScrollView scrollEnabled={phase !== 'success'} contentInsetAdjustmentBehavior="never" automaticallyAdjustContentInsets={false} style={{ flex: 1 }} contentContainerStyle={{
        ...contentColumn,
        flexGrow: 1,
        paddingTop: insets.top + space.dialogInset,
        paddingBottom: insets.bottom + space.screenBottom,
        paddingHorizontal: space.screenHorizontal,
        justifyContent: 'center',
        gap: space.dialogGap * 2,
      }}>
        <SignInBrandScene onPress={onSignIn} busy={phase === 'loading'} signedIn={phase === 'success'} />
          {failure ? (
            <Text accessibilityLiveRegion="polite" selectable style={{ color: palette.stateNegative, fontFamily: fonts.regular, fontSize: typeScale.body, textAlign: 'center' }}>
              {failure}
            </Text>
          ) : null}
      </ScrollView>
    </View>
  );
}
