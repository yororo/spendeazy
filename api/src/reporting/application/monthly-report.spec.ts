import { evaluateHabit } from './habit-progress';
import { suggestHabit } from './habit-suggestions';
import type { SpendingHabit } from './spending-habit-store';
import { calculateMonthlyReports } from './monthly-report';
import {
  compareReviewSnapshots,
  snapshotMonthlyReview,
} from './monthly-review-snapshot';
import type {
  MonthlyReportCategory,
  MonthlyReportData,
  MonthlyReportExpense,
} from './monthly-report-store';

const month = '2025-11';
const today = '2025-12-16';

function category(
  name: string,
  amount: string,
  options: { underuseEnabled?: boolean; nearLimitEnabled?: boolean } = {},
): MonthlyReportCategory {
  return {
    categoryId: name,
    name,
    isActive: true,
    iconKey: 'shapes',
    colorKey: null,
    schedule: {
      versions: [
        {
          id: '1',
          amount,
          effectiveMonth: '2025-01',
          frequency: 'monthly',
          months: [],
          ...options,
        },
      ],
      exceptions: [],
    },
  };
}

function expense(
  categoryId: string,
  amount: string,
  expenseDate = '2025-11-10',
  exceptional = false,
): MonthlyReportExpense {
  return {
    id: categoryId + expenseDate,
    categoryId,
    amount,
    expenseDate,
    exceptional,
    description: categoryId,
  };
}

function data(
  categories: MonthlyReportCategory[],
  expenses: MonthlyReportExpense[],
): MonthlyReportData {
  return {
    categories,
    expenses,
    fromDate: '2025-10-01',
    toDate: today,
    coverage: {
      accounts: [{ id: '1', startMonth: '2025-10', endMonth: null }],
      imports: [
        { accountId: '1', fromDate: '2025-10-01', toDate: '2025-11-30' },
      ],
      confirmations: [],
    },
  };
}

