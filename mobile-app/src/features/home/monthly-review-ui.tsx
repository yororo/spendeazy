import { ChevronRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { CategoryIconMark } from '@/components/category-mark';
import { DesignSurface } from '@/components/design-surface';
import { CATEGORY_COLOR_VALUES, CATEGORY_ICON_COMPONENTS } from '@/features/categories/category-catalog';
import { useAppTheme } from '@/navigation/app-theme';
import type { Category } from './monthly-review-model';
import { formatPhp } from './home-format';

export const reviewRow = { flexDirection: 'row', alignItems: 'center', gap: 10 } as const;
export const reviewSplit = { ...reviewRow, justifyContent: 'space-between' } as const;

export function peso(value: string) {
  return formatPhp(value).replace(/\.00$/, '');
}

export function formatFindingEvidence(explanation: string) {
  return explanation.replace(/₱(-?\d+\.\d{2})\b/gu, (_, value: string) => peso(value));
}

export function absolutePeso(value: string) {
  return peso(value.replace(/^-/, ''));
}

export function ReviewText({ children, kind = 'body', tone, grow = false, numeric = false }: {
  children: ReactNode;
  kind?: 'body' | 'support' | 'title' | 'metric';
  tone?: 'warning' | 'negative' | 'positive' | 'brand';
  grow?: boolean;
  numeric?: boolean;
}) {
  const { palette, fonts } = useAppTheme();
  const colors = { warning: palette.stateWarning, negative: palette.stateNegative, positive: palette.statePositive, brand: palette.brandPrimary };
  return <Text accessibilityRole={kind === 'title' ? 'header' : undefined}
    style={{
      ...(grow ? { flex: 1 } : {}),
      color: tone ? colors[tone] : kind === 'support' ? palette.textSecondary : palette.textPrimary,
      fontFamily: kind === 'support' || kind === 'body' ? fonts.medium : fonts.semibold,
      fontVariant: numeric ? ['tabular-nums'] : undefined,
      fontSize: { support: 14, body: 15, title: 18, metric: 24 }[kind],
    }}>{children}</Text>;
}

export function ReviewCard({ children }: { children: ReactNode }) {
  return <DesignSurface style={{ padding: 16, gap: 10 }}>{children}</DesignSurface>;
}

export function ReviewLink({ label, onPress, children }: { label: string; onPress(): void; children?: ReactNode }) {
  const { palette } = useAppTheme();
  return <Pressable accessibilityRole="button" onPress={onPress} style={{ ...reviewSplit, minHeight: 48 }}>
    {children ?? <ReviewText grow tone="brand">{label}</ReviewText>}
    <ChevronRight accessible={false} size={16} color={palette.brandPrimary} />
  </Pressable>;
}

export function ReviewCategoryIcon({ category }: { category: Category }) {
  const icon = category.iconKey && Object.hasOwn(CATEGORY_ICON_COMPONENTS, category.iconKey) ? category.iconKey as keyof typeof CATEGORY_ICON_COMPONENTS : 'shapes';
  const color = category.colorKey && Object.hasOwn(CATEGORY_COLOR_VALUES, category.colorKey) ? category.colorKey as keyof typeof CATEGORY_COLOR_VALUES : 'teal';
  return <CategoryIconMark iconKey={icon} colorKey={color} size={17} />;
}

export function Divider() {
  const { palette } = useAppTheme();
  return <View style={{ height: 1, backgroundColor: palette.sharedCardBorder }} />;
}
