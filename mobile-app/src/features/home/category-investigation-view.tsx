import { comparisonChart, radius, space } from '@/constants/theme';
import { useState } from 'react';
import { View } from 'react-native';
import type { ReviewInvestigation } from '@/api/monthly-review-api-client';
import { CompactAction } from '@/components/buttons';
import { coverageLabels, monthTitle } from '@/features/coverage/month-picker-sheet';
import { useAppTheme } from '@/navigation/app-theme';
import { labelMonth } from './home-format';
import { absolutePeso, Divider, peso, ReviewCard, ReviewLink, ReviewText, reviewRow, reviewSplit } from './monthly-review-ui';

export type HistoryWindow = '6' | '12' | 'ytd';
const windows = { '6': '6 months', '12': '12 months', ytd: 'Year to date' } as const;

export function CategoryInvestigationView({ data, window, onWindow, onExpense, actions }: {
  data: ReviewInvestigation; window: HistoryWindow; onWindow(value: HistoryWindow): void; onExpense(id: string): void;
  actions?: React.ReactNode;
}) {
  const { palette } = useAppTheme();
  const [showMore, setShowMore] = useState(false);
  const { category, month, expenses, history } = data;
  const { comparison, variance } = category;
  const over = Number(variance) > 0;
  const currentCoverage = history.find(point => point.month === month)?.coverageStatus;
  const maximum = Math.max(1, ...history.filter(point => point.coverageStatus === 'complete')
    .flatMap(point => [Number(point.category.allocated), Number(point.category.actual)]));
  const shown = showMore ? expenses : expenses.slice(0, 3);

  return <>
    <ReviewText kind="support">{monthTitle(month)}{currentCoverage ? ' · ' + coverageLabels[currentCoverage] : ''}</ReviewText>
    <ReviewCard highlighted>
      <View style={{ ...reviewSplit, flexWrap: 'wrap' }}>
        <ReviewText kind="metric" tone={over ? 'negative' : 'brand'} numeric>
          {category.allocationStatus === 'funded' ? Number(variance) === 0 ? 'On budget' : absolutePeso(variance) + (over ? ' over' : ' under')
            : category.allocationStatus === 'skipped' ? 'Budget skipped' : category.allocationStatus === 'unscheduled' ? 'No scheduled budget' : 'No budget set'}
        </ReviewText>
        {category.utilizationPercent !== null ? <ReviewText tone={over ? 'negative' : 'brand'} numeric>{Math.round(Number(category.utilizationPercent))}% spent</ReviewText> : null}
      </View>
      <ReviewText numeric>{peso(category.actual)} spent of {peso(category.allocated)}</ReviewText>
      {Number(category.exceptionalActual) > 0 ? <ReviewText kind="support">{peso(category.exceptionalActual)} marked exceptional</ReviewText> : null}
    </ReviewCard>
    <View style={{ gap: space.inline }}>
      <ReviewText kind="title">Largest purchases</ReviewText>
      <ReviewCard>
        {shown.length ? shown.map((expense, index) => <View key={expense.id}>
          {index > 0 ? <Divider /> : null}
          <ReviewLink label={expense.description} onPress={() => onExpense(expense.id)}>
            <View style={{ flex: 1, paddingVertical: space.compactInset }}>
              <ReviewText>{expense.description || 'Purchase'}</ReviewText>
              <ReviewText kind="support">{labelMonth(expense.expenseDate.slice(0, 7))} {Number(expense.expenseDate.slice(-2))}{expense.exceptional ? ' · Exceptional' : ''}</ReviewText>
            </View>
            <ReviewText numeric>{peso(expense.amount)}</ReviewText>
          </ReviewLink>
        </View>) : <ReviewText kind="support">No recorded purchases.</ReviewText>}
        {expenses.length > 3 ? <ReviewLink label={showMore ? 'Show fewer purchases' : 'Show ' + (expenses.length - 3) + (expenses.length === 4 ? ' more purchase' : ' more purchases')}
          onPress={() => setShowMore(open => !open)} /> : null}
      </ReviewCard>
    </View>
    {comparison ? <View style={{ gap: space.inline }}>
      <ReviewText kind="title">What changed?</ReviewText>
      <ReviewCard>
        <Measure label="Measure" before={labelMonth(comparison.month)} after={labelMonth(month)} />
        <Divider />
        <Measure label="Purchases" before={comparison.expenseCount} after={category.expenseCount} />
        <Measure label="Average" before={comparison.averageExpense ? peso(comparison.averageExpense) : '—'} after={category.averageExpense ? peso(category.averageExpense) : '—'} />
        <Measure label="Total" before={peso(comparison.actual)} after={peso(category.actual)} />
        {category.allocated !== comparison.allocated ? <Measure label="Budget" before={peso(comparison.allocated)} after={peso(category.allocated)} /> : null}
        <ReviewText kind="support">
          {category.expenseCount === comparison.expenseCount ? 'Purchase count held steady.' : category.expenseCount > comparison.expenseCount ? 'Purchase count increased.' : 'Purchase count decreased.'}
          {category.averageExpense !== null && comparison.averageExpense !== null
            ? Number(category.averageExpense) > Number(comparison.averageExpense) ? ' The average purchase increased.'
              : Number(category.averageExpense) < Number(comparison.averageExpense) ? ' The average purchase decreased.' : ' The average purchase held steady.'
            : ''}
        </ReviewText>
      </ReviewCard>
    </View> : null}
    <View style={{ gap: space.inline }}>
      <ReviewText kind="title">Monthly spending</ReviewText>
      <ReviewCard>
        <ReviewText kind="caption">Line marks the monthly budget · <ReviewText tone="negative" kind="caption">Over budget</ReviewText></ReviewText>
        <View style={{ ...reviewRow, flexWrap: 'wrap', gap: space.fieldLabelGap }}>
          {(['6', '12', 'ytd'] as const).map(item => <CompactAction key={item} label={windows[item]} selected={window === item} onPress={() => onWindow(item)} />)}
        </View>
        {history.map(point => {
          const caption = labelMonth(point.month) + (point.month.slice(0, 4) === month.slice(0, 4) ? '' : ' ’' + point.month.slice(2, 4));
          const actual = Number(point.category.actual);
          const budget = Number(point.category.allocated);
          const full = point.coverageStatus === 'complete';
          return <View key={point.month} accessible accessibilityLabel={caption + (full
            ? ', ' + peso(point.category.actual) + ' spent of ' + peso(point.category.allocated) + (actual > budget ? ', over budget' : '')
            : ', ' + coverageLabels[point.coverageStatus])} style={reviewRow}>
            <View style={{ minWidth: 40 }}><ReviewText kind="support">{caption}</ReviewText></View>
            {full ? <>
              <View style={{ flex: 1, height: comparisonChart.meterHeight, borderRadius: radius.badge, backgroundColor: palette.meterTrack, flexDirection: 'row' }}>
                <View style={{ width: (Math.min(actual, budget) / maximum * 100) + '%' as `${number}%`, borderRadius: radius.badge, backgroundColor: palette.spendingMeter }} />
                <View style={{ width: (Math.max(actual - budget, 0) / maximum * 100) + '%' as `${number}%`, borderRadius: radius.badge, backgroundColor: palette.meterExcess }} />
                {budget > 0 ? <View style={{ position: 'absolute', left: (budget / maximum * 100) + '%' as `${number}%`, top: -2, height: 14, width: comparisonChart.markerWidth, backgroundColor: palette.textSecondary }} /> : null}
              </View>
              <View style={{ width: '26%', alignItems: 'flex-end' }}><ReviewText kind="support" numeric tone={actual > budget ? 'negative' : undefined}>{peso(point.category.actual)}</ReviewText></View>
            </> : <ReviewText kind="support" grow>{point.coverageStatus === 'in_progress' ? 'In progress' : 'No complete coverage'}</ReviewText>}
          </View>;
        })}
      </ReviewCard>
    </View>
    {actions}
  </>;
}

function Measure({ label, before, after }: { label: string; before: string | number; after: string | number }) {
  return <View style={reviewSplit}>
    <ReviewText grow>{label}</ReviewText>
    <View style={{ flex: 1, alignItems: 'flex-end' }}><ReviewText kind="support" numeric>{before}</ReviewText></View>
    <View style={{ flex: 1, alignItems: 'flex-end' }}><ReviewText kind="support" numeric>{after}</ReviewText></View>
  </View>;
}
