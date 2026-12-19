import { Inject, Injectable } from '@nestjs/common';
import { ApplicationError } from '../../errors/application-error';
import {
  CONFLICT_CODE,
  RESOURCE_NOT_FOUND_CODE,
  VALIDATION_FAILED_CODE,
} from '../../errors/application-error-codes';
import { isValidDomainDate } from '../../calendar/domain-date';
import {
  MANILA_CLOCK,
  todayInManila,
  type ManilaClock,
} from '../../calendar/manila-clock';
import { habitMonth, nextReportMonth, suggestHabit } from './habit-suggestions';
import { evaluateHabit, type HabitProgress } from './habit-progress';
import { calculateMonthlyReports } from './monthly-report';
import {
  MONTHLY_REPORT_STORE,
  type MonthlyReportStore,
} from './monthly-report-store';
import {
  SPENDING_HABIT_STORE,
  type SpendingHabit,
  type SpendingHabitStore,
} from './spending-habit-store';

@Injectable()
export class SpendingHabitsService {
  constructor(
    @Inject(MONTHLY_REPORT_STORE) private readonly reports: MonthlyReportStore,
    @Inject(SPENDING_HABIT_STORE) private readonly habits: SpendingHabitStore,
    @Inject(MANILA_CLOCK) private readonly clock: ManilaClock,
  ) {}

  async getHabitsInSpace(spaceId: string) {
    return this.habits.withHabitEvaluation(spaceId, async (canComplete) => {
      const { ongoing, suggestions, history, dismissals } =
        await this.readHabits(spaceId, this.clock(), { canComplete });
      return { ongoing, suggestions, history, dismissals };
    });
  }

  acceptInSpace(
    spaceId: string,
    actorUserId: string,
    categoryId: string,
    firstIdentifiedMonth: string,
  ) {
    return this.start(
      spaceId,
      actorUserId,
      categoryId,
      firstIdentifiedMonth,
      'suggestion',
    );
  }

  initiateInSpace(
    spaceId: string,
    actorUserId: string,
    categoryId: string,
    findingMonth: string,
  ) {
    return this.start(
      spaceId,
      actorUserId,
      categoryId,
      findingMonth,
      'finding',
    );
  }

  dismissInSpace(
    spaceId: string,
    actorUserId: string,
    categoryId: string,
    firstIdentifiedMonth: string,
  ) {
    return this.habits.withWritableSpace(spaceId, actorUserId, async () => {
      const now = this.clock();
      const { suggestions, dismissals } = await this.readHabits(spaceId, now);
      const dismissal = dismissals.find(
        (row) =>
          row.categoryId === categoryId &&
          row.suggestion.firstIdentifiedMonth === firstIdentifiedMonth,
      );
      if (dismissal) return dismissal;
      const suggestion = suggestions.find(
        (row) =>
          row.categoryId === categoryId &&
          row.firstIdentifiedMonth === firstIdentifiedMonth,
      );
      if (!suggestion)
        throw new ApplicationError(
          CONFLICT_CODE,
          'This suggestion is no longer available.',
        );
      return this.habits.dismiss({
        spaceId,
        categoryId,
        suggestion,
        throughMonth: suggestion.assessment.month,
        dismissedAt: now,
      });
    });
  }

  discontinueInSpace(spaceId: string, actorUserId: string, habitId: string) {
    return this.habits.withWritableSpace(spaceId, actorUserId, async () => {
      const now = this.clock();
      const { ongoing, history, latestComplete } = await this.readHabits(
        spaceId,
        now,
      );
      const habit = [...ongoing, ...history].find((row) => row.id === habitId);
      if (!habit)
        throw new ApplicationError(
          RESOURCE_NOT_FOUND_CODE,
          'Spending habit not found.',
        );
      if (habit.outcome !== null) return habit;
      return this.habits.end(habit, {
        endedAt: now,
        endedMonth: latestComplete?.month ?? habit.baseline.month,
        outcome: 'discontinued',
        endedProgress: habit.progress,
      });
    });
  }

