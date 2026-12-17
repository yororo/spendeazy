import { Column, Entity, PrimaryColumn, PrimaryGeneratedColumn } from 'typeorm';

@Entity('budget_schedule_versions')
export class BudgetScheduleVersionEntity {
  @PrimaryGeneratedColumn('identity', {
    type: 'bigint',
    generatedIdentity: 'ALWAYS',
  })
  id!: string;

  @Column({ type: 'bigint', name: 'space_id' })
  spaceId!: string;

  @Column({ type: 'bigint', name: 'category_id' })
  categoryId!: string;

  @Column({ type: 'text', name: 'effective_month' })
  effectiveMonth!: string;

  @Column({ type: 'numeric', precision: 15, scale: 2 })
  amount!: string;

  @Column({ type: 'text' })
  frequency!: 'monthly' | 'annual' | 'selected';

  @Column({ type: 'smallint', array: true })
  months!: number[];

  @Column({ type: 'smallint', name: 'warning_percent', default: 90 })
  warningPercent!: number;

  @Column({ type: 'boolean', name: 'near_limit_enabled', default: true })
  nearLimitEnabled!: boolean;

  @Column({ type: 'boolean', name: 'underuse_enabled', default: true })
  underuseEnabled!: boolean;
}

@Entity('budget_occurrence_exceptions')
export class BudgetOccurrenceExceptionEntity {
  @PrimaryColumn({ type: 'bigint', name: 'space_id' })
  spaceId!: string;

  @PrimaryColumn({ type: 'bigint', name: 'category_id' })
  categoryId!: string;

  @PrimaryColumn({ type: 'text', name: 'original_month' })
  originalMonth!: string;

  @Column({ type: 'text', name: 'target_month', nullable: true })
  targetMonth!: string | null;

  @Column({
    type: 'numeric',
    precision: 15,
    scale: 2,
    nullable: true,
    name: 'amount_override',
  })
  amountOverride!: string | null;

  @Column({ type: 'boolean', default: false })
  skipped!: boolean;
}
