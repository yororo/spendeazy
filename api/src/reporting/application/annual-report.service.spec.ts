import { AnnualReportService } from './annual-report.service';
import { toCents } from '../../categories/application/money-arithmetic';
import { calculateMonthlyReports } from './monthly-report';
import type {
  MonthlyReportCategory,
  MonthlyReportData,
} from './monthly-report-store';

function category(
  categoryId: string,
  name: string,
  amount: string,
): MonthlyReportCategory {
  return {
    categoryId,
    name,
    isActive: true,
    iconKey: 'shapes',
    colorKey: null,
    schedule: {
      versions: [
        {
          id: categoryId,
          effectiveMonth: '2026-01',
          amount,
          frequency: 'monthly',
          months: [],
        },
      ],
      exceptions: [],
    },
  };
}

function fixture(): MonthlyReportData {
  return {
    fromDate: '2026-01-01',
    toDate: '2027-12-31',
    categories: [
      category('1', 'Food', '9750.00'),
      category('2', 'Household', '56000.00'),
    ],
    expenses: Array.from({ length: 12 }, (_, index) => {
      const expenseDate = '2026-' + String(index + 1).padStart(2, '0') + '-10';
      return [
        {
          id: 'food-' + expenseDate,
          categoryId: '1',
          expenseDate,
          amount: '11330.00',
          description: 'Food',
          exceptional: false,
        },
        {
          id: 'home-' + expenseDate,
          categoryId: '2',
          expenseDate,
          amount: '53100.00',
          description: 'Household',
          exceptional: false,
        },
      ];
    }).flat(),
    coverage: {
      accounts: [{ id: '1', startMonth: '2026-01', endMonth: null }],
      imports: [
        { accountId: '1', fromDate: '2026-01-01', toDate: '2026-04-30' },
        { accountId: '1', fromDate: '2026-06-01', toDate: '2027-01-31' },
      ],
      confirmations: [],
    },
  };
}

describe('annual reporting', () => {
  it('reconciles ten matched months and includes gap and current allocations in the forecast', async () => {
    const data = fixture();
    const readMonthlyReportData = jest.fn().mockResolvedValue(data);
    const service = new AnnualReportService(
      { readMonthlyReportData },
      () => new Date('2026-12-16T00:00:00Z'),
    );

    const report = await service.getInSpace('7');

    expect(readMonthlyReportData).toHaveBeenCalledTimes(1);
    expect(readMonthlyReportData).toHaveBeenCalledWith({
      spaceId: '7',
      fromDate: '2026-01-01',
      toDate: '2026-12-31',
    });
    expect(report).toMatchObject({
      year: '2026',
      completeMonthCount: 10,
      comparison: {
        actual: '644300.00',
        allocated: '657500.00',
        variance: '-13200.00',
      },
      forecastAllocated: '789000.00',
      categories: [
        {
          comparison: {
            actual: '113300.00',
            allocated: '97500.00',
            variance: '15800.00',
          },
        },
        {
          comparison: {
            actual: '531000.00',
            allocated: '560000.00',
            variance: '-29000.00',
          },
        },
      ],
    });
    expect(report.months).toHaveLength(12);
    expect(report.months[4]).toEqual({
      month: '2026-05',
      coverageStatus: 'incomplete',
      comparison: null,
      forecastAllocated: '65750.00',
    });
    expect(report.months[11]).toMatchObject({
      coverageStatus: 'in_progress',
      comparison: null,
    });
    for (const category of report.categories) {
      expect(
        category.months.map(({ comparison, ...month }) => ({
          month: month.month,
          coverageStatus: month.coverageStatus,
          counted: comparison !== null,
        })),
      ).toEqual(
        report.months.map(({ month, coverageStatus, comparison }) => ({
          month,
          coverageStatus,
          counted: comparison !== null,
        })),
      );
    }
    for (const amount of ['actual', 'allocated', 'variance'] as const) {
      const sum = report.categories.reduce(
        (total, category) => total + toCents(category.comparison[amount]),
        0n,
      );
      expect(sum).toBe(toCents(report.comparison[amount]));
    }
  });

  it('applies historical revisions and keeps cross-year schedules and December comparisons', async () => {
    const data = fixture();
    const schedule = data.categories[0].schedule;
    schedule.versions = [
      ...schedule.versions,
      {
        ...schedule.versions[0],
        id: '3',
        effectiveMonth: '2026-11',
        amount: '10000.00',
      },
    ];
    schedule.exceptions = [
      {
        originalMonth: '2026-12',
        targetMonth: '2027-01',
        amountOverride: null,
        skipped: false,
      },
    ];
    const service = new AnnualReportService(
      { readMonthlyReportData: () => Promise.resolve(data) },
      () => new Date('2027-02-12T00:00:00Z'),
    );

    const past = await service.getInSpace('7', '2026');
    expect(past.categories[0].months[9].comparison?.allocated).toBe('9750.00');
    expect(past.categories[0].months[10].comparison?.allocated).toBe(
      '10000.00',
    );
    expect(past.categories[0].months[11].comparison?.allocated).toBe('0.00');

    const current = await service.getInSpace('7');
    expect(current.year).toBe('2027');
    expect(current.completeMonthCount).toBe(1);
    expect(current.categories[0].months[0].comparison).toEqual({
      actual: '0.00',
      allocated: '20000.00',
      variance: '-20000.00',
    });
    expect(current.categories[0].months[2]).toMatchObject({
      coverageStatus: 'future',
      comparison: null,
      forecastAllocated: '10000.00',
    });
    const [january] = calculateMonthlyReports(data, ['2027-01'], '2027-02-12');
    expect(january.categories[0].comparison).toMatchObject({
      month: '2026-12',
      actual: '11330.00',
      allocated: '0.00',
    });
  });
});
