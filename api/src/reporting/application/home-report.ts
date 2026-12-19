import {
  formatCents,
  normalizeMoney,
  toCents,
} from '../../categories/application/money-arithmetic';
import {
  type Rational,
  type ValueWithExact,
  fromCents,
  rational,
  add,
  subtract,
  multiply,
  divide,
  divideRational,
  absRational,
  toExact,
  valueWithExact,
  formatRationalMoney,
} from './exact-value';
import { endOfMonth, type ResolvedHomeRange } from './home-report-input';
import type {
  HomeReportCategory,
  HomeReportData,
  HomeReportExpense,
} from './home-report-store';
import { MONTHS_PER_YEAR } from './home-report-constants';

type ExpenseFilter = { fromDate: string; toDate: string; categoryId?: string };
type BudgetStatus = 'normal' | 'nearing' | 'at_limit' | 'over';

const PERCENTAGE_SCALE = 100n;
const NEARING_BUDGET_PERCENTAGE = 80n;

export interface HomeReportResponse {
  readonly range: {
    readonly view: 'monthly' | 'yearly';
    readonly fromDate: string;
    readonly toDate: string;
    readonly today: string;
    readonly timezone: 'Asia/Manila';
    readonly currency: 'PHP';
    readonly configurationBasis: 'current';
    readonly inProgress: boolean;
    readonly asOf: string;
  };
  readonly summary: {
    readonly actualAmount: string;
    readonly expenseCount: string;
    readonly planned: ValueWithExact & {
      readonly months: number;
      readonly monthlyEquivalent: ValueWithExact;
      readonly annualEquivalent: ValueWithExact;
    };
    readonly comparison: {
      readonly direction:
        'above_plan' | 'below_plan' | 'equal_plan' | 'no_plan';
      readonly difference: ValueWithExact;
      readonly percentage: ValueWithExact | null;
    };
    readonly highestCategory: {
      readonly categoryId: string;
      readonly name: string;
      readonly amount: string;
      readonly expenseFilter: ExpenseFilter;
    } | null;
    readonly statementImports: {
      readonly count: string;
      readonly latestConfirmedAt: string | null;
      readonly filter: { readonly fromDate: string; readonly toDate: string };
    };
  };
  readonly monthlyExpenses: readonly {
    readonly month: string;
    readonly fromDate: string;
    readonly toDate: string;
    readonly inProgress: boolean;
    readonly actualAmount: string;
    readonly expenseCount: string;
    readonly expenseFilter: ExpenseFilter;
  }[];
  readonly categoryExpenses: readonly {
    readonly categoryId: string;
    readonly name: string;
    readonly isActive: boolean;
    readonly iconKey: string;
    readonly colorKey: string | null;
    readonly actualAmount: string;
    readonly expenseCount: string;
    readonly budget: {
      readonly period: 'monthly' | 'yearly';
      readonly amount: string;
    } | null;
    readonly months: readonly {
      readonly month: string;
      readonly actualAmount: string;
      readonly expenseCount: string;
      readonly budgetStatus: BudgetStatus | null;
      readonly monthlyBudgetAmount: string | null;
      readonly annualBudgetAmount: string | null;
      readonly expenseFilter: ExpenseFilter;
    }[];
  }[];
  readonly budgetChecks: {
    readonly monthly: readonly {
      readonly categoryId: string;
      readonly name: string;
      readonly budgetAmount: string;
      readonly overBudgetMonths: number;
      readonly eligibleMonths: number;
      readonly expenseFilter: ExpenseFilter | null;
    }[];
    readonly yearly: readonly {
      readonly categoryId: string;
      readonly name: string;
      readonly year: string;
      readonly actualAmount: string;
      readonly limitAmount: string;
      readonly status: BudgetStatus;
      readonly usageFromDate: string;
      readonly usageToDate: string;
      readonly expenseFilter: ExpenseFilter;
    }[];
  };
}

