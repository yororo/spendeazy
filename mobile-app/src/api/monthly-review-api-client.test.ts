import assert from 'node:assert/strict';
import test from 'node:test';
import {
  acknowledgeMonthlyReview,
  loadMonthlyReview,
  loadAnnualReport,
  loadReviewMonths,
} from './monthly-review-api-client.ts';
import { ExpenseApiError } from './authorized-request.ts';
import { InvalidApiResponseError } from './request-failure.ts';

const options = {
  baseUrl: 'https://example.invalid',
  getAccessToken: async () => 'token',
};
const complete = {
  report: {
    assessment: 'findings',
    month: '2026-06',
    fromDate: '2026-06-01',
    toDate: '2026-06-30',
    actual: '990.00',
    allocated: '1000.00',
    variance: '-10.00',
    utilizationPercent: '99.00',
    coverage: { status: 'complete', accounts: [] },
    categories: [],
    findings: [{
      kind: 'near-limit',
      severity: 'attention',
      categoryIds: ['8'],
      explanations: ['Recorded spending was ₱990.00 against a ₱1000.00 allocation for 2026-06.'],
      fromMonth: '2026-06',
      toMonth: '2026-06',
    }],
  },
  status: 'unreviewed',
  acknowledgement: null,
  changes: null,
  revision: 'a'.repeat(64),
};

test('selected review preserves incomplete coverage and complete review facts', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async (url: string) => {
    assert.equal(url, 'https://example.invalid/api/v1/users/me/spaces/42/reporting/monthly-review/2026-06');
    return Response.json(complete);
  });
  assert.deepEqual(await loadMonthlyReview(options, '42', '2026-06'), complete);

  const gaps = [{ fromDate: '2026-06-19', toDate: '2026-06-30' }];
  fetch.mock.mockImplementation(async () => Response.json({
    ...complete,
    report: {
      ...complete.report,
      assessment: 'provisional',
      coverage: {
        status: 'incomplete',
        accounts: [{
          accountId: '7',
          hasUndatedStatement: false,
          gaps,
          statements: [{ fromDate: '2026-06-01', toDate: '2026-06-18' }],
          confirmations: [],
        }],
      },
    },
  }));
  const partial = await loadMonthlyReview(options, '42', '2026-06');
  assert.equal(partial.report.coverage.status, 'incomplete');
  assert.deepEqual(partial.report.coverage.accounts[0]?.gaps, gaps);
});

test('updated review preserves dated acknowledgement and exact differences', async (t) => {
  const acknowledgement = { id: '3', actorUserId: '8', acknowledgedAt: '2026-07-03T08:30:00.000Z' };
  const totals = {
    before: { actual: '980.00', allocated: '1000.00', variance: '-20.00' },
    after: { actual: '990.00', allocated: '1000.00', variance: '-10.00' },
  };
  const changes = { totals, categories: [], coverage: null, findings: null };
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({
    ...complete, status: 'updated', changes, acknowledgement,
  }));
  assert.deepEqual((await loadMonthlyReview(options, '42', '2026-06')).changes, changes);

  fetch.mock.mockImplementation(async (url: string, init?: RequestInit) => {
    assert.match(url, /\/2026-06\/acknowledgement$/u);
    assert.equal(init?.method, 'PUT');
    assert.deepEqual(JSON.parse(String(init?.body)), { revision: complete.revision });
    return Response.json({ ...complete, status: 'reviewed', acknowledgement });
  });
  assert.deepEqual((await acknowledgeMonthlyReview(options, '42', '2026-06', complete.revision)).acknowledgement, acknowledgement);
});

test('month picker retains the API choice and access denial keeps its API code', async (t) => {
  const months = {
    currentMonth: '2026-08',
    latestCompleteMonth: '2026-06',
    months: [
      { month: '2026-08', status: 'in_progress' },
      { month: '2026-07', status: 'incomplete' },
      { month: '2026-06', status: 'complete' },
    ],
  };
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(months));
  assert.deepEqual(await loadReviewMonths(options, '42'), months);

  fetch.mock.mockImplementation(async () => Response.json({
    error: { code: 'RESOURCE_NOT_FOUND', message: 'Space not found.', details: [] },
  }, { status: 404 }));
  await assert.rejects(
    loadMonthlyReview(options, '42', '2026-06'),
    (error: unknown) => error instanceof ExpenseApiError && error.status === 404 && error.code === 'RESOURCE_NOT_FOUND',
  );
});

test('a malformed review is rejected at the boundary', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ ...complete, revision: null }));
  await assert.rejects(
    loadMonthlyReview(options, '42', '2026-06'),
    InvalidApiResponseError,
  );
});


test('annual report decodes missing coverage and future plans without zero actuals', async (t) => {
  const comparison = { actual: '0.00', allocated: '12.50', variance: '-12.50' };
  const months = Array.from({ length: 12 }, (_, index) => ({
    month: '2026-' + String(index + 1).padStart(2, '0'),
    coverageStatus: index === 0 ? 'complete' : index === 1 ? 'incomplete' : index === 2 ? 'in_progress' : 'future',
    comparison: index === 0 ? comparison : null,
    forecastAllocated: '12.50',
  }));
  const summary = { comparison, forecastAllocated: '150.00', months };
  const fixture = {
    year: '2026',
    currentMonth: '2026-03',
    completeMonthCount: 1,
    ...summary,
    categories: [{ ...summary, categoryId: '8', name: 'Food', iconKey: 'food', colorKey: null }],
  };
  const fetch = t.mock.method(globalThis, 'fetch', async (url: string) => {
    assert.equal(url, 'https://example.invalid/api/v1/users/me/spaces/42/reporting/annual?year=2026');
    return Response.json(fixture);
  });
  assert.deepEqual(await loadAnnualReport(options, '42', '2026'), fixture);
  fetch.mock.mockImplementation(async () => Response.json({ ...fixture, months: months.slice(0, 11) }));
  await assert.rejects(loadAnnualReport(options, '42'), InvalidApiResponseError);
});
