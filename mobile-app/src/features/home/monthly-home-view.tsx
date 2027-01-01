import { comparisonChart, iconSize, radius, space } from '@/constants/theme';
import type { ReactNode } from 'react';
import { Check, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, FileText, Target } from 'lucide-react-native';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { InlineAlert } from '@/components/inline-alert';
import type { MonthlyReview, ReviewMonthOptions, SpendingHabits } from '@/api/monthly-review-api-client';
import { CompactAction, PrimaryButton } from '@/components/buttons';
import { TrendSparkline } from '@/components/review-charts';
import { CoverageMark, coverageLabels, monthTitle } from '@/features/coverage/month-picker-sheet';
import { habitSummary } from '@/features/habits/habit-management-view';
import { homeHabitPriorities, outcomeLabels, progressLabels } from '@/features/habits/habit-model';
import { shiftMonth } from './home-format';
import { useAppTheme } from '@/navigation/app-theme';
import { laterCoverageGap, overrunCategories, type FindingFilter } from './monthly-review-model';
import { absolutePeso, Divider, peso, ReviewCard, ReviewCategoryIcon, ReviewLink, ReviewText, reviewRow, reviewSplit } from './monthly-review-ui';

function Ring({ percent }: { percent: string }) {
  const { palette } = useAppTheme();
  const value = Number(percent);
  const circumference = 2 * Math.PI * 42;
  return <View style={{ width: 96, minHeight: 96, alignItems: 'center', justifyContent: 'center' }}>
    <Svg accessible={false} width={96} height={96} style={{ position: 'absolute' }}>
      <Circle cx={48} cy={48} r={42} stroke={palette.meterTrack} strokeWidth={9} fill="none" />
      <Circle cx={48} cy={48} r={42} stroke={value > 100 ? palette.meterExcess : palette.spendingMeter} strokeWidth={9}
        strokeDasharray={circumference} strokeDashoffset={circumference * (1 - Math.min(value, 100) / 100)}
        rotation={-90} originX={48} originY={48} strokeLinecap="round" fill="none" />
    </Svg>
    <ReviewText kind="title" numeric>{Math.round(value)}%</ReviewText>
    <ReviewText kind="support">Spent</ReviewText>
  </View>;
}

function categoryChangeText(change: NonNullable<MonthlyReview['changes']>['categories'][number]) {
  const { before, after } = change;
  if (!before) return ' was added.';
  if (!after) return ' was removed.';
  const amounts = [
    before.actual !== after.actual ? peso(before.actual) + ' to ' + peso(after.actual) + ' recorded' : null,
    before.allocated !== after.allocated ? peso(before.allocated) + ' to ' + peso(after.allocated) + ' budgeted' : null,
  ].filter(Boolean);
  return amounts.length ? ' · ' + amounts.join(' · ') : ' review details changed.';
}

