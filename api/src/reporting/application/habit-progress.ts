import {
  formatCents,
  toCents,
} from '../../categories/application/money-arithmetic';
import { habitMonth } from './habit-suggestions';
import { previousReportMonth, type MonthlyReport } from './monthly-report';
import type {
  HabitMonth,
  HabitOutcome,
  SpendingHabit,
} from './spending-habit-store';

type ProgressStatus =
  | 'awaiting_assessment'
  | 'improving'
  | 'unchanged'
  | 'worsening'
  | 'recalibrated';

interface HabitProgressMonth extends HabitMonth {
  status: ProgressStatus;
  changeFromBaseline: string;
  previousMonth: string | null;
  changeFromPrevious: string | null;
}

export interface HabitProgress {
  status: ProgressStatus;
  months: HabitProgressMonth[];
}

export function evaluateHabit(
  habit: SpendingHabit,
  reports: MonthlyReport[],
): {
  progress: HabitProgress;
  completion?: { endedMonth: string; outcome: HabitOutcome };
} {
  if (habit.endedProgress) return { progress: habit.endedProgress };

  const { baseline } = habit;
  const baselineActual = toCents(baseline.actual);
  const months: HabitProgressMonth[] = [];
  let status: ProgressStatus = 'awaiting_assessment';
  let previous = baseline;
  let previousAllocation = toCents(baseline.allocated);
  let recalibratedAllocation: bigint | null = null;
  let completion: { endedMonth: string; outcome: HabitOutcome } | undefined;

  for (const report of reports) {
    if (report.month <= baseline.month || report.coverage.status !== 'complete')
      continue;
    if (habit.endedMonth && report.month > habit.endedMonth) break;
    const observation = habitMonth(report, habit.categoryId);
    if (!observation) continue;

    const actual = toCents(observation.actual);
    const allocation = toCents(observation.allocated);
    const change = actual - baselineActual;
    const adjacent = previous.month === previousReportMonth(report.month);
    const changeFromPrevious = actual - toCents(previous.actual);

    if (allocation <= 0n) {
      status = 'awaiting_assessment';
    } else if (
      actual <= allocation &&
      allocation > previousAllocation &&
      actual > previousAllocation &&
      changeFromPrevious >= 0n &&
      previousAllocation > 0n
    ) {
      recalibratedAllocation = allocation;
      status = 'recalibrated';
    } else if (recalibratedAllocation === allocation && actual <= allocation) {
      status = 'recalibrated';
      completion = { endedMonth: report.month, outcome: 'budget_adjusted' };
    } else {
      recalibratedAllocation = null;
      status =
        change < 0n ? 'improving' : change > 0n ? 'worsening' : 'unchanged';
      if (actual <= allocation)
        completion = { endedMonth: report.month, outcome: 'resolved' };
    }

    months.push({
      ...observation,
      status,
      changeFromBaseline: formatCents(change),
      previousMonth: adjacent ? previous.month : null,
      changeFromPrevious: adjacent ? formatCents(changeFromPrevious) : null,
    });
    previous = observation;
    if (allocation > 0n) previousAllocation = allocation;
    if (completion && !habit.outcome) break;
  }

  return { progress: { status, months }, completion };
}
