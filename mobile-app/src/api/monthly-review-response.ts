export type Decoder<T> = (value: unknown) => T;
type Decoded<D> = D extends Decoder<infer T> ? T : never;

function invalid(): never {
  throw new Error('Unexpected Monthly Review response');
}

function record<Fields extends Record<string, Decoder<unknown>>>(fields: Fields) {
  return (value: unknown): { [Key in keyof Fields]: Decoded<Fields[Key]> } => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return invalid();
    const source = value as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(fields).map(([key, decode]) => [key, decode(source[key])]),
    ) as { [Key in keyof Fields]: Decoded<Fields[Key]> };
  };
}

function array<T>(item: Decoder<T>) {
  return (value: unknown): T[] => Array.isArray(value) ? value.map(item) : invalid();
}

function nullable<T>(decode: Decoder<T>) {
  return (value: unknown): T | null => value === null ? null : decode(value);
}

function optional<T>(decode: Decoder<T>) {
  return (value: unknown): T | undefined => value === undefined ? undefined : decode(value);
}

function oneOf<const T extends string>(...choices: T[]) {
  return (value: unknown): T => choices.find((choice) => choice === value) ?? invalid();
}

function stringValue(value: unknown): string {
  return typeof value === 'string' ? value : invalid();
}

function booleanValue(value: unknown): boolean {
  return typeof value === 'boolean' ? value : invalid();
}

function integer(value: unknown): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : invalid();
}

function matching(pattern: RegExp) {
  return (value: unknown): string => {
    const text = stringValue(value);
    return pattern.test(text) ? text : invalid();
  };
}

const monthValue = matching(/^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$/u);
const idValue = matching(/^[1-9][0-9]{0,18}$/u);
const moneyValue = matching(/^-?[0-9]+\.[0-9]{2}$/u);
const revisionValue = matching(/^[a-f0-9]{64}$/u);
const dateValue = matching(/^\d{4}-\d{2}-\d{2}$/u);
const timestampValue = matching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u);

const reviewAmounts = record({
  actual: moneyValue,
  allocated: moneyValue,
  variance: moneyValue,
});

const reviewRange = record({
  fromDate: dateValue,
  toDate: dateValue,
});

const reviewCoverageAccount = record({
  accountId: idValue,
  statements: array(reviewRange),
  confirmations: array(reviewRange),
  gaps: array(reviewRange),
  hasUndatedStatement: booleanValue,
});

const reviewCoverage = record({
  status: oneOf('complete', 'incomplete', 'unconfirmed', 'in_progress'),
  accounts: array(reviewCoverageAccount),
});

const reviewPayment = record({
  originalMonth: monthValue,
  ordinaryAmount: moneyValue,
  amount: moneyValue,
});

const reviewAllocation = record({
  payments: array(reviewPayment),
  total: moneyValue,
});

const reviewAssessment = record({
  month: monthValue,
  status: oneOf('over', 'unallocated', 'at-limit', 'near-limit', 'within'),
  underused: booleanValue,
});

const reviewComparison = record({
  month: monthValue,
  actual: moneyValue,
  allocated: moneyValue,
  expenseCount: integer,
  averageExpense: nullable(moneyValue),
});

const reviewCategory = record({
  actual: moneyValue,
  allocated: moneyValue,
  variance: moneyValue,
  categoryId: idValue,
  name: stringValue,
  isActive: booleanValue,
  iconKey: nullable(stringValue),
  colorKey: nullable(stringValue),
  utilizationPercent: nullable(moneyValue),
  allocation: reviewAllocation,
  allocationStatus: oneOf('funded', 'unconfigured', 'skipped', 'unscheduled'),
  assessment: reviewAssessment,
  expenseCount: integer,
  averageExpense: nullable(moneyValue),
  comparison: nullable(reviewComparison),
  exceptionalActual: moneyValue,
  patternActual: moneyValue,
});

const reviewExpense = record({
  id: idValue,
  categoryId: idValue,
  expenseDate: dateValue,
  amount: moneyValue,
  description: stringValue,
  exceptional: booleanValue,
});

const reviewFinding = record({
  kind: oneOf('overrun', 'unscheduled', 'at-limit', 'near-limit', 'rising-spending', 'underuse'),
  severity: oneOf('critical', 'attention', 'opportunity'),
  categoryIds: array(idValue),
  explanations: array(stringValue),
  fromMonth: monthValue,
  toMonth: monthValue,
});

const reviewReport = record({
  assessment: oneOf('total-exceeded', 'category-overrun', 'findings', 'within-plan', 'provisional'),
  actual: moneyValue,
  allocated: moneyValue,
  variance: moneyValue,
  month: monthValue,
  fromDate: dateValue,
  toDate: dateValue,
  coverage: reviewCoverage,
  utilizationPercent: nullable(moneyValue),
  categories: array(reviewCategory),
  findings: array(reviewFinding),
});

const reviewSnapshotCategory = record({
  comparison: optional(reviewComparison),
  actual: moneyValue,
  allocated: moneyValue,
  variance: moneyValue,
  categoryId: idValue,
  allocationStatus: oneOf('funded', 'unconfigured', 'skipped', 'unscheduled'),
  exceptionalActual: moneyValue,
  expenseCount: integer,
});

const reviewSnapshotAccount = record({
  accountId: idValue,
  gaps: array(reviewRange),
  hasUndatedStatement: booleanValue,
});

const reviewSnapshotCoverage = record({
  status: oneOf('complete', 'incomplete', 'unconfirmed', 'in_progress'),
  accounts: array(reviewSnapshotAccount),
});

