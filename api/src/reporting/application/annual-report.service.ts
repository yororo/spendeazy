import { Inject, Injectable } from '@nestjs/common';
import {
  formatCents,
  toCents,
} from '../../categories/application/money-arithmetic';
import {
  MANILA_CLOCK,
  todayInManila,
  type ManilaClock,
} from '../../calendar/manila-clock';
import { calculateMonthlyReports, type MonthlyReport } from './monthly-report';
import {
  MONTHLY_REPORT_STORE,
  type MonthlyReportStore,
} from './monthly-report-store';

export const annualCoverageStatuses = [
  'complete',
  'incomplete',
  'unconfirmed',
  'in_progress',
  'future',
] as const;

type AnnualCoverageStatus = (typeof annualCoverageStatuses)[number];

@Injectable()
export class AnnualReportService {
  constructor(
    @Inject(MONTHLY_REPORT_STORE) private readonly store: MonthlyReportStore,
    @Inject(MANILA_CLOCK) private readonly clock: ManilaClock,
  ) {}

  async getInSpace(spaceId: string, selectedYear?: string) {
    const today = todayInManila(this.clock());
    const currentMonth = today.slice(0, 7);
    const year = selectedYear ?? currentMonth.slice(0, 4);
    const months = Array.from(
      { length: 12 },
      (_, index) => year + '-' + String(index + 1).padStart(2, '0'),
    );
    const data = await this.store.readMonthlyReportData({
      spaceId,
      fromDate: year + '-01-01',
      toDate: year + '-12-31',
    });
    const reports = calculateMonthlyReports(data, months, today);
    const coverage = reports.map(({ month, coverage }): AnnualCoverageStatus =>
      month > currentMonth ? 'future' : coverage.status,
    );
    const summarize = (rows: readonly Amounts[]) =>
      summarizeYear(
        rows.map((row, index) =>
          summarizeMonth(months[index], coverage[index], row),
        ),
      );

    return {
      year,
      currentMonth,
      completeMonthCount: coverage.filter((status) => status === 'complete')
        .length,
      ...summarize(reports),
      categories: data.categories.map(
        ({ categoryId, name, iconKey, colorKey }, index) => ({
          categoryId,
          name,
          iconKey,
          colorKey,
          ...summarize(reports.map((report) => report.categories[index])),
        }),
      ),
    };
  }
}

type Amounts = Pick<MonthlyReport, 'actual' | 'allocated' | 'variance'>;

function summarizeMonth(
  month: string,
  coverageStatus: AnnualCoverageStatus,
  row: Amounts,
) {
  return {
    month,
    coverageStatus,
    forecastAllocated: row.allocated,
    comparison:
      coverageStatus === 'complete'
        ? {
            actual: row.actual,
            allocated: row.allocated,
            variance: row.variance,
          }
        : null,
  };
}

function summarizeYear(months: ReturnType<typeof summarizeMonth>[]) {
  let actual = 0n;
  let allocated = 0n;
  let forecastAllocated = 0n;
  for (const month of months) {
    forecastAllocated += toCents(month.forecastAllocated);
    if (month.comparison) {
      actual += toCents(month.comparison.actual);
      allocated += toCents(month.comparison.allocated);
    }
  }
  return {
    comparison: {
      actual: formatCents(actual),
      allocated: formatCents(allocated),
      variance: formatCents(actual - allocated),
    },
    forecastAllocated: formatCents(forecastAllocated),
    months,
  };
}
