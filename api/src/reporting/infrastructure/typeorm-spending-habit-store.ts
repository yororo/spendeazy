import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { SpaceEntity } from '../../database/entities/space.entity';
import {
  SpendingHabitDismissalEntity,
  SpendingHabitEntity,
} from '../../database/entities/spending-habit.entity';
import {
  inTransactionContext,
  scopedTransaction,
  transactionManager,
} from '../../database/transaction-context';
import type {
  SpendingHabit,
  SpendingHabitStore,
} from '../application/spending-habit-store';
import { TypeOrmMonthlyReviewStore } from './typeorm-monthly-review-store';

@Injectable()
export class TypeOrmSpendingHabitStore implements SpendingHabitStore {
  constructor(
    @InjectDataSource() private readonly database: DataSource,
    private readonly reviews: TypeOrmMonthlyReviewStore,
  ) {}

  private get manager() {
    return transactionManager(this.database.manager);
  }

  list(spaceId: string) {
    return this.manager.find(SpendingHabitEntity, {
      where: { spaceId },
      order: { id: 'DESC' },
    });
  }

  listDismissals(spaceId: string) {
    return this.manager.find(SpendingHabitDismissalEntity, {
      where: { spaceId },
      order: { id: 'DESC' },
    });
  }

  start(input: Parameters<SpendingHabitStore['start']>[0]) {
    return this.manager.save(SpendingHabitEntity, {
      ...input,
      endedAt: null,
      endedMonth: null,
      outcome: null,
    });
  }

  dismiss(input: Parameters<SpendingHabitStore['dismiss']>[0]) {
    return this.manager.save(SpendingHabitDismissalEntity, input);
  }

  end(
    habit: SpendingHabit,
    completion: Parameters<SpendingHabitStore['end']>[1],
  ) {
    return this.manager.save(SpendingHabitEntity, { ...habit, ...completion });
  }

  withWritableSpace<T>(
    spaceId: string,
    actorUserId: string,
    work: () => Promise<T>,
  ) {
    return this.reviews.withWritableSpace(spaceId, actorUserId, work);
  }

  withHabitEvaluation<T>(
    spaceId: string,
    work: (canComplete: boolean) => Promise<T>,
  ) {
    return scopedTransaction(this.database, async (manager) => {
      const space = await manager.findOne(SpaceEntity, {
        where: { id: spaceId },
        lock: { mode: 'pessimistic_write' },
      });
      return inTransactionContext(manager, () =>
        work(space?.status === 'active'),
      );
    });
  }
}
