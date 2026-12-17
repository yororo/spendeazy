import { useCallback, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { confirmCoverage, financialAccountMonth, loadCoverageSettings, revokeCoverage } from '@/api/financial-accounts-api-client';
import { loadMonthlyReview, loadReviewMonths } from '@/api/monthly-review-api-client';
import { useAuthorizedClient } from '@/application/authorized-client';
import { useSpaces } from '@/application/spaces/provider';
import { CompactAction, SecondaryButton } from '@/components/buttons';
import { Screen, SupportingText } from '@/components/screen';
import { SpaceStatus } from '@/components/space-status';
import { CoverageDetailsView } from '@/features/coverage/coverage-details-view';
import { MonthPickerSheet, monthTitle } from '@/features/coverage/month-picker-sheet';

export default function StatementCoverageScreen() {
  const { month, spaceId } = useLocalSearchParams<{ month: string; spaceId?: string }>();
  const { active } = useSpaces();
  const router = useRouter();
  if (!active || (spaceId && spaceId !== active.id) || !financialAccountMonth.test(month ?? '')) {
    return <Screen title="Statement coverage" onBack={router.back}><SupportingText>Select a month in your active Space.</SupportingText></Screen>;
  }
  return <CoverageMonth key={active.id + ':' + month} spaceId={active.id} month={month} writable={active.status === 'active' && active.accessLevel === 'write'} />;
}

function CoverageMonth({ spaceId, month, writable }: { spaceId: string; month: string; writable: boolean }) {
  const router = useRouter();
  const options = useAuthorizedClient();
  const [nonce, refresh] = useState(0);
  const [failed, setFailed] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [data, setData] = useState<{
    review: Awaited<ReturnType<typeof loadMonthlyReview>>;
    settings: Awaited<ReturnType<typeof loadCoverageSettings>>;
    months: Awaited<ReturnType<typeof loadReviewMonths>>;
  } | null>(null);
  useFocusEffect(useCallback(() => {
    let live = true;
    void Promise.all([loadMonthlyReview(options, spaceId, month), loadCoverageSettings(options, spaceId), loadReviewMonths(options, spaceId)])
      .then(([review, settings, months]) => { if (live && options.isCurrent()) { setData({ review, settings, months }); setFailed(false); } })
      .catch(() => { if (live && options.isCurrent()) setFailed(true); });
    return () => { live = false; };
  }, [options, spaceId, month, nonce]));
  return <Screen title="Statement coverage" headerAccessory={<SpaceStatus readOnly />} onBack={router.back}>
    {data ? <>
      <CompactAction label={monthTitle(month)} onPress={() => setShowPicker(true)} />
      <CoverageDetailsView coverage={data.review.report.coverage} accounts={data.settings.accounts}
        confirmations={data.settings.confirmations.filter(item => item.fromDate.slice(0, 7) <= month && item.toDate.slice(0, 7) >= month)}
        onImport={writable ? () => router.push('/import-statement') : undefined}
        onConfirm={writable ? async (accountId, gap, reason) => { await confirmCoverage(options, spaceId, accountId, gap, reason); refresh(value => value + 1); } : undefined}
        onRevoke={writable ? async item => { await revokeCoverage(options, spaceId, item.accountId, item.id); refresh(value => value + 1); } : undefined} />
      {showPicker ? <MonthPickerSheet selected={month} options={data.months} onDismiss={() => setShowPicker(false)}
        onSelect={selected => { setShowPicker(false); router.setParams({ month: selected }); }} /> : null}
    </> : failed ? null : <SupportingText>Loading coverage…</SupportingText>}
    {failed ? <><SupportingText>Coverage could not be loaded.</SupportingText><SecondaryButton label="Retry" onPress={() => refresh(value => value + 1)} /></> : null}
  </Screen>;
}
