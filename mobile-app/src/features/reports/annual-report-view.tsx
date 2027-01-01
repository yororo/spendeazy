import { comparisonChart, controlSize, numericText, radius, space, typeScale } from '@/constants/theme';
import { Pressable } from '@/components/pressable';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';

import type { AnnualReport } from '@/api/monthly-review-api-client';
import { CompactAction } from '@/components/buttons';
import { ChoiceSheet } from '@/components/choice-sheet';
import { DesignSurface } from '@/components/design-surface';
import { InlineAlert } from '@/components/inline-alert';
import { monthTitle } from '@/features/coverage/month-picker-sheet';
import { absolutePeso, Divider, peso, ReviewCard, ReviewLink, ReviewText, reviewSplit } from '@/features/home/monthly-review-ui';
import { useAppTheme } from '@/navigation/app-theme';

import { barScale, barSegments, categoryOrders, gapLabels, groupExcludedMonths, reportModes, shiftReportYear, sortCategories, type CategoryOrder, type ReportMode } from './annual-report-model';

export type ReportMonth = AnnualReport['months'][number];

function varianceLabel(amount: string, empty: boolean) {
  const delta = Number(amount);
  return empty ? 'No allocation due' : delta === 0 ? 'At budget' : absolutePeso(amount) + (delta > 0 ? ' over' : ' under');
}

function Variance({ amount, empty = false, prominent = false }: { amount: string; prominent?: boolean; empty?: boolean }) {
  return <ReviewText kind={prominent ? 'emphasis' : 'caption'} tone={Number(amount) > 0 ? 'negative' : undefined} numeric>{varianceLabel(amount, empty)}</ReviewText>;
}

function AnnualBars({ months, forecast, onMonth }: {
  months: ReportMonth[];
  forecast: boolean;
  onMonth: (month: ReportMonth) => void;
}) {
  const { palette } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 340;
  const scale = barScale(months, forecast);
  return <ReviewCard>
    <ReviewText kind="title">{forecast ? 'Monthly allocations' : 'Actual vs planned'}</ReviewText>
    {!forecast ? <ReviewText kind="caption">Marker shows plan · <ReviewText kind="caption" tone="negative">Red shows excess</ReviewText></ReviewText> : null}
    {months.map(month => {
      const { comparison } = month;
      const plan = peso(forecast ? month.forecastAllocated : comparison?.allocated ?? month.forecastAllocated);
      const label = forecast ? plan : comparison ? peso(comparison.actual) : gapLabels[month.coverageStatus];
      const annotation = forecast ? '' : (comparison ? 'of ' : 'Plan ') + plan;
      const { fill, excess, marker } = barSegments(month, scale, forecast);
      const name = monthTitle(month.month);
      const enabled = !forecast && month.coverageStatus !== 'future';
      const bar = <View style={{ height: comparisonChart.trackHeight, backgroundColor: palette.meterTrack, borderRadius: radius.control }}>
        <View style={{ flex: 1, flexDirection: 'row', overflow: 'hidden', borderRadius: radius.control }}>
          <View style={{ width: `${fill}%`, backgroundColor: palette.chartBar, borderRadius: radius.control,
            ...(excess > 0 ? { borderTopRightRadius: 0, borderBottomRightRadius: 0 } : {}) }} />
          <View style={{ width: `${excess}%`, backgroundColor: palette.meterExcess, borderTopRightRadius: radius.control, borderBottomRightRadius: radius.control }} />
        </View>
        {marker > 0 ? <View style={{ position: 'absolute', right: `${100 - marker}%`, width: comparisonChart.markerWidth,
          top: -space.rowGap, bottom: -space.rowGap, backgroundColor: palette.textPrimary }} /> : null}
      </View>;
      const row = <>
        <View style={reviewSplit}>
          <View style={{ minWidth: comparisonChart.labelWidth * fontScale }}>
            <ReviewText kind="emphasis">{name.slice(0, 3)}</ReviewText>
          </View>
          {!compact && <View style={{ flex: 1 }}>{bar}</View>}
          <View style={{ width: compact ? undefined : comparisonChart.amountWidth * fontScale, flexShrink: 1, alignItems: 'flex-end' }}>
            <ReviewText kind={forecast || comparison ? 'emphasis' : 'support'} numeric tone={excess > 0 ? 'negative' : undefined}>{label}</ReviewText>
            {annotation ? <ReviewText kind="caption" numeric>{annotation}</ReviewText> : null}
          </View>
        </View>
        {compact && bar}
      </>;
      const style = { justifyContent: 'center', gap: space.fieldLabelGap, minHeight: controlSize.minimumTarget,
        paddingVertical: compact ? space.fieldLabelGap : space.rowGap } as const;
      return enabled
        ? <Pressable key={month.month} style={style} accessibilityRole="button"
            accessibilityLabel={[name, label, annotation, excess > 0 ? 'Over budget' : ''].filter(Boolean).join(', ')}
            onPress={() => onMonth(month)}>{row}</Pressable>
        : <View key={month.month} style={style}>{row}</View>;
    })}
  </ReviewCard>;
}