export function projectHomeReport(
  data: HomeReportData,
  range: ResolvedHomeRange,
  chartCategoryIds: readonly string[],
  asOf: Date,
): HomeReportResponse {
  const categoriesById = new Map(
    data.categories.map((category) => [category.categoryId, category]),
  );
  const {
    allMonthlyCategoryTotals,
    selectedMonthlyTotals,
    selectedMonthlyCategoryTotals,
    selectedCategoryTotals,
    actualCents,
    expenseCount,
  } = aggregateExpenses(data.expenses, range);
  const monthlyEquivalent = getMonthlyPlan(data.categories);
  const planMonths = range.months.length;
  const planned = multiply(monthlyEquivalent, BigInt(planMonths));
  const annualEquivalent = multiply(monthlyEquivalent, BigInt(MONTHS_PER_YEAR));
  const difference = subtract(fromCents(actualCents), planned);
  const direction =
    planned.numerator === 0n
      ? 'no_plan'
      : difference.numerator > 0n
        ? 'above_plan'
        : difference.numerator < 0n
          ? 'below_plan'
          : 'equal_plan';
  const percentage =
    planned.numerator === 0n
      ? null
      : multiply(
          divideRational(absRational(difference), planned),
          PERCENTAGE_SCALE,
        );
  const categoryExpenses = data.categories
    .filter((category) => {
      if (category.isActive) return true;
      return (
        (selectedCategoryTotals.get(category.categoryId)?.count ?? 0n) > 0n
      );
    })
    .filter(
      (category) =>
        chartCategoryIds.length === 0 ||
        chartCategoryIds.includes(category.categoryId),
    )
    .map((category) =>
      projectCategory(
        category,
        range,
        selectedCategoryTotals,
        selectedMonthlyCategoryTotals,
      ),
    );

  const highestCategory = [...selectedCategoryTotals.entries()]
    .filter(([, total]) => total.count > 0n)
    .sort(([leftId, left], [rightId, right]) => {
      if (left.cents !== right.cents) return left.cents > right.cents ? -1 : 1;
      return compareCategories(
        categoriesById.get(leftId),
        categoriesById.get(rightId),
      );
    })[0];

  const latestImport = data.imports.at(-1)?.importedAt ?? null;
  return {
    range: {
      view: range.view,
      fromDate: range.fromDate,
      toDate: range.toDate,
      today: range.today,
      timezone: 'Asia/Manila',
      currency: 'PHP',
      configurationBasis: 'current',
      inProgress: range.inProgress,
      asOf: asOf.toISOString(),
    },
    summary: {
      actualAmount: formatCents(actualCents),
      expenseCount: expenseCount.toString(),
      planned: {
        exact: toExact(planned),
        amount: formatRationalMoney(planned),
        months: planMonths,
        monthlyEquivalent: valueWithExact(monthlyEquivalent),
        annualEquivalent: valueWithExact(annualEquivalent),
      },
      comparison: {
        direction,
        difference: valueWithExact(difference),
        percentage: percentage === null ? null : valueWithExact(percentage, 1),
      },
      highestCategory:
        highestCategory === undefined
          ? null
          : {
              categoryId: highestCategory[0],
              name: categoriesById.get(highestCategory[0])?.name ?? '',
              amount: formatCents(highestCategory[1].cents),
              expenseFilter: {
                fromDate: range.fromDate,
                toDate: range.toDate,
                categoryId: highestCategory[0],
              },
            },
      statementImports: {
        count: data.imports.length.toString(),
        latestConfirmedAt: latestImport?.toISOString() ?? null,
        filter: { fromDate: range.fromDate, toDate: range.toDate },
      },
    },
    monthlyExpenses: range.months.map((month) => {
      const fromDate = `${month}-01`;
      const toDate =
        month === range.toDate.slice(0, 7) ? range.toDate : endOfMonth(month);
      const total = selectedMonthlyTotals.get(month) ?? emptyAggregate();
      return {
        month,
        fromDate,
        toDate,
        inProgress: month === range.today.slice(0, 7) && range.inProgress,
        actualAmount: formatCents(total.cents),
        expenseCount: total.count.toString(),
        expenseFilter: { fromDate, toDate },
      };
    }),
    categoryExpenses,
    budgetChecks: {
      monthly: projectMonthlyBudgetChecks(
        data.categories,
        range,
        allMonthlyCategoryTotals,
      ),
      yearly: projectYearlyBudgetChecks(data.categories, range, data.expenses),
    },
  };
}

