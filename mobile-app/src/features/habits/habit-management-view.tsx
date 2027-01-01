import { comparisonChart, radius, space } from '@/constants/theme';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import type { SpendingHabits } from '@/api/monthly-review-api-client';
import { CompactAction, PrimaryButton, SecondaryButton } from '@/components/buttons';
import { ChoiceSheet } from '@/components/choice-sheet';
import { monthTitle } from '@/features/coverage/month-picker-sheet';
import { absolutePeso, Divider, peso, ReviewCard, ReviewLink, ReviewText, reviewRow, reviewSplit } from '@/features/home/monthly-review-ui';
import { shiftMonth } from '@/features/home/home-format';
import { useAppTheme } from '@/navigation/app-theme';
import { outcomeLabels, progressLabels, suggestionReason, type Habit, type HabitDecision, type HabitMonth, type Suggestion } from './habit-model';

type Selection =
  | { kind: 'habit'; item: Habit }
  | { kind: 'stop'; item: Habit }
  | { kind: 'suggestion'; item: Suggestion }
  | { kind: 'finding'; item: FindingEvidence };
type Tab = 'Ongoing' | 'Suggested' | 'History';
export type FindingEvidence = { categoryId: string; sourceMonth: string; baseline: HabitMonth; explanations: string[] };
const tabs: Tab[] = ['Ongoing', 'Suggested', 'History'];

