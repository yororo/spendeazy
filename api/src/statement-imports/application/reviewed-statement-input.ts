import { isValidDomainDate } from '../../calendar/domain-date';
import { isFutureManilaDate } from '../../calendar/manila-clock';
import {
  POSITIVE_INTEGER_ID_PATTERN,
  POSITIVE_TWO_DECIMAL_AMOUNT_PATTERN,
} from '../../normalization/validation-patterns';
import {
  StatementImportFileHashInvalidError,
  StatementImportValidationError,
} from './statement-import-errors';
import type { ErrorDetail } from '../../errors/application-error';
import {
  isEWalletProvider,
  isStatementType,
  type StatementType,
} from './statement-type';

export interface ReviewedExpenseInput {
  sourceRowId: string;
  categoryId: string;
  expenseDate: string;
  description: string;
  amount: string;
  reference?: string | null;
}

export interface CommitReviewedStatementImportInput {
  fileName: string;
  fileHash: string;
  statementDate?: string;
  statementType: StatementType;
  provider: string;
  accountFormat?: string | null;
  historyFromDate?: string | null;
  historyToDate?: string | null;
  totalDebit?: string | null;
  expenses: ReviewedExpenseInput[];
  acknowledgeProbableDuplicates?: boolean;
}

export function validateReviewedStatementInput(
  input: CommitReviewedStatementImportInput,
  now: Date,
): void {
  if (!/^[0-9a-f]{64}$/u.test(input.fileHash)) {
    throw new StatementImportFileHashInvalidError();
  }

  const details: ErrorDetail[] = [];
  addStringDetail(details, '/fileName', input.fileName, 255);
  if (!isStatementType(input.statementType)) {
    details.push({
      field: '/statementType',
      code: 'invalid_format',
      message: 'Statement type must be credit_card or e_wallet',
    });
  }
  addStringDetail(details, '/provider', input.provider, 100);
  if (input.accountFormat != null) {
    addStringDetail(details, '/accountFormat', input.accountFormat, 100);
  }
  const isEWallet = input.statementType === 'e_wallet';
  if (isEWallet) {
    if (input.statementDate != null) {
      details.push({
        field: '/statementDate',
        code: 'not_allowed',
        message: 'Statement date is only valid for Credit Card imports',
      });
    }
    addDateDetail(details, '/historyFromDate', input.historyFromDate);
    if (
      typeof input.historyToDate !== 'string' ||
      !isValidDomainDate(input.historyToDate)
    ) {
      details.push({
        field: '/historyToDate',
        code: 'invalid_format',
        message: 'Date must be a valid calendar date in YYYY-MM-DD format',
      });
    }
    if (
      typeof input.historyFromDate === 'string' &&
      typeof input.historyToDate === 'string' &&
      isValidDomainDate(input.historyFromDate) &&
      isValidDomainDate(input.historyToDate) &&
      input.historyFromDate > input.historyToDate
    ) {
      details.push({
        field: '/historyFromDate',
        code: 'invalid_bounds',
        message: 'History start must be on or before its end',
      });
    }
    if (
      typeof input.totalDebit !== 'string' ||
      !/^\d{1,13}\.\d{2}$/u.test(input.totalDebit)
    ) {
      details.push({
        field: '/totalDebit',
        code: 'invalid_format',
        message: 'Total Debit must be a non-negative two-decimal string',
      });
    }
  } else {
    addDateDetail(details, '/statementDate', input.statementDate);
    if (input.historyFromDate != null || input.historyToDate != null) {
      details.push({
        field: '/historyFromDate',
        code: 'not_allowed',
        message: 'History dates are only valid for E-Wallet imports',
      });
    }
    if (input.totalDebit != null) {
      details.push({
        field: '/totalDebit',
        code: 'not_allowed',
        message: 'Total Debit is only valid for E-Wallet imports',
      });
    }
  }
  if (
    input.acknowledgeProbableDuplicates !== undefined &&
    typeof input.acknowledgeProbableDuplicates !== 'boolean'
  ) {
    details.push({
      field: '/acknowledgeProbableDuplicates',
      code: 'invalid_type',
      message: 'Probable-duplicate acknowledgement must be a boolean',
    });
  }

  if (!Array.isArray(input.expenses)) {
    details.push({
      field: '/expenses',
      code: 'invalid_format',
      message: 'Expenses must be an array',
    });
  } else {
    const seenSourceRowIds = new Set<string>();
    input.expenses.forEach((expense, index) => {
      const fieldPrefix = `/expenses/${index}`;
      if (expense === null || typeof expense !== 'object') {
        details.push({
          field: fieldPrefix,
          code: 'invalid_format',
          message: 'Expense must be an object',
        });
        return;
      }
      if (
        typeof expense.sourceRowId !== 'string' ||
        expense.sourceRowId.trim().length === 0
      ) {
        details.push({
          field: `${fieldPrefix}/sourceRowId`,
          code: 'invalid_format',
          message: 'A non-empty source-row identifier is required',
        });
      } else if (seenSourceRowIds.has(expense.sourceRowId)) {
        details.push({
          field: `${fieldPrefix}/sourceRowId`,
          code: 'duplicate',
          message: 'Source-row identifiers must be unique within an import',
        });
      } else {
        seenSourceRowIds.add(expense.sourceRowId);
      }
      if (
        typeof expense.categoryId !== 'string' ||
        !POSITIVE_INTEGER_ID_PATTERN.test(expense.categoryId)
      ) {
        details.push({
          field: `${fieldPrefix}/categoryId`,
          code: 'invalid_format',
          message: 'A positive Category ID string is required',
        });
      }
      addDateDetail(details, `${fieldPrefix}/expenseDate`, expense.expenseDate);
      if (
        typeof expense.expenseDate === 'string' &&
        isValidDomainDate(expense.expenseDate) &&
        isFutureManilaDate(expense.expenseDate, now)
      ) {
        details.push({
          field: `${fieldPrefix}/expenseDate`,
          code: 'future_date',
          message: 'Expense date cannot be after today in Asia/Manila',
        });
      }
      addStringDetail(
        details,
        `${fieldPrefix}/description`,
        expense.description,
        500,
      );
      if (
        typeof expense.amount !== 'string' ||
        !POSITIVE_TWO_DECIMAL_AMOUNT_PATTERN.test(expense.amount)
      ) {
        details.push({
          field: `${fieldPrefix}/amount`,
          code: 'invalid_format',
          message: 'Amount must be a positive two-decimal string',
        });
      }
      if (expense.reference != null) {
        if (
          !isEWallet ||
          !isEWalletProvider(input.provider) ||
          typeof expense.reference !== 'string' ||
          expense.reference.trim().length === 0 ||
          Array.from(expense.reference).length > 100
        ) {
          details.push({
            field: `${fieldPrefix}/reference`,
            code: 'invalid_format',
            message:
              'Reference is only supported as a non-empty GCash E-Wallet reference within its length limit',
          });
        }
      }
    });
  }

  if (details.length > 0) {
    throw new StatementImportValidationError(details);
  }
}

function addStringDetail(
  details: ErrorDetail[],
  field: string,
  value: unknown,
  maximumLength: number,
): void {
  if (
    typeof value !== 'string' ||
    value.trim().length === 0 ||
    Array.from(value).length > maximumLength
  ) {
    details.push({
      field,
      code: 'invalid_format',
      message: 'Value must be a non-empty string within its length limit',
    });
  }
}

function addDateDetail(
  details: ErrorDetail[],
  field: string,
  value: unknown,
): void {
  if (!isValidDomainDate(value)) {
    details.push({
      field,
      code: 'invalid_format',
      message: 'Date must be a valid calendar date in YYYY-MM-DD format',
    });
  }
}
