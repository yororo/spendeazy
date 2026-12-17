import { useCategoryInvestigation } from '@/features/home/use-category-investigation';
import { progressLabels } from '@/features/habits/habit-model';
import { monthTitle } from '@/features/coverage/month-picker-sheet';
import { InvestigationActions, InvestigationPurchaseSheet } from '@/features/home/investigation-actions';

import { useLocalSearchParams, useRouter } from 'expo-router';
import { financialAccountMonth } from '@/api/financial-accounts-api-client';
import { useAuthorizedClient } from '@/application/authorized-client';
import { useSpaces } from '@/application/spaces/provider';
import { SecondaryButton } from '@/components/buttons';
import { Screen, SupportingText } from '@/components/screen';
import { SpaceStatus } from '@/components/space-status';
import { CategoryInvestigationView } from '@/features/home/category-investigation-view';

export default function CategoryInvestigationScreen() {
  const { spaceId, month, categoryId } = useLocalSearchParams<{ spaceId?: string; month?: string; categoryId?: string }>();
  const { active } = useSpaces();
  const options = useAuthorizedClient();
  const router = useRouter();
  if (!spaceId || active?.id !== spaceId || options.scope.spaceId !== spaceId || !month || !financialAccountMonth.test(month) || !categoryId || !/^[1-9][0-9]{0,18}$/.test(categoryId)) {
    return <Screen title="Category" onBack={router.back}><SupportingText>Select a Category in your active Space.</SupportingText></Screen>;
  }
  return <InvestigationRoute key={[options.scope.generation, spaceId, month, categoryId].join(':')} spaceId={spaceId} month={month} categoryId={categoryId} />;
}

function InvestigationRoute({ spaceId, month, categoryId }: { spaceId: string; month: string; categoryId: string }) {
  const router = useRouter();
  const { data, habit, purchase, writable, setWindow, setPurchaseId, changeExceptional } = useCategoryInvestigation(spaceId, month, categoryId);
  const assessedMonth = habit?.progress.months.at(-1)?.month;
  const progress = habit ? progressLabels[habit.progress.status] + (assessedMonth ? ' · ' + monthTitle(assessedMonth) : '') : undefined;
  return <Screen title={data.value?.investigation.category.name ?? 'Category'} onBack={router.back} headerAccessory={<SpaceStatus readOnly />}
    onRefresh={data.refresh} refreshing={data.refreshing}>
    {data.value ? <CategoryInvestigationView data={data.value.investigation} window={data.value.window} onWindow={setWindow}
      onExpense={setPurchaseId}
      actions={<InvestigationActions categoryName={data.value.investigation.category.name} progress={progress}
        habit={habit ? () => router.push({ pathname: '/spending-habits', params: { spaceId, habitId: habit.id } }) : undefined}
        onCommit={writable && data.value.canCommit ? () => router.push({ pathname: '/spending-habits', params: { spaceId, findingCategoryId: categoryId, findingMonth: month } }) : undefined}
        onBudget={() => router.push({ pathname: '/category-editor', params: { spaceId, categoryId, month } })} />} />
      : data.failed ? <><SupportingText>Category investigation could not be loaded.</SupportingText><SecondaryButton label="Retry" onPress={data.refresh} /></>
        : <SupportingText>Loading investigation…</SupportingText>}
    {purchase ? <InvestigationPurchaseSheet key={purchase.id} purchase={purchase} onDismiss={() => setPurchaseId(undefined)}
      onExpense={() => {
        setPurchaseId(undefined);
        router.push({ pathname: '/expense/[expenseId]', params: { expenseId: purchase.id, sourceSpaceId: spaceId } });
      }}
      onExceptional={writable ? changeExceptional : undefined} /> : null}
  </Screen>;
}


