import { useCallback } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { financialAccountMonth } from '@/api/financial-accounts-api-client';
import { loadMonthlyReview } from '@/api/monthly-review-api-client';
import { useAuthorizedClient } from '@/application/authorized-client';
import { useSpaces } from '@/application/spaces/provider';
import { SecondaryButton } from '@/components/buttons';
import { Screen, SupportingText } from '@/components/screen';
import { SpaceStatus } from '@/components/space-status';
import { monthTitle } from '@/features/coverage/month-picker-sheet';
import { severities, type FindingFilter } from '@/features/home/monthly-review-model';
import { FindingsView } from '@/features/home/review-findings-view';
import { peso, ReviewCard, ReviewCategoryIcon, ReviewLink, ReviewText } from '@/features/home/monthly-review-ui';
import { useFocusedReviewData } from '@/features/home/use-focused-review-data';

export default function ReviewFindingsScreen() {
  const { spaceId, month, filter, mode } = useLocalSearchParams<{ spaceId?: string; month?: string; filter?: FindingFilter; mode?: string }>();
  const { active } = useSpaces();
  const options = useAuthorizedClient();
  const router = useRouter();
  if (!spaceId || active?.id !== spaceId || options.scope.spaceId !== spaceId || !month || !financialAccountMonth.test(month)) {
    return <Screen title="Findings" onBack={router.back}><SupportingText>Select a month in your active Space.</SupportingText></Screen>;
  }
  return <FindingsRoute key={options.scope.generation + ':' + spaceId + ':' + month}
    spaceId={spaceId} month={month} writable={active.status === 'active' && active.accessLevel === 'write'} filter={filter && filter !== 'all' && severities.includes(filter) ? filter : 'all'} reportMode={mode === 'report'} />;
}

function FindingsRoute({ spaceId, month, filter, reportMode, writable }: { writable: boolean; spaceId: string; month: string; filter: FindingFilter; reportMode: boolean }) {
  const router = useRouter();
  const options = useAuthorizedClient();
  const load = useCallback(() => loadMonthlyReview(options, spaceId, month), [options, spaceId, month]);
  const data = useFocusedReviewData(load, options.isCurrent);
  const openCategory = (categoryId: string) => router.push({ pathname: '/category-investigation', params: { categoryId, month, spaceId } });
  const report = data.value?.report;
  const title = monthTitle(month).split(' ')[0] + (reportMode ? ' report' : ' findings');
  return <Screen title={title} onBack={router.back} headerAccessory={<SpaceStatus readOnly />} onRefresh={data.refresh} refreshing={data.refreshing}>
    {report ? reportMode ? <>
      <ReviewCard>
        <ReviewText kind="metric" numeric>{peso(report.actual)} spent</ReviewText>
        <ReviewText numeric>{peso(report.allocated)} budgeted</ReviewText>
      </ReviewCard>
      <ReviewCard><ReviewText kind="title">Categories</ReviewText>
        {report.categories.map(category => <ReviewLink key={category.categoryId} label={category.name} onPress={() => openCategory(category.categoryId)}>
          <ReviewCategoryIcon category={category} />
          <ReviewText grow>{category.name}</ReviewText>
          <ReviewText numeric>{peso(category.actual)}</ReviewText>
        </ReviewLink>)}
      </ReviewCard>
    </> : <FindingsView report={report} initialFilter={filter} onCategory={openCategory}
      onStartHabit={writable && report.coverage.status === 'complete' ? categoryId => router.push({
        pathname: '/spending-habits', params: { spaceId, findingCategoryId: categoryId, findingMonth: month },
      }) : undefined} />
      : data.failed ? <><SupportingText>Findings could not be loaded.</SupportingText><SecondaryButton label="Retry" onPress={data.refresh} /></>
        : <SupportingText>Loading monthly review…</SupportingText>}
  </Screen>;
}
