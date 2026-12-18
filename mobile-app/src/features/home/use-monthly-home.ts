import { useCallback, useEffect, useRef, useState } from 'react';
import {
  acknowledgeMonthlyReview,
  loadMonthlyReview,
  loadReviewMonths,
  loadSpendingHabits,
} from '@/api/monthly-review-api-client';
import { useAuthorizedClient } from '@/application/authorized-client';
import { adjacentCompleteMonths, laterCoverageGap, selectReviewMonth } from './monthly-review-model';
import { useFocusedReviewData } from './use-focused-review-data';

type Acknowledgement = {
  month: string;
  revision: string;
  phase: 'confirming' | 'saving' | 'failed';
};

export function useMonthlyHome(spaceId: string, writable: boolean, requested?: string) {
  const options = useAuthorizedClient();
  const [ack, setAck] = useState<Acknowledgement>();
  const submitting = useRef(false);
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
    })().catch(() => {
      // A missing prior review only prevents showing the streak.
    });
    return () => { live = false; };
  }, [options, spaceId, value]);

  const month = value?.review.report.month;
  const current = value && (!requested || month === selectReviewMonth(value.months, requested))
    ? value : undefined;
  const review = current?.review;
  const canAcknowledge = writable && review?.report.coverage.status === 'complete';
  const confirmation = canAcknowledge && ack?.month === month && ack?.revision === review.revision
    ? ack : undefined;

  function requestAcknowledgement() {
    if (!canAcknowledge || submitting.current) return;
    setAck({ month: review.report.month, revision: review.revision, phase: 'confirming' });
  }

  async function confirmAcknowledgement() {
    if (!confirmation || submitting.current || !options.isCurrent()) return;
    submitting.current = true;
    setAck({ ...confirmation, phase: 'saving' });
    try {
      await acknowledgeMonthlyReview(options, spaceId, confirmation.month, confirmation.revision);
      if (!options.isCurrent()) return;
      setAck(undefined);
      data.refresh();
    } catch {
      if (options.isCurrent()) setAck({ ...confirmation, phase: 'failed' });
    } finally {
      submitting.current = false;
    }
  }

  return {
    value: current,
    refreshing: data.refreshing,
    refresh: data.refresh,
    failed: data.failed,
    gap: current ? laterCoverageGap(current.months, current.review.report.month) : undefined,
    streak: streak?.revision === month + ':' + review?.revision ? streak?.count : undefined,
    requestAcknowledgement: canAcknowledge ? requestAcknowledgement : undefined,
    confirmation: confirmation && {
      saving: confirmation.phase === 'saving',
      failed: confirmation.phase === 'failed',
      dismiss: () => { if (!submitting.current) setAck(undefined); },
      confirm: confirmAcknowledgement,
    },
  };
}
