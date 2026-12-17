import { randomUUID } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import type { Server } from 'node:http';
import request from 'supertest';
import { DataSource, In, type QueryRunner } from 'typeorm';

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
import { createAppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import type { AppConfig } from '../src/config/app-config';
import { BudgetEntity } from '../src/database/entities/budget.entity';
import { CategoryEntity } from '../src/database/entities/category.entity';
import { ExpenseActivityEntity } from '../src/database/entities/expense-activity.entity';
import { ExpenseEntity } from '../src/database/entities/expense.entity';
import { SpaceEntity } from '../src/database/entities/space.entity';
import { SpaceMembershipEntity } from '../src/database/entities/space-membership.entity';
import { SpaceNotificationEntity } from '../src/database/entities/space-notification.entity';
import { StatementImportEntity } from '../src/database/entities/statement-import.entity';
import { UserEntity } from '../src/database/entities/user.entity';

const databaseUrl = process.env.TEST_SPACES_DATABASE_URL;
const describeDatabase = databaseUrl ? describe : describe.skip;

describeDatabase(
  'Manual Expenses over authenticated HTTP with PostgreSQL',
  () => {
    let application: INestApplication;
    let database: DataSource;
    let verifier: HttpTokenVerifier;
    let profileService: HttpProfileService;
    const createdUserIds: string[] = [];
    const createdSpaceIds: string[] = [];

    beforeAll(async () => {
      verifier = new HttpTokenVerifier();
      profileService = new HttpProfileService();
      application = await NestFactory.create(
        createAppModule(testConfig(databaseUrl), {
          authentication: {
            tokenVerifier: {
              provide: CLERK_TOKEN_VERIFIER,
              useValue: verifier,
            },
            profileService: {
              provide: CLERK_PROFILE_SERVICE,
              useValue: profileService,
            },
          },
        }),
        { bodyParser: false },
      );
      configureApp(application);
      await application.init();
      database = application.get(DataSource);
      await database.runMigrations();
    });

    afterEach(async () => {
      if (!database?.isInitialized || createdSpaceIds.length === 0) {
        verifier.clear();
        profileService.clear();
        createdUserIds.splice(0);
        createdSpaceIds.splice(0);
        return;
      }

      // Archived Spaces reject financial-table writes. Restore the isolated
      // fixture status so ordinary child-row cleanup remains valid.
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
      await database.getRepository(SpaceNotificationEntity).delete({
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
      profileService.clear();
    });

    afterAll(async () => {
      if (application) await application.close();
    });

    it('creates a manual Expense with server Added By and reloads it', async () => {
      const identity = createIdentity('manual-expense');
      const userId = await provision(identity);
      const spaceId = await personalSpaceId(identity);
      const categoryId = (
        await createCategory(identity, spaceId, 'Market stall')
      ).id;
      const inactive = await createCategory(identity, spaceId, 'Retired');
      const inactiveCategory = await getCategory(
        identity,
        spaceId,
        inactive.id,
      );
      const deactivated = await http()
        .patch(`/api/v1/users/me/spaces/${spaceId}/categories/${inactive.id}`)
        .set(...authorization(identity))
        .send({ isActive: false, updatedAt: inactiveCategory.updatedAt });
      expect(deactivated.status).toBe(200);

      const outsider = createIdentity('manual-expense-outsider');
      await provision(outsider);
      const outsiderSpaceId = await personalSpaceId(outsider);
      const outsiderCategoryId = (
        await createCategory(outsider, outsiderSpaceId, 'Private')
      ).id;

      const rejectedActor = await createExpense(identity, spaceId, {
        expenseDate: '2026-03-15',
        description: 'Coffee',
        amount: '4.50',
        categoryId,
        addedByUserId: outsider.clerkUserId,
      });
      expect(rejectedActor.status).toBe(400);

      const future = await createExpense(identity, spaceId, {
        expenseDate: '2099-01-01',
        description: 'Coffee',
        amount: '4.50',
        categoryId,
      });
      expect(future.status).toBe(400);
      expect(errorBody(future).error.details).toEqual([
        expect.objectContaining({ field: '/expenseDate', code: 'future_date' }),
      ]);

      const blank = await createExpense(identity, spaceId, {
        expenseDate: '2026-03-15',
        description: '   ',
        amount: '4.50',
        categoryId,
      });
      expect(blank.status).toBe(201);
      expect(blank.body).toMatchObject({ description: '' });
      const blankReloaded = await http()
        .get(
          `/api/v1/users/me/spaces/${spaceId}/expenses/${readId(blank.body)}`,
        )
        .set(...authorization(identity));
      expect(blankReloaded.status).toBe(200);
      expect(blankReloaded.body).toMatchObject({ description: '' });

      const zero = await createExpense(identity, spaceId, {
        expenseDate: '2026-03-15',
        description: 'Coffee',
        amount: '0.00',
        categoryId,
      });
      expect(zero.status).toBe(400);

      const inactiveExpense = await createExpense(identity, spaceId, {
        expenseDate: '2026-03-15',
        description: 'Coffee',
        amount: '4.50',
        categoryId: inactive.id,
      });
      expect(inactiveExpense.status).toBe(409);
      expect(errorBody(inactiveExpense).error.code).toBe('CATEGORY_INACTIVE');

      const otherSpace = await createExpense(identity, spaceId, {
        expenseDate: '2026-03-15',
        description: 'Coffee',
        amount: '4.50',
        categoryId: outsiderCategoryId,
      });
      expect(otherSpace.status).toBe(404);
      expect(errorBody(otherSpace).error.code).toBe('CATEGORY_NOT_FOUND');

      const created = await createExpense(identity, spaceId, {
        expenseDate: '2026-03-15',
        description: '  Market run  ',
        amount: '12.50',
        categoryId,
      });
      expect(created.status).toBe(201);
      expect(created.headers.location).toBe(
        `/api/v1/users/me/spaces/${spaceId}/expenses/${readId(created.body)}`,
      );
      const createdBody = expenseBody(created);
      expect(createdBody).toMatchObject({
        expenseDate: '2026-03-15',
        description: 'Market run',
        amount: '12.50',
        categoryId,
        source: 'manual',
        addedByUserId: userId,
      });

      const reloaded = await http()
        .get(`/api/v1/users/me/spaces/${spaceId}/expenses/${createdBody.id}`)
        .set(...authorization(identity));
      expect(reloaded.status).toBe(200);
      expect(expenseBody(reloaded)).toMatchObject({
        id: createdBody.id,
        description: 'Market run',
        amount: '12.50',
        addedByUserId: userId,
      });
      const stored = await database.getRepository(ExpenseEntity).findOneBy({
        id: createdBody.id,
      });
      expect(stored?.addedByUserId).toBe(userId);

      const nextActiveCategory = await createCategory(
        identity,
        spaceId,
        'Fuel',
      );
      const currentCategory = await getCategory(identity, spaceId, categoryId);
      const deactivatedCurrent = await http()
        .patch(`/api/v1/users/me/spaces/${spaceId}/categories/${categoryId}`)
        .set(...authorization(identity))
        .send({ isActive: false, updatedAt: currentCategory.updatedAt });
      expect(deactivatedCurrent.status).toBe(200);

      const unchangedInactiveCategory = await http()
        .patch(`/api/v1/users/me/spaces/${spaceId}/expenses/${createdBody.id}`)
        .set(...authorization(identity))
        .send({
          expectedRevision: '1',
          amount: '14.75',
          description: 'Market corrected',
          expenseDate: '2026-03-16',
          categoryId,
        });
      expect(unchangedInactiveCategory.status).toBe(200);
      expect(unchangedInactiveCategory.body).toMatchObject({
        amount: '14.75',
        description: 'Market corrected',
        expenseDate: '2026-03-16',
        categoryId,
        addedByUserId: userId,
        revision: '2',
      });

      const stale = await http()
        .patch(`/api/v1/users/me/spaces/${spaceId}/expenses/${createdBody.id}`)
        .set(...authorization(identity))
        .send({ expectedRevision: '1', description: 'Stale edit' });
      expect(stale.status).toBe(409);
      expect(errorBody(stale).error.code).toBe('STALE_EDIT');

      const reassigned = await http()
        .patch(`/api/v1/users/me/spaces/${spaceId}/expenses/${createdBody.id}`)
        .set(...authorization(identity))
        .send({
          expectedRevision: '2',
          categoryId: nextActiveCategory.id,
        });
      expect(reassigned.status).toBe(200);
      expect(reassigned.body).toMatchObject({
        categoryId: nextActiveCategory.id,
        addedByUserId: userId,
        revision: '3',
      });
    });

    it('commits a queued Expense before a concurrent Shared Space archive', async () => {
      const scenario = await createSharedSpaceScenario('write-first');
      const blocker = database.createQueryRunner();
      const pendingRequests: Promise<unknown>[] = [];
      await blocker.connect();
      await blocker.startTransaction();

      try {
        await lockSpaceForTest(blocker, scenario.spaceId);
        const write = createExpense(scenario.member, scenario.spaceId, {
          expenseDate: '2026-03-15',
          description: 'Shared meal',
          amount: '18.25',
          categoryId: scenario.categoryId,
        }).then((response) => response);
        pendingRequests.push(write);
        await waitForSpaceLockWaiters(1);

        const archive = http()
          .post(`/api/v1/users/me/spaces/${scenario.spaceId}/leave`)
          .set(...authorization(scenario.owner))
          .send({ confirm: true })
          .then((response) => response);
        pendingRequests.push(archive);
        await waitForSpaceLockWaiters(2);
        await blocker.commitTransaction();

        const [written, archived] = await Promise.all([write, archive]);
        expect(written.status).toBe(201);
        expect(archived.status).toBe(204);
        expect(
          await database.getRepository(SpaceEntity).findOneBy({
            id: scenario.spaceId,
          }),
        ).toMatchObject({ status: 'archived' });

        const history = await http()
          .get(`/api/v1/users/me/spaces/${scenario.spaceId}/expenses`)
          .set(...authorization(scenario.member));
        expect(history.status).toBe(200);
        const historyBody = history.body as { expenses: unknown[] };
        expect(historyBody.expenses).toHaveLength(1);
      } finally {
        if (blocker.isTransactionActive) await blocker.rollbackTransaction();
        await blocker.release();
        await Promise.allSettled(pendingRequests);
      }
    });

    it('rejects a queued Expense when a concurrent Shared Space archive wins', async () => {
      const scenario = await createSharedSpaceScenario('archive-first');
      const blocker = database.createQueryRunner();
      const pendingRequests: Promise<unknown>[] = [];
      await blocker.connect();
      await blocker.startTransaction();

      try {
        await lockSpaceForTest(blocker, scenario.spaceId);
        const archive = http()
          .post(`/api/v1/users/me/spaces/${scenario.spaceId}/leave`)
          .set(...authorization(scenario.owner))
          .send({ confirm: true })
          .then((response) => response);
        pendingRequests.push(archive);
        await waitForSpaceLockWaiters(1);

        const write = createExpense(scenario.member, scenario.spaceId, {
          expenseDate: '2026-03-15',
          description: 'Shared meal',
          amount: '18.25',
          categoryId: scenario.categoryId,
        }).then((response) => response);
        pendingRequests.push(write);
        await waitForSpaceLockWaiters(2);
        await blocker.commitTransaction();

        const [archived, rejected] = await Promise.all([archive, write]);
        expect(archived.status).toBe(204);
        expect(rejected.status).toBe(403);
        expect(errorBody(rejected).error.code).toBe('SPACE_NOT_WRITABLE');
        expect(
          await database.getRepository(ExpenseEntity).countBy({
            spaceId: scenario.spaceId,
          }),
        ).toBe(0);

        const spaces = await http()
          .get('/api/v1/users/me/spaces')
          .set(...authorization(scenario.member));
        expect(spaces.status).toBe(200);
        expect(spaces.body).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              id: scenario.spaceId,
              kind: 'shared',
              status: 'archived',
              accessLevel: 'read',
            }),
          ]),
        );
      } finally {
        if (blocker.isTransactionActive) await blocker.rollbackTransaction();
        await blocker.release();
        await Promise.allSettled(pendingRequests);
      }
    });

    it('replays a deletion with its original actor and revision without adding Activity twice', async () => {
      const identity = createIdentity('expense-delete-replay');
      await provision(identity);
      const spaceId = await personalSpaceId(identity);
      const categoryId = (await createCategory(identity, spaceId, 'Food')).id;
      const expense = await saveExpense(
        identity,
        spaceId,
        categoryId,
        '2026-03-15',
        'Coffee',
        '4.50',
      );
      const path = `/api/v1/users/me/spaces/${spaceId}/expenses/${expense.id}`;

      const deleted = await http()
        .delete(path)
        .set(...authorization(identity))
        .set('If-Match', `"${expense.revision}"`);
      expect(deleted.status).toBe(200);
      const deletedExpense = expenseBody(deleted);
      expect(deletedExpense).toMatchObject({
        id: expense.id,
        revision: '2',
      });
      expect(typeof deletedExpense.deletedAt).toBe('string');

      const replay = await http()
        .delete(path)
        .set(...authorization(identity))
        .set('If-Match', `"${expense.revision}"`);
      expect(replay.status).toBe(200);
      const replayExpense = expenseBody(replay);
      expect(replayExpense).toEqual(deletedExpense);

      const activity = await database
        .getRepository(ExpenseActivityEntity)
        .findBy({
          spaceId,
          expenseId: expense.id,
        });
      expect(activity.filter((event) => event.type === 'created')).toHaveLength(
        1,
      );
      expect(activity.filter((event) => event.type === 'deleted')).toHaveLength(
        1,
      );

      const staleReplay = await http()
        .delete(path)
        .set(...authorization(identity))
        .set('If-Match', `"${replayExpense.revision}"`);
      expect(staleReplay.status).toBe(409);
      expect(errorBody(staleReplay).error.code).toBe('STALE_EDIT');
    });

    it('lets another active Shared member correct and delete an imported Expense without changing provenance', async () => {
      const fixture = await createSharedImportedExpense('shared-imported-edit');
      const firstCategory = (
        await createCategory(fixture.addedBy, fixture.spaceId, 'Imported Food')
      ).id;
      const newCategory = (
        await createCategory(
          fixture.editor,
          fixture.spaceId,
          'Imported Transit',
        )
      ).id;
      const imported = await saveImportedExpense(
        fixture,
        firstCategory,
        'row-001',
      );
      const path = `/api/v1/users/me/spaces/${fixture.spaceId}/expenses/${imported.id}`;

      const before = await http()
        .get(path)
        .set(...authorization(fixture.editor));
      expect(before.status).toBe(200);
      expect(expenseBody(before)).toMatchObject({
        source: 'imported',
        statementImportId: fixture.statementImportId,
        sourceRowId: 'row-001',
        addedByUserId: fixture.addedByUserId,
        categoryId: firstCategory,
      });

      const edited = await http()
        .patch(path)
        .set(...authorization(fixture.editor))
        .send({
          expectedRevision: '1',
          expenseDate: '2026-04-04',
          description: 'Corrected imported ride',
          amount: '21.25',
          categoryId: newCategory,
        });
      expect(edited.status).toBe(200);
      expect(expenseBody(edited)).toMatchObject({
        id: imported.id,
        source: 'imported',
        statementImportId: fixture.statementImportId,
        sourceRowId: 'row-001',
        addedByUserId: fixture.addedByUserId,
        categoryId: newCategory,
        expenseDate: '2026-04-04',
        description: 'Corrected imported ride',
        amount: '21.25',
        revision: '2',
      });
      const storedAfterEdit = await database
        .getRepository(ExpenseEntity)
        .findOneBy({ id: imported.id });
      expect(storedAfterEdit).toMatchObject({
        spaceId: fixture.spaceId,
        addedByUserId: fixture.addedByUserId,
        statementImportId: fixture.statementImportId,
        sourceRowId: 'row-001',
      });

      const activity = await http()
        .get(`${path}/activity`)
        .set(...authorization(fixture.addedBy));
      expect(activity.status).toBe(200);
      const activityEvents = activityBody(activity);
      expect(activityEvents).toHaveLength(2);
      expect(activityEvents[0]).toMatchObject({
        type: 'created',
        actorUserId: fixture.addedByUserId,
        after: { categoryId: firstCategory, amount: '10.00' },
      });
      expect(activityEvents[1]).toMatchObject({
        type: 'edited',
        actorUserId: fixture.editorUserId,
        before: { categoryId: firstCategory, amount: '10.00' },
        after: {
          categoryId: newCategory,
          amount: '21.25',
          description: 'Corrected imported ride',
        },
      });

      const deleted = await http()
        .delete(path)
        .set(...authorization(fixture.editor))
        .set('If-Match', '"2"');
      expect(deleted.status).toBe(200);
      const deletedExpense = expenseBody(deleted);
      expect(deletedExpense).toMatchObject({
        id: imported.id,
        source: 'imported',
        statementImportId: fixture.statementImportId,
        sourceRowId: 'row-001',
        addedByUserId: fixture.addedByUserId,
        categoryId: newCategory,
        revision: '3',
      });
      expect(typeof deletedExpense.deletedAt).toBe('string');

      const deletedDetail = await http()
        .get(path)
        .set(...authorization(fixture.editor));
      expect(deletedDetail.status).toBe(200);
      expect(expenseBody(deletedDetail)).toMatchObject({
        id: imported.id,
        source: 'imported',
        statementImportId: fixture.statementImportId,
        sourceRowId: 'row-001',
        addedByUserId: fixture.addedByUserId,
        deletedAt: deletedExpense.deletedAt,
      });

      const active = await listExpenses(fixture.editor, fixture.spaceId, {
        pageSize: '20',
      });
      expect(active.status).toBe(200);
      expect(pageBody(active)).toMatchObject({
        totalCount: '0',
        totalAmount: '0.00',
        expenses: [],
      });
      const deletedPage = await http()
        .get(`/api/v1/users/me/spaces/${fixture.spaceId}/expenses/deleted`)
        .set(...authorization(fixture.editor));
      expect(deletedPage.status).toBe(200);
      const deletedHistory = pageBody(deletedPage);
      expect(deletedHistory).toMatchObject({
        totalCount: '1',
        totalAmount: '21.25',
      });
      expect(deletedHistory.expenses[0]).toMatchObject({
        id: imported.id,
        sourceRowId: 'row-001',
        statementImportId: fixture.statementImportId,
      });
      expect(typeof deletedHistory.expenses[0]?.deletedAt).toBe('string');

      const replay = await http()
        .delete(path)
        .set(...authorization(fixture.editor))
        .set('If-Match', '"2"');
      expect(replay.status).toBe(200);
      expect(expenseBody(replay)).toEqual(deletedExpense);
      const stored = await database.getRepository(ExpenseEntity).findOneBy({
        id: imported.id,
      });
      expect(stored).toMatchObject({
        addedByUserId: fixture.addedByUserId,
        statementImportId: fixture.statementImportId,
        sourceRowId: 'row-001',
        deletedByUserId: fixture.editorUserId,
        deletedFromRevision: '2',
      });
    });

    it('rolls back Expense edits and deletion when Activity cannot be recorded', async () => {
      const fixture = await createSharedImportedExpense('shared-atomicity');
      const categoryId = (
        await createCategory(fixture.addedBy, fixture.spaceId, 'Atomicity')
      ).id;
      const imported = await saveImportedExpense(
        fixture,
        categoryId,
        'atomic-row-1',
      );
      const path = `/api/v1/users/me/spaces/${fixture.spaceId}/expenses/${imported.id}`;

      await database.query(`
        ALTER TABLE expense_activities
        ADD CONSTRAINT test_reject_expense_changes
        CHECK (activity_type = 'created')
      `);
      try {
        const edit = await http()
          .patch(path)
          .set(...authorization(fixture.editor))
          .send({ expectedRevision: '1', amount: '12.00' });
        expect(edit.status).toBe(400);

        const deletion = await http()
          .delete(path)
          .set(...authorization(fixture.editor))
          .set('If-Match', '"1"');
        expect(deletion.status).toBe(400);

        const expense = await database.getRepository(ExpenseEntity).findOneBy({
          id: imported.id,
        });
        expect(expense).toMatchObject({
          amount: '10.00',
          revision: '1',
          deletedAt: null,
          deletedByUserId: null,
          deletedFromRevision: null,
        });
        const events = await database
          .getRepository(ExpenseActivityEntity)
          .findBy({ expenseId: imported.id });
        expect(events.map((event) => event.type)).toEqual(['created']);
      } finally {
        await database.query(
          'ALTER TABLE expense_activities DROP CONSTRAINT test_reject_expense_changes',
        );
      }
    });

    async function seedPagingFixture() {
      const identity = createIdentity('expense-pages');
      const userId = await provision(identity);
      const spaceId = await personalSpaceId(identity);
      const categoryA = (await createCategory(identity, spaceId, 'Category A'))
        .id;
      const categoryB = (await createCategory(identity, spaceId, 'Category B'))
        .id;
      const other = createIdentity('expense-pages-other');
      await provision(other);
      const otherSpaceId = await personalSpaceId(other);
      await database.getRepository(SpaceMembershipEntity).save({
        spaceId: otherSpaceId,
        userId,
        accessLevel: 'read',
      });
      const save = (
        categoryId: string,
        date: string,
        description: string,
        amount: string,
      ) =>
        saveExpense(identity, spaceId, categoryId, date, description, amount);

      const march = await save(categoryA, '2026-03-15', 'Market', '10.00');
      const cafe = await save(categoryA, '2026-04-01', 'Cafe', '20.00');
      const cafeLate = await save(categoryA, '2026-04-01', 'cafe late', '5.25');
      const may = await save(categoryA, '2026-05-10', 'Market run', '100.00');
      // Outside the selected date range or category: must not affect results.
      await save(categoryA, '2026-03-14', 'Early', '1.00');
      await save(categoryA, '2026-05-11', 'Late', '7.00');
      await save(categoryB, '2026-04-01', 'Market', '50.00');

      const selection = {
        fromDate: '2026-03-15',
        toDate: '2026-05-10',
        categoryId: categoryA,
        sort: 'newest',
        pageSize: '1',
      };
      // Four Expenses match the selection, so pageSize 1 yields four pages.
      const matching = 4;
      const matchingTotal = '135.25';
      return {
        identity,
        spaceId,
        otherSpaceId,
        categoryA,
        categoryB,
        march,
        cafe,
        cafeLate,
        may,
        selection,
        matching,
        matchingTotal,
      };
    }

    const idsOf = (pages: ExpensePage[]) =>
      pages.flatMap((page) => page.expenses.map((expense) => expense.id));

    describe('Expense paging', () => {
      it('returns the same totals on every page, newest first', async () => {
        const f = await seedPagingFixture();
        const pages = await collectPages(
          f.identity,
          f.spaceId,
          f.selection,
          f.matching,
        );
        expect(pages).toHaveLength(f.matching);
        expect(pages.map((page) => page.totalCount)).toEqual(
          Array(f.matching).fill(String(f.matching)),
        );
        expect(pages.map((page) => page.totalAmount)).toEqual(
          Array(f.matching).fill(f.matchingTotal),
        );
        expect(idsOf(pages)).toEqual([
          f.may.id,
          f.cafeLate.id,
          f.cafe.id,
          f.march.id,
        ]);
      });

      it.each([
        ['oldest', ['march', 'cafe', 'cafeLate', 'may']],
        ['highest', ['may', 'cafe', 'march', 'cafeLate']],
        ['lowest', ['cafeLate', 'march', 'cafe', 'may']],
      ] as const)('orders by %s with stable totals', async (sort, order) => {
        const f = await seedPagingFixture();
        const pages = await collectPages(
          f.identity,
          f.spaceId,
          { ...f.selection, sort },
          f.matching,
        );
        expect(idsOf(pages)).toEqual(order.map((name) => f[name].id));
        expect(
          pages.every((page) => page.totalAmount === f.matchingTotal),
        ).toBe(true);
      });

      it('accepts a cursor with a different page size and filters by description', async () => {
        const f = await seedPagingFixture();
        const first = await collectPages(
          f.identity,
          f.spaceId,
          f.selection,
          f.matching,
        );
        const wider = await listExpenses(f.identity, f.spaceId, {
          ...f.selection,
          pageSize: '2',
          cursor: first[0]?.nextCursor ?? '',
        });
        expect(wider.status).toBe(200);
        expect(pageBody(wider)).toMatchObject({
          totalCount: String(f.matching),
          totalAmount: f.matchingTotal,
        });

        const searched = await listExpenses(f.identity, f.spaceId, {
          ...f.selection,
          description: 'market',
          pageSize: '20',
        });
        expect(searched.status).toBe(200);
        expect(pageBody(searched)).toMatchObject({
          totalCount: '2',
          totalAmount: '110.00',
        });
        expect(idsOf([pageBody(searched)])).toEqual([f.may.id, f.march.id]);
      });

      it('rejects a cursor reused with a different category, sort or space', async () => {
        const f = await seedPagingFixture();
        const [firstPage] = await collectPages(
          f.identity,
          f.spaceId,
          f.selection,
          f.matching,
        );
        const cursor = firstPage?.nextCursor;
        expect(cursor).toEqual(expect.any(String));

        const changedCategory = await listExpenses(f.identity, f.spaceId, {
          ...f.selection,
          categoryId: f.categoryB,
          cursor: cursor ?? '',
        });
        expect(changedCategory.status).toBe(400);
        expect(errorBody(changedCategory).error.details).toEqual([
          {
            field: '/cursor',
            code: 'incompatible',
            message: 'Cursor does not match the requested expense filters',
          },
        ]);
        const changedSort = await listExpenses(f.identity, f.spaceId, {
          ...f.selection,
          sort: 'oldest',
          cursor: cursor ?? '',
        });
        expect(changedSort.status).toBe(400);
        const changedSpace = await listExpenses(f.identity, f.otherSpaceId, {
          ...f.selection,
          cursor: cursor ?? '',
        });
        expect(changedSpace.status).toBe(400);
      });

      it.each([
        ['highest', ['equal', 'cafe']],
        ['lowest', ['cafe', 'equal']],
      ] as const)(
        'breaks equal-amount ties deterministically when sorting by %s',
        async (sort, order) => {
          const f = await seedPagingFixture();
          const equal = await saveExpense(
            f.identity,
            f.spaceId,
            f.categoryA,
            '2026-01-01',
            'Same amount',
            '20.00',
          );
          const byName = { equal, cafe: f.cafe };
          // Category A holds the four selected Expenses, Early, Late and the tie.
          const pages = await collectPages(
            f.identity,
            f.spaceId,
            { categoryId: f.categoryA, sort, pageSize: '1' },
            7,
          );
          const tied = pages
            .flatMap((page) => page.expenses)
            .filter((expense) => expense.amount === '20.00')
            .map((expense) => expense.id);
          expect(tied).toEqual(order.map((name) => byName[name].id));
        },
      );
    });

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
      profileService.setIdentity(identity);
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

    async function personalSpaceId(identity: TestIdentity): Promise<string> {
      const response = await http()
        .get('/api/v1/users/me/spaces')
        .set(...authorization(identity));
      expect(response.status).toBe(200);
      const personal = (response.body as SpaceView[]).find(
        (space) => space.kind === 'personal',
      );
      if (!personal) throw new Error('Expected a Personal Space');
      createdSpaceIds.push(personal.id);
      return personal.id;
    }

    async function createCategory(
      identity: TestIdentity,
      spaceId: string,
      name: string,
    ): Promise<CategoryResponse> {
      const rules = await http()
        .get(`/api/v1/users/me/spaces/${spaceId}/category-rules`)
        .set(...authorization(identity));
      expect(rules.status).toBe(200);
      const ruleCollection = rules.body as { revision: string };
      const response = await http()
        .post(`/api/v1/users/me/spaces/${spaceId}/categories`)
        .set(...authorization(identity))
        .send({
          name,
          iconKey: 'shapes',
          colorKey: 'teal',
          isActive: true,
          budget: {
            amount: '100.00',
            currency: 'PHP',
            frequency: 'monthly',
            effectiveMonth: '2025-01',
            months: [],
          },
          rules: [],
          expectedRevision: null,
          expectedRulesRevision: ruleCollection.revision,
        });
      expect(response.status).toBe(201);
      const created = response.body as { category: CategoryResponse };
      return created.category;
    }

    async function getCategory(
      identity: TestIdentity,
      spaceId: string,
      categoryId: string,
    ): Promise<CategoryResponse> {
      const response = await http()
        .get(`/api/v1/users/me/spaces/${spaceId}/categories/${categoryId}`)
        .set(...authorization(identity));
      expect(response.status).toBe(200);
      return response.body as CategoryResponse;
    }

    function createExpense(
      identity: TestIdentity,
      spaceId: string,
      body: Record<string, string>,
    ) {
      return http()
        .post(`/api/v1/users/me/spaces/${spaceId}/expenses`)
        .set(...authorization(identity))
        .send(body);
    }

    async function saveExpense(
      identity: TestIdentity,
      spaceId: string,
      categoryId: string,
      expenseDate: string,
      description: string,
      amount: string,
    ): Promise<ExpenseResponse> {
      const response = await createExpense(identity, spaceId, {
        expenseDate,
        description,
        amount,
        categoryId,
      });
      expect(response.status).toBe(201);
      return expenseBody(response);
    }

    async function createSharedImportedExpense(label: string) {
      const addedBy = createIdentity(`${label}-added-by`);
      const addedByUserId = await provision(addedBy);
      await personalSpaceId(addedBy);
      const editor = createIdentity(`${label}-editor`);
      const editorUserId = await provision(editor);
      await personalSpaceId(editor);
      const shared = await database.getRepository(SpaceEntity).save({
        kind: 'shared',
        status: 'active',
        categoryRulesRevision: '0',
        personalOwnerUserId: null,
      });
      createdSpaceIds.push(shared.id);
      await database.getRepository(SpaceMembershipEntity).save([
        { spaceId: shared.id, userId: addedByUserId, accessLevel: 'write' },
        { spaceId: shared.id, userId: editorUserId, accessLevel: 'write' },
      ]);
      const statementImport = await database
        .getRepository(StatementImportEntity)
        .save({
          spaceId: shared.id,
          importedByUserId: addedByUserId,
          fileName: 'statement.csv',
          fileHash: randomUUID().replaceAll('-', '').padEnd(64, '0'),
          statementDate: '2026-04-30',
          provider: 'Test Bank',
          accountFormat: 'Visa',
          statementType: 'credit_card',
          historyFromDate: null,
          historyToDate: null,
          totalDebit: '10.00',
        });
      return {
        addedBy,
        addedByUserId,
        editor,
        editorUserId,
        spaceId: shared.id,
        statementImportId: statementImport.id,
      };
    }

    async function createSharedSpaceScenario(label: string) {
      const owner = createIdentity(`${label}-owner`);
      const member = createIdentity(`${label}-member`);
      const ownerUserId = await provision(owner);
      const memberUserId = await provision(member);
      await personalSpaceId(owner);
      await personalSpaceId(member);
      const shared = await database.getRepository(SpaceEntity).save({
        kind: 'shared',
        status: 'active',
        categoryRulesRevision: '0',
        personalOwnerUserId: null,
      });
      createdSpaceIds.push(shared.id);
      await database.getRepository(SpaceMembershipEntity).save([
        { spaceId: shared.id, userId: ownerUserId, accessLevel: 'write' },
        { spaceId: shared.id, userId: memberUserId, accessLevel: 'write' },
      ]);
      const category = await database.getRepository(CategoryEntity).save({
        spaceId: shared.id,
        name: `Shared ${label}`,
        isActive: true,
      });
      return {
        owner,
        member,
        spaceId: shared.id,
        categoryId: category.id,
      };
    }

    async function lockSpaceForTest(
      queryRunner: QueryRunner,
      spaceId: string,
    ): Promise<void> {
      await queryRunner.manager
        .getRepository(SpaceEntity)
        .createQueryBuilder('space')
        .where('space.id = :spaceId', { spaceId })
        .setLock('pessimistic_write')
        .getOne();
    }

    async function waitForSpaceLockWaiters(expected: number): Promise<void> {
      for (let attempt = 0; attempt < 100; attempt += 1) {
        const rows = await database.query<{ count: number | string }[]>(`
          SELECT count(*)::int AS count
          FROM pg_stat_activity
          WHERE datname = current_database()
            AND pid <> pg_backend_pid()
            AND wait_event_type = 'Lock'
            AND state = 'active'
        `);
        if (Number(rows[0]?.count ?? 0) >= expected) return;
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      throw new Error(`Timed out waiting for ${expected} Space lock waiter(s)`);
    }

    async function saveImportedExpense(
      fixture: Awaited<ReturnType<typeof createSharedImportedExpense>>,
      categoryId: string,
      sourceRowId: string,
    ): Promise<ExpenseEntity> {
      const importFingerprint = randomUUID()
        .replaceAll('-', '')
        .padEnd(64, '0');
      const expense = await database.getRepository(ExpenseEntity).save({
        spaceId: fixture.spaceId,
        addedByUserId: fixture.addedByUserId,
        categoryId,
        statementImportId: fixture.statementImportId,
        sourceRowId,
        expenseDate: '2026-04-01',
        description: 'Original imported ride',
        amount: '10.00',
        importFingerprint,
        referenceHash: null,
        revision: '1',
        deletedAt: null,
        deletedByUserId: null,
        deletedFromRevision: null,
      });
      await database.getRepository(ExpenseActivityEntity).save({
        expenseId: expense.id,
        spaceId: fixture.spaceId,
        actorUserId: fixture.addedByUserId,
        type: 'created',
        occurredAt: new Date(),
        beforeState: null,
        afterState: {
          categoryId,
          expenseDate: expense.expenseDate,
          description: expense.description,
          amount: expense.amount,
        },
      });
      return expense;
    }

    function listExpenses(
      identity: TestIdentity,
      spaceId: string,
      query: Record<string, string>,
    ) {
      return http()
        .get(`/api/v1/users/me/spaces/${spaceId}/expenses`)
        .query(query)
        .set(...authorization(identity));
    }

    async function collectPages(
      identity: TestIdentity,
      spaceId: string,
      query: Record<string, string>,
      expectedPages: number,
    ): Promise<ExpensePage[]> {
      const pages: ExpensePage[] = [];
      let cursor: string | null = null;
      do {
        const response = await listExpenses(identity, spaceId, {
          ...query,
          ...(cursor === null ? {} : { cursor }),
        });
        expect(response.status).toBe(200);
        const page = pageBody(response);
        pages.push(page);
        cursor = page.nextCursor;
        if (pages.length > expectedPages) {
          throw new Error(
            `Expected at most ${expectedPages} expense pages but got more`,
          );
        }
      } while (cursor !== null);
      return pages;
    }
  },
);

