import { daysInMonth, isValidDomainDate } from '../../calendar/domain-date';

type DateRange = { fromDate: string; toDate: string };
type MonthCoverageStatus =
  'complete' | 'incomplete' | 'unconfirmed' | 'in_progress';

interface MonthCoverageInput {
  month: string;
  currentMonth: string;
  accounts: readonly {
    id: string;
    startMonth: string;
    endMonth: string | null;
  }[];
  imports: readonly {
    accountId: string;
    fromDate: string | null;
    toDate: string | null;
  }[];
  confirmations: readonly (DateRange & {
    accountId: string;
    revokedAt: Date | null;
  })[];
}

interface AccountCoverage {
  accountId: string;
  statements: DateRange[];
  confirmations: DateRange[];
  gaps: DateRange[];
  hasUndatedStatement: boolean;
}

export function calculateMonthCoverage(input: MonthCoverageInput): {
  status: MonthCoverageStatus;
  accounts: AccountCoverage[];
} {
  const { month, currentMonth } = input;
  const [year, monthNumber] = month.split('-').map(Number);
  const lastDay = daysInMonth(year, monthNumber);
  const dateFor = (day: number) => `${month}-${String(day).padStart(2, '0')}`;
  const firstDate = dateFor(1);
  const lastDate = dateFor(lastDay);

  function clip(
    evidence: readonly {
      accountId: string;
      fromDate: string | null;
      toDate: string | null;
    }[],
    accountId: string,
  ): DateRange[] {
    return evidence.flatMap(({ accountId: source, fromDate, toDate }) => {
      if (
        source !== accountId ||
        !isValidDomainDate(fromDate) ||
        !isValidDomainDate(toDate) ||
        fromDate > toDate ||
        toDate < firstDate ||
        fromDate > lastDate
      ) {
        return [];
      }

      return [
        {
          fromDate: fromDate < firstDate ? firstDate : fromDate,
          toDate: toDate > lastDate ? lastDate : toDate,
        },
      ];
    });
  }

  const activeConfirmations = input.confirmations.filter(
    ({ revokedAt }) => revokedAt === null,
  );
  const accounts = input.accounts
    .filter(
      ({ startMonth, endMonth }) =>
        startMonth <= month && (endMonth === null || month <= endMonth),
    )
    .map(({ id: accountId }) => {
      const statements = clip(input.imports, accountId);
      const confirmations = clip(activeConfirmations, accountId);
      const intervals = [...statements, ...confirmations].sort(
        (first, second) => first.fromDate.localeCompare(second.fromDate),
      );
      const gaps: DateRange[] = [];
      let nextUncoveredDay = 1;

      for (const { fromDate, toDate } of intervals) {
        const fromDay = Number(fromDate.slice(-2));
        const toDay = Number(toDate.slice(-2));
        if (fromDay > nextUncoveredDay) {
          gaps.push({
            fromDate: dateFor(nextUncoveredDay),
            toDate: dateFor(fromDay - 1),
          });
        }
        nextUncoveredDay = Math.max(nextUncoveredDay, toDay + 1);
      }

      if (nextUncoveredDay <= lastDay) {
        gaps.push({ fromDate: dateFor(nextUncoveredDay), toDate: lastDate });
      }
      const hasUndatedStatement = input.imports.some(
        (statement) =>
          statement.accountId === accountId &&
          (statement.fromDate === null || statement.toDate === null) &&
          (statement.fromDate === null || statement.fromDate <= lastDate) &&
          (statement.toDate === null || statement.toDate >= firstDate),
      );
      return {
        accountId,
        statements,
        confirmations,
        gaps,
        hasUndatedStatement,
      };
    });

  if (month === currentMonth) return { status: 'in_progress', accounts };
  if (month > currentMonth || accounts.length === 0) {
    return { status: 'unconfirmed', accounts };
  }
  if (
    accounts.some(
      ({ gaps, hasUndatedStatement }) =>
        gaps.length > 0 && !hasUndatedStatement,
    )
  ) {
    return { status: 'incomplete', accounts };
  }
  if (accounts.some(({ gaps }) => gaps.length > 0)) {
    return { status: 'unconfirmed', accounts };
  }
  return { status: 'complete', accounts };
}