function CategoryBreakdown({ report, order, onCategory }: {
  report: AnnualReport;
  order: CategoryOrder;
  onCategory: (categoryId: string) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const stacked = width / fontScale < 340;
  const heading = (label: string) => <View style={{ flex: 1, alignItems: label === 'Category' ? 'flex-start' : 'flex-end' }}><ReviewText kind="support">{label}</ReviewText></View>;
  return <ReviewCard>
    <View style={reviewSplit}>{!stacked && heading('Category')}{heading('Actual')}{heading('Budget')}</View>
    {sortCategories(report.categories, order).map(category => {
      const { actual, allocated, variance } = category.comparison;
      const empty = Number(actual) === 0 && Number(allocated) === 0;
      return <View key={category.categoryId}>
        <Divider />
        <Pressable accessibilityRole="button" accessibilityLabel={category.name + ', actual ' + peso(actual) + ', budget ' + peso(allocated) + ', ' + varianceLabel(variance, empty)}
          onPress={() => onCategory(category.categoryId)}
          style={{ minHeight: controlSize.minimumTarget, paddingVertical: space.fieldLabelGap, gap: space.rowGap }}>
          {stacked && <ReviewText kind="emphasis">{category.name}</ReviewText>}
          <View style={reviewSplit}>
            {!stacked && <ReviewText kind="emphasis" grow>{category.name}</ReviewText>}
            <View style={{ flex: 1, alignItems: 'flex-end' }}><ReviewText numeric>{peso(actual)}</ReviewText></View>
            <View style={{ flex: 1, alignItems: 'flex-end' }}><ReviewText numeric>{peso(allocated)}</ReviewText></View>
          </View>
          <View style={{ alignSelf: 'flex-end' }}>
            <Variance amount={variance} empty={empty} />
          </View>
        </Pressable>
      </View>;
    })}
  </ReviewCard>;
}

export function AnnualReportView({ mode, year, report, categoryId, onMode, onYear, onCategory, onCategoryRow, onMonth }: {
  mode: ReportMode;
  year?: string;
  report?: AnnualReport;
  categoryId?: string;
  onMode: (mode: ReportMode) => void;
  onYear: (year: string) => void;
  onCategory: (categoryId?: string) => void;
  onCategoryRow: (categoryId: string) => void;
  onMonth: (month: ReportMonth, categoryId?: string) => void;
}) {
  const { palette, fonts } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const stackTabs = width / fontScale < 300;
  const [order, setOrder] = useState<CategoryOrder>('Highest spending');
  const [choice, setChoice] = useState<'category' | 'sort'>();
  const category = report?.categories.find(row => row.categoryId === categoryId);
  const forecast = mode === 'Forecast';
  const showCategories = mode === 'Categories';
  const summary = category && !showCategories ? category : report;
  const latest = mode === 'Spending' && !category ? report?.months.filter(month => month.comparison).at(-1) : undefined;
  const ranking = latest ? (report?.categories ?? []).flatMap(row => {
    const actual = row.months.find(month => month.month === latest.month)?.comparison?.actual;
    return actual && Number(actual) > 0 ? [{ id: row.categoryId, name: row.name, actual }] : [];
  }).sort((a, b) => Number(b.actual) - Number(a.actual) || a.name.localeCompare(b.name)).slice(0, 5) : [];
  const gaps = report && !forecast ? groupExcludedMonths(report.months) : [];
  const choices = choice === 'sort' ? categoryOrders.map(label => ({ id: label, label, selected: label === order }))
    : [{ id: '', label: 'All categories', selected: !category }, ...(report?.categories ?? []).map(row => ({ id: row.categoryId, label: row.name, selected: row === category }))];
  return <>
    <View style={{ flexDirection: stackTabs ? 'column' : 'row', backgroundColor: palette.segmentedTrack, borderRadius: radius.control, padding: space.rowGap }}>
      {reportModes.map(item => <Pressable key={item} accessibilityRole="tab" accessibilityState={{ selected: mode === item }}
        onPress={() => onMode(item)}
        style={{ flex: stackTabs ? undefined : 1, justifyContent: 'center', minHeight: controlSize.minimumTarget, borderRadius: radius.control - space.rowGap,
          backgroundColor: mode === item ? palette.segmentedSelected : undefined }}>
        <Text style={{ textAlign: 'center', fontFamily: mode === item ? fonts.semibold : fonts.medium, fontSize: typeScale.button, color: mode === item ? palette.textPrimary : palette.textSecondary }}>{item}</Text>
      </Pressable>)}
    </View>
    {year ? <View style={reviewSplit}>
      <CompactAction label="Previous year" variant="icon" disabled={year === '0001'} onPress={() => onYear(shiftReportYear(year, -1))}
        icon={<ChevronLeft size={typeScale.sectionTitle} color={palette.textPrimary} />} />
      <ReviewText kind="title" numeric>{year}</ReviewText>
      <CompactAction label="Next year" variant="icon" disabled={year === '9999'} onPress={() => onYear(shiftReportYear(year, 1))}
        icon={<ChevronRight size={typeScale.sectionTitle} color={palette.textPrimary} />} />
    </View> : null}
    {report && summary ? <>
      {!showCategories ? <CompactAction label={category?.name ?? 'All categories'} wrapLabel onPress={() => setChoice('category')}
        icon={<ChevronDown size={typeScale.body} color={palette.textPrimary} />} /> : null}
      {forecast || report.completeMonthCount > 0 ? <DesignSurface style={{ padding: space.cardInset, gap: space.fieldLabelGap, backgroundColor: palette.selectedSpace, borderColor: palette.selectedSpaceBorder }}>
        {forecast ? <>
          <ReviewText kind="support">Annual allocation</ReviewText>
          <Text style={{ color: palette.textPrimary, fontFamily: fonts.semibold, fontSize: typeScale.budgetAmount, ...numericText }}>{peso(summary.forecastAllocated)}</Text>
          <ReviewText kind="support">All 12 planned months</ReviewText>
        </> : <>
          <ReviewText kind="support">{(showCategories ? '' : 'Year to date · ') + report.completeMonthCount + (report.completeMonthCount === 1 ? ' complete month' : ' complete months')}</ReviewText>
          <Text style={{ color: palette.textPrimary, fontFamily: fonts.semibold, fontSize: typeScale.budgetAmount, ...numericText }}>{peso(summary.comparison.actual)}</Text>
          <ReviewText numeric>of {peso(summary.comparison.allocated)} planned</ReviewText>
          {!showCategories ? <><Divider /><Variance prominent amount={summary.comparison.variance} /></> : null}
        </>}
      </DesignSurface> : null}
      {!forecast && (gaps.length || !report.completeMonthCount) ? <InlineAlert
        key={report.year}
        tone={gaps.length ? 'warning' : 'info'}
        title={report.completeMonthCount ? 'Incomplete months excluded' : 'No complete months yet'}
        message="Totals use only complete months."
        details={gaps.length ? {
          label: 'Month details',
          content: gaps.map(({ first, last, status }) => (
            <View key={first} style={{ ...reviewSplit, flexWrap: 'wrap' }}>
              <ReviewText kind="support">{first === last ? monthTitle(first).slice(0, 3) : monthTitle(first).slice(0, 3) + '–' + monthTitle(last).slice(0, 3)}</ReviewText>
              <ReviewText kind="support">{gapLabels[status]}</ReviewText>
            </View>
          )),
        } : undefined}
      /> : null}
      {showCategories ? report.completeMonthCount > 0 ? <>
        <CompactAction label={order} accessibilityLabel={'Sort categories, ' + order} wrapLabel onPress={() => setChoice('sort')}
          icon={<ChevronDown size={typeScale.body} color={palette.textPrimary} />} />
        <CategoryBreakdown report={report} order={order} onCategory={onCategoryRow} />
      </> : null : <AnnualBars months={summary.months} forecast={forecast} onMonth={onMonth} />}
      {latest && ranking.length ? <ReviewCard>
        <ReviewText kind="title">{monthTitle(latest.month).split(' ')[0]} spending</ReviewText>
        <ReviewText kind="support">Largest Categories</ReviewText>
        {ranking.map(row => <ReviewLink key={row.id} label={row.name} onPress={() => onMonth(latest, row.id)}>
          <ReviewText grow>{row.name}</ReviewText>
          <ReviewText numeric>{peso(row.actual)}</ReviewText>
        </ReviewLink>)}
      </ReviewCard> : null}
    </> : null}
    {choice ? <ChoiceSheet title={choice === 'sort' ? 'Sort categories' : 'Report category'} visible showClose onDismiss={() => setChoice(undefined)}>
      {choices.map(({ id, label, selected }) => <ReviewLink key={id} label={label} onPress={() => {
        if (choice === 'sort') setOrder(id as CategoryOrder);
        else onCategory(id || undefined);
        setChoice(undefined);
      }}><ReviewText grow tone={selected ? 'brand' : undefined}>{label}{selected ? ' ✓' : ''}</ReviewText></ReviewLink>)}
    </ChoiceSheet> : null}
  </>;
}
