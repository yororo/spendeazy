import {
  assessBudget,
  recurringUnderuse,
} from '../../categories/application/budget-warnings';
import {
  effectiveVersion,
  monthlyAllocation,
} from '../../categories/application/monthly-allocation';
import {
  formatCents,
  toCents,
} from '../../categories/application/money-arithmetic';
import { daysInMonth } from '../../calendar/domain-date';
import { calculateMonthCoverage } from '../../statement-imports/application/month-coverage';
import type {
  MonthlyReportCategory,
  MonthlyReportData,
  MonthlyReportExpense,
} from './monthly-report-store';

export interface MonthlyFinding {
  kind:
    | 'overrun'
    | 'unscheduled'
    | 'at-limit'
    | 'near-limit'
    | 'rising-spending'
    | 'underuse';
  severity: 'critical' | 'attention' | 'opportunity';
  categoryIds: string[];
  explanations: string[];
  fromMonth: string;
  toMonth: string;
}

export interface MonthlyReport extends ReturnType<typeof amounts> {
  month: string;
  fromDate: string;
  toDate: string;
  coverage: ReturnType<typeof calculateMonthCoverage>;
  assessment:
    | 'total-exceeded'
    | 'category-overrun'
    | 'findings'
    | 'within-plan'
    | 'provisional';
  categories: (ReturnType<typeof observeCategory> & {
    comparison: {
      month: string;
      actual: string;
      allocated: string;
      expenseCount: number;
      averageExpense: string | null;
    } | null;
  })[];
  findings: MonthlyFinding[];
}

export function previousReportMonth(month: string): string {
  const [year, number] = month.split('-').map(Number);
  return number === 1
    ? `${String(year - 1).padStart(4, '0')}-12`
    : `${month.slice(0, 4)}-${String(number - 1).padStart(2, '0')}`;
}

const TREND_MONTHS = 4;

export function reviewHistoryStart(month: string) {
  for (let offset = 1; offset < TREND_MONTHS && month > '0001-01'; offset++) {
    month = previousReportMonth(month);
  }
  return month;
}

export function calculateMonthlyReports(
  data: MonthlyReportData,
  months: readonly string[],
  today: string,
): MonthlyReport[] {
  const expensesByMonth = new Map<
    string,
    Map<string, MonthlyReportExpense[]>
  >();
  for (const expense of data.expenses) {
    if (expense.expenseDate > today) continue;
    const month = expense.expenseDate.slice(0, 7);
    const byCategory =
      expensesByMonth.get(month) ?? new Map<string, MonthlyReportExpense[]>();
    const expenses = byCategory.get(expense.categoryId) ?? [];
    expenses.push(expense);
    byCategory.set(expense.categoryId, expenses);
    expensesByMonth.set(month, byCategory);
  }

  const observations = new Map<string, ReturnType<typeof observe>>();
  function observe(month: string) {
    const coverage = calculateMonthCoverage({
      ...data.coverage,
      month,
      currentMonth: today.slice(0, 7),
    });
    const expenses = expensesByMonth.get(month);
    const categories = data.categories.map((category) =>
      observeCategory(
        category,
        expenses?.get(category.categoryId) ?? [],
        month,
        coverage.status === 'complete',
      ),
    );
    return { coverage, categories };
  }

  function observation(month: string) {
    const result = observations.get(month) ?? observe(month);
    observations.set(month, result);
    return result;
  }

  return months.map((month) => {
    const { coverage, categories } = observation(month);
    const history = new Map<string, ReturnType<typeof observeCategory>[]>();
    for (
      let prior = previousReportMonth(month);
      coverage.status === 'complete' &&
      prior >= reviewHistoryStart(month) &&
      data.fromDate <= `${prior}-01` &&
      data.toDate >= reportMonthEnd(prior);
      prior = previousReportMonth(prior)
    ) {
      const result = observation(prior);
      if (result.coverage.status !== 'complete') break;
      history.set(prior, result.categories);
    }
    const previousMonth = previousReportMonth(month);
    const previous = new Map(
      (history.get(previousMonth) ?? []).map((row) => [row.categoryId, row]),
    );
    const fromDate = `${month}-01`;
    const toDate = month === today.slice(0, 7) ? today : reportMonthEnd(month);
    const actual = categories.reduce(
      (total, row) => total + toCents(row.actual),
      0n,
    );
    const allocated = categories.reduce(
      (total, row) => total + toCents(row.allocated),
      0n,
    );
    const findings = groupFindings(categories, previous, history, month);
    const assessment =
      coverage.status !== 'complete'
        ? 'provisional'
        : actual > allocated
          ? 'total-exceeded'
          : findings[0]?.kind === 'overrun'
            ? 'category-overrun'
            : findings.length
              ? 'findings'
              : 'within-plan';
    return {
      month,
      fromDate,
      toDate,
      coverage,
      assessment,
      ...amounts(actual, allocated),
      categories: categories.map((row) => {
        const prior = previous.get(row.categoryId);
        return {
          ...row,
          comparison: prior
            ? {
                month: previousMonth,
                actual: prior.actual,
                allocated: prior.allocated,
                expenseCount: prior.expenseCount,
                averageExpense: prior.averageExpense,
              }
            : null,
        };
      }),
      findings,
    };
  });
}

