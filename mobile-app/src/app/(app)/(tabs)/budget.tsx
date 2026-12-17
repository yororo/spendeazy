import { useCallback, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { ReviewHeader } from '@/components/review-header';
import { useSpaces } from '@/application/spaces/provider';
import { BudgetPlanView, currentBudgetMonth } from '@/features/categories/scheduled-budget-view';
import { useBudgetPlan } from '@/features/categories/use-budget-plan';

export default function BudgetScreen() {
  const router = useRouter();
  const { active, loading, error, refresh } = useSpaces();
  const [month, setMonth] = useState(currentBudgetMonth);
  const { state, reload } = useBudgetPlan(active?.id ?? null, month);
  const focused = useRef(false);
  useFocusEffect(useCallback(() => {
    if (focused.current) reload();
    focused.current = true;
  }, [reload]));
  function open(at: string, categoryId?: string) {
    if (active) router.push({ pathname: '/category-editor', params: { spaceId: active.id, month: at, ...(categoryId ? { categoryId } : {}) } });
  }

  return (
    <BudgetPlanView
      key={active?.id ?? 'no-space'}
      rows={state.data}
      month={month}
      onMonth={setMonth}
      loading={(active !== null && state.data === null && state.error === null) || (loading && !error)}
      refreshing={state.data !== null && state.loading}
      error={state.error ?? error}
      spaceStatus={<ReviewHeader compact />}
      onForecast={active ? () => router.push({ pathname: '/annual-report', params: { sourceSpaceId: active.id } }) : undefined}
      onRetry={active ? reload : () => void refresh()}
      onCreate={active?.status === 'active' && active.accessLevel === 'write' ? () => open(month) : undefined}
      onOpen={(categoryId, at) => open(at, categoryId)}
    />
  );
}