describe('monthly reporting', () => {
  const habit: SpendingHabit = {
    id: '1',
    spaceId: '1',
    categoryId: 'Food',
    baseline: {
      month: '2025-09',
      actual: '12500.00',
      patternActual: '12500.00',
      allocated: '10000.00',
    },
    origin: 'finding',
    sourceMonth: '2025-09',
    startedAt: new Date('2025-10-01T00:00:00Z'),
    endedAt: null,
    endedMonth: null,
    outcome: null,
  };

  it('waits through missing and skipped months before evaluating a qualifying month', () => {
    const food = category('Food', '10000');
    food.schedule.exceptions = [
      {
        originalMonth: '2025-11',
        targetMonth: null,
        amountOverride: null,
        skipped: true,
      },
    ];
    const input = data([food], [expense('Food', '9500', '2025-12-10')]);
    input.coverage.imports = [
      { accountId: '1', fromDate: '2025-11-01', toDate: '2025-12-31' },
    ];
    const reports = calculateMonthlyReports(
      input,
      ['2025-10', '2025-11', '2025-12'],
      '2026-01-01',
    );
    expect(evaluateHabit(habit, reports.slice(0, 2))).toMatchObject({
      progress: {
        status: 'awaiting_assessment',
        months: [{ month: '2025-11', previousMonth: null, allocated: '0.00' }],
      },
      completion: undefined,
    });
    expect(evaluateHabit(habit, reports)).toMatchObject({
      completion: { endedMonth: '2025-12', outcome: 'resolved' },
    });
  });

  it('continues monitoring when a higher allocation accommodates rising spending', () => {
    const food = category('Food', '15000');
    const input = data(
      [food],
      [expense('Food', '13000', '2025-10-10'), expense('Food', '14000')],
    );
    const reports = calculateMonthlyReports(
      input,
      ['2025-10', '2025-11'],
      today,
    );
    const first = evaluateHabit(habit, reports.slice(0, 1));
    expect(first.completion).toBeUndefined();
    expect(first.progress).toMatchObject({
      status: 'recalibrated',
      months: [
        {
          month: '2025-10',
          previousMonth: '2025-09',
          changeFromBaseline: '500.00',
          changeFromPrevious: '500.00',
        },
      ],
    });
    expect(evaluateHabit(habit, reports)).toMatchObject({
      completion: { endedMonth: '2025-11', outcome: 'budget_adjusted' },
      progress: { status: 'recalibrated' },
    });
  });

  it('dates an unchanged overrun against its baseline and keeps the habit ongoing', () => {
    const input = data(
      [category('Food', '10000')],
      [expense('Food', '12500', '2025-10-10')],
    );
    const reports = calculateMonthlyReports(input, ['2025-10'], today);
    expect(evaluateHabit(habit, reports)).toMatchObject({
      completion: undefined,
      progress: {
        status: 'unchanged',
        months: [
          {
            month: '2025-10',
            previousMonth: '2025-09',
            changeFromBaseline: '0.00',
            changeFromPrevious: '0.00',
          },
        ],
      },
    });
  });

  it('shows improvement since the baseline even when spending rises month over month', () => {
    const input = data(
      [category('Food', '10000')],
      [expense('Food', '11000', '2025-10-10'), expense('Food', '12000')],
    );
    const reports = calculateMonthlyReports(
      input,
      ['2025-10', '2025-11'],
      today,
    );
    const result = evaluateHabit(habit, reports);
    expect(result.completion).toBeUndefined();
    expect(result.progress.months.at(-1)).toMatchObject({
      status: 'improving',
      month: '2025-11',
      previousMonth: '2025-10',
      changeFromBaseline: '-500.00',
      changeFromPrevious: '1000.00',
    });
  });

  it('retains an offset Food overrun and an exceptional purchase in recorded totals', () => {
    const input = data(
      [category('Food', '12000'), category('Other', '48000')],
      [
        expense('Food', '12000'),
        expense('Food', '4500', '2025-11-11', true),
        expense('Other', '39500'),
        expense('Other', '1000', '2025-12-01'),
      ],
    );
    const [report] = calculateMonthlyReports(input, [month], today);
    expect(report).toMatchObject({
      assessment: 'category-overrun',
      actual: '56000.00',
      allocated: '60000.00',
      variance: '-4000.00',
      fromDate: '2025-11-01',
      toDate: '2025-11-30',
    });
    expect(report.categories[0]).toMatchObject({
      actual: '16500.00',
      variance: '4500.00',
      exceptionalActual: '4500.00',
      patternActual: '12000.00',
    });
    expect(report.categories[0].expenses[1].exceptional).toBe(true);
    expect(report.findings).toMatchObject([
      {
        kind: 'overrun',
        severity: 'critical',
        categoryIds: ['Food'],
        explanations: [
          'Recorded spending was ₱16500.00, ₱4500.00 over the 2025-11 allocation. Recorded spending includes ₱4500.00 marked exceptional.',
        ],
        fromMonth: month,
        toMonth: month,
      },
    ]);
  });

  it('marks a prior-month correction material when it changes comparison evidence', () => {
    const input = data(
      [category('Food', '100')],
      [expense('Food', '80', '2025-10-10'), expense('Food', '80')],
    );
    const snapshot = () =>
      snapshotMonthlyReview(calculateMonthlyReports(input, [month], today)[0]);
    const before = snapshot();
    input.expenses[0].amount = '75';
    expect(compareReviewSnapshots(before, snapshot())).toMatchObject({
      totals: null,
      categories: [
        {
          categoryId: 'Food',
          before: { comparison: { month: '2025-10', actual: '80.00' } },
          after: { comparison: { month: '2025-10', actual: '75.00' } },
        },
      ],
    });
  });

  it('groups 90% warnings and distinguishes exact limit, one cent over and disabled warnings', () => {
    const input = data(
      [
        ...['below', 'near', 'closer', 'at', 'over'].map((name) =>
          category(name, '100'),
        ),
        category('disabled', '100', { nearLimitEnabled: false }),
      ],
      [
        expense('below', '89.99'),
        expense('near', '90.00'),
        expense('closer', '99.99'),
        expense('at', '100'),
        expense('over', '100.01'),
        expense('disabled', '99'),
      ],
    );
    const [report] = calculateMonthlyReports(input, [month], today);
    expect(
      report.findings.map(({ kind, severity, categoryIds }) => ({
        kind,
        severity,
        categoryIds,
      })),
    ).toEqual([
      { kind: 'overrun', severity: 'critical', categoryIds: ['over'] },
      { kind: 'at-limit', severity: 'attention', categoryIds: ['at'] },
      {
        kind: 'near-limit',
        severity: 'attention',
        categoryIds: ['closer', 'near'],
      },
    ]);
  });

  it('orders overlapping findings by priority and groups factual evidence without prescribing amounts', () => {
    const bill = category('Bill', '100');
    bill.schedule.versions[0].frequency = 'annual';
    bill.schedule.versions[0].months = [12];
    const input = data(
      [
        bill,
        ...['A', 'B', 'C', 'D', 'Food'].map((name) => category(name, '100')),
      ],
      [
        expense('Bill', '500'),
        expense('Food', '110', '2025-10-10'),
        expense('Food', '115'),
        expense('A', '101'),
        expense('B', '98'),
        expense('C', '95'),
        expense('D', '25'),
      ],
    );
    const [report] = calculateMonthlyReports(input, [month], today);
    expect(report.assessment).toBe('total-exceeded');
    expect(
      report.findings.map(({ kind, categoryIds }) => [kind, categoryIds]),
    ).toEqual([
      ['overrun', ['Food']],
      ['overrun', ['A']],
      ['unscheduled', ['Bill']],
      ['near-limit', ['B', 'C']],
      ['underuse', ['D']],
    ]);
    expect(report.findings[0].explanations[0]).toContain(
      'both 2025-10 and 2025-11',
    );
    expect(report.findings[2].explanations).toEqual([
      'Recorded spending was ₱500.00 with no allocation for 2025-11.',
    ]);
    expect(report.findings[4].explanations).toEqual([
      'Recorded spending was ₱25.00 against a ₱100.00 allocation for 2025-11. In 2025-10, recorded spending was ₱0.00 against ₱100.00.',
    ]);
    expect(
      calculateMonthlyReports(
        { ...input, categories: [...input.categories].reverse() },
        [month],
        today,
      )[0].findings,
    ).toEqual(report.findings);
  });

  it('keeps comparisons separate and requires complete adjacent months for a rising trend', () => {
    const input = data(
      [category('Food', '100')],
      [
        expense('Food', '15', '2025-08-10'),
        expense('Food', '30', '2025-09-10'),
        expense('Food', '50', '2025-10-10'),
        expense('Food', '45'),
        expense('Food', '30', '2025-11-11'),
        expense('Food', '15', '2025-11-12', true),
      ],
    );
    input.fromDate = '2025-08-01';
    input.coverage.accounts[0].startMonth = '2025-08';
    input.coverage.imports[0].fromDate = '2025-08-01';
    const [report] = calculateMonthlyReports(input, [month], today);
    expect(report.categories[0]).toMatchObject({
      actual: '90.00',
      expenseCount: 3,
      averageExpense: '30.00',
      comparison: {
        month: '2025-10',
        actual: '50.00',
        allocated: '100.00',
        expenseCount: 1,
        averageExpense: '50.00',
      },
    });
    expect(report.findings).toMatchObject([
      {
        kind: 'near-limit',
        severity: 'attention',
        explanations: [
          'Recorded spending was ₱90.00 against a ₱100.00 allocation for 2025-11. Recorded spending includes ₱15.00 marked exceptional. Spending excluding marked exceptional Expenses rose each month from 2025-08 to 2025-11, increasing by ₱60.00.',
        ],
      },
    ]);
    const trendMonths = ['2025-08', '2025-09', '2025-10', '2025-11'];
    expect(
      suggestHabit(calculateMonthlyReports(input, trendMonths, today), 'Food'),
    ).toBeNull();
    input.coverage.imports[0].fromDate = '2025-11-01';
    const [gap] = calculateMonthlyReports(input, [month], today);
    expect(gap.coverage.status).toBe('complete');
    expect(gap.categories[0]).toMatchObject({
      actual: '90.00',
      allocated: '100.00',
      variance: '-10.00',
      comparison: null,
    });
    expect(gap.findings[0].explanations).toEqual([
      'Recorded spending was ₱90.00 against a ₱100.00 allocation for 2025-11. Recorded spending includes ₱15.00 marked exceptional.',
    ]);
  });

  it('requires two adjacent complete observations below 50% and respects underuse exemptions', () => {
    const input = data(
      [
        category('Recurring', '100'),
        category('Half', '100'),
        category('Exempt', '100', { underuseEnabled: false }),
      ],
      [
        expense('Recurring', '49.99'),
        expense('Half', '50'),
        expense('Exempt', '1'),
      ],
    );
    const [report] = calculateMonthlyReports(input, [month], today);
    expect(report.findings).toMatchObject([
      {
        kind: 'underuse',
        severity: 'opportunity',
        categoryIds: ['Recurring'],
        fromMonth: '2025-10',
        toMonth: month,
      },
    ]);
    expect(
      calculateMonthlyReports(
        { ...input, fromDate: '2025-11-01' },
        [month],
        today,
      )[0].findings,
    ).toEqual([]);
    const gap = {
      ...input,
      coverage: {
        ...input.coverage,
        imports: [
          { accountId: '1', fromDate: '2025-11-01', toDate: '2025-11-30' },
        ],
      },
    };
    expect(calculateMonthlyReports(gap, [month], today)[0].findings).toEqual(
      [],
    );
  });

  it('shows skipped spending as attention and clips current-month actuals to Manila today', () => {
    const skipped = category('Tuition', '100');
    skipped.schedule.exceptions = [
      {
        originalMonth: '2025-12',
        targetMonth: null,
        amountOverride: null,
        skipped: true,
      },
    ];
    const input = data(
      [skipped],
      [expense('Tuition', '10', today), expense('Tuition', '45', '2025-12-17')],
    );
    const [report] = calculateMonthlyReports(input, ['2025-12'], today);
    expect(report).toMatchObject({
      actual: '10.00',
      allocated: '0.00',
      utilizationPercent: null,
      toDate: today,
      coverage: { status: 'in_progress' },
      categories: [{ allocationStatus: 'skipped' }],
      findings: [{ kind: 'unscheduled', severity: 'attention' }],
    });
  });
});