export function HabitManagementView({ data, month, shared, name, initial, onDecision, onInvestigate }: {
  data: SpendingHabits;
  month?: string;
  shared: boolean;
  name(id: string): string;
  initial?: Selection;
  onDecision?: (decision: HabitDecision) => Promise<void>;
  onInvestigate?: (categoryId: string, month: string) => void;
}) {
  const [tab, setTab] = useState<Tab>(initial?.kind === 'suggestion' ? 'Suggested'
    : initial?.kind === 'habit' && initial.item.outcome ? 'History' : 'Ongoing');
  const [selected, setSelected] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const inFlight = useRef(false);
  const select = (item?: Selection) => { setFailed(false); setSelected(item); };
  const save = async (decision: HabitDecision) => {
    if (!onDecision || inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setFailed(false);
    try {
      await onDecision(decision);
      select();
      setTab(decision.kind === 'stop' ? 'History' : decision.kind === 'dismiss' ? 'Suggested' : 'Ongoing');
    } catch {
      setFailed(true);
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };
  const habitRows = (items: Habit[]) => items.map((item, index) => <View key={item.id}>
    {index > 0 ? <Divider /> : null}
    <ReviewLink label={habitTitle(name(item.categoryId))} onPress={() => select({ kind: 'habit', item })}>
      <View style={{ flex: 1, paddingVertical: space.inline, gap: space.rowGap }}>
        <ReviewText>{habitTitle(name(item.categoryId))}</ReviewText>
        <ReviewText kind="support">{item.outcome
          ? outcomeLabels[item.outcome] + ' · ' + formatDate(item.endedAt)
          : habitSummary(item)}</ReviewText>
      </View>
    </ReviewLink>
  </View>);
  const sharedEffect = shared ? 'Both members of this Shared Space will see this change.' : 'This change applies to your Personal Space.';
  const selectionName = selected ? name(selected.item.categoryId) : '';
  return <>
    {month ? <ReviewText kind="support">Progress through {monthTitle(month)}</ReviewText> : null}
    <View style={{ ...reviewRow, flexWrap: 'wrap', gap: space.fieldLabelGap }}>
      {tabs.map(item => <CompactAction key={item} label={item} selected={item === tab} onPress={() => setTab(item)} />)}
    </View>
    {tab === 'Ongoing' ? <>
      {data.ongoing.length ? <ReviewText kind="title">Ongoing · {data.ongoing.length}</ReviewText> : null}
      <ReviewCard>{data.ongoing.length ? habitRows(data.ongoing) : <><ReviewText kind="title">No ongoing habits</ReviewText>
        {data.suggestions.length ? <ReviewLink label="View suggestions" onPress={() => setTab('Suggested')} />
          : <ReviewText kind="support">Review complete months to find spending patterns.</ReviewText>}</>}</ReviewCard>
    </> : null}
    {tab === 'Suggested' ? <>
      <ReviewText kind="title">Suggested · {data.suggestions.length}</ReviewText>
      <ReviewCard>{data.suggestions.length ? data.suggestions.map((item, index) => <View key={item.categoryId}>
        {index > 0 ? <Divider /> : null}
        <ReviewLink label={habitTitle(name(item.categoryId))} onPress={() => select({ kind: 'suggestion', item })}>
          <View style={{ flex: 1, paddingVertical: space.inline, gap: space.rowGap }}>
            <ReviewText>{habitTitle(name(item.categoryId))}</ReviewText>
            <ReviewText kind="support">{suggestionReason(item)}</ReviewText>
          </View>
        </ReviewLink>
      </View>) : <ReviewText kind="support">No suggested habits.</ReviewText>}</ReviewCard>
    </> : null}
    {tab === 'History' ? <>
      <ReviewText kind="title">Past commitments</ReviewText>
      <ReviewCard>{data.history.length ? habitRows(data.history) : <ReviewText kind="support">No past commitments.</ReviewText>}</ReviewCard>
      <ReviewText kind="title">Dismissed suggestions</ReviewText>
      <ReviewCard>{data.dismissals.length ? data.dismissals.map((item, index) => <View style={{ gap: space.fieldLabelGap }} key={item.id}>
        {index > 0 ? <Divider /> : null}
        <ReviewText>{name(item.categoryId)} · Dismissed</ReviewText>
        <ReviewText kind="support">{formatDate(item.dismissedAt)} · {suggestionReason(item.suggestion)}</ReviewText>
        <ReviewText kind="support">Hidden for one complete month. The underlying finding stays available.</ReviewText>
      </View>) : <ReviewText kind="support">No dismissed suggestions.</ReviewText>}</ReviewCard>
    </> : null}
    {selected ? <ChoiceSheet title={selected.kind === 'stop' ? 'Stop this habit?' : habitTitle(selectionName)} showClose visible
      onDismiss={() => { if (!inFlight.current) select(); }}>
      {selected.kind === 'stop' ? <>
        <ReviewText>This ends the {selectionName} commitment{shared ? ' for both members of this Shared Space' : ''}. Your progress stays in History.</ReviewText>
        <PrimaryButton label="Confirm discontinuation" busy={saving} onPress={() => void save({ kind: 'stop', habitId: selected.item.id })} />
        <SecondaryButton label="Keep working on this" disabled={saving} onPress={() => select({ kind: 'habit', item: selected.item })} />
      </> : selected.kind === 'habit' ? <>
        <HabitProgress item={selected.item} />
        {onInvestigate ? <PrimaryButton label={'Investigate ' + selectionName} onPress={() => {
          onInvestigate(selected.item.categoryId, selected.item.progress.months.at(-1)?.month ?? selected.item.baseline.month);
          select();
        }} /> : null}
        {onDecision && !selected.item.outcome ? <SecondaryButton label="Stop working on this habit" onPress={() => select({ kind: 'stop', item: selected.item })} /> : null}
      </> : selected.kind === 'suggestion' ? <>
        <ReviewText>{suggestionReason(selected.item)}</ReviewText>
        <ReviewText kind="support">First identified {monthTitle(selected.item.firstIdentifiedMonth)}</ReviewText>
        <HabitChart points={selected.item.evidence} />
        <MonthAmounts point={selected.item.assessment} />
        <Assessment month={selected.item.nextAssessmentMonth} />
        {onDecision ? <>
          <ReviewText kind="support">{sharedEffect} The latest complete month becomes the baseline.</ReviewText>
          <PrimaryButton label="Start working on this" busy={saving} onPress={() => void save({
            kind: 'accept', categoryId: selected.item.categoryId, month: selected.item.firstIdentifiedMonth,
          })} />
          <SecondaryButton label="Dismiss suggestion" disabled={saving} onPress={() => void save({
            kind: 'dismiss', categoryId: selected.item.categoryId, month: selected.item.firstIdentifiedMonth,
          })} />
        </> : null}
      </> : selected.kind === 'finding' ? <>
        <ReviewText kind="support">Finding from {monthTitle(selected.item.sourceMonth)}</ReviewText>
        {selected.item.explanations.map(explanation => <ReviewText key={explanation}>{explanation}</ReviewText>)}
        <MonthAmounts point={selected.item.baseline} />
        <Assessment month={shiftMonth(selected.item.baseline.month, 1)} />
        <ReviewText kind="support">{sharedEffect} The latest complete month becomes the baseline.</ReviewText>
        {onDecision ? <PrimaryButton label="Start working on this" busy={saving} onPress={() => void save({
          kind: 'initiate', categoryId: selected.item.categoryId, month: selected.item.sourceMonth,
        })} /> : null}
      </> : null}
      {failed ? <ReviewText tone="negative">The habit change could not be saved. Close and refresh for the latest Space activity, or try again.</ReviewText> : null}
    </ChoiceSheet> : null}
  </>;
}

const habitTitle = (name: string) => 'Reduce ' + name + ' spending';
const formatDate = (date: string | null) => date
  ? new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeZone: 'Asia/Manila' }).format(new Date(date)) : '';

