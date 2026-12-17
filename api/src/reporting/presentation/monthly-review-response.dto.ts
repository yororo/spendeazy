import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ReviewAmountsDto {
  @ApiProperty({ type: String, pattern: '^-?[0-9]+\\.[0-9]{2}$' })
  actual!: string;

  @ApiProperty({ type: String, pattern: '^-?[0-9]+\\.[0-9]{2}$' })
  allocated!: string;

  @ApiProperty({ type: String, pattern: '^-?[0-9]+\\.[0-9]{2}$' })
  variance!: string;
}

export class ReviewRangeDto {
  @ApiProperty({ type: String, format: 'date' })
  fromDate!: string;

  @ApiProperty({ type: String, format: 'date' })
  toDate!: string;
}

export class ReviewCoverageAccountDto {
  @ApiProperty({ type: String, pattern: '^[1-9][0-9]{0,18}$' })
  accountId!: string;

  @ApiProperty({ type: () => [ReviewRangeDto] })
  statements!: ReviewRangeDto[];

  @ApiProperty({ type: () => [ReviewRangeDto] })
  confirmations!: ReviewRangeDto[];

  @ApiProperty({ type: () => [ReviewRangeDto] })
  gaps!: ReviewRangeDto[];

  @ApiProperty({ type: Boolean })
  hasUndatedStatement!: boolean;
}

export class ReviewCoverageDto {
  @ApiProperty({
    enum: ['complete', 'incomplete', 'unconfirmed', 'in_progress'],
  })
  status!: 'complete' | 'incomplete' | 'unconfirmed' | 'in_progress';

  @ApiProperty({ type: () => [ReviewCoverageAccountDto] })
  accounts!: ReviewCoverageAccountDto[];
}

export class ReviewPaymentDto {
  @ApiProperty({ type: String, pattern: '^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$' })
  originalMonth!: string;

  @ApiProperty({ type: String, pattern: '^-?[0-9]+\\.[0-9]{2}$' })
  ordinaryAmount!: string;

  @ApiProperty({ type: String, pattern: '^-?[0-9]+\\.[0-9]{2}$' })
  amount!: string;
}

export class ReviewAllocationDto {
  @ApiProperty({ type: () => [ReviewPaymentDto] })
  payments!: ReviewPaymentDto[];

  @ApiProperty({ type: String, pattern: '^-?[0-9]+\\.[0-9]{2}$' })
  total!: string;
}

export class ReviewAssessmentDto {
  @ApiProperty({ type: String, pattern: '^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$' })
  month!: string;

  @ApiProperty({
    enum: ['over', 'unallocated', 'at-limit', 'near-limit', 'within'],
  })
  status!: 'over' | 'unallocated' | 'at-limit' | 'near-limit' | 'within';

  @ApiProperty({ type: Boolean })
  underused!: boolean;
}

export class ReviewComparisonDto {
  @ApiProperty({ type: String, pattern: '^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$' })
  month!: string;

  @ApiProperty({ type: String, pattern: '^-?[0-9]+\\.[0-9]{2}$' })
  actual!: string;

  @ApiProperty({ type: String, pattern: '^-?[0-9]+\\.[0-9]{2}$' })
  allocated!: string;

  @ApiProperty({ type: Number })
  expenseCount!: number;

  @ApiProperty({
    type: String,
    pattern: '^-?[0-9]+\\.[0-9]{2}$',
    nullable: true,
  })
  averageExpense!: string | null;
}

export class ReviewCategoryDto extends ReviewAmountsDto {
  @ApiProperty({ type: String, pattern: '^[1-9][0-9]{0,18}$' })
  categoryId!: string;

  @ApiProperty({ type: String })
  name!: string;

  @ApiProperty({ type: Boolean })
  isActive!: boolean;

  @ApiProperty({ type: String, nullable: true })
  iconKey!: string | null;

  @ApiProperty({ type: String, nullable: true })
  colorKey!: string | null;