interface TestIdentity {
  readonly token: string;
  readonly clerkUserId: string;
  readonly email: string;
  readonly name: string;
}

interface SpaceView {
  readonly id: string;
  readonly kind: 'personal' | 'shared';
}

interface CategoryResponse {
  readonly id: string;
  readonly updatedAt: string;
}

interface ExpenseResponse {
  readonly id: string;
  readonly addedByUserId?: string;
  readonly spaceId?: string;
  readonly source?: 'manual' | 'imported';
  readonly statementImportId?: string | null;
  readonly sourceRowId?: string | null;
  readonly revision?: string;
  readonly deletedAt?: string;
  readonly categoryId?: string;
  readonly expenseDate?: string;
  readonly description?: string;
  readonly amount?: string;
}

interface ExpenseActivitySnapshot {
  readonly categoryId: string;
  readonly expenseDate: string;
  readonly description: string;
  readonly amount: string;
}

interface ExpenseActivityResponse {
  readonly type: 'created' | 'edited' | 'deleted';
  readonly actorUserId: string;
  readonly before?: ExpenseActivitySnapshot;
  readonly after?: ExpenseActivitySnapshot;
}

interface ExpensePage {
  readonly expenses: readonly (ExpenseResponse & {
    readonly deletedAt?: string;
  })[];
  readonly nextCursor: string | null;
  readonly totalCount: string;
  readonly totalAmount: string;
}

interface ErrorEnvelope {
  readonly error: {
    readonly code: string;
    readonly details: readonly {
      field: string;
      code: string;
      message: string;
    }[];
  };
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

function expenseBody(response: { readonly body: unknown }): ExpenseResponse {
  return response.body as ExpenseResponse;
}

function pageBody(response: { readonly body: unknown }): ExpensePage {
  return response.body as ExpensePage;
}

function activityBody(response: {
  readonly body: unknown;
}): readonly ExpenseActivityResponse[] {
  if (!Array.isArray(response.body)) {
    throw new Error('Expected an Activity response array');
  }
  return response.body as ExpenseActivityResponse[];
}

function errorBody(response: { readonly body: unknown }): ErrorEnvelope {
  return response.body as ErrorEnvelope;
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
