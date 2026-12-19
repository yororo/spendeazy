import { DynamicModule, Module } from '@nestjs/common';
import { AnnualReportService } from './application/annual-report.service';
import { SpaceAnnualReportController } from './presentation/space-annual-report.controller';
import { MANILA_CLOCK, systemManilaClock } from '../calendar/manila-clock';
import { SpacesModule } from '../spaces/spaces.module';
import { HomeReportService } from './application/home-report.service';
import { HOME_REPORT_STORE } from './application/home-report-store';
import { MONTHLY_REPORT_STORE } from './application/monthly-report-store';
import { TypeOrmHomeReportStore } from './infrastructure/typeorm-home-report-store';
import { TypeOrmMonthlyReportStore } from './infrastructure/typeorm-monthly-report-store';
import { SpaceHomeReportController } from './presentation/space-home-report.controller';
import { SpaceMonthlyReviewController } from './presentation/space-monthly-review.controller';

import { MonthlyReviewService } from './application/monthly-review.service';
import { MONTHLY_REVIEW_STORE } from './application/monthly-review-store';
import { TypeOrmMonthlyReviewStore } from './infrastructure/typeorm-monthly-review-store';

import { SpendingHabitsService } from './application/spending-habits.service';
import { SPENDING_HABIT_STORE } from './application/spending-habit-store';
import { TypeOrmSpendingHabitStore } from './infrastructure/typeorm-spending-habit-store';

const controllers = [
  SpaceHomeReportController,
  SpaceMonthlyReviewController,
  SpaceAnnualReportController,
];

@Module({})
export class ReportingModule {
  static register(
    databaseIsConfigured: boolean,
    options: { includeControllers?: boolean } = {},
  ): DynamicModule {
    if (!databaseIsConfigured) {
      if (!options.includeControllers) return { module: ReportingModule };
      return {
        module: ReportingModule,
        imports: [SpacesModule.register(false, options)],
        controllers,
        providers: [
          { provide: HOME_REPORT_STORE, useValue: {} },
          { provide: HomeReportService, useValue: {} },
          { provide: AnnualReportService, useValue: {} },
          { provide: MonthlyReviewService, useValue: {} },
          { provide: SpendingHabitsService, useValue: {} },
        ],
      };
    }
    return {
      module: ReportingModule,
      imports: [SpacesModule.register(true, options)],
      controllers,
      providers: [
        TypeOrmHomeReportStore,
        TypeOrmMonthlyReportStore,
        TypeOrmMonthlyReviewStore,
        {
          provide: MONTHLY_REVIEW_STORE,
          useExisting: TypeOrmMonthlyReviewStore,
        },
        MonthlyReviewService,
        TypeOrmSpendingHabitStore,
        {
          provide: SPENDING_HABIT_STORE,
          useExisting: TypeOrmSpendingHabitStore,
        },
        SpendingHabitsService,
        {
          provide: MONTHLY_REPORT_STORE,
          useExisting: TypeOrmMonthlyReportStore,
        },
        { provide: MANILA_CLOCK, useValue: systemManilaClock },
        {
          provide: HOME_REPORT_STORE,
          useExisting: TypeOrmHomeReportStore,
        },
        HomeReportService,
        AnnualReportService,
      ],
    };
  }
}
