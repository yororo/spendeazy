import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { Between, DataSource, IsNull } from 'typeorm';
import {
  BudgetOccurrenceExceptionEntity,
  BudgetScheduleVersionEntity,
} from '../../database/entities/budget-schedule.entity';
import { CategoryEntity } from '../../database/entities/category.entity';
import { ExpenseEntity } from '../../database/entities/expense.entity';
import { scopedTransaction } from '../../database/transaction-context';
import { CoverageWriter } from '../../statement-imports/infrastructure/typeorm-coverage-store';
import type {
  MonthlyReportData,
  MonthlyReportStore,
} from '../application/monthly-report-store';

@Injectable()
export class TypeOrmMonthlyReportStore implements MonthlyReportStore {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  readMonthlyReportData({
    spaceId,
    fromDate,
    toDate,
  }: Parameters<
    MonthlyReportStore['readMonthlyReportData']
  >[0]): Promise<MonthlyReportData> {
    return scopedTransaction(
      this.dataSource,
      'REPEATABLE READ',
      async (manager) => {
        const scope = { spaceId };
        const categories = await manager.find(CategoryEntity, {
          where: scope,
          order: { name: 'ASC', id: 'ASC' },
        });
        const versions = await manager.findBy(
          BudgetScheduleVersionEntity,
          scope,
        );
        const exceptions = await manager.findBy(
          BudgetOccurrenceExceptionEntity,
          scope,
        );
        const expenses = await manager.find(ExpenseEntity, {
          where: {
            ...scope,
            deletedAt: IsNull(),
            expenseDate: Between(fromDate, toDate),
          },
          select: {
            id: true,
            categoryId: true,
            expenseDate: true,
            amount: true,
            description: true,
            exceptional: true,
          },
        });
        const coverage = await new CoverageWriter(
          manager,
          spaceId,
        ).readEvidence();
        return {
          fromDate,
          toDate,
          categories: categories.map(
            ({ id, name, isActive, iconKey, color }) => ({
              categoryId: id,
              name,
              isActive,
              iconKey,
              colorKey: color,
              schedule: {
                versions: versions.filter(
                  (version) => version.categoryId === id,
                ),
                exceptions: exceptions.filter(
                  (exception) => exception.categoryId === id,
                ),
              },
            }),
          ),
          expenses,
          coverage,
        };
      },
    );
  }
}
