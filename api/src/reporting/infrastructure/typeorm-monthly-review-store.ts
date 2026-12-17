import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { MonthlyReviewAcknowledgementEntity } from '../../database/entities/monthly-review-acknowledgement.entity';
import {
  inTransactionContext,
  scopedTransaction,
  transactionManager,
} from '../../database/transaction-context';
import {
  lockWritableSpace,
  prepareWritableSpace,
} from '../../spaces/infrastructure/space-write-guard';
import type {
  MonthlyReviewStore,
  ReviewAcknowledgement,
} from '../application/monthly-review-store';

@Injectable()
export class TypeOrmMonthlyReviewStore implements MonthlyReviewStore {
  constructor(@InjectDataSource() private readonly database: DataSource) {}

  latest(
    spaceId: string,
    month: string,
  ): Promise<ReviewAcknowledgement | null> {
    return transactionManager(this.database.manager).findOne(
      MonthlyReviewAcknowledgementEntity,
      { where: { spaceId, month }, order: { id: 'DESC' } },
    );
  }

  save(
    input: Parameters<MonthlyReviewStore['save']>[0],
  ): Promise<ReviewAcknowledgement> {
    return transactionManager(this.database.manager).save(
      MonthlyReviewAcknowledgementEntity,
      input,
    );
  }

  withWritableSpace<T>(
    spaceId: string,
    actorUserId: string,
    work: () => Promise<T>,
  ): Promise<T> {
    return scopedTransaction(this.database, async (manager) => {
      await prepareWritableSpace(manager, spaceId, actorUserId);
      // Serialize acknowledgements and the financial writes that feed the review.
      await lockWritableSpace(manager, spaceId);
      return inTransactionContext(manager, work);
    });
  }
}
