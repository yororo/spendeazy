import { SpendingHabitsService } from '../src/reporting/application/spending-habits.service';
import { MonthlyReviewService } from '../src/reporting/application/monthly-review.service';
import { MonthlyReviewAcknowledgementEntity } from '../src/database/entities/monthly-review-acknowledgement.entity';
import { BudgetScheduleVersionEntity } from '../src/database/entities/budget-schedule.entity';
import {
  AccountImportEntity,
  CoverageConfirmationEntity,
  FinancialAccountEntity,
} from '../src/database/entities/statement-coverage.entity';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { DataSource, In } from 'typeorm';

import {
  CLERK_PROFILE_SERVICE,
  type ClerkProfileService,
  type ClerkUserProfile,
} from '../src/authentication/clerk-profile-service';
import {
  CLERK_TOKEN_VERIFIER,
  type ClerkSession,
  type ClerkTokenVerifier,
} from '../src/authentication/authentication';
import { ExpenseActivityEntity } from '../src/database/entities/expense-activity.entity';
import { MANILA_CLOCK } from '../src/http/manila-clock';
import { createAppModule } from '../src/app.module';
import type { HomeReportResponse } from '../src/reporting/application/home-report.service';
import type { MonthlyReviewDto } from '../src/reporting/presentation/monthly-review-response.dto';
import {
  HOME_REPORT_STORE,
  type HomeReportStore,
} from '../src/reporting/application/home-report-store';
import { configureApp } from '../src/bootstrap';
import type { AppConfig } from '../src/config/app-config';
import { BudgetEntity } from '../src/database/entities/budget.entity';
import { CategoryEntity } from '../src/database/entities/category.entity';
import { ExpenseEntity } from '../src/database/entities/expense.entity';
import { SpaceEntity } from '../src/database/entities/space.entity';
import { SpaceMembershipEntity } from '../src/database/entities/space-membership.entity';
import { StatementImportEntity } from '../src/database/entities/statement-import.entity';
import { UserEntity } from '../src/database/entities/user.entity';

const databaseUrl = process.env.TEST_HOME_REPORTING_DATABASE_URL;
const describeDatabase = databaseUrl ? describe : describe.skip;
const FIXED_NOW = new Date('2026-07-03T00:30:00.000+08:00');