function reportMonthEnd(month: string): string {
  const [year, number] = month.split('-').map(Number);
  return `${month}-${daysInMonth(year, number)}`;
}

function amounts(actual: bigint, allocated: bigint) {
  return {
    actual: formatCents(actual),
    allocated: formatCents(allocated),
    variance: formatCents(actual - allocated),
    utilizationPercent:
      allocated > 0n
        ? formatCents((actual * 10_000n + allocated / 2n) / allocated)
        : null,
  };
}

function observeCategory(
  { schedule, ...category }: MonthlyReportCategory,
  expenses: readonly MonthlyReportExpense[],
  month: string,
  complete: boolean,
) {
  const allocation = monthlyAllocation(schedule, month);
  const allocated = toCents(allocation.total);
  const actual = expenses.reduce(
    (total, expense) => total + toCents(expense.amount),
    0n,
  );
  const exceptional = expenses.reduce(
    (total, expense) =>
      total + (expense.exceptional ? toCents(expense.amount) : 0n),
    0n,
  );
  const facts = amounts(actual, allocated);
  const assessment = assessBudget(schedule, {
    month,
    actual: facts.actual,
    complete,
  });
  const allocationStatus:
    'funded' | 'unconfigured' | 'skipped' | 'unscheduled' =
    allocated > 0n
      ? 'funded'
      : !effectiveVersion(schedule.versions, month)
        ? 'unconfigured'
        : schedule.exceptions.some(
              (item) => item.originalMonth === month && item.skipped,
            )
          ? 'skipped'
          : 'unscheduled';
  return {
    ...category,
    ...facts,
    allocation,
    allocationStatus,
    assessment,
    expenseCount: expenses.length,
    averageExpense: expenses.length
      ? formatCents(
          (actual + BigInt(expenses.length) / 2n) / BigInt(expenses.length),
        )
      : null,
    exceptionalActual: formatCents(exceptional),
    patternActual: formatCents(actual - exceptional),
    expenses: [...expenses].sort(
      (a, b) =>
        compareAmountDescending(a.amount, b.amount) ||
        b.expenseDate.localeCompare(a.expenseDate) ||
        a.id.localeCompare(b.id),
    ),
  };
}