  @ApiProperty({
    type: String,
    pattern: '^-?[0-9]+\\.[0-9]{2}$',
    nullable: true,
  })
  utilizationPercent!: string | null;

  @ApiProperty({ type: () => ReviewAllocationDto })
  allocation!: ReviewAllocationDto;

  @ApiProperty({ enum: ['funded', 'unconfigured', 'skipped', 'unscheduled'] })
  allocationStatus!: 'funded' | 'unconfigured' | 'skipped' | 'unscheduled';

  @ApiProperty({ type: () => ReviewAssessmentDto })
  assessment!: ReviewAssessmentDto;

  @ApiProperty({ type: Number })
  expenseCount!: number;

  @ApiProperty({
    type: String,
    pattern: '^-?[0-9]+\\.[0-9]{2}$',
    nullable: true,
  })
  averageExpense!: string | null;

  @ApiProperty({ type: () => ReviewComparisonDto, nullable: true })
  comparison!: ReviewComparisonDto | null;

  @ApiProperty({ type: String, pattern: '^-?[0-9]+\\.[0-9]{2}$' })
  exceptionalActual!: string;

  @ApiProperty({ type: String, pattern: '^-?[0-9]+\\.[0-9]{2}$' })
  patternActual!: string;
}

export class ReviewExpenseDto {
  @ApiProperty({ type: String, pattern: '^[1-9][0-9]{0,18}$' })
  id!: string;

  @ApiProperty({ type: String, pattern: '^[1-9][0-9]{0,18}$' })
  categoryId!: string;

  @ApiProperty({ type: String, format: 'date' })
  expenseDate!: string;

  @ApiProperty({ type: String, pattern: '^-?[0-9]+\\.[0-9]{2}$' })
  amount!: string;

  @ApiProperty({ type: String })
  description!: string;

  @ApiProperty({ type: Boolean })
  exceptional!: boolean;
}

export class ReviewFindingDto {
  @ApiProperty({
    enum: [
      'overrun',
      'unscheduled',
      'at-limit',
      'near-limit',
      'rising-spending',
      'underuse',
    ],
  })
  kind!:
    | 'overrun'
    | 'unscheduled'
    | 'at-limit'
    | 'near-limit'
    | 'rising-spending'
    | 'underuse';

  @ApiProperty({ enum: ['critical', 'attention', 'opportunity'] })
  severity!: 'critical' | 'attention' | 'opportunity';

  @ApiProperty({ type: String, pattern: '^[1-9][0-9]{0,18}$', isArray: true })
  categoryIds!: string[];

  @ApiProperty({
    type: [String],
    description: 'Factual explanations in the same order as categoryIds.',
  })
  explanations!: string[];

  @ApiProperty({ type: String, pattern: '^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$' })
  fromMonth!: string;

  @ApiProperty({ type: String, pattern: '^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$' })
  toMonth!: string;
}

export class ReviewReportDto extends ReviewAmountsDto {
  @ApiProperty({
    enum: [
      'total-exceeded',
      'category-overrun',
      'findings',
      'within-plan',
      'provisional',
    ],
  })
  assessment!:
    | 'total-exceeded'
    | 'category-overrun'
    | 'findings'
    | 'within-plan'
    | 'provisional';

  @ApiProperty({ type: String, pattern: '^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$' })
  month!: string;

  @ApiProperty({ type: String, format: 'date' })
  fromDate!: string;

  @ApiProperty({ type: String, format: 'date' })
  toDate!: string;

  @ApiProperty({ type: () => ReviewCoverageDto })
  coverage!: ReviewCoverageDto;

  @ApiProperty({
    type: String,
    pattern: '^-?[0-9]+\\.[0-9]{2}$',
    nullable: true,
  })
  utilizationPercent!: string | null;

  @ApiProperty({ type: () => [ReviewCategoryDto] })
  categories!: ReviewCategoryDto[];

  @ApiProperty({ type: () => [ReviewFindingDto] })
  findings!: ReviewFindingDto[];
}

