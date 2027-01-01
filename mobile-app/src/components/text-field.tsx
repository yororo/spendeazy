import { controlSize, focusRing, interaction, radius, space, stroke, typeScale } from '@/constants/theme';
import { useState, type ReactNode } from 'react';
import { Text, TextInput, View } from 'react-native';

import { useAppTheme } from '@/navigation/app-theme';

export function TextField({
  label,
  value,
  onChangeText,
  error = null,
  placeholder,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
  onBlur,
  onSubmitEditing, returnKeyType, autoFocus,
  editable = true,
  variant = 'filled',
  icon,
  showLabel = true,
  suffix,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  error?: string | null;
  placeholder?: string;
  keyboardType?: 'default' | 'decimal-pad';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  onBlur?: () => void;
  onSubmitEditing?: () => void;
  returnKeyType?: "search";
  autoFocus?: boolean;
  editable?: boolean;
  variant?: 'filled' | 'underlined' | 'amount' | 'budget';
  icon?: ReactNode;
  showLabel?: boolean;
  suffix?: string;
}) {
  const { palette, fonts } = useAppTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: space.fieldLabelGap }}>
      {showLabel ? <Text
        style={{
          color: palette.textSecondary,
          fontFamily: fonts.semibold,
          fontSize: typeScale.sectionTitle,
        }}>
        {label}
      </Text> : null}
      <View style={{
        flexDirection: 'row', alignItems: 'center', gap: variant === 'amount' ? space.fieldLabelGap : space.cardGap,
        justifyContent: variant === 'amount' ? 'center' : undefined,
        borderBottomWidth: variant === 'underlined' ? stroke.thin : 0,
        borderWidth: variant === 'budget' ? stroke.thin : 0,
        borderColor: error ? palette.stateNegative : palette.fieldBorder,
        backgroundColor: variant === 'budget' ? palette.editorField : undefined,
        borderRadius: variant === 'budget' ? radius.control : undefined,
        ...(focused && variant !== 'filled' && focusRing(palette)),
      }}>
      {icon ? <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{icon}</View> : null}
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={palette.textSecondary}
        keyboardType={keyboardType}
        onFocus={() => setFocused(true)}
        onBlur={() => { setFocused(false); onBlur?.(); }}
        onSubmitEditing={onSubmitEditing}
        returnKeyType={returnKeyType}
        autoFocus={autoFocus}
        editable={editable}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        style={{
          ...(focused && variant === 'filled' && focusRing(palette)),
          flex: variant === 'amount' ? undefined : 1,
          flexShrink: 1,
          minWidth: variant === 'amount' ? controlSize.amountMinWidth : undefined,
          maxWidth: variant === 'amount' ? '85%' : undefined,
          minHeight: controlSize.field,
          borderWidth: variant === 'filled' ? stroke.thin : 0,
          borderColor: error ? palette.stateNegative : palette.fieldBorder,
          borderRadius: variant === 'filled' || variant === 'budget' ? radius.control : 0,
          borderCurve: 'continuous',
          color: palette.textPrimary,
          backgroundColor: variant === 'filled' ? palette.editorField : 'transparent',
          opacity: editable ? 1 : interaction.disabledOpacity,
          fontFamily: variant === 'filled' || variant === 'budget' ? fonts.regular : fonts.medium,
          fontSize: variant === 'amount' ? typeScale.amountInput : typeScale.body,
          letterSpacing: variant === 'amount' ? typeScale.amountTracking : 0,
          textAlign: variant === 'amount' ? 'center' : 'left',
          paddingHorizontal: variant === 'filled' || variant === 'budget' ? space.controlInset : 0,

        }}
      />
      {suffix ? <Text style={{ paddingRight: space.controlInset, color: palette.textSecondary, fontFamily: fonts.regular, fontSize: typeScale.metadata }}>{suffix}</Text> : null}
      </View>
      {error ? (
        <Text
          accessibilityLiveRegion="polite"
          style={{
            color: palette.stateNegative,
            fontFamily: fonts.regular,
            fontSize: typeScale.body,
          }}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}
