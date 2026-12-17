import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import type { HabitProgress } from '../../reporting/application/habit-progress';
import type {
  HabitDismissal,
  HabitMonth,
  HabitOutcome,
  HabitSuggestion,
  SpendingHabit,
} from '../../reporting/application/spending-habit-store';

@Entity('spending_habits')
export class SpendingHabitEntity implements SpendingHabit {
  @PrimaryGeneratedColumn('identity', { type: 'bigint' })
  id!: string;

  @Column({ name: 'space_id', type: 'bigint' })
  spaceId!: string;

  @Column({ name: 'category_id', type: 'bigint' })
  categoryId!: string;

  @Column({ type: 'jsonb' })
  baseline!: HabitMonth;

  @Column({ name: 'source_month', type: 'text' })
  sourceMonth!: string;

  @Column({ type: 'text' })
  origin!: SpendingHabit['origin'];

  @Column({ name: 'started_at', type: 'timestamptz' })
  startedAt!: Date;

  @Column({ name: 'ended_at', type: 'timestamptz', nullable: true })
  endedAt!: Date | null;

  @Column({ name: 'ended_month', type: 'text', nullable: true })
  endedMonth!: string | null;

  @Column({ type: 'text', nullable: true })
  outcome!: HabitOutcome | null;

  @Column({ name: 'ended_progress', type: 'jsonb', nullable: true })
  endedProgress!: HabitProgress | null;
}

@Entity('spending_habit_dismissals')
export class SpendingHabitDismissalEntity implements HabitDismissal {
  @PrimaryGeneratedColumn('identity', { type: 'bigint' })
  id!: string;

  @Column({ name: 'space_id', type: 'bigint' })
  spaceId!: string;

  @Column({ name: 'category_id', type: 'bigint' })
  categoryId!: string;

  @Column({ type: 'jsonb' })
  suggestion!: HabitSuggestion;

  @Column({ name: 'through_month', type: 'text' })
  throughMonth!: string;

  @Column({ name: 'dismissed_at', type: 'timestamptz' })
  dismissedAt!: Date;
}