export class ReviewSnapshotCategoryDto extends ReviewAmountsDto {
  @ApiPropertyOptional({ type: () => ReviewComparisonDto })
  comparison?: ReviewComparisonDto;

  @ApiProperty({ type: String, pattern: '^[1-9][0-9]{0,18}$' })
  categoryId!: string;

  @ApiProperty({ enum: ['funded', 'unconfigured', 'skipped', 'unscheduled'] })
  allocationStatus!: 'funded' | 'unconfigured' | 'skipped' | 'unscheduled';

  @ApiProperty({ type: String, pattern: '^-?[0-9]+\\.[0-9]{2}$' })
  exceptionalActual!: string;

  @ApiProperty({ type: Number })
  expenseCount!: number;
}

export class ReviewSnapshotAccountDto {
  @ApiProperty({ type: String, pattern: '^[1-9][0-9]{0,18}$' })
  accountId!: string;

  @ApiProperty({ type: () => [ReviewRangeDto] })
  gaps!: ReviewRangeDto[];

  @ApiProperty({ type: Boolean })
  hasUndatedStatement!: boolean;
}

export class ReviewSnapshotCoverageDto {
  @ApiProperty({
    enum: ['complete', 'incomplete', 'unconfirmed', 'in_progress'],
  })
  status!: 'complete' | 'incomplete' | 'unconfirmed' | 'in_progress';

  @ApiProperty({ type: () => [ReviewSnapshotAccountDto] })
  accounts!: ReviewSnapshotAccountDto[];
}

export class ReviewSnapshotFindingDto {
  @ApiPropertyOptional({ type: String })
  explanation?: string;

  @ApiProperty({
    enum: [
      'overrun',
      'unscheduled',
      'at-limit',
      'near-limit',
      'rising-spending',
      'underuse',
    ],
  })
  kind!:
    | 'overrun'
    | 'unscheduled'
    | 'at-limit'
    | 'near-limit'
    | 'rising-spending'
    | 'underuse';

  @ApiProperty({ enum: ['critical', 'attention', 'opportunity'] })
  severity!: 'critical' | 'attention' | 'opportunity';

  @ApiProperty({ type: String, pattern: '^[1-9][0-9]{0,18}$' })
  categoryId!: string;

  @ApiProperty({ type: String, pattern: '^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$' })
  fromMonth!: string;

  @ApiProperty({ type: String, pattern: '^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$' })
  toMonth!: string;
}

export class ReviewTotalsChangeDto {
  @ApiProperty({ type: () => ReviewAmountsDto })
  before!: ReviewAmountsDto;

  @ApiProperty({ type: () => ReviewAmountsDto })
  after!: ReviewAmountsDto;
}

export class ReviewCategoryChangeDto {
  @ApiProperty({ type: String, pattern: '^[1-9][0-9]{0,18}$' })
  categoryId!: string;

  @ApiProperty({ type: () => ReviewSnapshotCategoryDto, nullable: true })
  before!: ReviewSnapshotCategoryDto | null;

  @ApiProperty({ type: () => ReviewSnapshotCategoryDto, nullable: true })
  after!: ReviewSnapshotCategoryDto | null;
}

export class ReviewCoverageChangeDto {
  @ApiProperty({ type: () => ReviewSnapshotCoverageDto })
  before!: ReviewSnapshotCoverageDto;

  @ApiProperty({ type: () => ReviewSnapshotCoverageDto })
  after!: ReviewSnapshotCoverageDto;
}

export class ReviewFindingsChangeDto {
  @ApiProperty({ type: () => [ReviewSnapshotFindingDto] })
  before!: ReviewSnapshotFindingDto[];

  @ApiProperty({ type: () => [ReviewSnapshotFindingDto] })
  after!: ReviewSnapshotFindingDto[];
}

export class ReviewChangesDto {
  @ApiProperty({ type: () => ReviewTotalsChangeDto, nullable: true })
  totals!: ReviewTotalsChangeDto | null;

