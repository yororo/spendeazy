import { toCents } from '../../categories/application/money-arithmetic';
import type { MonthlyReport } from './monthly-report';
import type {
  HabitDismissal,
  HabitMonth,
  HabitSuggestion,
} from './spending-habit-store';

const EVIDENCE_WINDOW = 6;

export function nextReportMonth(month: string): string {
  const [year, number] = month.split('-').map(Number);
  return number === 12
    ? `${String(year + 1).padStart(4, '0')}-01`
    : `${month.slice(0, 4)}-${String(number + 1).padStart(2, '0')}`;
}

export function habitMonth(
  report: MonthlyReport,
  categoryId: string,
): HabitMonth | null {
  const row = report.categories.find(
    (category) => category.categoryId === categoryId,
  );
  if (!row) return null;
  const { actual, patternActual, allocated } = row;
  return { month: report.month, actual, patternActual, allocated };
}

export function suggestHabit(
  reports: MonthlyReport[],
  categoryId: string,
  dismissal?: HabitDismissal,
  endedMonth?: string,
): HabitSuggestion | null {
  const latestComplete = reports.findLastIndex(
    ({ coverage }) => coverage.status === 'complete',
  );
  const suppressedMonth =
    dismissal &&
    reports.find(
      ({ coverage, month }) =>
        coverage.status === 'complete' && month > dismissal.throughMonth,
    )?.month;

  let suggestion: HabitSuggestion | null = null;
  let firstIdentifiedMonth: string | null = null;
  for (let index = 0; index <= latestComplete; index += 1) {
    const report = reports[index];
    if (report.coverage.status !== 'complete') continue;
    if (dismissal && (!suppressedMonth || report.month <= suppressedMonth))
      continue;
    const assessment = habitMonth(report, categoryId);
    if (!assessment) continue;
    const window = reports.slice(
      Math.max(0, index - EVIDENCE_WINDOW + 1),
      index + 1,
    );
    const overruns = window.flatMap((month) => {
      if (
        month.coverage.status !== 'complete' ||
        (endedMonth && month.month <= endedMonth)
      )
        return [];
      const observation = habitMonth(month, categoryId);
      return observation &&
        toCents(observation.allocated) > 0n &&
        toCents(observation.patternActual) > toCents(observation.allocated)
        ? [observation]
        : [];
    });
    const consecutive =
      overruns.length >= 2 &&
      overruns.at(-1)?.month === report.month &&
      overruns.at(-2)?.month === reports[index - 1]?.month;
    const repeated =
      overruns.length >= 3 &&
      window.length === EVIDENCE_WINDOW &&
      window.every(({ coverage }) => coverage.status === 'complete');
    if (!consecutive && !repeated) {
      suggestion = null;
      firstIdentifiedMonth = null;
      continue;
    }
    firstIdentifiedMonth ??= report.month;
    suggestion = {
      categoryId,
      firstIdentifiedMonth,
      reason: consecutive ? 'consecutive_overruns' : 'three_overruns',
      evidence: consecutive ? overruns.slice(-2) : overruns,
      assessment,
      nextAssessmentMonth: nextReportMonth(report.month),
    };
  }
  return suggestion;
}
