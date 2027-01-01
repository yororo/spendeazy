import { categoryForeground, categoryMark, iconSize, radius, space } from '@/constants/theme';
import { useAppTheme } from '@/navigation/app-theme';
import { View } from 'react-native';
import type { CategoryColorKey, CategoryIconKey } from '@/api/categories-api-client';
import { CATEGORY_COLOR_VALUES, CATEGORY_ICON_COMPONENTS } from '@/features/categories/category-catalog';

export function CategoryIconMark({ iconKey, colorKey, size = iconSize.action }: { iconKey: CategoryIconKey; colorKey: CategoryColorKey; size?: number }) {
  const { scheme } = useAppTheme();
  const Icon = CATEGORY_ICON_COMPONENTS[iconKey];
  const color = CATEGORY_COLOR_VALUES[colorKey];
  const extent = size + space.inline * 2;
  return <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={{
      width: extent,
      height: extent,
      borderRadius: radius.innerControl,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: color + categoryMark.fillAlpha,
    }}>
    <Icon size={size} color={categoryForeground(color, scheme)} strokeWidth={categoryMark.strokeWidth} />
  </View>;
}
