import type { MonthlyReview, ReviewMonthOptions } from '@/api/monthly-review-api-client';
import { shiftMonth } from './home-format.ts';

export type Report = MonthlyReview['report'];
export type Category = Report['categories'][number];
export type Finding = Report['findings'][number];
export const severities = ['critical', 'attention', 'opportunity'] as const;
export type FindingFilter = 'all' | Finding['severity'];

export function filterFindings(findings: Finding[], filter: FindingFilter) {
  return filter === 'all' ? findings : findings.filter(finding => finding.severity === filter);
}

export function overrunCategories(report: Report) {
  return report.categories.filter(category => category.assessment.status === 'over' && category.allocationStatus === 'funded')
    .sort((left, right) => Number(right.variance) - Number(left.variance));
}

export function selectReviewMonth(options: ReviewMonthOptions, requested?: string) {
  return requested && requested <= options.currentMonth ? requested
    : options.latestCompleteMonth ?? options.months.find(item => item.status === 'incomplete' || item.status === 'unconfirmed')?.month ?? options.currentMonth;
}

export function laterCoverageGap(options: ReviewMonthOptions, month: string) {
  return options.months.find(item => item.month > month && (item.status === 'incomplete' || item.status === 'unconfirmed'));
}

export function adjacentCompleteMonths(options: ReviewMonthOptions, month: string) {
  const complete = new Set(options.months.filter(item => item.status === 'complete').map(item => item.month));
  const preceding: string[] = [];
  for (let prior = shiftMonth(month, -1); complete.has(prior); prior = shiftMonth(prior, -1)) preceding.push(prior);
  return preceding;
}
