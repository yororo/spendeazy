import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createCategoriesApiClient, createBudgetApiClient,
  readSpaceCategories,
  type CategoryConfigurationSave,
} from './categories-api-client.ts';
import { requestFailure } from './request-failure.ts';

const category = {
  id: '8',
  name: 'Coffee',
  description: null,
  iconKey: 'coffee',
  colorKey: 'cocoa',
  isActive: true,
  revision: '4',
  createdAt: '2026-10-26T00:00:00.000Z',
  updatedAt: '2026-10-26T00:00:00.000Z',
};
const configuration = {
  category,
  budget: { amount: '500.00', currency: 'PHP', frequency: 'monthly', months: [], effectiveMonth: '2026-01' },
  rules: [{ id: '31', categoryId: '8', pattern: 'Cafe Luna', matchType: 'contains' }],
  rulesRevision: '12',
};
const options = {
  baseUrl: 'https://example.invalid',
  getAccessToken: async () => 'token',
};

test('Category configuration reads decode identity, complete rules and the two revisions', async (t) => {
  const client = createCategoriesApiClient(options);
  t.mock.method(globalThis, 'fetch', async () => Response.json(configuration));
  const result = await client.getCategoryConfiguration('4', '8');
  assert.equal(result.category.colorKey, 'cocoa');
  assert.equal(result.category.revision, '4');
  assert.equal(result.rulesRevision, '12');
  assert.deepEqual(result.rules[0], {
    id: '31', categoryId: '8', pattern: 'Cafe Luna', matchType: 'contains',
  });
  assert.deepEqual(result.budget, {
    amount: '500.00', currency: 'PHP', recurrence: 'monthly', schedule: { frequency: 'monthly', months: [], effectiveMonth: '2026-01' },
  });
});

test('Category configuration creation sends the complete atomic draft and accepts zero Rule revision', async (t) => {
  const client = createCategoriesApiClient(options);
  const draft: CategoryConfigurationSave = {
    name: 'Cafe visits',
    iconKey: 'coffee',
    colorKey: 'cocoa',
    isActive: true,
    budget: { amount: '500.00', currency: 'PHP', recurrence: 'monthly', schedule: { frequency: 'monthly', months: [], effectiveMonth: '2026-01' } },
    rules: [{ pattern: 'Cafe Luna', matchType: 'contains' }],
    expectedRevision: null,
    expectedRulesRevision: '0',
  };
  let request: RequestInit | undefined;
  t.mock.method(globalThis, 'fetch', async (_input: string | URL | Request, init?: RequestInit) => {
    request = init;
    return Response.json(configuration);
  });
  const result = await client.createCategoryConfiguration('4', draft);
  assert.equal(result.category.id, '8');
  assert.equal(request?.method, 'POST');
  assert.deepEqual(JSON.parse(String(request?.body)), { ...draft, budget: configuration.budget });
});

test('Space Category Rule snapshots decode their shared revision and complete rule set', async (t) => {
  const client = createCategoriesApiClient(options);
  const rules = {
    revision: '13',
    rules: [{ id: '31', categoryId: '5', pattern: 'Cafe Luna', matchType: 'contains' }],
  };
  let requestedUrl = '';
  t.mock.method(globalThis, 'fetch', async (url: string | URL | Request) => {
    requestedUrl = String(url);
    return Response.json(rules);
  });

  const result = await client.getCategoryRules('4');
  assert.equal(requestedUrl, 'https://example.invalid/api/v1/users/me/spaces/4/category-rules');
  assert.deepEqual(result, {
    revision: '13',
    rules: [{ id: '31', categoryId: '5', pattern: 'Cafe Luna', matchType: 'contains' }],
  });
  assert.equal(await client.getRulesRevision('4'), '13');
});

