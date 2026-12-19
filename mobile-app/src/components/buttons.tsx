import type { LucideIcon } from 'lucide-react-native';
import { type ElementRef, type ReactNode, type Ref } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { controlSize, radius, space, typeScale } from '@/constants/theme';
import { useAppTheme } from '@/navigation/app-theme';

export function PrimaryButton({
  label,
  accessibilityLabel = label,
  icon: Icon,
  onPress,
  disabled = false,
  busy = false,
  showSpinner = false,
  tone = 'brand',
}: {
  label: string;
  accessibilityLabel?: string;
  icon?: LucideIcon;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  showSpinner?: boolean;
  tone?: 'brand' | 'destructive';
}) {
  const { palette, fonts } = useAppTheme();
  const foreground = tone === 'destructive' ? palette.onNegative : palette.onBrand;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={{
        minHeight: controlSize.primaryAction,
        minWidth: controlSize.minimumTarget,
        borderRadius: radius.control,
        borderCurve: 'continuous',
        backgroundColor: tone === 'destructive' ? palette.stateNegative : palette.brandPrimary,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: space.fieldLabelGap,
        paddingHorizontal: space.screenBottom,
        paddingVertical: space.sheetPaddingTop,
        opacity: disabled || busy ? 0.55 : 1,
      }}>
      {showSpinner ? <ActivityIndicator size="small" color={foreground} accessible={false} /> : null}
      {Icon ? <Icon size={18} color={foreground} accessible={false} /> : null}
      <Text
        style={{
          flexShrink: 1,
          color: foreground,
          fontFamily: fonts.semibold,
          fontSize: typeScale.button,
          textAlign: 'center',
        }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function SecondaryButton({
  ref,
  label,
  icon: Icon,
  onPress,
  tone = 'default',
  selected = false,
  disabled = false,
  busy = false,
}: {
  ref?: Ref<ElementRef<typeof View>>;
  label: string;
  icon?: LucideIcon;
  onPress: () => void;
  tone?: 'default' | 'destructive';
  selected?: boolean;
  disabled?: boolean;
  busy?: boolean;
}) {
  const { palette, fonts } = useAppTheme();
  const foreground = tone === 'destructive' ? palette.stateNegative : selected ? palette.brandPrimary : palette.textPrimary;
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={{
        minHeight: controlSize.primaryAction,
        minWidth: controlSize.minimumTarget,
        borderRadius: radius.control,
        borderCurve: 'continuous',
        borderWidth: 1,
        borderColor: selected ? palette.brandPrimary : palette.fieldBorder,
        backgroundColor: selected ? palette.selectedSpace : palette.surfaceModal,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: Icon ? 'row' : undefined,
        gap: space.fieldLabelGap,
        paddingHorizontal: space.screenBottom,
        paddingVertical: space.sheetPaddingTop,
        opacity: disabled || busy ? 0.55 : 1,
      }}>
      {Icon ? <Icon size={18} color={foreground} accessible={false} /> : null}
      <Text
        style={{
          flexShrink: Icon ? 1 : undefined,
          color: foreground,
          fontFamily: fonts.semibold,
          fontSize: typeScale.button,
          textAlign: 'center',
        }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function CompactAction({ label, accessibilityLabel = label, onPress, icon, selected = false, disabled = false, busy = false, variant = 'chip', wrapLabel = false, iconOnly = false }: {
  label: string; accessibilityLabel?: string; onPress: () => void; icon?: ReactNode; selected?: boolean; disabled?: boolean; busy?: boolean; wrapLabel?: boolean; iconOnly?: boolean; variant?: 'chip' | 'icon' | 'segmented' | 'quiet';
}) {
  const { palette, fonts } = useAppTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ selected, disabled: disabled || busy, busy }} disabled={disabled || busy} onPress={onPress} style={{ maxWidth: wrapLabel ? '100%' : undefined, minHeight: controlSize.minimumTarget, minWidth: controlSize.minimumTarget, alignItems: 'center', justifyContent: 'center', opacity: disabled || busy ? 0.55 : 1 }}>
    <View pointerEvents="none" style={{ maxWidth: wrapLabel ? '100%' : undefined, minHeight: variant === 'segmented' ? 44 : 36, minWidth: 36, width: variant === 'segmented' ? '100%' : undefined, paddingHorizontal: variant === 'icon' ? 0 : 12, paddingVertical: 7, borderRadius: variant === 'chip' ? 18 : 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: variant === 'quiet' ? 'transparent' : variant === 'segmented' ? selected ? palette.segmentedSelected : 'transparent' : selected ? palette.brandPrimary + '18' : palette.surfaceModal, borderWidth: variant === 'quiet' || variant === 'segmented' ? 0 : 1, borderColor: selected ? palette.brandPrimary : palette.fieldBorder }}>
      {icon ? <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{icon}</View> : null}
      {variant !== 'icon' && !iconOnly ? <Text style={{ flexShrink: 1, color: selected ? palette.brandPrimary : palette.textPrimary, fontFamily: fonts.medium, fontSize: typeScale.button, textAlign: 'center' }}>{label}</Text> : null}
    </View>
  </Pressable>;
}