describe('habit suggestion evidence', () => {
  it('requires full six-month coverage for spaced overruns and excludes exceptional spending', () => {
    const months = [
      '2025-06',
      '2025-07',
      '2025-08',
      '2025-09',
      '2025-10',
      '2025-11',
    ];
    const input = data(
      [category('Food', '100')],
      [
        expense('Food', '150', '2025-06-10'),
        expense('Food', '150', '2025-08-10'),
        expense('Food', '150', '2025-11-10'),
      ],
    );
    input.fromDate = '2025-06-01';
    input.coverage = {
      ...input.coverage,
      accounts: [{ id: '1', startMonth: '2025-06', endMonth: null }],
      imports: [
        { accountId: '1', fromDate: '2025-06-01', toDate: '2025-11-30' },
      ],
    };
    const suggest = () =>
      suggestHabit(calculateMonthlyReports(input, months, today), 'Food');
    expect(suggest()).toMatchObject({
      firstIdentifiedMonth: '2025-11',
      reason: 'three_overruns',
      evidence: [
        { month: '2025-06' },
        { month: '2025-08' },
        { month: '2025-11' },
      ],
    });
    input.coverage.imports = [
      { accountId: '1', fromDate: '2025-06-01', toDate: '2025-09-30' },
      { accountId: '1', fromDate: '2025-10-02', toDate: '2025-11-30' },
    ];
    expect(suggest()).toBeNull();
    input.coverage.imports = [
      { accountId: '1', fromDate: '2025-06-01', toDate: '2025-11-30' },
    ];
    input.expenses = input.expenses.map((row) =>
      row.expenseDate === '2025-11-10' ? { ...row, exceptional: true } : row,
    );
    expect(suggest()).toBeNull();
  });
});
