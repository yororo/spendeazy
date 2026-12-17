import { useCallback, useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { acknowledgeMonthlyReview, loadMonthlyReview, loadReviewMonths, loadSpendingHabits } from '@/api/monthly-review-api-client';
import { financialAccountMonth } from '@/api/financial-accounts-api-client';
import { useAuthorizedClient } from '@/application/authorized-client';
import { dismissRecoveryAnnouncement, useSessionSnapshot } from '@/application/session-runtime';
import { useSpaces } from '@/application/spaces/provider';
import { ReviewHeader } from '@/components/review-header';
import { PrimaryButton, SecondaryButton } from '@/components/buttons';
import { ChoiceSheet } from '@/components/choice-sheet';
import { Screen, SupportingText } from '@/components/screen';
import { MonthPickerSheet } from '@/features/coverage/month-picker-sheet';
import { adjacentCompleteMonths, laterCoverageGap, selectReviewMonth } from '@/features/home/monthly-review-model';
import { MonthlyHomeView } from '@/features/home/monthly-home-view';
import { useFocusedReviewData } from '@/features/home/use-focused-review-data';

export default function HomeScreen() {
  const { active } = useSpaces();
  const options = useAuthorizedClient();
  return active && options.scope.spaceId === active.id
    ? <ScopedHome key={options.scope.generation + ':' + active.id} spaceId={active.id} shared={active.kind === 'shared'} writable={active.status === 'active' && active.accessLevel === 'write'} />
    : <Screen title="Home" header={<ReviewHeader />}><SupportingText>Loading Space…</SupportingText></Screen>;
}

function ScopedHome({ spaceId, writable, shared }: { spaceId: string; writable: boolean; shared: boolean }) {
  const router = useRouter();
  const options = useAuthorizedClient();
  const session = useSessionSnapshot();
  const params = useLocalSearchParams<{ spaceId?: string; month?: string }>();
  const requested = params.spaceId === spaceId && financialAccountMonth.test(params.month ?? '') ? params.month : undefined;
  const [showPicker, setShowPicker] = useState(false);
  const [ack, setAck] = useState<{ month: string; revision: string }>();
  const [saving, setSaving] = useState(false);
  const [ackFailed, setAckFailed] = useState(false);
  const [streak, setStreak] = useState<{ revision: string; count: number }>();
  const load = useCallback(async () => {
    const [months, habits] = await Promise.all([
      loadReviewMonths(options, spaceId),
      loadSpendingHabits(options, spaceId).catch(() => undefined),
    ]);
    return { months, habits, review: await loadMonthlyReview(options, spaceId, selectReviewMonth(months, requested)) };
  }, [options, spaceId, requested]);
  const data = useFocusedReviewData(load, options.isCurrent);
  const value = data.value;
  useEffect(() => {
    if (!value || value.review.report.assessment !== 'within-plan') return;
    let live = true;
    const { month } = value.review.report;
    const revision = month + ':' + value.review.revision;
    void (async () => {
      let count = 1;
      for (const prior of adjacentCompleteMonths(value.months, month)) {
        if (!live || !options.isCurrent()) break;
        const review = await loadMonthlyReview(options, spaceId, prior);
        if (review.report.coverage.status !== 'complete' || review.report.assessment !== 'within-plan') break;
        count += 1;
      }
      if (live && options.isCurrent()) setStreak({ revision, count });
    })().catch(() => {});
    return () => { live = false; };
  }, [options, spaceId, value]);
  const report = value?.review.report;
  const month = report?.month;
  const context = { month, spaceId };
  const importStatement = writable ? () => router.push('/import-statement') : undefined;
  const gap = month && value ? laterCoverageGap(value.months, month) : undefined;
  const currentStreak = streak?.revision === month + ':' + value?.review.revision ? streak?.count : undefined;
  return <Screen title="Home" header={<ReviewHeader />} refreshing={data.refreshing} onRefresh={data.refresh}>
    {session.announceRecovery ? <>
      <SupportingText>Private work from this session is still here for the same Google account.</SupportingText>
      <SecondaryButton label="Dismiss" onPress={dismissRecoveryAnnouncement} />
    </> : null}
    {value && report && (!requested || month === selectReviewMonth(value.months, requested)) ? <>
      <MonthlyHomeView review={value.review} months={value.months} habits={value.habits} streak={currentStreak}
        onMonth={() => setShowPicker(true)} onSelectMonth={selected => router.setParams({ spaceId, month: selected })} onCoverage={() => router.push({ pathname: '/statement-coverage', params: context })}
        onImport={importStatement} onImportGap={gap ? importStatement : undefined} onCoverageGap={gap ? () => router.push({ pathname: '/statement-coverage', params: { month: gap.month, spaceId } }) : undefined}
        onExpenses={() => router.push({ pathname: '/home-expenses', params: { sourceSpaceId: spaceId, fromDate: report.fromDate, toDate: report.toDate } })}
        onFindings={filter => router.push({ pathname: '/review-findings', params: { ...context, filter } })}
        onCategory={categoryId => router.push({ pathname: '/category-investigation', params: { ...context, categoryId } })}
        onReport={() => router.push({ pathname: '/review-findings', params: { ...context, mode: 'report' } })}
        onHabits={(habitId, suggestionId) => router.push({ pathname: '/spending-habits', params: { spaceId, habitId, suggestionId } })}
        onAcknowledge={writable && report.coverage.status === 'complete' ? () => { setAckFailed(false); setAck({ month: report.month, revision: value.review.revision }); } : undefined}
      />
      {showPicker ? <MonthPickerSheet selected={report.month} options={value.months} onDismiss={() => setShowPicker(false)}
        onSelect={selected => { setShowPicker(false); router.setParams({ spaceId, month: selected }); }} /> : null}
      {ack && writable && report.coverage.status === 'complete' && ack.month === month && ack.revision === value.review.revision ? <ChoiceSheet title="Mark month as reviewed?" showClose visible onDismiss={() => { if (!saving) setAck(undefined); }}>
        <SupportingText>{shared ? 'Both members will see that this month was reviewed.' : 'Save this review in your Personal Space.'}</SupportingText>
        {ackFailed ? <SupportingText>Review could not be saved. Close and refresh the latest results.</SupportingText> : null}
        <PrimaryButton label="Mark reviewed" busy={saving} onPress={() => {
          if (saving) return;
          setSaving(true);
          setAckFailed(false);
          void acknowledgeMonthlyReview(options, spaceId, ack.month, ack.revision)
            .then(() => { if (options.isCurrent()) { setAck(undefined); data.refresh(); } })
            .catch(() => { if (options.isCurrent()) setAckFailed(true); })
            .finally(() => { if (options.isCurrent()) setSaving(false); });
        }} />
      </ChoiceSheet> : null}
    </> : data.failed ? <>
      <SupportingText>Monthly review could not be loaded.</SupportingText>
      <SecondaryButton label="Retry" onPress={data.refresh} />
    </> : <SupportingText>Loading monthly review…</SupportingText>}
  </Screen>;
}
