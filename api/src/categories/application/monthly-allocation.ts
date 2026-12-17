import { addMoney, normalizeMoney, subtractMoney } from './money-arithmetic';

export type WarningOptions = {
  warningPercent?: number;
  nearLimitEnabled?: boolean;
  underuseEnabled?: boolean;
};
type ScheduleVersion = WarningOptions & {
  id: string;
  effectiveMonth: string;
  amount: string;
  frequency: 'monthly' | 'annual' | 'selected';
  months: readonly number[];
};

type OccurrenceException = {
  originalMonth: string;
  targetMonth: string | null;
  amountOverride: string | null;
  skipped: boolean;
};

// All records belong to one Category in one Space.
export type CategorySchedule = {
  versions: readonly ScheduleVersion[];
  exceptions: readonly OccurrenceException[];
};

export function effectiveVersion(
  versions: readonly ScheduleVersion[],
  month: string,
) {
  let current: ScheduleVersion | undefined;
  for (const version of versions) {
    if (version.effectiveMonth > month) continue;
    if (
      !current ||
      version.effectiveMonth > current.effectiveMonth ||
      (version.effectiveMonth === current.effectiveMonth &&
        BigInt(version.id) > BigInt(current.id))
    ) {
      current = version;
    }
  }
  return current;
}
export function dueVersion(
  versions: readonly ScheduleVersion[],
  month: string,
) {
  const current = effectiveVersion(versions, month);
  if (
    current?.frequency === 'monthly' ||
    current?.months.includes(Number(month.slice(-2)))
  ) {
    return current;
  }
}

export function monthlyAllocation(schedule: CategorySchedule, month: string) {
  const exceptions = new Map(
    schedule.exceptions.map((item) => [item.originalMonth, item]),
  );
  // Incoming payments retain their own schedule, even across years.
  const origins = [
    month,
    ...schedule.exceptions
      .filter((item) => item.targetMonth === month)
      .map((item) => item.originalMonth)
      .sort(),
  ];
  const payments = origins.flatMap((originalMonth) => {
    const exception = exceptions.get(originalMonth);
    if (
      exception?.skipped ||
      (exception?.targetMonth ?? originalMonth) !== month
    )
      return [];
    const version = dueVersion(schedule.versions, originalMonth);
    if (!version) return [];
    return [
      {
        originalMonth,
        ordinaryAmount: normalizeMoney(version.amount),
        amount: normalizeMoney(exception?.amountOverride ?? version.amount),
      },
    ];
  });
  const total = payments.reduce(
    (sum, payment) => addMoney(sum, payment.amount),
    '0.00',
  );
  return { payments, total };
}

export function previewAllocations(
  before: CategorySchedule,
  after: CategorySchedule,
  affectedMonths: readonly { month: string; actual: string }[],
) {
  return affectedMonths.map(({ month, actual }) => {
    function assess(schedule: CategorySchedule) {
      const allocation = monthlyAllocation(schedule, month);
      return {
        ...allocation,
        remaining: subtractMoney(allocation.total, actual),
      };
    }
    return {
      month,
      actual: normalizeMoney(actual),
      before: assess(before),
      after: assess(after),
    };
  });
}