test('category decoding rejects missing shared-catalog keys and malformed revisions', async (t) => {
  for (const payload of [
    [{ ...category, colorKey: undefined, color: 'teal' }],
    [{ ...category, iconKey: 'unknown' }],
    [{ ...category, revision: 0 }],
  ]) {
    assert.throws(() => readSpaceCategories(payload), (error) => requestFailure(error) === 'invalid-response');
  }
  const client = createCategoriesApiClient(options);
  t.mock.method(globalThis, 'fetch', async () => Response.json({
    ...configuration,
    budget: { amount: '500', currency: 'PHP', recurrence: 'monthly' },
  }));
  await assert.rejects(
    client.getCategoryConfiguration('4', '8'),
    (error) => requestFailure(error) === 'invalid-response',
  );
});

test('monthly allocations distinguish no payment from missing configuration', async (t) => {
  const categories = [
    { categoryId: '1', allocationStatus: 'skipped', budgetAmount: '0.00' },
    { categoryId: '2', allocationStatus: 'unscheduled', budgetAmount: '0.00' },
    { categoryId: '3', allocationStatus: 'unconfigured', budgetAmount: null },
    { categoryId: '4', allocationStatus: 'funded', budgetAmount: '500.00' },
  ];
  t.mock.method(globalThis, 'fetch', async () => Response.json({ period: 'monthly', year: '2026', month: '08', categories }));
  assert.deepEqual(await createBudgetApiClient(options).monthly('4', '2026-08'), categories);
});

test('Budget confirmation submits the previewed change and token', async (t) => {
  const client = createBudgetApiClient(options);
  const change = { action: 'skip', originalMonth: '2026-11' } as const;
  const preview = {
    token: 'a'.repeat(64),
    requiresCombinedConfirmation: false,
    affectedMonths: [{
      month: '2026-11', actual: '25.00', planBefore: '450.00', planAfter: '400.00',
      before: { total: '50.00', remaining: '25.00', payments: [
        { originalMonth: '2026-11', amount: '50.00', ordinaryAmount: '50.00' },
      ] },
      after: { total: '0.00', remaining: '-25.00', payments: [] },
    }],
  };
  const calls: unknown[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    calls.push([url, init.method, JSON.parse(String(init.body))]);
    return Response.json(preview);
  });
  const result = await client.preview('4', '8', change);
  assert.deepEqual(result, preview);
  const confirmation = { ...change, token: result.token, confirmCombined: false };
  assert.deepEqual(await client.confirm('4', '8', confirmation), preview);
  const url = 'https://example.invalid/api/v1/users/me/spaces/4/categories/8/budget';
  assert.deepEqual(calls, [[url + '/preview', 'POST', change], [url, 'PUT', confirmation]]);
});

test('Budget plan keeps separate original months and effective warning settings', async (t) => {
  const version = {
    amount: '30000.00', currency: 'PHP', effectiveMonth: '2026-01', frequency: 'selected', months: [1, 6],
    nearLimitEnabled: false, warningPercent: 85, underuseEnabled: false,
  };
  const incoming = { originalMonth: '2027-01', ordinaryAmount: '30000.00', amount: '30000.00' };
  const payment = { ...incoming, originalMonth: '2027-06' };
  const response = [{
    category, version, total: '60000.00', payments: [payment, incoming], upcoming: null,
    exceptions: [{ originalMonth: incoming.originalMonth, skipped: false, targetMonth: payment.originalMonth, amountOverride: null }],
  }];
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    assert.equal(url, 'https://example.invalid/api/v1/users/me/spaces/4/budget-plan?month=2027-06');
    return Response.json(response);
  });
  assert.deepEqual(await createBudgetApiClient(options).plan('4', '2027-06'), response.map(row => ({ ...row, category: readSpaceCategories([category])[0] })));
  response[0]!.payments[1]!.originalMonth = '2027-13';
  await assert.rejects(createBudgetApiClient(options).plan('4', '2027-06'), (error) => requestFailure(error) === 'invalid-response');
});
