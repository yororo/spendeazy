import { controlSize, iconSize, interaction, radius, space, stroke } from '@/constants/theme';
import { Pressable } from '@/components/pressable';
import { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Circle, CircleAlert, CircleDashed } from 'lucide-react-native';
import { Text, View } from 'react-native';
import type { ReviewMonthOptions } from '@/api/monthly-review-api-client';
import { CompactAction, PrimaryButton, SecondaryButton } from '@/components/buttons';
import { ChoiceSheet } from '@/components/choice-sheet';
import { useAppTheme } from '@/navigation/app-theme';

const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const coverageLabels = { complete: 'Complete', incomplete: 'Incomplete', unconfirmed: 'Unconfirmed', in_progress: 'In progress' } as const;
const icons = { complete: Check, incomplete: CircleAlert, unconfirmed: Circle, in_progress: CircleDashed };
type Status = keyof typeof coverageLabels;

export function monthTitle(month: string) {
  return names[Number(month.slice(5)) - 1] + ' ' + month.slice(0, 4);
}

export function CoverageMark({ status }: { status: Status }) {
  const { palette } = useAppTheme();
  const Icon = icons[status];
  const color = status === 'complete' ? palette.statePositive : status === 'incomplete' ? palette.stateWarning : palette.textSecondary;
  return <Icon accessible={false} size={iconSize.button} color={color} />;
}

export function MonthPickerSheet({ selected, options, onSelect, onDismiss }: {
  selected: string;
  options: ReviewMonthOptions;
  onSelect(month: string): void;
  onDismiss(): void;
}) {
  const [year, setYear] = useState(Number(selected.slice(0, 4)));
  const { palette, fonts } = useAppTheme();
  const months = new Map(options.months.map(item => [item.month, item.status]));
  return <ChoiceSheet title="Select month" visible onDismiss={onDismiss}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <CompactAction variant="icon" label="Previous year" icon={<ChevronLeft color={palette.textPrimary} />} disabled={year <= 1} onPress={() => setYear(year - 1)} />
      <Text style={{ fontFamily: fonts.semibold, color: palette.textPrimary }}>{year}</Text>
      <CompactAction variant="icon" label="Next year" icon={<ChevronRight color={palette.textPrimary} />} disabled={year >= Number(options.currentMonth.slice(0, 4))} onPress={() => setYear(year + 1)} />
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.inline }}>
      {names.map((name, index) => {
        const month = String(year).padStart(4, '0') + '-' + String(index + 1).padStart(2, '0');
        const status = months.get(month) ?? 'unconfirmed';
        const disabled = month > options.currentMonth;
        return <Pressable key={month} accessibilityRole="button" accessibilityLabel={name + ' ' + coverageLabels[status]}
          accessibilityState={{ selected: selected === month, disabled }} disabled={disabled} onPress={() => onSelect(month)}
          style={{ flexBasis: '30%', flexGrow: 1, minHeight: controlSize.minimumTarget, flexDirection: 'row', flexWrap: 'wrap', gap: space.rowGap, padding: space.inline,
            justifyContent: 'space-between', alignItems: 'center', borderRadius: radius.innerControl, borderWidth: stroke.thin,
            borderColor: selected === month ? palette.brandPrimary : palette.fieldBorder, opacity: disabled ? interaction.disabledOpacity : 1 }}>
          <Text style={{ color: palette.textPrimary, fontFamily: fonts.semibold }}>{name.slice(0, 3)}</Text>
          <CoverageMark status={status} />
        </Pressable>;
      })}
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.contentGap }}>
      {(Object.keys(coverageLabels) as Status[]).map(status => <View key={status} style={{ flexDirection: 'row', gap: space.fieldLabelGap, alignItems: 'center', minWidth: '45%' }}>
        <CoverageMark status={status} /><Text style={{ color: palette.textSecondary, fontFamily: fonts.regular }}>{coverageLabels[status]}</Text>
      </View>)}
    </View>
    <PrimaryButton label="Latest complete month" disabled={!options.latestCompleteMonth} onPress={() => {
      if (options.latestCompleteMonth) onSelect(options.latestCompleteMonth);
    }} />
    <SecondaryButton label="This month" onPress={() => onSelect(options.currentMonth)} />
  </ChoiceSheet>;
}
