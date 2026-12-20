import type { AnnualReport } from '@/api/monthly-review-api-client';

type Month = AnnualReport['months'][number];

export const reportModes = ['Spending', 'Categories', 'Forecast'] as const;
export type ReportMode = typeof reportModes[number];
export const categoryOrders = ['Highest spending', 'Largest overrun', 'Largest unused allocation', 'Alphabetical'] as const;
export type CategoryOrder = typeof categoryOrders[number];

export const gapLabels = {
  complete: 'Complete', incomplete: 'Missing statement', unconfirmed: 'Unconfirmed',
  in_progress: 'In progress', future: 'Upcoming',
} as const;

export function groupExcludedMonths(months: Month[]) {
  const groups: { first: string; last: string; status: Month['coverageStatus'] }[] = [];
  for (const { month, comparison, coverageStatus } of months) {
    if (comparison || coverageStatus === 'future') continue;
    const previous = groups.at(-1);
    if (previous && previous.status === coverageStatus && Number(previous.last.slice(5)) + 1 === Number(month.slice(5))) {
      previous.last = month;
    } else {
      groups.push({ first: month, last: month, status: coverageStatus });
    }
  }
  return groups;
}

function compareMoney(left: string, right: string) {
  const leftCents = BigInt(left.replace('.', ''));
  const rightCents = BigInt(right.replace('.', ''));
  return leftCents === rightCents ? 0 : leftCents > rightCents ? 1 : -1;
}

export function sortCategories(categories: AnnualReport['categories'], order: CategoryOrder) {
  const compareName = (a: typeof categories[number], b: typeof categories[number]) => a.name.localeCompare(b.name);
  const compare = {
    'Highest spending': (a: typeof categories[number], b: typeof categories[number]) => compareMoney(b.comparison.actual, a.comparison.actual),
    'Largest overrun': (a: typeof categories[number], b: typeof categories[number]) => compareMoney(b.comparison.variance, a.comparison.variance),
    'Largest unused allocation': (a: typeof categories[number], b: typeof categories[number]) => compareMoney(a.comparison.variance, b.comparison.variance),
    Alphabetical: compareName,
  }[order];
  return [...categories].sort((a, b) => compare(a, b) || compareName(a, b));
}

export function barScale(months: Month[], forecast: boolean) {
  return Math.max(1, ...months.map(month => Math.max(
    Number(month.forecastAllocated),
    forecast ? 0 : Number(month.comparison?.actual ?? 0),
  )));
}

export function barSegments(month: Month, scale: number, forecast: boolean) {
  const plan = Number(forecast ? month.forecastAllocated : month.comparison?.allocated ?? month.forecastAllocated);
  const actual = forecast ? plan : Number(month.comparison?.actual ?? 0);
  return {
    fill: 100 * Math.max(0, Math.min(actual, plan)) / scale,
    excess: 100 * Math.max(0, actual - plan) / scale,
    marker: 100 * plan / scale,
  };
}

export function shiftReportYear(year: string, step: number) {
  return String(Math.min(9999, Math.max(1, Number(year) + step))).padStart(4, '0');
}
