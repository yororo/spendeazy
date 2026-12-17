import { authorizedRequest, type AuthorizedRequestOptions } from './authorized-request.ts';
import { decodeApiResponse } from './request-failure.ts';

export type FinancialAccount = Readonly<{
  id: string;
  provider: string;
  statementType: 'credit_card' | 'e_wallet';
  accountFormat: string | null;
  nickname: string | null;
  lastFour: string | null;
  startMonth: string;
  endMonth: string | null;
}>;

export const financialAccountMonth = /^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$/u;

export function decodeFinancialAccounts(value: unknown): FinancialAccount[] {
  return decodeApiResponse(() => {
    const accounts = (value as { accounts?: unknown })?.accounts;
    if (!Array.isArray(accounts)) throw Error();
    const ids = new Set<string>();
    return accounts.map((item: unknown) => {
      if (typeof item !== 'object' || item === null) throw Error();
      const { id, provider, statementType, accountFormat, nickname, lastFour, startMonth, endMonth } = item as Record<string, unknown>;
      if (typeof id !== 'string' || !/^[1-9]\d{0,18}$/u.test(id) || ids.has(id) ||
          typeof provider !== 'string' || (statementType !== 'credit_card' && statementType !== 'e_wallet') ||
          (accountFormat !== null && typeof accountFormat !== 'string') ||
          (nickname !== null && typeof nickname !== 'string') ||
          (lastFour !== null && (typeof lastFour !== 'string' || !/^\d{4}$/u.test(lastFour))) ||
          typeof startMonth !== 'string' || !financialAccountMonth.test(startMonth) ||
          (endMonth !== null && (typeof endMonth !== 'string' || !financialAccountMonth.test(endMonth) || endMonth < startMonth))) throw Error();
      ids.add(id);
      return { id, provider, statementType, accountFormat, nickname, lastFour, startMonth, endMonth };
    });
  });
}

export async function listFinancialAccounts(options: AuthorizedRequestOptions, spaceId: string) {
  return decodeFinancialAccounts(await authorizedRequest<unknown>(options,
    '/api/v1/users/me/spaces/' + encodeURIComponent(spaceId) + '/financial-accounts', { method: 'GET' }));
}

export const coverageReasons = {
  no_activity: 'No activity during these dates',
  already_recorded: 'All expenses for these dates are already recorded',
  independently_checked: 'I checked the records and confirmed coverage myself',
} as const;
export type CoverageReason = keyof typeof coverageReasons;
export type CoverageRange = { fromDate: string; toDate: string };
export type CoverageConfirmation = CoverageRange & { id: string; accountId: string; reason: CoverageReason };
type AccountImport = { accountId: string; importId: string; fromDate: string | null; toDate: string | null };

function spacePath(spaceId: string) {
  return '/api/v1/users/me/spaces/' + encodeURIComponent(spaceId);
}

export async function loadCoverageSettings(options: AuthorizedRequestOptions, spaceId: string) {
  const response = await authorizedRequest<{ imports: AccountImport[]; confirmations: CoverageConfirmation[] }>(
    options, spacePath(spaceId) + '/financial-accounts',
  );
  return { accounts: decodeFinancialAccounts(response), imports: response.imports, confirmations: response.confirmations };
}

export function updateFinancialAccount(options: AuthorizedRequestOptions, spaceId: string, accountId: string,
  body: { nickname: string | null; startMonth: string; endMonth: string | null }) {
  return authorizedRequest(options, spacePath(spaceId) + '/financial-accounts/' + encodeURIComponent(accountId), { method: 'PATCH', body });
}

export function confirmCoverage(options: AuthorizedRequestOptions, spaceId: string, accountId: string, gap: CoverageRange, reason: CoverageReason) {
  return authorizedRequest(options, spacePath(spaceId) + '/financial-accounts/' + encodeURIComponent(accountId) + '/coverage-confirmations',
    { method: 'POST', body: { ...gap, reason } });
}

export function revokeCoverage(options: AuthorizedRequestOptions, spaceId: string, accountId: string, confirmationId: string) {
  return authorizedRequest(options, spacePath(spaceId) + '/financial-accounts/' + encodeURIComponent(accountId) +
    '/coverage-confirmations/' + encodeURIComponent(confirmationId), { method: 'DELETE' });
}

export function financialAccountLabel(account: FinancialAccount) {
  const identity = [account.provider.toUpperCase(), account.accountFormat === 'wallet' ? '' : account.accountFormat?.toUpperCase()].filter(Boolean).join(' ');
  return [account.nickname ?? identity, account.lastFour ? '••' + account.lastFour : ''].filter(Boolean).join(' ');
}