  private start(
    spaceId: string,
    actorUserId: string,
    categoryId: string,
    sourceMonth: string,
    origin: 'suggestion' | 'finding',
  ) {
    return this.habits.withWritableSpace(spaceId, actorUserId, async () => {
      const now = this.clock();
      if (
        !isValidDomainDate(`${sourceMonth}-01`) ||
        sourceMonth > todayInManila(now).slice(0, 7)
      ) {
        throw new ApplicationError(
          VALIDATION_FAILED_CODE,
          'Month must be a valid, non-future YYYY-MM value.',
        );
      }
      const { ongoing, suggestions, latestComplete, reports } =
        await this.readHabits(spaceId, now, { findingMonth: sourceMonth });
      const existing = ongoing.find((habit) => habit.categoryId === categoryId);
      if (existing) return existing;

      const eligible =
        origin === 'suggestion'
          ? suggestions.some(
              (suggestion) =>
                suggestion.categoryId === categoryId &&
                suggestion.firstIdentifiedMonth === sourceMonth,
            )
          : reports.some(
              (report) =>
                report.month === sourceMonth &&
                report.findings.some((finding) =>
                  finding.categoryIds.includes(categoryId),
                ),
            );
      if (!eligible)
        throw new ApplicationError(
          CONFLICT_CODE,
          'This Category finding or suggestion is no longer available.',
        );

      const baseline = latestComplete && habitMonth(latestComplete, categoryId);
      if (!baseline)
        throw new ApplicationError(
          CONFLICT_CODE,
          'A Complete Month is required to establish a baseline.',
        );
      return this.habits.start({
        spaceId,
        categoryId,
        origin,
        sourceMonth,
        startedAt: now,
        baseline,
      });
    });
  }

  private async readHabits(
    spaceId: string,
    now: Date,
    {
      findingMonth,
      canComplete = true,
    }: {
      findingMonth?: string;
      canComplete?: boolean;
    } = {},
  ) {
    const today = todayInManila(now);
    const currentMonth = today.slice(0, 7);
    const data = await this.reports.readMonthlyReportData({
      spaceId,
      fromDate: '0001-01-01',
      toDate: today,
    });
    const all = await this.habits.list(spaceId);
    const dismissals = await this.habits.listDismissals(spaceId);
    const firstMonth = [
      findingMonth ?? currentMonth,
      ...data.coverage.accounts.map(({ startMonth }) => startMonth),
    ].reduce((first, month) => (month < first ? month : first), currentMonth);
    const months: string[] = [];
    for (
      let month = firstMonth;
      month <= currentMonth;
      month = nextReportMonth(month)
    )
      months.push(month);
    const reports = calculateMonthlyReports(data, months, today);
    const latestComplete = reports.findLast(
      ({ coverage }) => coverage.status === 'complete',
    );
    const evaluated: (SpendingHabit & { progress: HabitProgress })[] = [];
    for (const habit of all) {
      const { progress, completion } = evaluateHabit(habit, reports);
      const record =
        !habit.outcome && completion && canComplete
          ? await this.habits.end(habit, {
              ...completion,
              endedAt: now,
              endedProgress: progress,
            })
          : habit;
      evaluated.push({ ...record, progress });
    }
    const ongoing = evaluated.filter(({ outcome }) => outcome === null);
    const history = evaluated.filter(({ outcome }) => outcome !== null);
    const suggestions = data.categories.flatMap(({ categoryId, isActive }) => {
      if (!isActive || ongoing.some((habit) => habit.categoryId === categoryId))
        return [];
      const dismissal = dismissals.find((row) => row.categoryId === categoryId);
      const endedMonth = history.find(
        (habit) => habit.categoryId === categoryId,
      )?.endedMonth;
      const suggestion = suggestHabit(
        reports,
        categoryId,
        dismissal,
        endedMonth ?? undefined,
      );
      return suggestion ? [suggestion] : [];
    });
    return {
      ongoing,
      history,
      dismissals,
      suggestions,
      reports,
      latestComplete,
    };
  }
}
