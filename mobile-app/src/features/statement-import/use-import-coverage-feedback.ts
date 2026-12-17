import { useCallback, useEffect, useRef, useState } from 'react';
import { loadCoverageSettings } from '@/api/financial-accounts-api-client';
import { loadMonthlyReview, loadReviewMonths, loadSpendingHabits, type MonthlyReview, type SpendingHabits } from '@/api/monthly-review-api-client';
import { createStatementImportHistoryApiClient } from '@/api/statement-import-history-api-client';
import { useAuthorizedClient } from '@/application/authorized-client';
import { confirmationReceipts, statementImportStore } from '@/application/session-runtime';
import { affectedMonths, classifyImportFeedback } from '@/features/coverage/import-feedback-model';
import { serializeConfirmation } from './confirmation-payload';
import type { ReceiptWriter } from './confirmation-workflow';
import type { useImportConfirmation } from './use-import-confirmation';

export function useImportCoverageBaseline() {
  const authorized = useAuthorizedClient();
  const baseline = useRef<{ operationId: string; reports: Map<string, MonthlyReview> } | null>(null);
  const writeReceipt = useCallback<ReceiptWriter>(async receipt => {
    const draft = statementImportStore.snapshot();
    if (baseline.current?.operationId !== receipt.operationId && draft.phase === 'review-ready') {
      const payload = serializeConfirmation(draft.review.handoff);
      const reports = new Map<string, MonthlyReview>();
      try {
        const options = await loadReviewMonths(authorized, receipt.spaceId);
        const months = affectedMonths(payload.expenses.map(expense => expense.expenseDate),
          payload.coverage.fromDate, payload.coverage.toDate, options.currentMonth);
        await Promise.allSettled(months.map(async month => {
          reports.set(month, await loadMonthlyReview(authorized, receipt.spaceId, month));
        }));
      } catch {
        // A reporting outage should not block a statement which passed confirmation checks.
      }
      if (!authorized.isCurrent()) throw Error('Import session changed');
      baseline.current = { operationId: receipt.operationId, reports };
    }
    await confirmationReceipts.write(receipt);
  }, [authorized]);
  return { writeReceipt, baseline };
}

export function useImportCoverageFeedback(controller: ReturnType<typeof useImportConfirmation>,
  baseline: ReturnType<typeof useImportCoverageBaseline>['baseline']) {
  const authorized = useAuthorizedClient();
  const spaceId = controller.receipt?.spaceId;
  const result = controller.result;
  const [data, setData] = useState<{
    operationId: string;
    feedback: ReturnType<typeof classifyImportFeedback>;
    habits?: SpendingHabits;
  } | null>(null);
  const [failedId, setFailedId] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!spaceId || !result) return;
    let live = true;
    async function load(destination: string, committed: NonNullable<typeof result>) {
      const [options, detail, settings] = await Promise.all([
        loadReviewMonths(authorized, destination),
        createStatementImportHistoryApiClient(authorized).detail(destination, committed.statementImportId),
        loadCoverageSettings(authorized, destination),
      ]);
      const link = settings.imports.find(item => item.importId === committed.statementImportId);
      const dates = detail.rows.flatMap(row => row.confirmedValues ? [row.confirmedValues.expenseDate] : []);
      const months = affectedMonths(dates, link?.fromDate ?? null, link?.toDate ?? null, options.currentMonth);
      const [reviews, habits] = await Promise.all([
        Promise.all(months.map(month => loadMonthlyReview(authorized, destination, month))),
        loadSpendingHabits(authorized, destination).catch(() => undefined),
      ]);
      if (!live || !authorized.isCurrent()) return;
      const previous = baseline.current?.operationId === committed.operationId ? baseline.current.reports : new Map();
      setData({ operationId: committed.operationId, feedback: classifyImportFeedback(previous, reviews, committed.originalExpenseCount), habits });
      setFailedId(null);
    }
    void load(spaceId, result).catch(() => {
      if (live && authorized.isCurrent()) setFailedId(result.operationId);
    });
    return () => { live = false; };
  }, [attempt, authorized, baseline, result, spaceId]);
  return {
    data: result && data?.operationId === result.operationId ? data : null,
    failed: !!result && failedId === result.operationId,
    retry: () => { setFailedId(null); setAttempt(value => value + 1); },
  };
}
