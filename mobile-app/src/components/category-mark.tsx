import { useAppTheme } from '@/navigation/app-theme';
import { View } from 'react-native';
import type { CategoryColorKey, CategoryIconKey } from '@/api/categories-api-client';
import { CATEGORY_COLOR_VALUES, CATEGORY_ICON_COMPONENTS } from '@/features/categories/category-catalog';

export function CategoryIconMark({ iconKey, colorKey, size = 22 }: { iconKey: CategoryIconKey; colorKey: CategoryColorKey; size?: number }) {
  const { scheme } = useAppTheme();
  const Icon = CATEGORY_ICON_COMPONENTS[iconKey];
  const color = CATEGORY_COLOR_VALUES[colorKey];
  // Keep the Category hue and adjust icon contrast for the current surface.
  const iconColor = '#' + [1, 3, 5].map(start => {
    const channel = Number.parseInt(color.slice(start, start + 2), 16);
    const adjusted = scheme === 'light' ? Math.round(channel * 0.66) : Math.round(channel + (255 - channel) * 0.28);
    return adjusted.toString(16).padStart(2, '0');
  }).join('');
  return <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size + 16, height: size + 16, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: color + '20' }}><Icon size={size} color={iconColor} strokeWidth={1.8} /></View>;
}
