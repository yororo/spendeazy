import { useCallback } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { createCategoriesApiClient } from '@/api/categories-api-client';
import { financialAccountMonth } from '@/api/financial-accounts-api-client';
import { acceptSpendingHabit, discontinueSpendingHabit, dismissSpendingHabit, initiateSpendingHabit, loadMonthlyReview, loadReviewMonths, loadSpendingHabits } from '@/api/monthly-review-api-client';
import { useAuthorizedClient } from '@/application/authorized-client';
import { useSpaces } from '@/application/spaces/provider';
import { SecondaryButton } from '@/components/buttons';
import { Screen, SupportingText } from '@/components/screen';
import { SpaceStatus } from '@/components/space-status';
import { HabitManagementView, type FindingEvidence } from '@/features/habits/habit-management-view';
import type { HabitDecision } from '@/features/habits/habit-model';
import { formatFindingEvidence } from '@/features/home/monthly-review-ui';
import { useFocusedReviewData } from '@/features/home/use-focused-review-data';

const validId = (value?: string) => typeof value === 'string' && /^[1-9][0-9]{0,18}$/.test(value);
type RouteParams = { spaceId?: string; habitId?: string; suggestionId?: string; findingCategoryId?: string; findingMonth?: string };

export default function SpendingHabitsScreen() {
  const params = useLocalSearchParams<RouteParams>();
  const { active } = useSpaces();
  const options = useAuthorizedClient();
  const router = useRouter();
  if (!active || active.id !== params.spaceId || options.scope.spaceId !== active.id) {
    return <Screen title="Spending habits" onBack={router.back}><SupportingText>Select your active Space.</SupportingText></Screen>;
  }
  const writable = active.status === 'active' && active.accessLevel === 'write';
  return <HabitsRoute key={[options.scope.generation, active.id, params.habitId, params.suggestionId, params.findingCategoryId, params.findingMonth].join(':')}
    spaceId={active.id} shared={active.kind === 'shared'} writable={writable} params={params} />;
}

function HabitsRoute({ spaceId, shared, writable, params }: {
  spaceId: string; shared: boolean; writable: boolean; params: RouteParams;
}) {
  const router = useRouter();
  const options = useAuthorizedClient();
  const { habitId, suggestionId, findingCategoryId, findingMonth } = params;
  const load = useCallback(async () => {
    const [habits, categories, months] = await Promise.all([
      loadSpendingHabits(options, spaceId),
      createCategoriesApiClient(options).listCategories(spaceId),
      loadReviewMonths(options, spaceId),
    ]);
    const habit = [...habits.ongoing, ...habits.history].find(item => item.id === habitId)
      ?? habits.ongoing.find(item => item.categoryId === findingCategoryId);
    const suggestion = habits.suggestions.find(item => item.categoryId === suggestionId);
    let finding: FindingEvidence | undefined;
    if (!habit && writable && findingCategoryId && validId(findingCategoryId) && findingMonth &&
        financialAccountMonth.test(findingMonth) && months.latestCompleteMonth) {
      const source = await loadMonthlyReview(options, spaceId, findingMonth);
      const latest = findingMonth === months.latestCompleteMonth ? source : await loadMonthlyReview(options, spaceId, months.latestCompleteMonth);
      const matches = source.report.findings.filter(item => item.categoryIds.includes(findingCategoryId));
      const category = latest.report.categories.find(item => item.categoryId === findingCategoryId);
      if (matches.length && category && latest.report.coverage.status === 'complete') {
        finding = {
          categoryId: findingCategoryId,
          sourceMonth: findingMonth,
          baseline: { month: latest.report.month, actual: category.actual, allocated: category.allocated, patternActual: category.patternActual },
          explanations: [...new Set(matches.flatMap(item => item.explanations.map(formatFindingEvidence)))],
        };
      }
    }
    const initial = habit ? { kind: 'habit' as const, item: habit }
      : suggestion ? { kind: 'suggestion' as const, item: suggestion }
      : finding ? { kind: 'finding' as const, item: finding } : undefined;
    return { habits, categories, months, initial };
  }, [options, spaceId, habitId, suggestionId, findingCategoryId, findingMonth, writable]);
  const data = useFocusedReviewData(load, options.isCurrent);
  const changeHabit = async (decision: HabitDecision) => {
    if (!options.isCurrent() || !writable) throw new Error('Space changed');
    switch (decision.kind) {
      case 'accept': await acceptSpendingHabit(options, spaceId, decision.categoryId, decision.month); break;
      case 'dismiss': await dismissSpendingHabit(options, spaceId, decision.categoryId, decision.month); break;
      case 'initiate': await initiateSpendingHabit(options, spaceId, decision.categoryId, decision.month); break;
      case 'stop': await discontinueSpendingHabit(options, spaceId, decision.habitId); break;
    }
    if (options.isCurrent()) data.refresh();
  };
  return <Screen title="Spending habits" onBack={router.back} headerAccessory={<SpaceStatus readOnly />}
    onRefresh={data.refresh} refreshing={data.refreshing}>
    {data.value ? <>
      {findingCategoryId && !data.value.initial ? <SupportingText>A current Category finding and a complete baseline month are required to start a habit.</SupportingText> : null}
      <HabitManagementView data={data.value.habits} month={data.value.months.latestCompleteMonth ?? undefined}
        shared={shared} name={id => data.value?.categories.find(category => category.id === id)?.name ?? 'Category'}
        initial={data.value.initial} onDecision={writable ? changeHabit : undefined}
        onInvestigate={(categoryId, month) => router.push({ pathname: '/category-investigation', params: { spaceId, categoryId, month } })} />
    </> : data.failed ? <>
      <SupportingText>Spending habits could not be loaded.</SupportingText><SecondaryButton label="Retry" onPress={data.refresh} />
    </> : <SupportingText>Loading spending habits…</SupportingText>}
  </Screen>;
}