describeDatabase(
  'Home reporting over authenticated HTTP with PostgreSQL',
  () => {
    let application: INestApplication;
    let database: DataSource;
    let verifier: HttpTokenVerifier;
    let profiles: HttpProfileService;
    let now = new Date(FIXED_NOW);
    const createdUserIds: string[] = [];
    const createdSpaceIds: string[] = [];

    beforeAll(async () => {
      verifier = new HttpTokenVerifier();
      profiles = new HttpProfileService();
      const module = await Test.createTestingModule({
        imports: [
          createAppModule(testConfig(databaseUrl), {
            authentication: {
              tokenVerifier: {
                provide: CLERK_TOKEN_VERIFIER,
                useValue: verifier,
              },
              profileService: {
                provide: CLERK_PROFILE_SERVICE,
                useValue: profiles,
              },
            },
          }),
        ],
      })
        .overrideProvider(MANILA_CLOCK)
        .useValue(() => new Date(now))
        .compile();

      application = module.createNestApplication({ bodyParser: false });
      configureApp(application);
      await application.init();
      database = application.get(DataSource);
      await database.runMigrations();
    });

    beforeEach(() => {
      now = new Date(FIXED_NOW);
    });

    afterEach(async () => {
      if (!database?.isInitialized || createdSpaceIds.length === 0) {
        verifier.clear();
        profiles.clear();
        createdUserIds.splice(0);
        createdSpaceIds.splice(0);
        return;
      }

      await database
        .getRepository(SpaceEntity)
        .update({ id: In(createdSpaceIds) }, { status: 'active' });
      const categories = await database
        .getRepository(CategoryEntity)
        .findBy({ spaceId: In(createdSpaceIds) });
      if (categories.length > 0) {
        await database.getRepository(BudgetEntity).delete({
          categoryId: In(categories.map((category) => category.id)),
        });
      }
      await database.getRepository(ExpenseActivityEntity).delete({
        spaceId: In(createdSpaceIds),
      });
      await database.getRepository(ExpenseEntity).delete({
        spaceId: In(createdSpaceIds),
      });
      await database.getRepository(StatementImportEntity).delete({
        spaceId: In(createdSpaceIds),
      });
      if (categories.length > 0) {
        await database.getRepository(CategoryEntity).delete({
          id: In(categories.map((category) => category.id)),
        });
      }
      await database.getRepository(SpaceMembershipEntity).delete({
        spaceId: In(createdSpaceIds),
      });
      await database.getRepository(SpaceEntity).delete({
        id: In(createdSpaceIds),
      });
      if (createdUserIds.length > 0) {
        await database.getRepository(UserEntity).delete({
          id: In(createdUserIds),
        });
      }
      createdUserIds.splice(0);
      createdSpaceIds.splice(0);
      verifier.clear();
      profiles.clear();
    });

    afterAll(async () => {
      if (application) await application.close();
    });

    it('returns exact six-month planning, all Expense actuals, current checks and confirmation-time imports', async () => {
      const fixture = await createFixture('six-month-report');
      const home = await createCategory(
        fixture,
        'Report Home',
        true,
        'emerald',
      );
      const groceries = await createCategory(
        fixture,
        'Report Groceries',
        true,
        'gold',
      );
      const transport = await createCategory(
        fixture,
        'Report Transport',
        true,
        'azure',
      );
      const travel = await createCategory(
        fixture,
        'Report Travel',
        true,
        'violet',
      );
      const inactive = await createCategory(
        fixture,
        'Report Inactive',
        false,
        'slate',
      );
      const unbudgeted = await createCategory(
        fixture,
        'Report Unbudgeted',
        true,
        'teal',
      );
      await createBudget(home.id, 'monthly', '1200.00');
      await createBudget(groceries.id, 'monthly', '400.00');
      await createBudget(transport.id, 'monthly', '200.00');
      await createBudget(travel.id, 'yearly', '2400.00');
      await createBudget(inactive.id, 'monthly', '1000.00');

      await saveExpense(fixture, home.id, '2026-01-05', '960.00');
      await saveExpense(fixture, home.id, '2026-02-05', '1200.00');
      await saveExpense(fixture, home.id, '2026-03-05', '1200.01');
      await saveExpense(fixture, home.id, '2026-04-05', '1000.00');
      await saveExpense(fixture, home.id, '2026-05-05', '1000.00');
      await saveExpense(fixture, home.id, '2026-06-05', '1039.99');
      await saveExpense(fixture, groceries.id, '2026-02-11', '2000.00');
      await saveExpense(fixture, transport.id, '2026-03-12', '1900.00');
      await saveExpense(fixture, travel.id, '2026-06-15', '2100.00');
      await saveExpense(fixture, inactive.id, '2026-04-08', '40.00');
      await saveExpense(fixture, unbudgeted.id, '2026-05-09', '35.00');
      await saveExpense(fixture, home.id, '2026-01-06', '999999.00', {
        deletedAt: new Date('2026-07-02T00:00:00.000Z'),
      });
      const juneImport = await saveStatementImport(
        fixture,
        '2026-01-15',
        '2026-05-31T16:00:00.000Z',
      );
      await saveStatementImport(
        fixture,
        '2026-06-30',
        '2026-06-30T16:00:00.000Z',
      );
      await saveExpense(fixture, groceries.id, '2026-06-20', '25.00', {
        statementImportId: juneImport.id,
        sourceRowId: 'imported-row-1',
      });

      const reportData = await application
        .get<HomeReportStore>(HOME_REPORT_STORE)
        .readHomeReport({
          spaceId: fixture.spaceId,
          expenseFromDate: '2026-01-01',
          expenseToDate: '2026-07-03',
          importFromDate: '2025-12-31T16:00:00.000Z',
          importToDateExclusive: '2026-07-01T16:00:00.000Z',
        });
      expect(reportData.expenses).toContainEqual({
        categoryId: home.id,
        expenseDate: '2026-01-05',
        amount: '960.00',
      });

      const response = await http()
        .get(`/api/v1/users/me/spaces/${fixture.spaceId}/reporting/home`)
        .query({ view: 'monthly', months: '6', endMonth: '2026-06' })
        .set(...authorization(fixture.identity));

      expect(response.status).toBe(200);
      const body = response.body as HomeReportResponse;
      expect(body).toMatchObject({
        range: {
          view: 'monthly',
          fromDate: '2026-01-01',
          toDate: '2026-06-30',
          today: '2026-07-03',
          timezone: 'Asia/Manila',
          currency: 'PHP',
          configurationBasis: 'current',
          inProgress: false,
        },
        summary: {
          actualAmount: '12500.00',
          expenseCount: '12',
          planned: {
            exact: { numerator: '12000', denominator: '1' },
            amount: '12000.00',
            months: 6,
            monthlyEquivalent: {
              exact: { numerator: '2000', denominator: '1' },
              amount: '2000.00',
            },
            annualEquivalent: {
              exact: { numerator: '24000', denominator: '1' },
              amount: '24000.00',
            },
          },
          comparison: {
            direction: 'above_plan',
            difference: {
              exact: { numerator: '500', denominator: '1' },
              amount: '500.00',
            },
            percentage: {
              exact: { numerator: '25', denominator: '6' },
              amount: '4.2',
            },
          },
          highestCategory: {
            categoryId: home.id,
            name: 'Report Home',
            amount: '6400.00',
          },
          statementImports: {
            count: '1',
            latestConfirmedAt: '2026-05-31T16:00:00.000Z',
            filter: { fromDate: '2026-01-01', toDate: '2026-06-30' },
          },
        },
      });
      expect(body.monthlyExpenses).toHaveLength(6);
      expect(body.monthlyExpenses[0]).toMatchObject({
        month: '2026-01',
        fromDate: '2026-01-01',
        toDate: '2026-01-31',
        actualAmount: '960.00',
      });
      expect(
        body.budgetChecks.monthly.find((check) => check.categoryId === home.id),
      ).toMatchObject({ overBudgetMonths: 1, eligibleMonths: 6 });
      expect(
        body.budgetChecks.yearly.find(
          (check) => check.categoryId === travel.id && check.year === '2026',
        ),
      ).toMatchObject({
        actualAmount: '2100.00',
        limitAmount: '2400.00',
        status: 'nearing',
        usageFromDate: '2026-01-01',
        usageToDate: '2026-07-03',
      });
      expect(
        body.categoryExpenses
          .find((category) => category.categoryId === home.id)
          .months.slice(0, 3)
          .map((month) => month.budgetStatus),
      ).toEqual(['nearing', 'at_limit', 'over']);

      for (const months of [undefined, '1', '3', '6']) {
        const windowResponse = await http()
          .get(`/api/v1/users/me/spaces/${fixture.spaceId}/reporting/home`)
          .query(months === undefined ? {} : { months })
          .set(...authorization(fixture.identity));
        expect(windowResponse.status).toBe(200);
        const window = windowResponse.body as HomeReportResponse;
        const count = Number(months ?? '1');
        expect(window.monthlyExpenses).toHaveLength(count);
        expect(window.summary.planned.months).toBe(count);
        expect(window.summary.planned.amount).toBe((2000 * count).toFixed(2));
        expect(window.range.toDate).toBe('2026-06-30');
      }

      const filteredChart = await http()
        .get(`/api/v1/users/me/spaces/${fixture.spaceId}/reporting/home`)
        .query({
          view: 'monthly',
          months: '6',
          endMonth: '2026-06',
          chartCategoryId: travel.id,
        })
        .set(...authorization(fixture.identity));
      expect(filteredChart.status).toBe(200);
      const filteredBody = filteredChart.body as HomeReportResponse;
      expect(filteredBody.summary.actualAmount).toBe('12500.00');
      expect(filteredBody.summary.planned.amount).toBe('12000.00');
      expect(filteredBody.monthlyExpenses).toHaveLength(6);
      expect(
        filteredBody.categoryExpenses.map((item) => item.categoryId),
      ).toEqual([travel.id]);
      expect(filteredBody.budgetChecks.monthly).toEqual(
        body.budgetChecks.monthly,
      );

      const yearly = await http()
        .get(`/api/v1/users/me/spaces/${fixture.spaceId}/reporting/home`)
        .query({ view: 'yearly', year: '2026' })
        .set(...authorization(fixture.identity));
      expect(yearly.status).toBe(200);
      const yearlyBody = yearly.body as HomeReportResponse;
      expect(yearlyBody.range).toMatchObject({
        fromDate: '2026-01-01',
        toDate: '2026-07-03',
        inProgress: true,
      });
      expect(yearlyBody.summary).toMatchObject({
        actualAmount: '12500.00',
        expenseCount: '12',
        statementImports: {
          count: '2',
          latestConfirmedAt: '2026-06-30T16:00:00.000Z',
        },
      });
      expect(yearlyBody.monthlyExpenses).toHaveLength(7);
      expect(yearlyBody.monthlyExpenses.at(-1)).toMatchObject({
        month: '2026-07',
        toDate: '2026-07-03',
        actualAmount: '0.00',
      });
      expect(yearlyBody.summary.planned).toMatchObject({
        exact: { numerator: '14000', denominator: '1' },
        amount: '14000.00',
        months: 7,
        monthlyEquivalent: {
          exact: { numerator: '2000', denominator: '1' },
          amount: '2000.00',
        },
        annualEquivalent: {
          exact: { numerator: '24000', denominator: '1' },
          amount: '24000.00',
        },
      });
      expect(yearlyBody.budgetChecks.yearly).toContainEqual(
        expect.objectContaining({
          categoryId: travel.id,
          year: '2026',
          actualAmount: '2100.00',
          limitAmount: '2400.00',
          usageToDate: '2026-07-03',
        }),
      );
      expect(await yearlyReport(fixture, '2026', travel.id)).toEqual({
        ...yearlyBody,
        categoryExpenses: yearlyBody.categoryExpenses.filter(
          ({ categoryId }) => categoryId === travel.id,
        ),
      });
    });

    it('preserves exact annual planning and rounds only final money and percentages half-up', async () => {
      const fixture = await createFixture('annual-exactness');
      const category = await createCategory(fixture, 'Annual', true, 'violet');
      await createBudget(category.id, 'yearly', '1000.00');
      const past = await yearlyReport(fixture, '2025');
      expect(past.summary.planned).toEqual({
        exact: { numerator: '1000', denominator: '1' },
        amount: '1000.00',
        months: 12,
        monthlyEquivalent: {
          exact: { numerator: '250', denominator: '3' },
          amount: '83.33',
        },
        annualEquivalent: {
          exact: { numerator: '1000', denominator: '1' },
          amount: '1000.00',
        },
      });
      expect(past.monthlyExpenses).toHaveLength(12);
      expect(past.monthlyExpenses.at(-1)?.expenseFilter).toEqual({
        fromDate: '2025-12-01',
        toDate: '2025-12-31',
      });
      expect(past.summary.highestCategory).toBeNull();

      await database
        .getRepository(BudgetEntity)
        .update({ categoryId: category.id }, { amount: '0.06' });
      await saveExpense(fixture, category.id, '2026-01-01', '0.01');
      now = new Date('2026-01-01T00:00:00+08:00');
      const rounded = await yearlyReport(fixture, '2026');
      expect(rounded.summary.planned).toMatchObject({
        exact: { numerator: '1', denominator: '200' },
        amount: '0.01',
      });
      expect(rounded.summary.comparison).toEqual({
        direction: 'above_plan',
        difference: {
          exact: { numerator: '1', denominator: '200' },
          amount: '0.01',
        },
        percentage: {
          exact: { numerator: '100', denominator: '1' },
          amount: '100.0',
        },
      });
      await database
        .getRepository(BudgetEntity)
        .update({ categoryId: category.id }, { amount: '16.00' });
      await database
        .getRepository(ExpenseEntity)
        .update({ spaceId: fixture.spaceId }, { amount: '15.00' });
      now = new Date('2027-01-01T00:00:00+08:00');
      const complete = await yearlyReport(fixture, '2026');
      expect(complete.summary.comparison.percentage).toEqual({
        exact: { numerator: '25', denominator: '4' },
        amount: '6.3',
      });
    });

    it.each([
      ['319.99', 'normal', 0],
      ['320.00', 'nearing', 0],
      ['400.00', 'at_limit', 0],
      ['400.01', 'over', 1],
    ])(
      'compares %s against full 400.00 annual and Monthly limits (%s)',
      async (amount, status, breaches) => {
        const fixture = await createFixture(`threshold-${status}`);
        const annual = await createCategory(fixture, 'Annual', true, 'violet');
        const monthly = await createCategory(fixture, 'Monthly', true, 'azure');
        await createBudget(annual.id, 'yearly', '400.00');
        await createBudget(monthly.id, 'monthly', '400.00');
        await saveExpense(fixture, annual.id, '2025-12-31', amount);
        await saveExpense(fixture, monthly.id, '2025-01-01', amount);
        const report = await yearlyReport(fixture, '2025');
        expect(report.budgetChecks.yearly).toEqual([
          {
            categoryId: annual.id,
            name: 'Annual',
            year: '2025',
            actualAmount: amount,
            limitAmount: '400.00',
            status,
            usageFromDate: '2025-01-01',
            usageToDate: '2025-12-31',
            expenseFilter: {
              fromDate: '2025-01-01',
              toDate: '2025-12-31',
              categoryId: annual.id,
            },
          },
        ]);
        expect(report.budgetChecks.monthly[0]).toMatchObject({
          eligibleMonths: 12,
          overBudgetMonths: breaches,
        });
        expect(
          report.categoryExpenses.find(
            ({ categoryId }) => categoryId === monthly.id,
          )?.months[0],
        ).toMatchObject({
          budgetStatus: status,
          monthlyBudgetAmount: '400.00',
          annualBudgetAmount: null,
        });
        expect(
          report.categoryExpenses.find(
            ({ categoryId }) => categoryId === annual.id,
          )?.months[0],
        ).toMatchObject({
          budgetStatus: null,
          monthlyBudgetAmount: null,
          annualBudgetAmount: '400.00',
        });
      },
    );

    it('re-evaluates historical planning and checks for legacy Budget fixtures and activation commands without changing actuals', async () => {
      const fixture = await createFixture('current-configuration');
      const category = await createCategory(
        fixture,
        'Current settings',
        true,
        'teal',
      );
      await createBudget(category.id, 'monthly', '100.00');
      await saveExpense(fixture, category.id, '2025-02-01', '150.00');
      const path = `/api/v1/users/me/spaces/${fixture.spaceId}/categories/${category.id}/configuration`;
      const read = await http()
        .get(path)
        .set(...authorization(fixture.identity))
        .expect(200);
      let configuration = read.body as {
        category: {
          name: string;
          iconKey: string;
          colorKey: string;
          isActive: boolean;
          revision: string;
        };
        rulesRevision: string;
      };
      const initial = await yearlyReport(fixture, '2025');
      expect(initial.summary.planned.amount).toBe('1200.00');
      expect(initial.budgetChecks.monthly[0]).toMatchObject({
        overBudgetMonths: 1,
        eligibleMonths: 12,
      });

      const steps = [
        {
          amount: '200.00',
          recurrence: 'monthly',
          active: true,
          planned: '2400.00',
          monthly: 1,
          yearly: 0,
        },
        {
          amount: '1000.00',
          recurrence: 'yearly',
          active: true,
          planned: '1000.00',
          monthly: 0,
          yearly: 1,
        },
        {
          amount: null,
          recurrence: 'yearly',
          active: true,
          planned: '0.00',
          monthly: 0,
          yearly: 0,
        },
        {
          amount: '100.00',
          recurrence: 'monthly',
          active: true,
          planned: '1200.00',
          monthly: 1,
          yearly: 0,
        },
        {
          amount: '100.00',
          recurrence: 'monthly',
          active: false,
          planned: '0.00',
          monthly: 0,
          yearly: 0,
        },
        {
          amount: '100.00',
          recurrence: 'monthly',
          active: true,
          planned: '1200.00',
          monthly: 1,
          yearly: 0,
        },
      ];
      for (const step of steps) {
        // Legacy yearly reports still read budgets. Public schedule writes never mutate these fixtures.
        await database
          .getRepository(BudgetEntity)
          .delete({ categoryId: category.id });
        if (step.amount !== null)
          await createBudget(
            category.id,
            step.recurrence === 'monthly' ? 'monthly' : 'yearly',
            step.amount,
          );
        const saved = await http()
          .put(path)
          .set(...authorization(fixture.identity))
          .send({
            name: configuration.category.name,
            iconKey: configuration.category.iconKey,
            colorKey: configuration.category.colorKey,
            isActive: step.active,
            budget: null,
            rules: [],
            expectedRevision: configuration.category.revision,
            expectedRulesRevision: configuration.rulesRevision,
          })
          .expect(200);
        configuration = saved.body as typeof configuration;
        const report = await yearlyReport(fixture, '2025');
        expect(report.summary.actualAmount).toBe('150.00');
        expect(report.summary.expenseCount).toBe('1');
        expect(report.summary.planned.amount).toBe(step.planned);
        expect(report.budgetChecks.monthly).toHaveLength(step.monthly);
        expect(report.budgetChecks.yearly).toHaveLength(step.yearly);
        if (step.monthly)
          expect(report.budgetChecks.monthly[0].overBudgetMonths).toBe(
            step.amount === '200.00' ? 0 : 1,
          );
        if (step.yearly)
          expect(report.budgetChecks.yearly[0]).toMatchObject({
            actualAmount: '150.00',
            limitAmount: '1000.00',
            status: 'normal',
          });
        if (step.planned === '0.00')
          expect(report.summary.comparison).toMatchObject({
            direction: 'no_plan',
            percentage: null,
          });
      }
    });

    it('rolls over exactly at Manila New Year with calendar-day confirmation bounds and zero completed January months', async () => {
      const fixture = await createFixture('rollover');
      const category = await createCategory(fixture, 'Monthly', true, 'teal');
      await createBudget(category.id, 'monthly', '100.00');
      await saveExpense(fixture, category.id, '2026-12-31', '100.01');
      await saveExpense(fixture, category.id, '2027-01-01', '50.00');
      await saveStatementImport(
        fixture,
        '2026-01-01',
        '2025-12-31T15:59:59.999Z',
      );
      await saveStatementImport(
        fixture,
        '2025-01-01',
        '2025-12-31T16:00:00.000Z',
      );
      await saveStatementImport(
        fixture,
        '2025-01-01',
        '2026-12-31T15:59:59.999Z',
      );
      await saveStatementImport(
        fixture,
        '2026-01-01',
        '2026-12-31T16:00:00.000Z',
      );
      await saveStatementImport(
        fixture,
        '2026-01-01',
        '2027-01-01T16:00:00.000Z',
      );
      now = new Date('2026-12-31T15:59:59.999Z');
      const before = await yearlyReport(fixture, '2026');
      expect(before.range).toMatchObject({
        today: '2026-12-31',
        toDate: '2026-12-31',
        inProgress: true,
      });
      expect(before.summary).toMatchObject({
        actualAmount: '100.01',
        planned: { months: 12, amount: '1200.00' },
        statementImports: {
          count: '2',
          latestConfirmedAt: '2026-12-31T15:59:59.999Z',
        },
      });
      expect(before.budgetChecks.monthly[0]).toMatchObject({
        eligibleMonths: 11,
        overBudgetMonths: 0,
      });
      const future = await http()
        .get(reportPath(fixture))
        .query({ view: 'yearly', year: '2027' })
        .set(...authorization(fixture.identity))
        .expect(400);
      const futureError = (
        future.body as { error: { code: string; details: unknown[] } }
      ).error;
      expect(futureError.code).toBe('VALIDATION_FAILED');
      expect(futureError.details).toContainEqual(
        expect.objectContaining({ field: '/year', code: 'future_value' }),
      );
      now = new Date('2026-12-31T16:00:00.000Z');
      const past = await yearlyReport(fixture, '2026');
      expect(past.range).toMatchObject({
        today: '2027-01-01',
        toDate: '2026-12-31',
        inProgress: false,
      });
      expect(past.summary).toEqual(before.summary);
      expect(past.budgetChecks.monthly[0]).toMatchObject({
        eligibleMonths: 12,
        overBudgetMonths: 1,
      });
      const january = await yearlyReport(fixture, '2027');
      expect(january.range).toMatchObject({
        fromDate: '2027-01-01',
        toDate: '2027-01-01',
        inProgress: true,
      });
      expect(january.summary).toMatchObject({
        actualAmount: '50.00',
        planned: { months: 1, amount: '100.00' },
        statementImports: {
          count: '1',
          latestConfirmedAt: '2026-12-31T16:00:00.000Z',
        },
      });
      expect(january.monthlyExpenses).toHaveLength(1);
      expect(january.monthlyExpenses[0].expenseFilter).toEqual({
        fromDate: '2027-01-01',
        toDate: '2027-01-01',
      });
      expect(january.budgetChecks.monthly[0]).toMatchObject({
        eligibleMonths: 0,
        overBudgetMonths: 0,
        expenseFilter: null,
      });
      await http()
        .get(reportPath(fixture))
        .query({ view: 'yearly', year: '2028' })
        .set(...authorization(fixture.identity))
        .expect(400);
    });

    it('traverses confirmation history in ID order within Home Manila dates and rejects changed-filter cursors', async () => {
      const fixture = await createFixture('history-period');
      const other = await createFixture('history-foreign');
      now = new Date('2026-12-31T16:00:00.000Z');
      await saveStatementImport(
        fixture,
        '2026-01-01',
        '2026-12-31T15:59:59.999Z',
      );
      const first = await saveStatementImport(
        fixture,
        '2025-01-01',
        '2026-12-31T16:00:00.000Z',
      );
      const second = await saveStatementImport(
        fixture,
        '2025-01-01',
        '2026-12-31T16:00:00.000Z',
      );
      await saveStatementImport(
        fixture,
        '2027-01-01',
        '2027-01-01T16:00:00.000Z',
      );
      await saveStatementImport(
        other,
        '2027-01-01',
        '2026-12-31T16:00:00.000Z',
      );
      const report = await yearlyReport(fixture, '2027');
      const filter = report.summary.statementImports.filter;
      expect(filter).toEqual({ fromDate: '2027-01-01', toDate: '2027-01-01' });
      const path = `/api/v1/users/me/spaces/${fixture.spaceId}/statement-imports`;
      const page = await http()
        .get(path)
        .query({ ...filter, pageSize: 1 })
        .set(...authorization(fixture.identity))
        .expect(200);
      const body = page.body as { items: { id: string }[]; nextCursor: string };
      expect(body.items.map((item) => item.id)).toEqual([second.id]);
      const next = await http()
        .get(path)
        .query({ ...filter, pageSize: 1, cursor: body.nextCursor })
        .set(...authorization(fixture.identity))
        .expect(200);
      const nextBody = next.body as {
        items: { id: string }[];
        nextCursor: string | null;
      };
      expect(nextBody.items.map((item) => item.id)).toEqual([first.id]);
      expect(nextBody.nextCursor).toBeNull();
      expect(report.summary.statementImports.count).toBe(
        String(body.items.length + nextBody.items.length),
      );
      await http()
        .get(path)
        .query({ ...filter, toDate: '2027-01-02', cursor: body.nextCursor })
        .set(...authorization(fixture.identity))
        .expect(400);
      await http()
        .get(`${path}/${first.id}`)
        .set(...authorization(other.identity))
        .expect(404);
      await http()
        .get(
          `/api/v1/users/me/spaces/${other.spaceId}/statement-imports/${first.id}`,
        )
        .set(...authorization(other.identity))
        .expect(404);
    });

    it('keeps actuals, import provenance and complete totals independent of chart selection and other Spaces', async () => {
      const fixture = await createFixture('independence');
      const other = await createFixture('other-space');
      const beta = await createCategory(fixture, 'Beta', true, 'teal');
      const alpha = await createCategory(fixture, 'Alpha', false, 'slate');
      const foreign = await createCategory(other, 'Foreign', true, 'azure');
      await createBudget(alpha.id, 'monthly', '9000.00');
      await createBudget(foreign.id, 'monthly', '50000.00');
      const imported = await saveStatementImport(
        fixture,
        '2025-01-01',
        '2026-01-01T00:00:00.000Z',
      );
      const expense = await saveExpense(
        fixture,
        beta.id,
        '2026-01-01',
        '100.00',
        { statementImportId: imported.id, sourceRowId: 'row-1' },
      );
      await saveExpense(fixture, alpha.id, '2026-02-01', '100.00');
      await saveExpense(other, foreign.id, '2026-01-01', '99999.00');
      await saveStatementImport(
        other,
        '2026-01-01',
        '2026-02-01T00:00:00.000Z',
      );
      const full = await yearlyReport(fixture, '2026');
      expect(full.summary).toMatchObject({
        actualAmount: '200.00',
        expenseCount: '2',
        highestCategory: { categoryId: alpha.id },
        planned: { amount: '0.00' },
        comparison: { direction: 'no_plan', percentage: null },
        statementImports: {
          count: '1',
          latestConfirmedAt: '2026-01-01T00:00:00.000Z',
        },
      });
      expect(full.categoryExpenses.map(({ categoryId }) => categoryId)).toEqual(
        expect.arrayContaining([alpha.id, beta.id]),
      );
      expect(
        full.categoryExpenses.some(
          ({ categoryId }) => categoryId === foreign.id,
        ),
      ).toBe(false);
      const filtered = await yearlyReport(fixture, '2026', beta.id);
      expect(filtered).toEqual({
        ...full,
        categoryExpenses: full.categoryExpenses.filter(
          ({ categoryId }) => categoryId === beta.id,
        ),
      });
      const foreignFilter = await yearlyReport(fixture, '2026', foreign.id);
      expect(foreignFilter).toEqual({ ...full, categoryExpenses: [] });
      await http()
        .get(reportPath(fixture))
        .query({ view: 'yearly', year: '2026' })
        .expect(401);
      await http()
        .get(reportPath(fixture))
        .query({ view: 'yearly', year: '2026' })
        .set(...authorization(other.identity))
        .expect(404);
      await database
        .getRepository(ExpenseEntity)
        .update(
          { id: expense.id },
          { expenseDate: '2025-12-31', amount: '200.00' },
        );
      const edited = await yearlyReport(fixture, '2026');
      expect(edited.summary.actualAmount).toBe('100.00');
      expect(edited.summary.statementImports).toEqual(
        full.summary.statementImports,
      );
      await database.getRepository(ExpenseEntity).update(
        { id: expense.id },
        {
          deletedAt: new Date(now),
          deletedByUserId: fixture.userId,
          deletedFromRevision: '1',
          revision: '2',
        },
      );
      const deleted = await yearlyReport(fixture, '2025');
      expect(deleted.summary.actualAmount).toBe('0.00');
      expect(
        (await yearlyReport(fixture, '2026')).summary.statementImports,
      ).toEqual(full.summary.statementImports);
      const empty = await yearlyReport(fixture, '2024');
      expect(empty.summary).toMatchObject({
        actualAmount: '0.00',
        highestCategory: null,
        comparison: { direction: 'no_plan', percentage: null },
        statementImports: { count: '0', latestConfirmedAt: null },
      });
      expect(empty.monthlyExpenses).toHaveLength(12);
      expect(
        empty.monthlyExpenses.every(
          (point) =>
            point.actualAmount === '0.00' && point.expenseCount === '0',
        ),
      ).toBe(true);
    });

    it('preserves review history through late imports, corrections, coverage gaps and historical revisions', async () => {
      const fixture = await createFixture('acknowledged-review');
      const { spaceId, userId } = fixture;
      const month = '2026-06';
      const reviews = application.get(MonthlyReviewService);
      const read = () => reviews.getReviewInSpace(spaceId, month);
      const acknowledge = (expectedRevision?: string) =>
        reviews.acknowledgeInSpace(spaceId, month, userId, expectedRevision);
      const log = database.getRepository(MonthlyReviewAcknowledgementEntity);
      const category = await createCategory(fixture, 'Food', true, 'azure');
      const version = await database
        .getRepository(BudgetScheduleVersionEntity)
        .save({
          spaceId,
          categoryId: category.id,
          effectiveMonth: month,
          amount: '12000.00',
          frequency: 'monthly',
          months: [],
        });
      const account = await database
        .getRepository(FinancialAccountEntity)
        .save({
          spaceId,
          startMonth: month,
          nickname: 'Card',
          provider: 'test-provider',
          statementType: 'credit_card',
        });
      const confirmations = database.getRepository(CoverageConfirmationEntity);
      const confirmation = await confirmations.save({
        spaceId,
        accountId: account.id,
        fromDate: '2026-06-01',
        toDate: '2026-06-30',
        reason: 'independently_checked',
      });
      await saveExpense(fixture, category.id, '2026-06-04', '12000.00');
      const original = await read();
      expect(original.status).toBe('unreviewed');
      const reviewPath = `/api/v1/users/me/spaces/${spaceId}/reporting/monthly-review`;
      const outsider = await createFixture('monthly-review-outsider');
      const annualPath = `/api/v1/users/me/spaces/${spaceId}/reporting/annual`;
      await http().get(annualPath).expect(401);
      await http()
        .get(annualPath)
        .set(...authorization(outsider.identity))
        .expect(404);
      await http()
        .get(annualPath)
        .query({ year: '0000' })
        .set(...authorization(fixture.identity))
        .expect(400);
      await http()
        .get(annualPath)
        .set(...authorization(fixture.identity))
        .expect(200)
        .expect(({ body }) => {
          expect(body).toMatchObject({
            year: '2026',
            completeMonthCount: 1,
            comparison: { actual: '12000.00', allocated: '12000.00' },
            forecastAllocated: '84000.00',
          });
        });
      await http().get(`${reviewPath}/${month}`).expect(401);
      await http()
        .get(`${reviewPath}/${month}`)
        .set(...authorization(outsider.identity))
        .expect(404);
      await http()
        .get(`${reviewPath}/months`)
        .set(...authorization(fixture.identity))
        .expect(200)
        .expect({
          currentMonth: '2026-07',
          latestCompleteMonth: month,
          months: [
            { month: '2026-07', status: 'in_progress' },
            { month, status: 'complete' },
          ],
        });
      await http()
        .get(`${reviewPath}/${month}/categories/${category.id}`)
        .set(...authorization(fixture.identity))
        .expect(200)
        .expect(({ body }) => {
          expect(body).toMatchObject({
            month,
            expenses: [{ amount: '12000.00' }],
          });
        });
      const [first, retry] = await Promise.all([
        acknowledge(original.revision),
        acknowledge(original.revision),
      ]);
      expect(first.acknowledgement?.id).toBe(retry.acknowledgement?.id);
      expect(await log.countBy({ spaceId, month })).toBe(1);
      await http()
        .put(`${reviewPath}/${month}/acknowledgement`)
        .set(...authorization(fixture.identity))
        .send({ revision: original.revision })
        .expect(200)
        .expect(({ body }) => {
          expect(body).toMatchObject({ status: 'reviewed' });
        });

      const statement = await saveStatementImport(
        fixture,
        '2026-06-15',
        now.toISOString(),
      );
      await database.getRepository(AccountImportEntity).save({
        spaceId,
        accountId: account.id,
        importId: statement.id,
        fromDate: '2026-06-01',
        toDate: '2026-06-15',
      });
      expect((await read()).status).toBe('reviewed');
      const expense = await saveExpense(
        fixture,
        category.id,
        '2026-06-10',
        '4000.00',
        {
          statementImportId: statement.id,
          sourceRowId: '1',
        },
      );
      expect(await read()).toMatchObject({
        status: 'updated',
        acknowledgement: { id: first.acknowledgement?.id },
        changes: {
          categories: [
            {
              categoryId: category.id,
              before: { actual: '12000.00' },
              after: { actual: '16000.00' },
            },
          ],
          findings: { after: [{ categoryId: category.id, kind: 'overrun' }] },
        },
      });
      await expect(acknowledge(original.revision)).rejects.toMatchObject({
        code: 'STALE_EDIT',
      });
      await database
        .getRepository(ExpenseEntity)
        .update(expense.id, { amount: '3500.00' });
      expect((await read()).changes?.totals?.after.actual).toBe('15500.00');

      await confirmations.update(confirmation.id, { revokedAt: now });
      expect(await read()).toMatchObject({
        status: 'updated',
        changes: { coverage: { after: { status: 'incomplete' } } },
      });
      await expect(acknowledge()).rejects.toMatchObject({ code: 'CONFLICT' });
      await confirmations.update(confirmation.id, { revokedAt: null });
      await database
        .getRepository(BudgetScheduleVersionEntity)
        .update(version.id, { amount: '16000.00' });
      const revised = await read();
      expect(revised.changes?.totals?.after).toEqual({
        actual: '15500.00',
        allocated: '16000.00',
        variance: '-500.00',
      });
      await http()
        .get(annualPath)
        .query({ year: '2026' })
        .set(...authorization(fixture.identity))
        .expect(200)
        .expect(({ body }) => {
          expect(body).toMatchObject({
            comparison: revised.changes?.totals?.after,
            forecastAllocated: '112000.00',
          });
        });
      expect((await acknowledge(revised.revision)).status).toBe('reviewed');
      expect((await read()).changes).toBeNull();
      const history = await log.find({
        where: { spaceId, month },
        order: { id: 'ASC' },
      });
      expect(history.map(({ snapshot }) => snapshot.totals.allocated)).toEqual([
        '12000.00',
        '16000.00',
      ]);
    });

    it('lets two members investigate, review and re-review a catch-up without changing Personal or archived Spaces', async () => {
      const owner = await createFixture('catchup-owner');
      const member = await createFixture('catchup-member');
      const personal = await createFixture('catchup-personal');
      const { spaceId } = owner;
      const month = '2026-06';
      await database
        .getRepository(SpaceEntity)
        .update(spaceId, { kind: 'shared', personalOwnerUserId: null });
      await database.getRepository(SpaceMembershipEntity).save({
        spaceId,
        userId: member.userId,
        accessLevel: 'write',
      });
      const category = await createCategory(owner, 'Food', true, 'azure');
      const schedules = database.getRepository(BudgetScheduleVersionEntity);
      await schedules.save({
        spaceId,
        categoryId: category.id,
        effectiveMonth: month,
        amount: '100.00',
        frequency: 'monthly',
        months: [],
      });
      const account = await database
        .getRepository(FinancialAccountEntity)
        .save({
          spaceId,
          startMonth: month,
          nickname: 'Example Card',
          provider: 'test-provider',
          statementType: 'credit_card',
        });
      await saveExpense(owner, category.id, '2026-06-05', '35.00');
      await saveExpense(owner, category.id, '2026-06-10', '90.00');
      const personalCategory = await createCategory(
        member,
        'Food',
        true,
        'azure',
      );
      await saveExpense(member, personalCategory.id, '2026-06-08', '999.00');
      const spacePath = '/api/v1/users/me/spaces/' + spaceId;
      const reviewPath = spacePath + '/reporting/monthly-review';
      const monthPath = reviewPath + '/' + month;
      const coveragePath =
        spacePath +
        '/financial-accounts/' +
        account.id +
        '/coverage-confirmations';
      const budgetPath = spacePath + '/categories/' + category.id + '/budget';
      const personalPath =
        '/api/v1/users/me/spaces/' +
        member.spaceId +
        '/reporting/monthly-review/' +
        month;
      const read = (identity: TestIdentity) =>
        http()
          .get(monthPath)
          .set(...authorization(identity));
      const acknowledge = (identity: TestIdentity, revision: string) =>
        http()
          .put(monthPath + '/acknowledgement')
          .set(...authorization(identity))
          .send({ revision });
      const readPersonal = () =>
        http()
          .get(personalPath)
          .set(...authorization(member.identity))
          .expect(200);
      const initialPersonal = (await readPersonal()).body as object;
      await read(personal.identity).expect(404);
      await http()
        .get(personalPath)
        .set(...authorization(owner.identity))
        .expect(404);

      const partial = (await read(owner.identity).expect(200)).body as {
        revision: string;
      };
      expect(partial).toMatchObject({
        report: { coverage: { status: 'incomplete' } },
      });
      await acknowledge(owner.identity, partial.revision).expect(409);
      await http()
        .post(coveragePath)
        .set(...authorization(member.identity))
        .send({
          fromDate: '2026-06-01',
          toDate: '2026-06-30',
          reason: 'independently_checked',
        })
        .expect(201);
      await http()
        .get(reviewPath + '/months')
        .set(...authorization(owner.identity))
        .expect(200)
        .expect(({ body }) => {
          expect(body).toMatchObject({ latestCompleteMonth: month });
        });
      const original = (await read(owner.identity).expect(200))
        .body as MonthlyReviewDto;
      expect(original).toMatchObject({
        status: 'unreviewed',
        report: {
          coverage: { status: 'complete' },
        },
      });
      expect(
        original.report.findings.find(({ kind }) => kind === 'overrun'),
      ).toMatchObject({ categoryIds: [category.id] });
      await http()
        .get(monthPath + '/categories/' + category.id)
        .set(...authorization(member.identity))
        .expect(200)
        .expect(({ body }) => {
          expect(body).toMatchObject({
            expenses: [{ amount: '90.00' }, { amount: '35.00' }],
          });
        });
      await acknowledge(owner.identity, original.revision).expect(200);
      await read(member.identity)
        .expect(200)
        .expect(({ body }) => {
          expect(body).toMatchObject({ status: 'reviewed', changes: null });
        });

      const budget = {
        action: 'recurring',
        budget: {
          amount: '150.00',
          currency: 'PHP',
          frequency: 'monthly',
          months: [],
          effectiveMonth: month,
        },
      };
      const preview = (
        await http()
          .post(budgetPath + '/preview')
          .set(...authorization(member.identity))
          .send(budget)
          .expect(200)
      ).body as { token: string };
      const confirmation = {
        ...budget,
        token: preview.token,
        confirmCombined: false,
      };
      const confirmBudget = () =>
        http()
          .put(budgetPath)
          .set(...authorization(member.identity))
          .send(confirmation);
      await confirmBudget().expect(200);
      const updated = (await read(owner.identity).expect(200)).body as {
        revision: string;
      };
      expect(updated).toMatchObject({
        status: 'updated',
        changes: {
          totals: {
            before: {
              actual: '125.00',
              allocated: '100.00',
              variance: '25.00',
            },
            after: {
              actual: '125.00',
              allocated: '150.00',
              variance: '-25.00',
            },
          },
        },
      });
      await acknowledge(owner.identity, original.revision).expect(409);
      await acknowledge(member.identity, updated.revision).expect(200);
      const reviewed = (await read(owner.identity).expect(200)).body as object;
      expect(reviewed).toMatchObject({ status: 'reviewed', changes: null });
      expect((await readPersonal()).body).toEqual(initialPersonal);
      const acknowledgements = database.getRepository(
        MonthlyReviewAcknowledgementEntity,
      );
      const history = await acknowledgements.find({
        where: { spaceId, month },
        order: { id: 'ASC' },
      });
      expect(history.map(({ snapshot }) => snapshot.totals.allocated)).toEqual([
        '100.00',
        '150.00',
      ]);
      expect(history.map(({ actorUserId }) => actorUserId)).toEqual([
        owner.userId,
        member.userId,
      ]);

      await database
        .getRepository(SpaceEntity)
        .update(spaceId, { status: 'archived' });
      await read(member.identity).expect(200).expect(reviewed);
      await acknowledge(owner.identity, updated.revision).expect(403);
      await confirmBudget().expect(403);
      expect(await acknowledgements.countBy({ spaceId, month })).toBe(2);
      await read(owner.identity).expect(200).expect(reviewed);
    });

    function reportPath(fixture: { spaceId: string }) {
      return `/api/v1/users/me/spaces/${fixture.spaceId}/reporting/home`;
    }

    async function yearlyReport(
      fixture: { spaceId: string; identity: TestIdentity },
      year: string,
      chartCategoryId?: string,
    ): Promise<HomeReportResponse> {
      const response = await http()
        .get(reportPath(fixture))
        .query({
          view: 'yearly',
          year,
          ...(chartCategoryId ? { chartCategoryId } : {}),
        })
        .set(...authorization(fixture.identity))
        .expect(200);
      return response.body as HomeReportResponse;
    }

    it.each(['manual', 'imported'] as const)(
      'recalculates habit evidence after marking a %s Expense without changing recorded spending',
      async (source) => {
        const fixture = await createFixture('exceptional-expense');
        const outsider = await createFixture('exceptional-expense-outsider');
        const { spaceId } = fixture;
        const { id: categoryId } = await createCategory(
          fixture,
          'Medical',
          true,
          'azure',
        );
        await database.getRepository(BudgetScheduleVersionEntity).save({
          spaceId,
          categoryId,
          effectiveMonth: '2026-05',
          amount: '100.00',
          frequency: 'monthly',
          months: [],
        });
        const account = await database
          .getRepository(FinancialAccountEntity)
          .save({
            spaceId,
            startMonth: '2026-05',
            nickname: 'Card',
            provider: 'test-provider',
            statementType: 'credit_card',
          });
        await database.getRepository(CoverageConfirmationEntity).save({
          spaceId,
          accountId: account.id,
          fromDate: '2026-05-01',
          toDate: '2026-06-30',
          reason: 'independently_checked',
        });
        await saveExpense(fixture, categoryId, '2026-05-04', '120.00');
        await saveExpense(fixture, categoryId, '2026-06-02', '90.00');
        const statement =
          source === 'imported'
            ? await saveStatementImport(
                fixture,
                '2026-06-30',
                '2026-07-01T00:00:00Z',
              )
            : null;
        const expense = await saveExpense(
          fixture,
          categoryId,
          '2026-06-04',
          '30.00',
          statement
            ? { statementImportId: statement.id, sourceRowId: 'row-1' }
            : {},
        );
        const spacePath = '/api/v1/users/me/spaces/' + spaceId;
        const expensePath = spacePath + '/expenses/' + expense.id;
        const reviewPath = spacePath + '/reporting/monthly-review';
        const readHabits = () =>
          http()
            .get(reviewPath + '/habits')
            .set(...authorization(fixture.identity))
            .expect(200);
        const readJune = () =>
          http()
            .get(reviewPath + '/2026-06')
            .set(...authorization(fixture.identity))
            .expect(200);
        const mark = (exceptional: boolean, expectedRevision: string) =>
          http()
            .patch(expensePath)
            .set(...authorization(fixture.identity))
            .send({ exceptional, expectedRevision });
        await readHabits().expect(({ body }) => {
          expect(body).toMatchObject({
            suggestions: [{ categoryId, firstIdentifiedMonth: '2026-06' }],
          });
        });
        await http()
          .patch(expensePath)
          .set(...authorization(outsider.identity))
          .send({ exceptional: true, expectedRevision: '1' })
          .expect(404);
        await http()
          .patch(expensePath)
          .set(...authorization(fixture.identity))
          .send({ exceptional: 'true', expectedRevision: '1' })
          .expect(400);
        await mark(true, '1')
          .expect(200)
          .expect(({ body }) => {
            expect(body).toMatchObject({
              exceptional: true,
              amount: '30.00',
              revision: '2',
            });
          });
        await mark(true, '2')
          .expect(200)
          .expect(({ body }) => {
            expect(body).toMatchObject({ exceptional: true, revision: '2' });
          });
        await mark(false, '1').expect(409);
        await readHabits().expect(({ body }) => {
          expect(body).toMatchObject({ suggestions: [] });
        });
        await readJune().expect(({ body }) => {
          expect(body).toMatchObject({
            report: {
              actual: '120.00',
              variance: '20.00',
              categories: [
                {
                  categoryId,
                  actual: '120.00',
                  patternActual: '90.00',
                  exceptionalActual: '30.00',
                },
              ],
              findings: [{ kind: 'overrun', categoryIds: [categoryId] }],
            },
          });
        });
        await http()
          .get(reviewPath + '/2026-06/categories/' + categoryId)
          .set(...authorization(fixture.identity))
          .expect(200)
          .expect(({ body }) => {
            const { expenses } = body as { expenses: unknown[] };
            expect(expenses).toContainEqual(
              expect.objectContaining({
                id: expense.id,
                amount: '30.00',
                exceptional: true,
              }),
            );
          });
        await mark(false, '2')
          .expect(200)
          .expect(({ body }) => {
            expect(body).toMatchObject({ exceptional: false, revision: '3' });
          });
        await readHabits().expect(({ body }) => {
          expect(body).toMatchObject({
            suggestions: [{ categoryId, firstIdentifiedMonth: '2026-06' }],
          });
        });
      },
    );

    it('shares one spending habit under concurrent acceptance and suppresses a dismissed suggestion for one Complete Month', async () => {
      const fixture = await createFixture('habit-lifecycle');
      const other = await createFixture('habit-other-member');
      const { spaceId, userId } = fixture;
      await database
        .getRepository(SpaceEntity)
        .update(spaceId, { kind: 'shared', personalOwnerUserId: null });
      await database.getRepository(SpaceMembershipEntity).save({
        spaceId,
        userId: other.userId,
        accessLevel: 'write',
      });
      const service = application.get(SpendingHabitsService);
      const category = await createCategory(fixture, 'Food', true, 'azure');
      const categoryId = category.id;
      await database.getRepository(BudgetScheduleVersionEntity).save({
        spaceId,
        categoryId,
        effectiveMonth: '2026-05',
        amount: '100.00',
        frequency: 'monthly',
        months: [],
      });
      const account = await database
        .getRepository(FinancialAccountEntity)
        .save({
          spaceId,
          startMonth: '2026-05',
          nickname: 'Card',
          provider: 'test-provider',
          statementType: 'credit_card',
        });
      const cover = (fromDate: string, toDate: string) =>
        database.getRepository(CoverageConfirmationEntity).save({
          spaceId,
          accountId: account.id,
          fromDate,
          toDate,
          reason: 'independently_checked',
        });
      for (const month of ['05', '06', '07', '08']) {
        await saveExpense(fixture, categoryId, `2026-${month}-04`, '150.00');
      }
      await cover('2026-05-01', '2026-06-30');
      const identified = await service.getHabitsInSpace(spaceId);
      expect(identified.suggestions).toMatchObject([
        {
          categoryId,
          firstIdentifiedMonth: '2026-06',
          reason: 'consecutive_overruns',
        },
      ]);
      await service.dismissInSpace(spaceId, userId, categoryId, '2026-06');
      expect((await service.getHabitsInSpace(spaceId)).suggestions).toEqual([]);

      now = new Date('2026-09-03T00:30:00.000+08:00');
      await cover('2026-08-01', '2026-08-31');
      expect((await service.getHabitsInSpace(spaceId)).suggestions).toEqual([]);
      await cover('2026-07-01', '2026-07-31');
      expect(
        (await service.getHabitsInSpace(spaceId)).suggestions,
      ).toMatchObject([{ categoryId, firstIdentifiedMonth: '2026-08' }]);

      const [first, second] = await Promise.all([
        service.acceptInSpace(spaceId, userId, categoryId, '2026-08'),
        service.acceptInSpace(spaceId, other.userId, categoryId, '2026-08'),
      ]);
      expect(first.id).toBe(second.id);
      expect(first.baseline).toEqual({
        month: '2026-08',
        actual: '150.00',
        patternActual: '150.00',
        allocated: '100.00',
      });
      expect((await service.getHabitsInSpace(spaceId)).ongoing).toHaveLength(1);
      expect((await service.getHabitsInSpace(other.spaceId)).ongoing).toEqual(
        [],
      );

      await service.discontinueInSpace(spaceId, other.userId, first.id);
      expect(await service.getHabitsInSpace(spaceId)).toMatchObject({
        ongoing: [],
        suggestions: [],
        history: [
          { id: first.id, outcome: 'discontinued', endedMonth: '2026-08' },
        ],
        dismissals: [{ categoryId, throughMonth: '2026-06' }],
      });

      const initiated = await service.initiateInSpace(
        spaceId,
        userId,
        categoryId,
        '2026-08',
      );
      expect(initiated).toMatchObject({
        origin: 'finding',
        sourceMonth: '2026-08',
      });
      expect(initiated.id).not.toBe(first.id);

      await saveExpense(fixture, categoryId, '2026-09-04', '90.00');
      await cover('2026-09-01', '2026-11-30');
      now = new Date('2026-12-03T00:30:00.000+08:00');
      for (const month of ['10', '11']) {
        await saveExpense(fixture, categoryId, `2026-${month}-04`, '150.00');
      }
      const [evaluated, repeated] = await Promise.all([
        service.getHabitsInSpace(spaceId),
        service.getHabitsInSpace(spaceId),
      ]);
      expect(repeated).toEqual(evaluated);
      expect(evaluated).toMatchObject({
        ongoing: [],
        suggestions: [{ categoryId, firstIdentifiedMonth: '2026-11' }],
        history: [
          {
            id: initiated.id,
            outcome: 'resolved',
            endedMonth: '2026-09',
            progress: {
              months: [
                {
                  month: '2026-09',
                  previousMonth: '2026-08',
                  changeFromBaseline: '-60.00',
                },
              ],
            },
          },
          { id: first.id, outcome: 'discontinued' },
        ],
      });
      const recurrence = await service.acceptInSpace(
        spaceId,
        other.userId,
        categoryId,
        '2026-11',
      );
      expect(recurrence.id).not.toBe(initiated.id);
      await cover('2026-12-01', '2026-12-31');
      now = new Date('2027-01-03T00:30:00.000+08:00');
      await database
        .getRepository(SpaceEntity)
        .update(spaceId, { status: 'archived' });
      expect(await service.getHabitsInSpace(spaceId)).toMatchObject({
        ongoing: [{ id: recurrence.id, outcome: null }],
      });
    });

    async function createFixture(label: string) {
      const identity = createIdentity(label);
      const userId = await provision(identity);
      const spaceResponse = await http()
        .get('/api/v1/users/me/spaces')
        .set(...authorization(identity));
      expect(spaceResponse.status).toBe(200);
      const spaceId = (
        spaceResponse.body as { id: string; kind: string }[]
      ).find((space) => space.kind === 'personal')?.id;
      if (!spaceId) throw new Error('Expected a Personal Space');
      createdSpaceIds.push(spaceId);
      return { identity, userId, spaceId };
    }

    async function createCategory(
      fixture: Awaited<ReturnType<typeof createFixture>>,
      name: string,
      isActive: boolean,
      color: string,
    ): Promise<CategoryEntity> {
      return database.getRepository(CategoryEntity).save({
        spaceId: fixture.spaceId,
        name,
        description: null,
        iconKey: 'shapes',
        color,
        isActive,
        revision: '1',
      });
    }

    async function createBudget(
      categoryId: string,
      period: 'monthly' | 'yearly',
      amount: string,
    ): Promise<void> {
      await database.getRepository(BudgetEntity).save({
        categoryId,
        period,
        amount,
      });
    }

    async function saveExpense(
      fixture: Awaited<ReturnType<typeof createFixture>>,
      categoryId: string,
      expenseDate: string,
      amount: string,
      options: {
        deletedAt?: Date;
        statementImportId?: string;
        sourceRowId?: string;
      } = {},
    ): Promise<ExpenseEntity> {
      return database.getRepository(ExpenseEntity).save({
        spaceId: fixture.spaceId,
        addedByUserId: fixture.userId,
        categoryId,
        statementImportId: options.statementImportId ?? null,
        sourceRowId: options.sourceRowId ?? null,
        expenseDate,
        description: 'Home report fixture',
        amount,
        importFingerprint: null,
        referenceHash: null,
        revision: options.deletedAt ? '2' : '1',
        deletedAt: options.deletedAt ?? null,
        deletedByUserId: options.deletedAt ? fixture.userId : null,
        deletedFromRevision: options.deletedAt ? '1' : null,
      });
    }

    async function saveStatementImport(
      fixture: Awaited<ReturnType<typeof createFixture>>,
      statementDate: string,
      importedAt: string,
    ): Promise<StatementImportEntity> {
      return database.getRepository(StatementImportEntity).save({
        spaceId: fixture.spaceId,
        importedByUserId: fixture.userId,
        fileName: `report-${randomUUID()}.pdf`,
        fileHash: randomUUID().replaceAll('-', '').padEnd(64, '0'),
        statementDate,
        provider: 'test-provider',
        accountFormat: null,
        statementType: 'credit_card',
        historyFromDate: null,
        historyToDate: null,
        totalDebit: '0.00',
        importedAt: new Date(importedAt),
      });
    }

    function http() {
      return request(application.getHttpServer() as Server);
    }

    function createIdentity(label: string): TestIdentity {
      const suffix = randomUUID().replaceAll('-', '');
      const identity = {
        token: `${label}-${suffix}`,
        clerkUserId: `http-${label}-${suffix}`,
        email: `${label}-${suffix}@example.test`,
        name: `HTTP ${label}`,
      };
      verifier.setIdentity(identity);
      profiles.setIdentity(identity);
      return identity;
    }

    async function provision(identity: TestIdentity): Promise<string> {
      const response = await http()
        .put('/api/v1/users/me')
        .set(...authorization(identity));
      expect([200, 201]).toContain(response.status);
      const userId = readId(response.body);
      createdUserIds.push(userId);
      return userId;
    }
  },
);

