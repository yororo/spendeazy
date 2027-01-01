import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { canvasImage, glassSurface, radius, stroke } from '@/constants/theme';
import { useAppTheme } from '@/navigation/app-theme';

export function CanvasBackground() {
  const { palette } = useAppTheme();
  return <View pointerEvents="none" accessible={false} style={[StyleSheet.absoluteFill, { backgroundColor: palette.canvas, backgroundImage: canvasImage(palette) }]} />;
}

export function DesignSurface({ children, style, accessibilityLabel, variant = 'summary', containerStyle }: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  variant?: 'summary' | 'navigation' | 'add';
  containerStyle?: StyleProp<ViewStyle>;
}) {
  const { palette } = useAppTheme();
  const isAdd = variant === 'add';
  const isNavigation = variant === 'navigation';
  const borderRadius = variant === 'summary' ? radius.summaryCard : radius.navigation;
  const glass = glassSurface(palette, variant === 'summary' ? 'card' : 'floating');
  return (
    <View style={[{ borderRadius }, containerStyle]}>
      <View
        accessible={!!accessibilityLabel}
        accessibilityRole={accessibilityLabel ? 'summary' : undefined}
        accessibilityLabel={accessibilityLabel}
        style={[{
          boxShadow: glass.boxShadow,
          borderRadius,
          backgroundColor: isAdd ? palette.add : isNavigation ? palette.navigation : palette.sharedCard,
          borderWidth: isAdd ? 0 : stroke.thin,
          backgroundImage: isAdd ? undefined : glass.backgroundImage,
          borderColor: isNavigation ? palette.navigationBorder : palette.sharedCardBorder,
        }, style]}>
        {children}
      </View>
    </View>
  );
}

export function SelectedTabBackground() {
  const { palette } = useAppTheme();
  return <View pointerEvents="none" accessible={false} style={[StyleSheet.absoluteFill, {
    borderRadius: radius.tab,
    backgroundColor: palette.selectedSpace,
    borderWidth: stroke.thin,
    borderColor: palette.selectedSpaceBorder,
  }]} />;
}
