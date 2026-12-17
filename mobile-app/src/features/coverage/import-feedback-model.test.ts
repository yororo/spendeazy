import assert from 'node:assert/strict';
import test from 'node:test';
import type { MonthlyReview } from '../../api/monthly-review-api-client.ts';
import { affectedMonths, classifyImportFeedback } from './import-feedback-model.ts';

function review(month: string, coverage: MonthlyReview['report']['coverage']['status'], revision = 'same', status: MonthlyReview['status'] = 'unreviewed') {
  return { revision, status, report: { month, coverage: { status: coverage } } } as MonthlyReview;
}

test('all dates and linked coverage are reassessed across a year boundary', () => {
  assert.deepEqual(
    affectedMonths(['2026-11-19', '2027-01-02'], '2026-12-17', '2027-02-21', '2027-03'),
    ['2027-02', '2027-01', '2026-12', '2026-11'],
  );
});

test('catch-up defaults to the latest completion and keeps earlier results available', () => {
  const october = '2026-10';
  const november = '2026-11';
  const may = '2026-05';
  const prior = new Map([[october, review(october, 'incomplete')], [november, review(november, 'incomplete')], [may, review(may, 'incomplete')]]);
  const after = [review(october, 'complete', 'new'), review(may, 'incomplete'), review(november, 'complete', 'new')];
  const feedback = classifyImportFeedback(prior, after, '12');
  assert.deepEqual(feedback.completed.map(item => item.report.month), [november, october]);
  assert.deepEqual(feedback.remaining.map(item => item.report.month), [may]);
});

test('partial and materially updated results are distinct from previously changed reviews', () => {
  const october = '2026-10';
  const november = '2026-11';
  const prior = new Map([[october, review(october, 'complete', 'original', 'reviewed')], [november, review(november, 'incomplete')]]);
  const changed = review(october, 'complete', 'new', 'updated');
  const partial = review(november, 'incomplete', 'new');
  const feedback = classifyImportFeedback(prior, [changed, partial], '1');
  assert.deepEqual(feedback.updated, [changed]);
  assert.deepEqual(feedback.completed, []);
  assert.deepEqual(feedback.remaining, [partial]);
  assert.deepEqual(classifyImportFeedback(new Map([[october, changed]]), [changed], '1'),
    { completed: [], remaining: [], updated: [], noOp: true });
});

test('an unchanged result with zero Expenses has brief feedback', () => {
  const november = review('2026-11', 'incomplete');
  const feedback = classifyImportFeedback(new Map([['2026-11', november]]), [november], '0');
  assert.deepEqual(feedback, { completed: [], remaining: [], updated: [], noOp: true });
});