function projectCategory(
  category: HomeReportCategory,
  range: ResolvedHomeRange,
  categoryTotals: Map<string, Aggregate>,
  monthlyCategoryTotals: Map<string, Aggregate>,
): HomeReportResponse['categoryExpenses'][number] {
  const total = categoryTotals.get(category.categoryId) ?? emptyAggregate();
  const hasCurrentBudget = category.isActive && category.budgetAmount !== null;
  return {
    categoryId: category.categoryId,
    name: category.name,
    isActive: category.isActive,
    iconKey: category.iconKey,
    colorKey: category.colorKey,
    actualAmount: formatCents(total.cents),
    expenseCount: total.count.toString(),
    budget:
      hasCurrentBudget && category.budgetPeriod !== null
        ? {
            period: category.budgetPeriod,
            amount: normalizeMoney(category.budgetAmount),
          }
        : null,
    months: range.months.map((month) => {
      const monthTotal =
        monthlyCategoryTotals.get(
          monthAndCategory(month, category.categoryId),
        ) ?? emptyAggregate();
      const monthlyBudgetAmount =
        category.isActive && category.budgetPeriod === 'monthly'
          ? normalizeMoney(category.budgetAmount!)
          : null;
      const annualBudgetAmount =
        category.isActive && category.budgetPeriod === 'yearly'
          ? normalizeMoney(category.budgetAmount!)
          : null;
      return {
        month,
        actualAmount: formatCents(monthTotal.cents),
        expenseCount: monthTotal.count.toString(),
        budgetStatus:
          monthlyBudgetAmount === null
            ? null
            : getBudgetStatus(monthTotal.cents, toCents(monthlyBudgetAmount)),
        monthlyBudgetAmount,
        annualBudgetAmount,
        expenseFilter: {
          fromDate: `${month}-01`,
          toDate:
            month === range.toDate.slice(0, 7)
              ? range.toDate
              : endOfMonth(month),
          categoryId: category.categoryId,
        },
      };
    }),
  };
}

function projectMonthlyBudgetChecks(
  categories: readonly HomeReportCategory[],
  range: ResolvedHomeRange,
  monthlyCategoryTotals: Map<string, Aggregate>,
): HomeReportResponse['budgetChecks']['monthly'] {
  const eligibleMonths = range.months.filter(
    (month) => !(range.inProgress && month === range.today.slice(0, 7)),
  );
  return categories
    .filter(
      (category) =>
        category.isActive &&
        category.budgetPeriod === 'monthly' &&
        category.budgetAmount !== null,
    )
    .map((category) => ({
      categoryId: category.categoryId,
      name: category.name,
      budgetAmount: normalizeMoney(category.budgetAmount!),
      overBudgetMonths: eligibleMonths.filter((month) => {
        const actual =
          monthlyCategoryTotals.get(
            monthAndCategory(month, category.categoryId),
          )?.cents ?? 0n;
        return actual > toCents(category.budgetAmount!);
      }).length,
      eligibleMonths: eligibleMonths.length,
      expenseFilter:
        eligibleMonths.length === 0
          ? null
          : {
              fromDate: `${eligibleMonths[0]}-01`,
              toDate: endOfMonth(eligibleMonths.at(-1)!),
              categoryId: category.categoryId,
            },
    }));
}