const reviewSnapshotFinding = record({
  explanation: optional(stringValue),
  kind: oneOf('overrun', 'unscheduled', 'at-limit', 'near-limit', 'rising-spending', 'underuse'),
  severity: oneOf('critical', 'attention', 'opportunity'),
  categoryId: idValue,
  fromMonth: monthValue,
  toMonth: monthValue,
});

const reviewTotalsChange = record({
  before: reviewAmounts,
  after: reviewAmounts,
});

const reviewCategoryChange = record({
  categoryId: idValue,
  before: nullable(reviewSnapshotCategory),
  after: nullable(reviewSnapshotCategory),
});

const reviewCoverageChange = record({
  before: reviewSnapshotCoverage,
  after: reviewSnapshotCoverage,
});

const reviewFindingsChange = record({
  before: array(reviewSnapshotFinding),
  after: array(reviewSnapshotFinding),
});

const reviewChanges = record({
  totals: nullable(reviewTotalsChange),
  categories: array(reviewCategoryChange),
  coverage: nullable(reviewCoverageChange),
  findings: nullable(reviewFindingsChange),
});

const reviewAcknowledgement = record({
  id: idValue,
  actorUserId: nullable(idValue),
  acknowledgedAt: timestampValue,
});

export const monthlyReview = record({
  report: reviewReport,
  status: oneOf('updated', 'reviewed', 'unreviewed'),
  acknowledgement: nullable(reviewAcknowledgement),
  changes: nullable(reviewChanges),
  revision: revisionValue,
});

const reviewMonthOption = record({
  month: monthValue,
  status: oneOf('complete', 'incomplete', 'unconfirmed', 'in_progress'),
});

export const reviewMonthOptions = record({
  currentMonth: monthValue,
  latestCompleteMonth: nullable(monthValue),
  months: array(reviewMonthOption),
});

const reviewInvestigationMonth = record({
  month: monthValue,
  coverageStatus: oneOf('complete', 'incomplete', 'unconfirmed', 'in_progress'),
  category: reviewCategory,
});

export const reviewInvestigation = record({
  month: monthValue,
  category: reviewCategory,
  expenses: array(reviewExpense),
  history: array(reviewInvestigationMonth),
});

const habitMonth = record({
  month: monthValue,
  actual: moneyValue,
  patternActual: moneyValue,
  allocated: moneyValue,
});

const habitProgressMonth = record({
  month: monthValue,
  actual: moneyValue,
  patternActual: moneyValue,
  allocated: moneyValue,
  status: oneOf('awaiting_assessment', 'improving', 'unchanged', 'worsening', 'recalibrated'),
  changeFromBaseline: moneyValue,
  previousMonth: nullable(monthValue),
  changeFromPrevious: nullable(moneyValue),
});

const habitProgress = record({
  status: oneOf('awaiting_assessment', 'improving', 'unchanged', 'worsening', 'recalibrated'),
  months: array(habitProgressMonth),
});

const habitSuggestion = record({
  categoryId: idValue,
  firstIdentifiedMonth: monthValue,
  reason: oneOf('consecutive_overruns', 'three_overruns'),
  evidence: array(habitMonth),
  assessment: habitMonth,
  nextAssessmentMonth: monthValue,
});

const habitFields = {
  id: idValue,
  categoryId: idValue,
  baseline: habitMonth,
  sourceMonth: monthValue,
  origin: oneOf('suggestion', 'finding'),
  startedAt: timestampValue,
  endedAt: nullable(timestampValue),
  endedMonth: nullable(monthValue),
  outcome: nullable(oneOf('discontinued', 'resolved', 'budget_adjusted')),
};

export const spendingHabit = record(habitFields);
const evaluatedSpendingHabit = record({
  ...habitFields,
  progress: habitProgress,
});

export const habitDismissal = record({
  id: idValue,
  categoryId: idValue,
  suggestion: habitSuggestion,
  throughMonth: monthValue,
  dismissedAt: timestampValue,
});

export const spendingHabits = record({
  ongoing: array(evaluatedSpendingHabit),
  suggestions: array(habitSuggestion),
  history: array(evaluatedSpendingHabit),
  dismissals: array(habitDismissal),
});

export type MonthlyReview = Decoded<typeof monthlyReview>;
export type ReviewMonthOptions = Decoded<typeof reviewMonthOptions>;
export type ReviewInvestigation = Decoded<typeof reviewInvestigation>;
export type SpendingHabits = Decoded<typeof spendingHabits>;
export type SpendingHabit = Decoded<typeof spendingHabit>;

const annualMonth = record({
  month: monthValue,
  coverageStatus: oneOf('complete', 'incomplete', 'unconfirmed', 'in_progress', 'future'),
  comparison: nullable(reviewAmounts),
  forecastAllocated: moneyValue,
});

function annualMonths(value: unknown) {
  const months = array(annualMonth)(value);
  return months.length === 12 ? months : invalid();
}

const annualSummary = {
  comparison: reviewAmounts,
  forecastAllocated: moneyValue,
  months: annualMonths,
};

export const annualReport = record({
  ...annualSummary,
  year: matching(/^(?!0000)[0-9]{4}$/u),
  currentMonth: monthValue,
  completeMonthCount: integer,
  categories: array(record({
    ...annualSummary,
    categoryId: idValue,
    name: stringValue,
    iconKey: nullable(stringValue),
    colorKey: nullable(stringValue),
  })),
});

export type AnnualReport = Decoded<typeof annualReport>;
