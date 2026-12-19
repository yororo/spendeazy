import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  MANILA_CLOCK,
  systemManilaClock,
  type ManilaClock,
} from '../../calendar/manila-clock';
import {
  normalizeChartCategoryIds,
  resolveHomeRange,
  type HomeReportInput,
} from './home-report-input';
import { HOME_REPORT_STORE, type HomeReportStore } from './home-report-store';
import { projectHomeReport, type HomeReportResponse } from './home-report';

@Injectable()
export class HomeReportService {
  constructor(
    @Inject(HOME_REPORT_STORE)
    private readonly reportStore: HomeReportStore,
    @Optional()
    @Inject(MANILA_CLOCK)
    private readonly clock: ManilaClock = systemManilaClock,
  ) {}

  async getHomeReportInSpace(
    spaceId: string,
    input: HomeReportInput,
  ): Promise<HomeReportResponse> {
    const asOf = this.clock();
    const range = resolveHomeRange(input, asOf);
    const chartCategoryIds =
      normalizeChartCategoryIds(input.chartCategoryId) ?? [];
    const reportFromYear = `${range.years[0]}-01-01`;
    const reportToYear = range.years
      .map((year) =>
        year < range.today.slice(0, 4) ? `${year}-12-31` : range.today,
      )
      .sort()
      .at(-1)!;
    const data = await this.reportStore.readHomeReport({
      spaceId,
      expenseFromDate: reportFromYear,
      expenseToDate: reportToYear,
      importFromDate: manilaMidnight(range.fromDate),
      importToDateExclusive: manilaMidnight(addDays(range.toDate, 1)),
    });
    return projectHomeReport(data, range, chartCategoryIds, asOf);
  }
}

function addDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const value = new Date(Date.UTC(year, month - 1, day + days));
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, '0')}-${String(value.getUTCDate()).padStart(2, '0')}`;
}

function manilaMidnight(date: string): string {
  return new Date(`${date}T00:00:00+08:00`).toISOString();
}
