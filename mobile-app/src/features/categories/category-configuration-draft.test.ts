import assert from 'node:assert/strict';
import test from 'node:test';
import {
  defaultCategoryConfigurationDraft,
  makeCategoryConfigurationSave,
  prepareCategoryConfiguration,
  SUGGESTED_CATEGORIES,
} from './category-configuration-draft.ts';

const TODAY = new Date(2026, 11, 16);

test('new Category configuration can be prepared as a complete request', () => {
  const draft = {
    ...defaultCategoryConfigurationDraft(TODAY),
    name: '  School supplies  ',
    budget: { amount: '1200', currency: 'PHP' as const, recurrence: 'yearly' as const },
    rules: [{ id: 'old-id', categoryId: '8', pattern: '  Campus Shop ', matchType: 'contains' as const }],
  };
  const prepared = prepareCategoryConfiguration(draft);
  assert.equal(prepared.ok, true);
  if (!prepared.ok) return;
  assert.equal(prepared.draft.name, 'School supplies');
  assert.equal(prepared.draft.budget?.amount, '1200.00');
  assert.equal(prepared.draft.rules[0].pattern, 'Campus Shop');
  assert.deepEqual(
    makeCategoryConfigurationSave(prepared.draft, null, '0'),
    {
      name: 'School supplies', iconKey: 'shapes', colorKey: 'teal', isActive: true,
      budget: { amount: '1200.00', currency: 'PHP', recurrence: 'yearly' },
      rules: [{ pattern: 'Campus Shop', matchType: 'contains' }],
      expectedRevision: null, expectedRulesRevision: '0',
    },
  );
});

test('invalid name, Budget and blank Rules are returned as field issues without rewriting the draft', () => {
  const draft = {
    ...defaultCategoryConfigurationDraft(TODAY),
    budget: { amount: '', currency: 'PHP' as const, recurrence: 'monthly' as const },
    rules: [{ pattern: '  ', matchType: 'exact' as const }],
  };
  const prepared = prepareCategoryConfiguration(draft);
  assert.equal(prepared.ok, false);
  if (prepared.ok) return;
  assert.deepEqual(prepared.issues.map(({ field }) => field), ['name', 'budget', 'rules']);
  assert.equal(draft.budget.amount, '');
  assert.equal(draft.rules[0].pattern, '  ');
});

test('Budget formatting uses exact decimal strings, maps zero to no Budget and rejects out-of-range amounts', () => {
  for (const [amount, expected] of [['1.5', '1.50'], ['0.01', '0.01'], ['0', 'no-budget'], ['10000000000000', null], ['-1', null], ['1.999', null]]) {
    const prepared = prepareCategoryConfiguration({
      ...defaultCategoryConfigurationDraft(TODAY),
      name: 'Test',
      budget: { amount, currency: 'PHP', recurrence: 'monthly' },
    });
    if (expected === null) assert.equal(prepared.ok, false, amount);
    else if (expected === 'no-budget') {
      assert.equal(prepared.ok, true, amount);
      if (prepared.ok) assert.equal(prepared.draft.budget, null);
    } else {
      assert.equal(prepared.ok, true, amount);
      if (prepared.ok) assert.equal(prepared.draft.budget?.amount, expected);
    }
  }
});

test('suggestions only supply identity and both custom and suggested Categories need positive funding', () => {
  const initial = defaultCategoryConfigurationDraft(TODAY);
  assert.equal(initial.budget?.amount, '');
  for (const identity of [{ name: 'Custom' }, ...SUGGESTED_CATEGORIES]) {
    const draft = { ...initial, ...identity };
    assert.equal(draft.budget?.amount, '');
    for (const amount of ['', '0', '0.00']) {
      const prepared = prepareCategoryConfiguration({ ...draft, budget: { ...initial.budget!, amount } }, true);
      assert.equal(prepared.ok, false, amount);
      if (!prepared.ok) assert.deepEqual(prepared.issues.map(({ field }) => field), ['budget']);
    }
    const prepared = prepareCategoryConfiguration({ ...draft, budget: { ...initial.budget!, amount: '0.01' } }, true);
    assert.equal(prepared.ok, true);
    if (prepared.ok) assert.equal(prepared.draft.budget?.schedule?.effectiveMonth, '2026-12');
  }
});
