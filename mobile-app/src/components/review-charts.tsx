import { comparisonChart, radius } from '@/constants/theme';
import { View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';

import { useAppTheme } from '@/navigation/app-theme';

// The surrounding row supplies the exact amounts and the status in text.
export function SpendingMeter({ allocation, excess }: { allocation: number; excess: number }) {
  const { palette } = useAppTheme();
  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ height: comparisonChart.meterHeight, borderRadius: radius.badge, flexDirection: 'row', overflow: 'hidden', backgroundColor: palette.meterTrack }}>
      <View style={{ width: `${allocation}%`, backgroundColor: palette.spendingMeter }} />
      <View style={{ width: `${excess}%`, backgroundColor: palette.meterExcess }} />
    </View>
  );
}

// Use this beside textual evidence for the amount and comparison period.
export function TrendSparkline({ values }: { values: readonly number[] }) {
  const { palette } = useAppTheme();
  if (values.length < 2 || values.some(value => !Number.isFinite(value))) return null;
  const low = Math.min(...values);
  const range = Math.max(...values) - low;
  const points = values.map((value, index) => {
    const x = 2 + index * 94 / (values.length - 1);
    const y = range === 0 ? 16 : 29 - (value - low) * 26 / range;
    return `${x},${y}`;
  }).join(' ');

  return (
    <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={98} height={32} viewBox="0 0 98 32">
        <Polyline points={points} fill="none" stroke={palette.brandPrimary} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}
