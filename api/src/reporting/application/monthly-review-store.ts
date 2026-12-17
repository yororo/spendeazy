import type { ReviewSnapshot } from './monthly-review-snapshot';

export const MONTHLY_REVIEW_STORE = Symbol('MONTHLY_REVIEW_STORE');

export interface ReviewAcknowledgement {
  id: string;
  actorUserId: string | null;
  acknowledgedAt: Date;
  snapshot: ReviewSnapshot;
}

export interface MonthlyReviewStore {
  latest(spaceId: string, month: string): Promise<ReviewAcknowledgement | null>;
  save(input: {
    spaceId: string;
    month: string;
    actorUserId: string;
    acknowledgedAt: Date;
    snapshot: ReviewSnapshot;
  }): Promise<ReviewAcknowledgement>;
  withWritableSpace<T>(
    spaceId: string,
    actorUserId: string,
    work: () => Promise<T>,
  ): Promise<T>;
}
