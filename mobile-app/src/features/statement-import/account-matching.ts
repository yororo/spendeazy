import { financialAccountMonth, type FinancialAccount } from '../../api/financial-accounts-api-client.ts';
import { todayInManila } from '../expenses/manual-draft.ts';
import type { ImportResult } from './import-model.ts';

export type AccountChoice = Readonly<{ accountId: string }>
  | Readonly<{ accountId: null; nickname: string; lastFour: string; startMonth: string }>;

export type ImportCoverage = Readonly<{
  accountId: string | null; nickname: string | null; lastFour: string | null;
  startMonth: string | null; fromDate: string | null; toDate: string | null;
}>;

export function matchingAccounts(original: ImportResult, accounts: readonly FinancialAccount[]) {
  const wallet = original.account.statementType === 'e-wallet';
  return accounts.filter(account => account.provider === original.account.provider &&
    account.statementType === (wallet ? 'e_wallet' : 'credit_card') &&
    account.accountFormat === (wallet ? 'wallet' : original.account.format));
}

export function defaultCoverageMonth(original: ImportResult) {
  const firstActivity = original.rows.reduce<string | null>((earliest, row) =>
    row.date && (!earliest || row.date < earliest) ? row.date : earliest, null);
  return (original.dates.historyPeriod?.from ?? firstActivity ?? original.dates.statementDate)?.slice(0, 7) ?? '';
}

export function resolveImportCoverage(original: ImportResult, accounts: readonly FinancialAccount[], choice: AccountChoice | null, now: Date): ImportCoverage | null {
  if (!choice) return null;
  const today = todayInManila(now);
  const period = original.dates.historyPeriod;
  const reliablePeriod = original.completeness.assessment !== 'partial' && period && period.to <= today ? period : null;
  const dates = { fromDate: reliablePeriod?.from ?? null, toDate: reliablePeriod?.to ?? null };
  if (choice.accountId !== null) return matchingAccounts(original, accounts).some(account => account.id === choice.accountId)
    ? { accountId: choice.accountId, nickname: null, lastFour: null, startMonth: null, ...dates } : null;

  const nickname = choice.nickname.trim();
  const lastFour = choice.lastFour.trim();
  if ((!nickname && !lastFour) || [...nickname].length > 100 || (lastFour && !/^\d{4}$/u.test(lastFour)) ||
      !financialAccountMonth.test(choice.startMonth) || choice.startMonth > today.slice(0, 7)) return null;
  return { accountId: null, nickname: nickname || null, lastFour: lastFour || null, startMonth: choice.startMonth, ...dates };
}