  @ApiProperty({ type: () => [ReviewCategoryChangeDto] })
  categories!: ReviewCategoryChangeDto[];

  @ApiProperty({ type: () => ReviewCoverageChangeDto, nullable: true })
  coverage!: ReviewCoverageChangeDto | null;

  @ApiProperty({ type: () => ReviewFindingsChangeDto, nullable: true })
  findings!: ReviewFindingsChangeDto | null;
}

export class ReviewAcknowledgementDto {
  @ApiProperty({ type: String, pattern: '^[1-9][0-9]{0,18}$' })
  id!: string;

  @ApiProperty({ type: String, pattern: '^[1-9][0-9]{0,18}$', nullable: true })
  actorUserId!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  acknowledgedAt!: string;
}

export class MonthlyReviewDto {
  @ApiProperty({ type: () => ReviewReportDto })
  report!: ReviewReportDto;

  @ApiProperty({ enum: ['updated', 'reviewed', 'unreviewed'] })
  status!: 'updated' | 'reviewed' | 'unreviewed';

  @ApiProperty({ type: () => ReviewAcknowledgementDto, nullable: true })
  acknowledgement!: ReviewAcknowledgementDto | null;

  @ApiProperty({ type: () => ReviewChangesDto, nullable: true })
  changes!: ReviewChangesDto | null;

  @ApiProperty({ type: String, pattern: '^[a-f0-9]{64}$' })
  revision!: string;
}

export class ReviewMonthOptionDto {
  @ApiProperty({ type: String, pattern: '^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$' })
  month!: string;

  @ApiProperty({
    enum: ['complete', 'incomplete', 'unconfirmed', 'in_progress'],
  })
  status!: 'complete' | 'incomplete' | 'unconfirmed' | 'in_progress';
}

export class ReviewMonthOptionsDto {
  @ApiProperty({ type: String, pattern: '^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$' })
  currentMonth!: string;

  @ApiProperty({
    type: String,
    pattern: '^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$',
    nullable: true,
  })
  latestCompleteMonth!: string | null;

  @ApiProperty({ type: () => [ReviewMonthOptionDto] })
  months!: ReviewMonthOptionDto[];
}

export class ReviewInvestigationMonthDto {
  @ApiProperty({ type: String, pattern: '^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$' })
  month!: string;

  @ApiProperty({
    enum: ['complete', 'incomplete', 'unconfirmed', 'in_progress'],
  })
  coverageStatus!: 'complete' | 'incomplete' | 'unconfirmed' | 'in_progress';

  @ApiProperty({ type: () => ReviewCategoryDto })
  category!: ReviewCategoryDto;
}

export class ReviewInvestigationDto {
  @ApiProperty({ type: String, pattern: '^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$' })
  month!: string;

  @ApiProperty({ type: () => ReviewCategoryDto })
  category!: ReviewCategoryDto;

  @ApiProperty({ type: () => [ReviewExpenseDto] })
  expenses!: ReviewExpenseDto[];

  @ApiProperty({ type: () => [ReviewInvestigationMonthDto] })
  history!: ReviewInvestigationMonthDto[];
}

export class HabitMonthDto {
  @ApiProperty({ type: String, pattern: '^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$' })
  month!: string;

  @ApiProperty({ type: String, pattern: '^-?[0-9]+\\.[0-9]{2}$' })
  actual!: string;

  @ApiProperty({ type: String, pattern: '^-?[0-9]+\\.[0-9]{2}$' })
  patternActual!: string;

  @ApiProperty({ type: String, pattern: '^-?[0-9]+\\.[0-9]{2}$' })
  allocated!: string;
}

export class HabitProgressMonthDto extends HabitMonthDto {
  @ApiProperty({
    enum: [
      'awaiting_assessment',
      'improving',
      'unchanged',
      'worsening',
      'recalibrated',
    ],
  })
  status!:
    | 'awaiting_assessment'
    | 'improving'
    | 'unchanged'
    | 'worsening'
    | 'recalibrated';

