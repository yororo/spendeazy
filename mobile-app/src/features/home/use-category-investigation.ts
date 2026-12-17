import { useCallback, useState } from 'react';
import { createExpenseApiClient } from '@/api/expense-api-client';
import { loadCategoryInvestigation, loadMonthlyReview, loadReviewMonths, loadSpendingHabits } from '@/api/monthly-review-api-client';
import { ExpenseApiError } from '@/api/request-failure';
import { useAuthorizedClient } from '@/application/authorized-client';
import { useSpaces } from '@/application/spaces/provider';
import { noteManualExpenseSaved } from '@/features/expenses/browse-state';
import type { HistoryWindow } from './category-investigation-view';
import { useFocusedReviewData } from './use-focused-review-data';

export function useCategoryInvestigation(spaceId: string, month: string, categoryId: string) {
  const options = useAuthorizedClient();
  const { active } = useSpaces();
  const writable = active?.id === spaceId && active.status === 'active' && active.accessLevel === 'write';
  const [window, setWindow] = useState<HistoryWindow>('6');
  const [purchaseId, setPurchaseId] = useState<string>();
  const load = useCallback(async () => {
    const [investigation, habits, review, months] = await Promise.all([
      loadCategoryInvestigation(options, spaceId, month, categoryId, window),
      loadSpendingHabits(options, spaceId),
      writable ? loadMonthlyReview(options, spaceId, month) : undefined,
      writable ? loadReviewMonths(options, spaceId) : undefined,
    ]);
    return {
      window, investigation,
      habit: habits.ongoing.find(item => item.categoryId === categoryId),
      canCommit: Boolean(months?.latestCompleteMonth && review?.report.findings.some(item => item.categoryIds.includes(categoryId))),
    };
  }, [options, spaceId, month, categoryId, window, writable]);
  const data = useFocusedReviewData(load, options.isCurrent);
  const purchase = data.value?.investigation.expenses.find(item => item.id === purchaseId);
  const habit = data.value?.habit;



  async function changeExceptional(exceptional: boolean) {
    if (!purchase || !writable || !options.isCurrent()) return;
    const expenses = createExpenseApiClient(options);
    try {
      const current = await expenses.getExpense(spaceId, purchase.id);
      if (!options.isCurrent()) return;
      if (current.deletedAt || current.categoryId !== categoryId || !current.expenseDate.startsWith(month + '-') ||
          Boolean(current.exceptional) !== purchase.exceptional) {
        throw new ExpenseApiError(409, 'STALE_EDIT', 'This purchase changed. Review the updated purchase.');
      }
      await expenses.updateExpense(spaceId, purchase.id, { exceptional, expectedRevision: current.revision });
      if (options.isCurrent()) noteManualExpenseSaved();
    } finally {
      if (options.isCurrent()) data.refresh();
    }
  }

  return { data, habit, purchase, writable, setWindow, setPurchaseId, changeExceptional };
}
