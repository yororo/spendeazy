import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  STATEMENT_IMPORT_DETAIL_STORE,
  type StatementImportDetailStore,
} from './statement-import-detail-store';
import { assertActiveCategory } from '../../categories/application/active-category';
import {
  MANILA_CLOCK,
  systemManilaClock,
  type ManilaClock,
} from '../../calendar/manila-clock';
import {
  STATEMENT_IMPORT_CONFIRMATION_UNIT_OF_WORK,
  type StatementImportConfirmationContext,
  type StatementImportConfirmationUnitOfWork,
} from './statement-import-confirmation';
import { normalizeAmount } from '../../normalization/amount';
import { toExpenseActivitySnapshot } from '../../expenses/application/expense-activity-store';
import { computeImportFingerprint } from './import-fingerprint';
import { findProbableDuplicateGroups } from './probable-duplicates';
import {
  StatementImportNotFoundError,
  StatementImportProbableDuplicatesError,
  StatementImportCategoryEligibilityError,
  type CategoryEligibilityConflict,
} from './statement-import-errors';
import {
  STATEMENT_IMPORT_STORE,
  type StatementImportRecord,
  type SpaceStatementImportHistoryPageQuery,
  type StatementImportStore,
} from './statement-import-store';
import {
  decodeStatementImportCursor,
  encodeStatementImportCursor,
} from './statement-import-cursor';
import type {
  StatementImportHistoryFilters,
  StatementImportHistoryRecord,
} from './statement-import-store';
import { UserNotFoundError } from '../../users/application/user-errors';
import {
  GCASH_REFERENCE_HASHER,
  type GCashReferenceHasher,
} from './gcash-reference-hasher';
import {
  validateReviewedStatementInput,
  type ReviewedExpenseInput,
  type CommitReviewedStatementImportInput,
} from './reviewed-statement-input';

export const DEFAULT_STATEMENT_IMPORT_PAGE_SIZE = 20;
export const MAX_STATEMENT_IMPORT_PAGE_SIZE = 100;

export interface ListStatementImportsInput extends StatementImportHistoryFilters {
  cursor?: string;
  pageSize?: number;
}

export interface StatementImportPage {
  items: StatementImportHistoryRecord[];
  nextCursor: string | null;
}

@Injectable()
export class StatementImportsService {
  constructor(
    @Inject(STATEMENT_IMPORT_STORE)
    private readonly statementImportStore: StatementImportStore,
    @Optional()
    @Inject(STATEMENT_IMPORT_CONFIRMATION_UNIT_OF_WORK)
    private readonly unitOfWork?: StatementImportConfirmationUnitOfWork,
    @Optional()
    @Inject(GCASH_REFERENCE_HASHER)
    private readonly gcashReferenceHasher?: GCashReferenceHasher,
    @Optional()
    @Inject(MANILA_CLOCK)
    private readonly clock: ManilaClock = systemManilaClock,
    @Optional()
    @Inject(STATEMENT_IMPORT_DETAIL_STORE)
    private readonly detailStore?: StatementImportDetailStore,
  ) {}

  commitReviewedStatementImportInSpace(
    userId: string,
    spaceId: string,
    input: CommitReviewedStatementImportInput,
  ): Promise<StatementImportRecord> {
    if (!this.unitOfWork) {
      return Promise.reject(
        new Error(
          'Statement import confirmation persistence is not configured',
        ),
      );
    }

    return this.unitOfWork.execute((context) =>
      this.commitWithinTransaction(context, userId, spaceId, input),
    );
  }

  async getStatementImportInSpace(
    spaceId: string,
    statementImportId: string,
  ): Promise<StatementImportRecord> {
    const statementImport = await this.statementImportStore.findByIdInSpace(
      spaceId,
      statementImportId,
    );
    if (!statementImport) {
      throw new StatementImportNotFoundError();
    }

    return statementImport;
  }

  async getStatementImportDetailInSpace(
    spaceId: string,
    statementImportId: string,
  ) {
    if (!this.detailStore)
      throw new Error('Statement import detail persistence is not configured');
    const detail = await this.detailStore.read(spaceId, statementImportId);
    if (!detail) throw new StatementImportNotFoundError();
    return detail;
  }

  async listStatementImportsInSpace(
    spaceId: string,
    input: ListStatementImportsInput,
  ): Promise<StatementImportPage> {
    const {
      cursor,
      pageSize = DEFAULT_STATEMENT_IMPORT_PAGE_SIZE,
      ...filters
    } = input;
    const after =
      cursor !== undefined
        ? decodeStatementImportCursor(cursor, filters).position
        : null;
    const query: SpaceStatementImportHistoryPageQuery = {
      spaceId,
      filters,
      after,
      pageSize,
    };
    const records = await this.statementImportStore.findPageInSpace(query);
    const items = records.slice(0, pageSize);
    const lastItem = items.at(-1);

    return {
      items,
      nextCursor:
        records.length > pageSize && lastItem
          ? encodeStatementImportCursor(
              {
                confirmedAt: lastItem.importedAt.toISOString(),
                statementImportId: lastItem.id,
              },
              filters,
            )
          : null,
    };
  }