export function MonthlyHomeView({ review, months, habits, streak, onMonth, onSelectMonth, onCoverage, onImport, onImportGap, onCoverageGap, onExpenses, onFindings, onCategory, onReport, onHabits, onAcknowledge }: {
  review: MonthlyReview;
  months: ReviewMonthOptions;
  habits?: SpendingHabits;
  streak?: number;
  onMonth(): void;
  onSelectMonth?: (month: string) => void;
  onCoverage(): void;
  onImport?: () => void;
  onImportGap?: () => void;
  onCoverageGap?: () => void;
  onExpenses(): void;
  onFindings(filter?: FindingFilter): void;
  onCategory(id: string): void;
  onReport(): void;
  onHabits?: (habitId?: string, suggestionId?: string) => void;
  onAcknowledge?: () => void;
}) {
  const { palette } = useAppTheme();
  const { report, status, changes, acknowledgement } = review;
  const { month, coverage, findings } = report;
  const name = monthTitle(month).split(' ')[0];
  const complete = coverage.status === 'complete';
  const first = !months.latestCompleteMonth && coverage.accounts.length === 0 && Number(report.actual) === 0;
  const firstComplete = complete && months.months.filter(item => item.status === 'complete').length === 1;
  const overruns = overrunCategories(report);
  const critical = findings.filter(item => item.severity === 'critical').length;
  const opportunities = findings.filter(item => item.severity === 'opportunity').length;
  const gap = complete ? laterCoverageGap(months, month) : undefined;
  const totalOver = report.assessment === 'total-exceeded';
  const largest = overruns[0];
  const displayedHabits = homeHabitPriorities(habits, month);
  const activeCount = (habits?.ongoing.length ?? 0) + (habits?.suggestions.length ?? 0);
  const breakdown = (items: typeof overruns, bars: boolean): ReactNode => items.map(category =>
    <ReviewLink key={category.categoryId} label={category.name} onPress={() => onCategory(category.categoryId)}>
      <ReviewCategoryIcon category={category} />
      <ReviewText grow>{category.name}</ReviewText>
      {bars ? <View style={{ flex: 0.7, height: comparisonChart.compactHeight, backgroundColor: palette.meterTrack, borderRadius: radius.badge, overflow: 'hidden' }}>
        <View style={{ width: (100 * Number(category.variance) / Number(largest.variance)) + '%' as `${number}%`, height: comparisonChart.compactHeight, backgroundColor: palette.spendingMeter }} />
      </View> : null}
      <ReviewText tone="negative" numeric>+{peso(category.variance)}</ReviewText>
    </ReviewLink>,
  );

  return <>
    <View style={{ ...reviewSplit, flexWrap: 'wrap' }}>
      <View style={{ ...reviewRow, flexShrink: 1, flexWrap: 'wrap', gap: 0 }}>
        {onSelectMonth ? <CompactAction label="Previous month" variant="icon" disabled={month <= '0001-01'} onPress={() => onSelectMonth(shiftMonth(month, -1))} icon={<ChevronLeft size={iconSize.inline} color={palette.textSecondary} />} /> : null}
        <CompactAction label={monthTitle(month)} wrapLabel onPress={onMonth} icon={<ChevronDown size={iconSize.inline} color={palette.textSecondary} />} />
        {onSelectMonth ? <CompactAction label="Next month" variant="icon" disabled={month >= months.currentMonth} onPress={() => onSelectMonth(shiftMonth(month, 1))} icon={<ChevronRight size={iconSize.inline} color={palette.textSecondary} />} /> : null}
      </View>
      <CompactAction label={coverageLabels[coverage.status]} accessibilityLabel={'Statement coverage, ' + coverageLabels[coverage.status]}
        onPress={onCoverage} icon={<CoverageMark status={coverage.status} />} />
    </View>
    {first ? <ReviewCard>
      <View style={{ alignItems: 'center', gap: space.contentGap }}>
        <FileText size={iconSize.large} color={palette.brandPrimary} />
        <ReviewText kind="metric">Your first monthly review</ReviewText>
        <ReviewText kind="support">Import statements to see how {name} went.</ReviewText>
      </View>
      {['Identify your cards and wallets', 'Import statements', 'Check coverage'].map((step, index) =>
        <View key={step} style={reviewRow}><ReviewText kind="emphasis" tone="brand">{index + 1}</ReviewText><ReviewText grow>{step}</ReviewText></View>,
      )}
      {onImport ? <PrimaryButton label="Import statement" onPress={onImport} /> : null}
    </ReviewCard> : !complete ? <>
      <InlineAlert tone={coverage.status === 'in_progress' ? 'info' : 'warning'}
        title={coverage.status === 'incomplete' ? name + ' is missing a statement' : name + ' coverage is ' + coverageLabels[coverage.status].toLowerCase()}
        action={onImport ? { label: 'Import statement', onPress: onImport } : undefined} />
      <ReviewCard highlighted>
        <ReviewText kind="title">Partial spending</ReviewText>
        <ReviewText kind="metric" numeric>{peso(report.actual)} recorded</ReviewText>
        <ReviewText kind="support" numeric>Monthly budget {peso(report.allocated)}</ReviewText>
      </ReviewCard>
      <ReviewCard>
        {overruns.length ? <><ReviewText kind="title">{overruns.length === 1 ? 'Confirmed overrun' : 'Confirmed overruns'}</ReviewText>
          {breakdown(overruns, false)}<Divider /></> : null}
        <ReviewLink label="View recorded expenses" onPress={onExpenses} />
      </ReviewCard>
    </> : <>
      {gap ? <InlineAlert tone="warning" title={monthTitle(gap.month) + ' ' + coverageLabels[gap.status].toLowerCase()}
        action={{ label: onImportGap ? 'Import' : 'Coverage', onPress: onImportGap ?? onCoverageGap ?? onCoverage }} /> : null}
      <ReviewCard highlighted>
        {status !== 'unreviewed' ? <View style={reviewRow}>
          {status === 'reviewed' ? <Check color={palette.statePositive} size={iconSize.button} /> : <CircleAlert color={palette.stateWarning} size={iconSize.button} />}
          <ReviewText tone={status === 'reviewed' ? 'positive' : 'warning'}>{name} {status}</ReviewText>
        </View> : null}
        {status === 'updated' && acknowledgement ? <ReviewText kind="support">Previously reviewed {acknowledgement.acknowledgedAt.slice(0, 10)}</ReviewText> : null}
        {status === 'updated' && changes?.totals ? <ReviewText kind="support">Recorded spending changed from {peso(changes.totals.before.actual)} to {peso(changes.totals.after.actual)}.</ReviewText> : null}
        {status === 'updated' && changes?.categories.map(change => <ReviewText key={change.categoryId} kind="support">
          {report.categories.find(category => category.categoryId === change.categoryId)?.name ?? 'Category'}{categoryChangeText(change)}
        </ReviewText>)}
        {status === 'updated' && changes?.coverage ? <ReviewText kind="support">Statement coverage changed.</ReviewText> : null}
        {status === 'updated' && changes?.findings ? <ReviewText kind="support">Findings changed.</ReviewText> : null}
        <View style={reviewSplit}>
          <View style={{ flex: 1, gap: space.rowGap }}>
            <ReviewText kind="title">{totalOver ? 'Over monthly budget' : overruns.length ? overruns.length + (overruns.length === 1 ? ' category over budget' : ' categories over budget')
              : Number(report.allocated) > 0 && !findings.length ? 'All categories within budget' : 'Monthly spending'}</ReviewText>
            <ReviewText kind="metric" tone={totalOver ? 'negative' : undefined} numeric>{totalOver ? absolutePeso(report.variance) + ' over' :
              largest ? <>{largest.name} <ReviewText kind="metric" tone="negative" numeric>{peso(largest.variance)} over</ReviewText></> :
              peso(report.actual) + ' spent'}</ReviewText>
            <ReviewText numeric>{totalOver || largest ? peso(report.actual) + ' of ' : 'of '}{peso(report.allocated)}</ReviewText>
            {totalOver && largest ? <ReviewText kind="support">{overruns.length} over · {largest.name} {peso(largest.variance)} over</ReviewText> : null}
            {!totalOver && Number(report.variance) < 0 ? <ReviewText kind="support" numeric>{absolutePeso(report.variance)} under budget</ReviewText> : null}
            {!totalOver && Number(report.variance) === 0 && Number(report.allocated) > 0 ? <ReviewText kind="support">On budget overall</ReviewText> : null}
          </View>
          {report.utilizationPercent !== null ? <Ring percent={report.utilizationPercent} /> : null}
        </View>
        {findings.length ? <><Divider /><ReviewLink label={findings.length + (findings.length === 1 ? ' finding' : ' findings') + (critical ? ' · ' + critical + ' critical' : '')} onPress={() => onFindings()} /></> : null}
        {streak && streak > 1 && !findings.length ? <><Divider /><ReviewText tone="brand">{streak} months within budget</ReviewText></> : null}
        {firstComplete ? <ReviewText kind="support">Your first complete month compares spending with your plan. Import earlier statements whenever you want to compare months.</ReviewText> : null}
      </ReviewCard>
      {displayedHabits.length > 0 ? <ReviewCard>
        {onHabits ? <ReviewLink label="Spending habits" onPress={() => onHabits()} />
          : <ReviewText kind="title">Spending habits</ReviewText>}
        {displayedHabits.map(entry => {
          const item = entry.item;
          const category = report.categories.find(candidate => candidate.categoryId === item.categoryId);
          const label = 'Reduce ' + (category?.name ?? 'category') + ' spending';
          const latest = entry.kind === 'habit' ? entry.item.progress.months.at(-1) : undefined;
          return <View key={entry.kind + ':' + item.categoryId} style={{ gap: space.rowGap }}>
            <Divider />
            {onHabits ? <ReviewLink label={label} onPress={() => {
              if (entry.kind === 'habit') onHabits(entry.item.id);
              else onHabits(undefined, entry.item.categoryId);
            }}>
              {category && <ReviewCategoryIcon category={category} />}
              <ReviewText grow>{label}</ReviewText>
            </ReviewLink> : <ReviewText>{label}</ReviewText>}
            {entry.kind === 'habit' ? <View style={{ ...reviewSplit, flexWrap: 'wrap' }}>
              <View style={{ flexShrink: 1, gap: space.rowGap }}>
                <ReviewText kind="support" tone={entry.item.outcome === 'resolved' ? 'positive' : undefined}>
                  {entry.item.outcome ? outcomeLabels[entry.item.outcome] : progressLabels[entry.item.progress.status]}{latest ? ' · ' + monthTitle(latest.month) : ''}
                </ReviewText>
                <ReviewText kind="support" tone={Number(latest?.changeFromBaseline) > 0 ? 'negative' : undefined}>{habitSummary(entry.item)}</ReviewText>
              </View>
              <TrendSparkline values={[Number(entry.item.baseline.patternActual), ...entry.item.progress.months.map(point => Number(point.patternActual))]} />
            </View> : null}
            {entry.kind === 'suggestion' ? <ReviewText kind="support">Suggested · {monthTitle(entry.item.firstIdentifiedMonth)}</ReviewText> : null}
          </View>;
        })}
        {onHabits && activeCount > 3 ? <ReviewLink label={'View all ' + activeCount + ' habits'} onPress={() => onHabits()} /> : null}
      </ReviewCard> : onHabits ? <ReviewLink label="Spending habits" onPress={() => onHabits()} /> : null}
      {overruns.length ? <ReviewCard><ReviewLink label="Over budget" onPress={() => onFindings('critical')} />
        {breakdown(overruns, true)}
      </ReviewCard> : null}
      {opportunities ? <ReviewCard>
        <ReviewText kind="title">Opportunities</ReviewText>
        <ReviewLink label={opportunities + (opportunities === 1 ? ' underused budget' : ' underused budgets')} onPress={() => onFindings('opportunity')}>
          <Target color={palette.brandPrimary} size={iconSize.action} />
          <ReviewText grow tone="brand">{opportunities} {opportunities === 1 ? 'underused budget' : 'underused budgets'}</ReviewText>
        </ReviewLink>
      </ReviewCard> : null}
      <ReviewLink label="View monthly report" onPress={onReport} />
      {status !== 'reviewed' && onAcknowledge ? <PrimaryButton label={'Mark ' + name + ' as reviewed'} onPress={onAcknowledge} /> : null}
    </>}
  </>;
}
