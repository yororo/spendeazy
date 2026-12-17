import type { BudgetPeriod } from './budget-store';

export const CATEGORY_SUMMARY_STORE = Symbol('CATEGORY_SUMMARY_STORE');

export interface CategorySummaryQuery {
  spaceId: string;
  fromDate: string;
  toDate: string;
}

export interface CategorySummaryRow {
  categoryId: string;
  categoryName: string;
  categoryIsActive: boolean;
  totalAmount: string;
  expenseCount: string;
  allocationStatus: 'funded' | 'skipped' | 'unscheduled' | 'unconfigured';
  budgetAmount: string | null;
  budgetPeriod: BudgetPeriod | null;
}

export interface CategorySummaryData {
  categories: CategorySummaryRow[];
}

export interface CategorySummaryStore {
  findSummary(query: CategorySummaryQuery): Promise<CategorySummaryData>;
}
