import { PersonAvatar } from '@/components/person-avatar';
import { Camera } from 'lucide-react-native';
import { Text, View } from 'react-native';
import { PrimaryButton, SecondaryButton } from '@/components/buttons';
import { Screen, StackGap, SupportingText } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { profileAvatarSize, space, typeScale } from '@/constants/theme';
import { useAppTheme } from '@/navigation/app-theme';
import type { ProfileEditorState, ProfileNames } from './profile-workflow';

export function ProfileEditorView({
  state,
  photoUrl,
  email,
  onChange,
  onChoosePhoto,
  onSave,
  onBack,
}: {
  state: ProfileEditorState;
  photoUrl: string | null;
  email: string;
  onChange: (names: Partial<ProfileNames>) => void;
  onChoosePhoto: () => void;
  onSave: () => void;
  onBack: () => void;
}) {
  const { palette, fonts } = useAppTheme();
  const busy = state.phase === 'saving' || state.phase === 'choosing';
  const editable = !busy && state.phase !== 'sync-needed';
  return (
    <Screen title="Edit profile" onBack={onBack} backDisabled={busy}>
      <StackGap>
        <View style={{ alignItems: 'center', gap: space.cardGap }}>
          <PersonAvatar name={[state.firstName, state.lastName].join(' ').trim() || email} photoUrl={photoUrl} size={profileAvatarSize} />
          <SecondaryButton icon={Camera}
            label={
              state.phase === 'choosing' ? 'Choosing photo…' : 'Choose photo'
            }
            disabled={!editable}
            onPress={onChoosePhoto}
          />
        </View>
        <TextField
          label="First name"
          value={state.firstName}
          onChangeText={(firstName) => onChange({ firstName })}
          autoCapitalize="words"
          editable={editable}
        />
        <TextField
          label="Last name (optional)"
          value={state.lastName}
          onChangeText={(lastName) => onChange({ lastName })}
          autoCapitalize="words"
          editable={editable}
        />
        <SupportingText>
          {email
            ? `Email · ${email}`
            : 'Email is managed by your sign-in provider.'}
        </SupportingText>
        {state.error ? (
          <Text
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            style={{
              color: palette.stateNegative,
              fontFamily: fonts.regular,
              fontSize: typeScale.body,
            }}
          >
            {state.error}
          </Text>
        ) : null}
        {state.phase === 'saved' ? (
          <Text
            accessibilityLiveRegion="polite"
            style={{
              color: palette.statePositive,
              fontFamily: fonts.regular,
              fontSize: typeScale.body,
            }}
          >
            Profile saved.
          </Text>
        ) : null}
        <PrimaryButton
          label={
            state.phase === 'sync-needed'
              ? 'Retry synchronization'
              : 'Save profile'
          }
          busy={state.phase === 'saving'}
          disabled={busy}
          onPress={onSave}
        />
      </StackGap>
    </Screen>
  );
}