function change(amount: string, month: string) {
  return Number(amount) === 0 ? 'Unchanged since ' + monthTitle(month)
    : absolutePeso(amount) + (Number(amount) < 0 ? ' less' : ' more') + ' since ' + monthTitle(month);
}

export function habitSummary(item: Habit) {
  const latest = item.progress.months.at(-1);
  return latest && latest.status !== 'awaiting_assessment'
    ? change(latest.changeFromBaseline, item.baseline.month)
    : progressLabels[item.progress.status];
}

function HabitProgress({ item }: { item: Habit }) {
  const latest = item.progress.months.at(-1);
  const status = item.outcome ? outcomeLabels[item.outcome] : 'Ongoing';
  return <>
    <ReviewText kind="support">{status}{item.endedAt ? ' · ' + formatDate(item.endedAt) : ''}</ReviewText>
    <ReviewCard>
      <ReviewText kind="metric" tone={latest?.status !== 'awaiting_assessment' && Number(latest?.changeFromBaseline) > 0 ? 'negative' : 'brand'}>{habitSummary(item)}</ReviewText>
      {latest ? <>
        {latest.status !== 'awaiting_assessment' ? <>
          <ReviewText kind="support">{monthTitle(latest.month)} · {progressLabels[latest.status]}</ReviewText>
          {latest.previousMonth && latest.changeFromPrevious !== null ? <ReviewText>{change(latest.changeFromPrevious, latest.previousMonth)}</ReviewText> : null}
        </> : null}
        <MonthAmounts point={latest} />
      </> : null}
    </ReviewCard>
    <ReviewText kind="title">Progress since starting</ReviewText>
    <HabitChart points={[item.baseline, ...item.progress.months]} baseline />
    <ReviewText kind="title">Why we started</ReviewText>
    <ReviewText>{item.origin === 'suggestion' ? 'Accepted a suggested habit' : 'Started from a Category finding'} from {monthTitle(item.sourceMonth)}.</ReviewText>
    <MonthAmounts point={item.baseline} />
    {!item.outcome ? <Assessment /> : null}
  </>;
}

function Assessment({ month }: { month?: string }) {
  return <>
    <ReviewText kind="title">Next assessment</ReviewText>
    <ReviewText kind="support">{month ? 'From ' + monthTitle(month) + ', Spendeazy ' : 'Spendeazy '}automatically compares spending with the baseline and applicable budget when a later month is complete.</ReviewText>
  </>;
}

function MonthAmounts({ point }: { point: HabitMonth }) {
  return <View style={{ gap: space.rowGap }}>
    <ReviewText numeric>{monthTitle(point.month)} · {peso(point.actual)} spent · {Number(point.allocated) > 0 ? peso(point.allocated) + ' budgeted' : 'No allocation'}</ReviewText>
    {point.patternActual !== point.actual ? <ReviewText kind="support" numeric>{peso(point.patternActual)} after exceptional expenses are removed from habit assessment</ReviewText> : null}
  </View>;
}

function HabitChart({ points, baseline = false }: { points: HabitMonth[]; baseline?: boolean }) {
  const { palette } = useAppTheme();
  const max = Math.max(1, ...points.flatMap(point => [Number(point.patternActual), Number(point.allocated)]));
  return <ReviewCard>
    <ReviewText kind="support">Line marks the applicable monthly budget.</ReviewText>
    {points.map((point, index) => {
      const actual = Math.max(0, Number(point.patternActual));
      const budget = Number(point.allocated);
      const budgetPosition = Math.min(99, 100 * budget / max);
      return <View key={point.month} style={{ gap: space.rowGap }}>
        <View style={{ ...reviewSplit, flexWrap: 'wrap' }}>
          <ReviewText kind="support">{monthTitle(point.month)}{baseline && index === 0 ? ' · Baseline' : ''}</ReviewText>
          <ReviewText numeric>{peso(point.patternActual)}{budget > 0 ? ' / ' + peso(point.allocated) : ' · No allocation'}</ReviewText>
        </View>
        <View accessible={false} style={{ height: comparisonChart.meterHeight, borderRadius: radius.badge, backgroundColor: palette.meterTrack, overflow: 'hidden' }}>
          <View style={{ width: (100 * actual / max) + '%' as `${number}%`, height: comparisonChart.meterHeight, backgroundColor: budget > 0 && actual > budget ? palette.meterExcess : palette.spendingMeter }} />
          {budget > 0 ? <View style={{ position: 'absolute', left: budgetPosition + '%' as `${number}%`, width: comparisonChart.markerWidth, height: comparisonChart.meterHeight, backgroundColor: palette.textPrimary }} /> : null}
        </View>
      </View>;
    })}
  </ReviewCard>;
}
