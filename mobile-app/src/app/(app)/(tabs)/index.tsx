import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { financialAccountMonth } from '@/api/financial-accounts-api-client';
import { useAuthorizedClient } from '@/application/authorized-client';
import { dismissRecoveryAnnouncement, useSessionSnapshot } from '@/application/session-runtime';
import { useSpaces } from '@/application/spaces/provider';
import { ReviewHeader } from '@/components/review-header';
import { PrimaryButton, SecondaryButton } from '@/components/buttons';
import { ChoiceSheet } from '@/components/choice-sheet';
import { Screen, SupportingText } from '@/components/screen';
import { MonthPickerSheet } from '@/features/coverage/month-picker-sheet';
import { MonthlyHomeView } from '@/features/home/monthly-home-view';
import { useMonthlyHome } from '@/features/home/use-monthly-home';

export default function HomeScreen() {
  const { active } = useSpaces();
  const options = useAuthorizedClient();
  return active && options.scope.spaceId === active.id
    ? <ScopedHome key={options.scope.generation + ':' + active.id} spaceId={active.id} shared={active.kind === 'shared'} writable={active.status === 'active' && active.accessLevel === 'write'} />
    : <Screen title="Home" header={<ReviewHeader />}><SupportingText>Loading Space…</SupportingText></Screen>;
}

function ScopedHome({ spaceId, writable, shared }: { spaceId: string; writable: boolean; shared: boolean }) {
  const router = useRouter();
  const session = useSessionSnapshot();
  const params = useLocalSearchParams<{ spaceId?: string; month?: string }>();
  const requested = params.spaceId === spaceId && financialAccountMonth.test(params.month ?? '') ? params.month : undefined;
  const [showPicker, setShowPicker] = useState(false);
  const data = useMonthlyHome(spaceId, writable, requested);
  const { value, gap, streak, confirmation } = data;
  const report = value?.review.report;
  const month = report?.month;
  const context = { month, spaceId };
  const importStatement = writable ? () => router.push('/import-statement') : undefined;
  return <Screen title="Home" header={<ReviewHeader />} refreshing={data.refreshing} onRefresh={data.refresh}>
    {session.announceRecovery ? <>
      <SupportingText>Private work from this session is still here for the same Google account.</SupportingText>
      <SecondaryButton label="Dismiss" onPress={dismissRecoveryAnnouncement} />
    </> : null}
    {value && report ? <>
      <MonthlyHomeView review={value.review} months={value.months} habits={value.habits} streak={streak}
        onMonth={() => setShowPicker(true)} onSelectMonth={selected => router.setParams({ spaceId, month: selected })} onCoverage={() => router.push({ pathname: '/statement-coverage', params: context })}
        onImport={importStatement} onImportGap={gap ? importStatement : undefined} onCoverageGap={gap ? () => router.push({ pathname: '/statement-coverage', params: { month: gap.month, spaceId } }) : undefined}
        onExpenses={() => router.push({ pathname: '/home-expenses', params: { sourceSpaceId: spaceId, fromDate: report.fromDate, toDate: report.toDate } })}
        onFindings={filter => router.push({ pathname: '/review-findings', params: { ...context, filter } })}
        onCategory={categoryId => router.push({ pathname: '/category-investigation', params: { ...context, categoryId } })}
        onReport={() => router.push({ pathname: '/review-findings', params: { ...context, mode: 'report' } })}
        onHabits={(habitId, suggestionId) => router.push({ pathname: '/spending-habits', params: { spaceId, habitId, suggestionId } })}
        onAcknowledge={data.requestAcknowledgement}
      />
      {showPicker ? <MonthPickerSheet selected={report.month} options={value.months} onDismiss={() => setShowPicker(false)}
        onSelect={selected => { setShowPicker(false); router.setParams({ spaceId, month: selected }); }} /> : null}
      {confirmation ? <ChoiceSheet title="Mark month as reviewed?" showClose visible onDismiss={confirmation.dismiss}>
        <SupportingText>{shared ? 'Both members will see that this month was reviewed.' : 'Save this review in your Personal Space.'}</SupportingText>
        {confirmation.failed ? <SupportingText>Review could not be saved. Close and refresh the latest results.</SupportingText> : null}
        <PrimaryButton label="Mark reviewed" busy={confirmation.saving} onPress={confirmation.confirm} />
      </ChoiceSheet> : null}
    </> : data.failed ? <>
      <SupportingText>Monthly review could not be loaded.</SupportingText>
      <SecondaryButton label="Retry" onPress={data.refresh} />
    </> : <SupportingText>Loading monthly review…</SupportingText>}
  </Screen>;
}
