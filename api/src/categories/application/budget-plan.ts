import {
  dueVersion,
  effectiveVersion,
  monthlyAllocation,
  type CategorySchedule,
} from './monthly-allocation';
import { addMoney } from './money-arithmetic';

export function shiftPlanMonth(month: string, offset: number) {
  const index =
    Number(month.slice(0, 4)) * 12 + Number(month.slice(5)) - 1 + offset;
  return (
    String(Math.floor(index / 12)).padStart(4, '0') +
    '-' +
    String((index % 12) + 1).padStart(2, '0')
  );
}

export function planCategory(schedule: CategorySchedule, month: string) {
  const version = effectiveVersion(schedule.versions, month) ?? null;
  const { payments, total } = monthlyAllocation(schedule, month);
  const affectedOrigins = new Set([
    ...payments.map((payment) => payment.originalMonth),
    month,
  ]);
  const exceptions = schedule.exceptions.filter(
    (item) =>
      affectedOrigins.has(item.originalMonth) &&
      dueVersion(schedule.versions, item.originalMonth),
  );
  let upcoming: { month: string; amount: string } | null = null;
  if (total === '0.00') {
    const candidates = new Set<string>();
    for (const start of [
      month,
      ...schedule.versions
        .map((item) => item.effectiveMonth)
        .filter((start) => start > month),
    ]) {
      for (let offset = 0; offset <= 12; offset++) {
        const candidate = shiftPlanMonth(start, offset);
        if (candidate > month && candidate.length === 7)
          candidates.add(candidate);
      }
    }
    for (const item of schedule.exceptions) {
      if (item.targetMonth && item.targetMonth > month)
        candidates.add(item.targetMonth);
      const end = [item.originalMonth, item.targetMonth ?? item.originalMonth]
        .sort()
        .at(-1)!;
      if (end >= month)
        for (let offset = 1; offset <= 12; offset++) {
          const candidate = shiftPlanMonth(end, offset);
          if (candidate.length === 7) candidates.add(candidate);
        }
    }
    for (const candidate of [...candidates].sort()) {
      const { total: amount } = monthlyAllocation(schedule, candidate);
      if (amount !== '0.00') {
        upcoming = { month: candidate, amount };
        break;
      }
    }
  }
  return {
    version,
    payments,
    total,
    exceptions,
    upcoming,
  };
}

export function planTotal(
  schedules: readonly CategorySchedule[],
  month: string,
) {
  return schedules.reduce(
    (sum, schedule) => addMoney(sum, monthlyAllocation(schedule, month).total),
    '0.00',
  );
}
