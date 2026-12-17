import type { SpendingHabits } from '../../api/monthly-review-api-client.ts';

export type Habit = SpendingHabits['ongoing'][number];
export type Suggestion = SpendingHabits['suggestions'][number];
export type HabitMonth = Habit['baseline'];
export type HabitDecision =
  | { kind: 'accept' | 'dismiss' | 'initiate'; categoryId: string; month: string }
  | { kind: 'stop'; habitId: string };

export type HabitPriority =
  | { kind: 'habit'; item: Habit }
  | { kind: 'suggestion'; item: Suggestion };

export function homeHabitPriorities(habits?: SpendingHabits, month?: string): HabitPriority[] {
  if (!habits) return [];
  const ongoing = habits.ongoing.map(item => ({ kind: 'habit' as const, item }));
  const suggestions = (habits.suggestions ?? []).map(item => ({ kind: 'suggestion' as const, item }));
  const rank = (entry: HabitPriority) => {
    if (entry.kind === 'suggestion') return 2;
    const latest = entry.item.progress.months.at(-1);
    if (latest?.status === 'worsening' || Number(latest?.changeFromPrevious) > 0) return 0;
    if (latest?.status === 'improving') return 1;
    return 3;
  };
  const impact = (entry: HabitPriority) => entry.kind === 'suggestion'
    ? Number(entry.item.assessment.patternActual) - Number(entry.item.assessment.allocated)
    : Math.abs(Number(entry.item.progress.months.at(-1)?.changeFromBaseline ?? 0));
  const current = [...ongoing, ...suggestions].sort((left, right) => rank(left) - rank(right) || impact(right) - impact(left));
  const resolved = habits.history.filter(item => item.outcome === 'resolved' && item.endedMonth === month)
    .map(item => ({ kind: 'habit' as const, item }));
  return [...current, ...resolved].slice(0, 3);
}

export const progressLabels = {
  awaiting_assessment: 'Awaiting assessment',
  improving: 'Improving',
  unchanged: 'Unchanged',
  worsening: 'Worsening',
  recalibrated: 'Budget recalibrated',
} satisfies Record<Habit['progress']['status'], string>;

export const outcomeLabels = { resolved: 'Resolved', budget_adjusted: 'Budget adjusted', discontinued: 'Discontinued' } as const;
export const suggestionReason = (suggestion: Suggestion) => suggestion.reason === 'consecutive_overruns'
  ? 'Spending exceeded budget in two consecutive complete months.'
  : 'Spending exceeded budget three times in a fully covered six-month window.';

