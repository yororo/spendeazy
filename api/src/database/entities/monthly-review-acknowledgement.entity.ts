import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { ReviewSnapshot } from '../../reporting/application/monthly-review-snapshot';

@Entity('monthly_review_acknowledgements')
export class MonthlyReviewAcknowledgementEntity {
  @PrimaryGeneratedColumn('identity', { type: 'bigint' })
  id!: string;

  @Column({ name: 'space_id', type: 'bigint' })
  spaceId!: string;

  @Column({ type: 'text' })
  month!: string;

  @Column({ name: 'actor_user_id', type: 'bigint', nullable: true })
  actorUserId!: string | null;

  @CreateDateColumn({ name: 'acknowledged_at', type: 'timestamptz' })
  acknowledgedAt!: Date;

  @Column({ type: 'jsonb' })
  snapshot!: ReviewSnapshot;
}