function groupFindings(
  categories: ReturnType<typeof observeCategory>[],
  previous: Map<string, ReturnType<typeof observeCategory>>,
  history: Map<string, ReturnType<typeof observeCategory>[]>,
  month: string,
): MonthlyFinding[] {
  const previousMonth = previousReportMonth(month);
  const trendStart = reviewHistoryStart(month);
  const trends = new Map<string, string>();
  if (history.size === TREND_MONTHS - 1) {
    const priorMonths = [...history.values()]
      .reverse()
      .map(
        (rows) =>
          new Map(
            rows.map((row) => [row.categoryId, toCents(row.patternActual)]),
          ),
      );
    for (const row of categories) {
      const amounts = priorMonths.map(
        (prior) => prior.get(row.categoryId) ?? 0n,
      );
      amounts.push(toCents(row.patternActual));
      if (
        amounts.every(
          (amount, index) => index === 0 || amount > amounts[index - 1],
        )
      ) {
        trends.set(
          row.categoryId,
          ` Spending excluding marked exceptional Expenses rose each month from ${trendStart} to ${month}, increasing by ₱${formatCents(amounts[TREND_MONTHS - 1] - amounts[0])}.`,
        );
      }
    }
  }
  const findings: MonthlyFinding[] = [];
  const nearLimit: typeof categories = [];
  const add = (
    kind: MonthlyFinding['kind'],
    severity: MonthlyFinding['severity'],
    rows: typeof categories,
    fromMonth = month,
  ) =>
    findings.push({
      kind,
      severity,
      categoryIds: rows.map(({ categoryId }) => categoryId),
      explanations: rows.map((row) => {
        const prior = previous.get(row.categoryId);
        const trend = trends.get(row.categoryId) ?? '';
        trends.delete(row.categoryId);
        const exceptional =
          toCents(row.exceptionalActual) > 0n
            ? ` Recorded spending includes ₱${row.exceptionalActual} marked exceptional.`
            : '';
        const recorded = `Recorded spending was ₱${row.actual}`;
        if (kind === 'overrun') {
          const repeated =
            prior?.allocationStatus === 'funded' &&
            toCents(prior.patternActual) > toCents(prior.allocated) &&
            toCents(row.patternActual) > toCents(row.allocated)
              ? ` Spending excluding marked exceptional Expenses also exceeded the allocation in both ${previousMonth} and ${month}.`
              : '';
          return `${recorded}, ₱${row.variance} over the ${month} allocation.${exceptional}${repeated}${trend}`;
        }
        if (kind === 'unscheduled') {
          return `${recorded} with no allocation for ${month}.${exceptional}${trend}`;
        }
        const allocation = `${recorded} against a ₱${row.allocated} allocation for ${month}.`;
        const history =
          kind === 'underuse' && prior
            ? ` In ${previousMonth}, recorded spending was ₱${prior.actual} against ₱${prior.allocated}.`
            : '';
        return allocation + exceptional + history + trend;
      }),
      fromMonth,
      toMonth: month,
    });

  const orderedCategories = [...categories].sort(
    (a, b) =>
      compareAmountDescending(a.variance, b.variance) ||
      a.categoryId.localeCompare(b.categoryId),
  );
  for (const row of orderedCategories) {
    const { categoryId, assessment } = row;
    if (assessment.status === 'over') {
      if (row.allocationStatus === 'funded') add('overrun', 'critical', [row]);
      else add('unscheduled', 'attention', [row]);
    }
    if (assessment.status === 'at-limit') add('at-limit', 'attention', [row]);
    if (assessment.status === 'near-limit') nearLimit.push(row);
    const prior = previous.get(categoryId);
    if (prior && recurringUnderuse(prior.assessment, assessment)) {
      add('underuse', 'opportunity', [row], previousMonth);
    }
  }
  if (nearLimit.length) add('near-limit', 'attention', nearLimit);
  for (const row of orderedCategories) {
    if (trends.has(row.categoryId))
      add('rising-spending', 'attention', [row], trendStart);
  }
  const priority = {
    overrun: 0,
    unscheduled: 1,
    'at-limit': 2,
    'near-limit': 3,
    'rising-spending': 4,
    underuse: 5,
  };
  return findings.sort((a, b) => priority[a.kind] - priority[b.kind]);
}

function compareAmountDescending(first: string, second: string): number {
  const difference = toCents(second) - toCents(first);
  return difference > 0n ? 1 : difference < 0n ? -1 : 0;
}
