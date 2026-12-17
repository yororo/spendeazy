import type { HabitProgress } from './habit-progress';

export const SPENDING_HABIT_STORE = Symbol('SPENDING_HABIT_STORE');

export interface HabitMonth {
  month: string;
  actual: string;
  patternActual: string;
  allocated: string;
}

export interface HabitSuggestion {
  categoryId: string;
  firstIdentifiedMonth: string;
  reason: 'consecutive_overruns' | 'three_overruns';
  evidence: HabitMonth[];
  assessment: HabitMonth;
  nextAssessmentMonth: string;
}

export type HabitOutcome = 'discontinued' | 'resolved' | 'budget_adjusted';

export interface SpendingHabit {
  id: string;
  spaceId: string;
  categoryId: string;
  baseline: HabitMonth;
  sourceMonth: string;
  origin: 'suggestion' | 'finding';
  startedAt: Date;
  endedAt: Date | null;
  endedMonth: string | null;
  outcome: HabitOutcome | null;
  endedProgress?: HabitProgress | null;
}

export interface HabitDismissal {
  id: string;
  spaceId: string;
  categoryId: string;
  suggestion: HabitSuggestion;
  throughMonth: string;
  dismissedAt: Date;
}

export interface SpendingHabitStore {
  list(spaceId: string): Promise<SpendingHabit[]>;
  listDismissals(spaceId: string): Promise<HabitDismissal[]>;
  start(
    input: Omit<SpendingHabit, 'id' | 'endedAt' | 'endedMonth' | 'outcome'>,
  ): Promise<SpendingHabit>;
  dismiss(input: Omit<HabitDismissal, 'id'>): Promise<HabitDismissal>;
  end(
    habit: SpendingHabit,
    completion: {
      endedAt: Date;
      endedMonth: string;
      outcome: HabitOutcome;
      endedProgress: HabitProgress;
    },
  ): Promise<SpendingHabit>;
  withHabitEvaluation<T>(
    spaceId: string,
    work: (canComplete: boolean) => Promise<T>,
  ): Promise<T>;
  withWritableSpace<T>(
    spaceId: string,
    actorUserId: string,
    work: () => Promise<T>,
  ): Promise<T>;
}