function projectYearlyBudgetChecks(
  categories: readonly HomeReportCategory[],
  range: ResolvedHomeRange,
  expenses: readonly HomeReportExpense[],
): HomeReportResponse['budgetChecks']['yearly'] {
  const yearlyCategories = categories.filter(
    (category) =>
      category.isActive &&
      category.budgetPeriod === 'yearly' &&
      category.budgetAmount !== null,
  );
  return range.years.flatMap((year) => {
    const usageFromDate = `${year}-01-01`;
    const usageToDate =
      year < range.today.slice(0, 4) ? `${year}-12-31` : range.today;
    return yearlyCategories.map((category) => {
      const actualCents = expenses
        .filter(
          (expense) =>
            expense.categoryId === category.categoryId &&
            expense.expenseDate >= usageFromDate &&
            expense.expenseDate <= usageToDate,
        )
        .reduce((total, expense) => total + toCents(expense.amount), 0n);
      return {
        categoryId: category.categoryId,
        name: category.name,
        year,
        actualAmount: formatCents(actualCents),
        limitAmount: normalizeMoney(category.budgetAmount!),
        status: getBudgetStatus(actualCents, toCents(category.budgetAmount!)),
        usageFromDate,
        usageToDate,
        expenseFilter: {
          fromDate: usageFromDate,
          toDate: usageToDate,
          categoryId: category.categoryId,
        },
      };
    });
  });
}

interface Aggregate {
  cents: bigint;
  count: bigint;
}

function aggregateExpenses(
  expenses: readonly HomeReportExpense[],
  range: ResolvedHomeRange,
) {
  const allMonthlyCategoryTotals = new Map<string, Aggregate>();
  const selectedMonthlyTotals = new Map<string, Aggregate>();
  const selectedMonthlyCategoryTotals = new Map<string, Aggregate>();
  const selectedCategoryTotals = new Map<string, Aggregate>();
  let actualCents = 0n;
  let expenseCount = 0;
  for (const { expenseDate, categoryId, amount } of expenses) {
    const month = expenseDate.slice(0, 7);
    const key = monthAndCategory(month, categoryId);
    const cents = toCents(amount);
    // Yearly budget checks include months outside the selected chart range.
    addAggregate(allMonthlyCategoryTotals, key, cents);
    if (expenseDate < range.fromDate || expenseDate > range.toDate) continue;
    addAggregate(selectedMonthlyTotals, month, cents);
    addAggregate(selectedMonthlyCategoryTotals, key, cents);
    addAggregate(selectedCategoryTotals, categoryId, cents);
    actualCents += cents;
    expenseCount++;
  }
  return {
    allMonthlyCategoryTotals,
    selectedMonthlyTotals,
    selectedMonthlyCategoryTotals,
    selectedCategoryTotals,
    actualCents,
    expenseCount,
  };
}
function addAggregate(
  result: Map<string, Aggregate>,
  key: string,
  cents: bigint,
): void {
  const aggregate = result.get(key) ?? emptyAggregate();
  aggregate.cents += cents;
  aggregate.count += 1n;
  result.set(key, aggregate);
}

function getMonthlyPlan(categories: readonly HomeReportCategory[]): Rational {
  return categories
    .filter((category) => category.isActive && category.budgetAmount !== null)
    .reduce<Rational>(
      (total, category) => {
        const budget = fromCents(toCents(category.budgetAmount!));
        return add(
          total,
          category.budgetPeriod === 'yearly'
            ? divide(budget, MONTHS_PER_YEAR)
            : budget,
        );
      },
      rational(0n, 1n),
    );
}

function getBudgetStatus(
  actualCents: bigint,
  limitCents: bigint,
): BudgetStatus {
  if (limitCents <= 0n) return actualCents > 0n ? 'over' : 'normal';
  if (actualCents > limitCents) return 'over';
  if (actualCents === limitCents) return 'at_limit';
  return actualCents * PERCENTAGE_SCALE >=
    limitCents * NEARING_BUDGET_PERCENTAGE
    ? 'nearing'
    : 'normal';
}

function compareCategories(
  left: HomeReportCategory | undefined,
  right: HomeReportCategory | undefined,
): number {
  const leftName = left?.name.toLocaleLowerCase('en') ?? '';
  const rightName = right?.name.toLocaleLowerCase('en') ?? '';
  if (leftName !== rightName) return leftName < rightName ? -1 : 1;
  const leftId = BigInt(left?.categoryId ?? '0');
  const rightId = BigInt(right?.categoryId ?? '0');
  return leftId < rightId ? -1 : leftId > rightId ? 1 : 0;
}

function monthAndCategory(month: string, categoryId: string): string {
  return `${month}:${categoryId}`;
}

function emptyAggregate(): Aggregate {
  return { cents: 0n, count: 0n };
}