  @ApiProperty({ type: String, pattern: '^-?[0-9]+\\.[0-9]{2}$' })
  changeFromBaseline!: string;

  @ApiProperty({
    type: String,
    pattern: '^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$',
    nullable: true,
  })
  previousMonth!: string | null;

  @ApiProperty({
    type: String,
    pattern: '^-?[0-9]+\\.[0-9]{2}$',
    nullable: true,
  })
  changeFromPrevious!: string | null;
}

export class HabitProgressDto {
  @ApiProperty({
    enum: [
      'awaiting_assessment',
      'improving',
      'unchanged',
      'worsening',
      'recalibrated',
    ],
  })
  status!:
    | 'awaiting_assessment'
    | 'improving'
    | 'unchanged'
    | 'worsening'
    | 'recalibrated';

  @ApiProperty({ type: () => [HabitProgressMonthDto] })
  months!: HabitProgressMonthDto[];
}

export class HabitSuggestionDto {
  @ApiProperty({ type: String, pattern: '^[1-9][0-9]{0,18}$' })
  categoryId!: string;

  @ApiProperty({ type: String, pattern: '^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$' })
  firstIdentifiedMonth!: string;

  @ApiProperty({ enum: ['consecutive_overruns', 'three_overruns'] })
  reason!: 'consecutive_overruns' | 'three_overruns';

  @ApiProperty({ type: () => [HabitMonthDto] })
  evidence!: HabitMonthDto[];

  @ApiProperty({ type: () => HabitMonthDto })
  assessment!: HabitMonthDto;

  @ApiProperty({ type: String, pattern: '^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$' })
  nextAssessmentMonth!: string;
}

export class SpendingHabitDto {
  @ApiProperty({ type: String, pattern: '^[1-9][0-9]{0,18}$' })
  id!: string;

  @ApiProperty({ type: String, pattern: '^[1-9][0-9]{0,18}$' })
  categoryId!: string;

  @ApiProperty({ type: () => HabitMonthDto })
  baseline!: HabitMonthDto;

  @ApiProperty({ type: String, pattern: '^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$' })
  sourceMonth!: string;

  @ApiProperty({ enum: ['suggestion', 'finding'] })
  origin!: 'suggestion' | 'finding';

  @ApiProperty({ type: String, format: 'date-time' })
  startedAt!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  endedAt!: string | null;

  @ApiProperty({
    type: String,
    pattern: '^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$',
    nullable: true,
  })
  endedMonth!: string | null;

  @ApiProperty({
    enum: ['discontinued', 'resolved', 'budget_adjusted'],
    nullable: true,
  })
  outcome!: 'discontinued' | 'resolved' | 'budget_adjusted' | null;
}

export class EvaluatedSpendingHabitDto extends SpendingHabitDto {
  @ApiProperty({ type: () => HabitProgressDto })
  progress!: HabitProgressDto;
}

export class HabitDismissalDto {
  @ApiProperty({ type: String, pattern: '^[1-9][0-9]{0,18}$' })
  id!: string;

  @ApiProperty({ type: String, pattern: '^[1-9][0-9]{0,18}$' })
  categoryId!: string;

  @ApiProperty({ type: () => HabitSuggestionDto })
  suggestion!: HabitSuggestionDto;

  @ApiProperty({ type: String, pattern: '^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$' })
  throughMonth!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  dismissedAt!: string;
}

export class SpendingHabitsDto {
  @ApiProperty({ type: () => [EvaluatedSpendingHabitDto] })
  ongoing!: EvaluatedSpendingHabitDto[];

  @ApiProperty({ type: () => [HabitSuggestionDto] })
  suggestions!: HabitSuggestionDto[];

  @ApiProperty({ type: () => [EvaluatedSpendingHabitDto] })
  history!: EvaluatedSpendingHabitDto[];

  @ApiProperty({ type: () => [HabitDismissalDto] })
  dismissals!: HabitDismissalDto[];
}
