import type { StatementType } from './statement-type';

export const COVERAGE_STORE = Symbol('COVERAGE_STORE');

export interface FinancialAccount {
  id: string;
  provider: string;
  statementType: StatementType;
  accountFormat: string | null;
  nickname: string | null;
  lastFour: string | null;
  startMonth: string;
  endMonth: string | null;
}

export interface CoverageGap {
  fromDate: string;
  toDate: string;
  reason: 'no_activity' | 'already_recorded' | 'independently_checked';
}

export interface CoverageConfirmation extends CoverageGap {
  id: string;
  accountId: string;
  confirmedAt: Date;
  revokedAt: Date | null;
}

interface CoverageEvidence {
  accounts: FinancialAccount[];
  imports: {
    accountId: string;
    importId: string;
    fromDate: string | null;
    toDate: string | null;
  }[];
  confirmations: CoverageConfirmation[];
}

export interface CoverageSettingsWriter {
  findAccount(id: string): Promise<FinancialAccount>;
  updateAccount(account: FinancialAccount): Promise<FinancialAccount>;
  readEvidence(): Promise<CoverageEvidence>;
  confirm(
    gap: CoverageGap & { accountId: string },
  ): Promise<CoverageConfirmation>;
  revoke(accountId: string, id: string): Promise<boolean>;
}

export interface CoverageStore {
  read(userId: string, spaceId: string): Promise<CoverageEvidence>;
  write<T>(
    userId: string,
    spaceId: string,
    work: (writer: CoverageSettingsWriter) => Promise<T>,
  ): Promise<T>;
}
