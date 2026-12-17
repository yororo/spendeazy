import type { MonthlyReview } from '../../api/monthly-review-api-client.ts';

export function affectedMonths(dates: string[], fromDate: string | null, toDate: string | null, currentMonth: string) {
  const months = new Set(dates.map(date => date.slice(0, 7)));
  if (fromDate && toDate) {
    const end = toDate.slice(0, 7);
    for (let month = fromDate.slice(0, 7); month <= end && month <= currentMonth;) {
      months.add(month);
      const year = Number(month.slice(0, 4));
      const index = Number(month.slice(5));
      month = index === 12 ? String(year + 1).padStart(4, '0') + '-01' : month.slice(0, 5) + String(index + 1).padStart(2, '0');
    }
  }
  return [...months].filter(month => month <= currentMonth).sort((a, b) => b.localeCompare(a));
}

export function classifyImportFeedback(before: ReadonlyMap<string, MonthlyReview>, after: MonthlyReview[], addedExpenses: string) {
  const sorted = [...after].sort((a, b) => b.report.month.localeCompare(a.report.month));
  const completed = sorted.filter(({ report }) => {
    const previous = before.get(report.month);
    return report.coverage.status === 'complete' && previous && previous.report.coverage.status !== 'complete';
  });
  const updated = sorted.filter(review => {
    const previous = before.get(review.report.month);
    return review.status === 'updated' && previous && previous.revision !== review.revision;
  });
  const changed = sorted.some(review => {
    const previous = before.get(review.report.month);
    return previous && previous.revision !== review.revision;
  });
  const comparable = sorted.length > 0 && sorted.every(review => before.has(review.report.month));
  const noOp = !changed && (comparable || (addedExpenses === '0' && sorted.length === 0));
  const remaining = noOp ? [] : sorted.filter(({ report }) => report.coverage.status === 'incomplete' || report.coverage.status === 'unconfirmed');
  return { completed, updated, remaining, noOp };
}
