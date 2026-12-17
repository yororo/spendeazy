import type { CategorySchedule } from '../../categories/application/monthly-allocation';
import type { calculateMonthCoverage } from '../../statement-imports/application/month-coverage';

export const MONTHLY_REPORT_STORE = Symbol('MONTHLY_REPORT_STORE');

export interface MonthlyReportExpense {
  id: string;
  categoryId: string;
  expenseDate: string;
  amount: string;
  description: string;
  exceptional: boolean;
}

export interface MonthlyReportCategory {
  categoryId: string;
  name: string;
  isActive: boolean;
  iconKey: string;
  colorKey: string | null;
  schedule: CategorySchedule;
}

type CoverageEvidence = Omit<
  Parameters<typeof calculateMonthCoverage>[0],
  'month' | 'currentMonth'
>;

export interface MonthlyReportData {
  fromDate: string;
  toDate: string;
  categories: readonly MonthlyReportCategory[];
  expenses: readonly MonthlyReportExpense[];
  coverage: CoverageEvidence;
}

export interface MonthlyReportStore {
  readMonthlyReportData(query: {
    spaceId: string;
    fromDate: string;
    toDate: string;
  }): Promise<MonthlyReportData>;
}
