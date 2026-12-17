import { toCents } from './money-arithmetic';
import {
  effectiveVersion,
  monthlyAllocation,
  type CategorySchedule,
  type WarningOptions,
} from './monthly-allocation';

export function warningSettings(
  options: WarningOptions & { frequency: string },
) {
  return {
    warningPercent: options.warningPercent ?? 90,
    nearLimitEnabled: options.nearLimitEnabled ?? true,
    underuseEnabled: options.underuseEnabled ?? options.frequency === 'monthly',
  };
}

type Observation = { month: string; actual: string; complete: boolean };
export function assessBudget(
  schedule: CategorySchedule,
  { month, actual, complete }: Observation,
) {
  const version = effectiveVersion(schedule.versions, month);
  const settings = warningSettings(version ?? { frequency: 'monthly' });
  const allocated = toCents(monthlyAllocation(schedule, month).total);
  const spent = toCents(actual);
  function status():
    'over' | 'unallocated' | 'at-limit' | 'near-limit' | 'within' {
    if (spent > allocated) return 'over';
    if (!allocated) return 'unallocated';
    if (spent === allocated) return 'at-limit';
    if (
      settings.nearLimitEnabled &&
      spent * 100n >= allocated * BigInt(settings.warningPercent)
    )
      return 'near-limit';
    return 'within';
  }
  return {
    month,
    status: status(),
    underused:
      complete &&
      settings.underuseEnabled &&
      allocated > 0n &&
      spent * 2n < allocated,
  };
}

export function recurringUnderuse(
  previous: ReturnType<typeof assessBudget>,
  current: ReturnType<typeof assessBudget>,
) {
  const next = new Date(previous.month + '-01T00:00:00Z');
  next.setUTCMonth(next.getUTCMonth() + 1);
  return (
    previous.underused &&
    current.underused &&
    next.toISOString().slice(0, 7) === current.month
  );
}
