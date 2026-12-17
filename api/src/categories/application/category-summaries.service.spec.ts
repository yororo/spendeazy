import type {
  CategorySummaryData,
  CategorySummaryStore,
} from './category-summary-store';
import { CategorySummariesService } from './category-summaries.service';

describe('CategorySummariesService', () => {
  it('returns deterministic Expense totals with matching budgets', async () => {
    const store = new CategorySummaryStoreFake('7', {
      categories: [
        categorySummary({
          categoryId: '8',
          categoryName: 'Inactive historical',
          categoryIsActive: false,
          totalAmount: '12.35',
          expenseCount: '2',
          allocationStatus: 'funded',
          budgetAmount: '10.00',
          budgetPeriod: 'monthly',
        }),
        categorySummary({
          categoryId: '2',
          categoryName: 'Empty active',
          totalAmount: '0',
          expenseCount: '0',
          allocationStatus: 'unconfigured',
          budgetAmount: '1200.00',
          budgetPeriod: 'yearly',
        }),
        categorySummary({
          categoryId: '3',
          categoryName: 'Groceries',
          totalAmount: '10.10',
          expenseCount: '3',
          allocationStatus: 'funded',
          budgetAmount: '20.00',
          budgetPeriod: 'monthly',
        }),
      ],
    });
    const service = new CategorySummariesService(store);

    await expect(
      service.getCategorySummaryInSpace('7', {
        period: 'monthly',
        year: '2026',
        month: '08',
      }),
    ).resolves.toEqual({
      period: 'monthly',
      year: '2026',
      month: '08',
      categories: [
        {
          categoryId: '2',
          name: 'Empty active',
          isActive: true,
          totalAmount: '0.00',
          expenseCount: '0',
          allocationStatus: 'unconfigured',
          budgetAmount: null,
          remainingAmount: null,
        },
        {
          categoryId: '3',
          name: 'Groceries',
          isActive: true,
          totalAmount: '10.10',
          expenseCount: '3',
          allocationStatus: 'funded',
          budgetAmount: '20.00',
          remainingAmount: '9.90',
        },
        {
          categoryId: '8',
          name: 'Inactive historical',
          isActive: false,
          totalAmount: '12.35',
          expenseCount: '2',
          allocationStatus: 'funded',
          budgetAmount: '10.00',
          remainingAmount: '-2.35',
        },
      ],
    });

    expect(store.query).toEqual({
      spaceId: '7',
      fromDate: '2026-08-01',
      toDate: '2026-08-31',
    });
  });

  it('uses the complete leap-year calendar range for yearly summaries and isolates users', async () => {
    const store = new CategorySummaryStoreFake('99', {
      categories: [categorySummary()],
    });
    const service = new CategorySummariesService(store);

    await expect(
      service.getCategorySummaryInSpace('99', {
        period: 'yearly',
        year: '2028',
      }),
    ).resolves.toMatchObject({
      period: 'yearly',
      year: '2028',
      month: null,
      categories: [{ categoryId: '1' }],
    });
    expect(store.query?.spaceId).toBe('99');

    const otherUserStore = new CategorySummaryStoreFake('7', {
      categories: [categorySummary({ categoryId: '2' })],
    });
    await expect(
      new CategorySummariesService(otherUserStore).getCategorySummaryInSpace(
        '99',
        {
          period: 'yearly',
          year: '2028',
        },
      ),
    ).resolves.toMatchObject({ categories: [] });
  });
});

class CategorySummaryStoreFake implements CategorySummaryStore {
  query: { spaceId: string; fromDate: string; toDate: string } | undefined;

  constructor(
    private readonly ownerSpaceId: string,
    private readonly data: CategorySummaryData,
  ) {}

  findSummary(query: {
    spaceId: string;
    fromDate: string;
    toDate: string;
  }): Promise<CategorySummaryData> {
    this.query = query;
    return Promise.resolve(
      query.spaceId === this.ownerSpaceId
        ? this.data
        : {
            categories: [],
          },
    );
  }
}

function categorySummary(
  overrides: Partial<CategorySummaryData['categories'][number]> = {},
): CategorySummaryData['categories'][number] {
  return {
    categoryId: '1',
    categoryName: 'Category',
    categoryIsActive: true,
    totalAmount: '1.00',
    expenseCount: '1',
    allocationStatus: 'unconfigured',
    budgetAmount: null,
    budgetPeriod: null,
    ...overrides,
  };
}