interface TestIdentity {
  readonly token: string;
  readonly clerkUserId: string;
  readonly email: string;
  readonly name: string;
}

class HttpTokenVerifier implements ClerkTokenVerifier {
  private readonly sessions = new Map<string, ClerkSession>();

  setIdentity(identity: TestIdentity): void {
    this.sessions.set(identity.token, {
      userId: identity.clerkUserId,
      sessionId: `${identity.token}-session`,
      claims: { sub: identity.clerkUserId },
    });
  }

  verify(token: string): Promise<ClerkSession> {
    const session = this.sessions.get(token);
    return session
      ? Promise.resolve(session)
      : Promise.reject(new Error('Invalid test token'));
  }

  clear(): void {
    this.sessions.clear();
  }
}

class HttpProfileService implements ClerkProfileService {
  private readonly profiles = new Map<string, ClerkUserProfile>();

  setIdentity(identity: TestIdentity): void {
    this.profiles.set(identity.clerkUserId, {
      fullName: identity.name,
      primaryVerifiedEmail: identity.email,
      verifiedEmails: [identity.email],
    });
  }

  getUserProfile(clerkUserId: string): Promise<ClerkUserProfile | null> {
    return Promise.resolve(this.profiles.get(clerkUserId) ?? null);
  }

  clear(): void {
    this.profiles.clear();
  }
}

function authorization(identity: TestIdentity): [string, string] {
  return ['Authorization', `Bearer ${identity.token}`];
}

function readId(value: unknown): string {
  if (
    value === null ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    typeof (value as { id?: unknown }).id !== 'string'
  ) {
    throw new Error('Expected a response with a string id');
  }
  return (value as { id: string }).id;
}

function testConfig(url: string | undefined): AppConfig {
  return {
    environment: 'test',
    port: 3000,
    databaseUrl: url,
    clerkJwtKey: undefined,
    clerkSecretKey: undefined,
  };
}