  private async commitWithinTransaction(
    context: StatementImportConfirmationContext,
    userId: string,
    spaceId: string,
    input: CommitReviewedStatementImportInput,
  ): Promise<StatementImportRecord> {
    validateReviewedStatementInput(input, this.clock());

    const user = await context.users.findById(userId);
    if (!user) {
      throw new UserNotFoundError();
    }

    if (!context.spaces) {
      throw new Error('Space statement import persistence is not configured');
    }
    await context.spaces.lockForStatementImport(spaceId, userId);

    await ensureCategoriesAreActive(context, spaceId, input.expenses);
    const preparedExpenses = input.expenses.map((expense) => {
      const referenceHash =
        expense.reference == null
          ? null
          : this.hashGcashReference(spaceId, input.provider, expense.reference);
      const importFingerprint = computeImportFingerprint(input, expense);

      return {
        sourceRowId: expense.sourceRowId,
        categoryId: expense.categoryId,
        expenseDate: expense.expenseDate,
        description: expense.description.trim(),
        amount: normalizeAmount(expense.amount),
        importFingerprint,
        referenceHash,
        duplicateKey: referenceHash ?? importFingerprint,
      };
    });

    const probableDuplicateGroups = await findProbableDuplicates(
      context,
      spaceId,
      preparedExpenses,
    );
    if (
      probableDuplicateGroups.length > 0 &&
      !input.acknowledgeProbableDuplicates
    ) {
      throw new StatementImportProbableDuplicatesError(probableDuplicateGroups);
    }

    const statementImport = await context.statementImports.create({
      importedByUserId: userId,
      spaceId,
      fileName: input.fileName,
      fileHash: input.fileHash,
      statementDate:
        input.statementType === 'credit_card' ? input.statementDate! : null,
      provider: input.provider,
      accountFormat: input.accountFormat ?? null,
      statementType: input.statementType,
      historyFromDate: input.historyFromDate ?? null,
      historyToDate: input.historyToDate ?? null,
      totalDebit:
        input.totalDebit == null ? null : normalizeAmount(input.totalDebit),
      importedAt: new Date(),
    });

    for (const expense of preparedExpenses) {
      const createdExpense = await context.importedExpenses.create({
        spaceId,
        addedByUserId: userId,
        categoryId: expense.categoryId,
        statementImportId: statementImport.id,
        sourceRowId: expense.sourceRowId,
        expenseDate: expense.expenseDate,
        description: expense.description,
        amount: expense.amount,
        importFingerprint: expense.importFingerprint,
        referenceHash: expense.referenceHash,
      });
      await context.expenseActivities.create({
        expenseId: createdExpense.id,
        spaceId,
        actorUserId: userId,
        type: 'created',
        occurredAt: createdExpense.createdAt,
        after: toExpenseActivitySnapshot(createdExpense),
      });
    }

    return statementImport;
  }

  private hashGcashReference(
    spaceId: string,
    provider: string,
    reference: string,
  ): string {
    if (!this.gcashReferenceHasher) {
      throw new Error('GCASH_REFERENCE_HASH_KEY is required for GCash imports');
    }

    return this.gcashReferenceHasher.hash({ spaceId, provider, reference });
  }
}

async function findProbableDuplicates(
  context: StatementImportConfirmationContext,
  spaceId: string,
  preparedExpenses: readonly {
    importFingerprint: string;
    referenceHash: string | null;
    duplicateKey: string;
  }[],
) {
  const duplicateKeys = [
    ...new Set(preparedExpenses.map((expense) => expense.duplicateKey)),
  ];
  const committedMatchesByDuplicateKey = new Map<string, { id: string }[]>();

  for (const duplicateKey of duplicateKeys) {
    const expense = preparedExpenses.find(
      (candidate) => candidate.duplicateKey === duplicateKey,
    );
    const committedMatches = expense?.referenceHash
      ? await context.importedExpenses.findByReferenceHashInSpace(
          spaceId,
          expense.referenceHash,
        )
      : await context.importedExpenses.findByFingerprintInSpace(
          spaceId,
          duplicateKey,
        );
    committedMatchesByDuplicateKey.set(duplicateKey, committedMatches);
  }

  return findProbableDuplicateGroups(
    preparedExpenses.map((expense, expenseIndex) => ({
      expenseIndex,
      fingerprint: expense.duplicateKey,
    })),
    committedMatchesByDuplicateKey,
  );
}

async function ensureCategoriesAreActive(
  context: StatementImportConfirmationContext,
  spaceId: string,
  expenses: ReviewedExpenseInput[],
): Promise<void> {
  const expenseIndexesByCategory = new Map<string, number[]>();
  expenses.forEach((expense, expenseIndex) => {
    const indexes = expenseIndexesByCategory.get(expense.categoryId);
    if (indexes) {
      indexes.push(expenseIndex);
      return;
    }

    expenseIndexesByCategory.set(expense.categoryId, [expenseIndex]);
  });

  const inactiveCategories: CategoryEligibilityConflict[] = [];

  for (const [categoryId, expenseIndexes] of expenseIndexesByCategory) {
    const category = await context.categories.findBySpaceId(
      spaceId,
      categoryId,
    );
    if (!category) {
      assertActiveCategory(category);
    }
    if (!category.isActive) {
      inactiveCategories.push({ categoryId, expenseIndexes });
    }
  }

  if (inactiveCategories.length > 0) {
    throw new StatementImportCategoryEligibilityError(inactiveCategories);
  }
}
