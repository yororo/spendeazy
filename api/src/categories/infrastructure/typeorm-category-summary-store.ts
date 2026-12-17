import { transactionManager } from '../../database/transaction-context';
import { Injectable } from '@nestjs/common';
import { InjectEntityManager } from '@nestjs/typeorm';
import type { EntityManager } from 'typeorm';
import {
  BudgetScheduleVersionEntity,
  BudgetOccurrenceExceptionEntity,
} from '../../database/entities/budget-schedule.entity';
import { monthlyAllocation } from '../application/monthly-allocation';
import { addMoney } from '../application/money-arithmetic';
import { CategoryEntity } from '../../database/entities/category.entity';
import { ExpenseEntity } from '../../database/entities/expense.entity';
import type {
  CategorySummaryData,
  CategorySummaryQuery,
  CategorySummaryRow,
  CategorySummaryStore,
} from '../application/category-summary-store';

@Injectable()
export class TypeOrmCategorySummaryStore implements CategorySummaryStore {
  get entityManager(): EntityManager {
    return transactionManager(this.baseEntityManager);
  }
  constructor(
    @InjectEntityManager()
    private readonly baseEntityManager: EntityManager,
  ) {}

  async findSummary(query: CategorySummaryQuery): Promise<CategorySummaryData> {
    const scopeParameters = { spaceId: query.spaceId };
    const categories = await this.entityManager
      .getRepository(CategoryEntity)
      .createQueryBuilder('category')
      .leftJoin(
        ExpenseEntity,
        'expense',
        'expense.categoryId = category.id AND expense.spaceId = category.spaceId AND expense.deletedAt IS NULL AND expense.expenseDate BETWEEN :fromDate AND :toDate',
      )
      .where('category.spaceId = :spaceId', scopeParameters)
      .andWhere('(category.isActive = TRUE OR expense.id IS NOT NULL)')
      .select('category.id', 'categoryId')
      .addSelect('category.name', 'categoryName')
      .addSelect('category.isActive', 'categoryIsActive')
      .addSelect('COALESCE(SUM(expense.amount), 0)', 'totalAmount')
      .addSelect('COUNT(expense.id)', 'expenseCount')
      .setParameters({
        fromDate: query.fromDate,
        toDate: query.toDate,
      })
      .groupBy('category.id')
      .addGroupBy('category.name')
      .addGroupBy('category.isActive')
      .orderBy('category.id', 'ASC')
      .getRawMany<CategorySummaryRow>();

    if (!categories.length) return { categories };
    const [versions, exceptions] = await Promise.all([
      this.entityManager.findBy(BudgetScheduleVersionEntity, scopeParameters),
      this.entityManager.findBy(
        BudgetOccurrenceExceptionEntity,
        scopeParameters,
      ),
    ]);
    const first = query.fromDate.slice(0, 7);
    const yearly = first !== query.toDate.slice(0, 7);
    const months = yearly
      ? Array.from(
          { length: 12 },
          (_, i) => first.slice(0, 5) + String(i + 1).padStart(2, '0'),
        )
      : [first];
    for (const row of categories) {
      const schedule = {
        versions: versions.filter((v) => v.categoryId === row.categoryId),
        exceptions: exceptions.filter((e) => e.categoryId === row.categoryId),
      };
      row.budgetPeriod = yearly ? 'yearly' : 'monthly';
      row.budgetAmount = schedule.versions.length
        ? months.reduce(
            (total, month) =>
              addMoney(total, monthlyAllocation(schedule, month).total),
            '0.00',
          )
        : null;
      row.allocationStatus =
        row.budgetAmount === null
          ? 'unconfigured'
          : row.budgetAmount !== '0.00'
            ? 'funded'
            : schedule.exceptions.some(
                  (e) => e.skipped && months.includes(e.originalMonth),
                )
              ? 'skipped'
              : 'unscheduled';
    }
    return { categories };
  }
}
