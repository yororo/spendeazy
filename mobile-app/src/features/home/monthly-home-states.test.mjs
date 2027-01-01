import * as theme from '../../constants/theme.ts';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import React, { useState } from 'react';
import { act, create } from 'react-test-renderer';
import { build } from 'esbuild';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const require = createRequire(import.meta.url);
const built = await build({
  stdin: {
    contents: "export { useMonthlyHome } from './use-monthly-home'; export { MonthlyHomeView } from './monthly-home-view'; export { MonthPickerSheet } from '../coverage/month-picker-sheet'; export { selectReviewMonth } from './monthly-review-model';",
    resolveDir: fileURLToPath(new URL('.', import.meta.url)),
  },
  bundle: true, write: false, platform: 'node', format: 'cjs', jsx: 'automatic', packages: 'external',
  plugins: [{ name: 'boundaries', setup(builder) {
    builder.onResolve({ filter: /^@\/|^\.\/monthly-review-ui$/ }, ({ path }) =>
      path === '@/features/coverage/month-picker-sheet'
        ? { path: fileURLToPath(new URL('../coverage/month-picker-sheet.tsx', import.meta.url)) }
        : { path, external: true });
  } }],

});
const client = { isCurrent: () => true };
const reviewApi = {};
const mocks = {
  '@/constants/theme': theme,
  '@/components/pressable': { Pressable: 'Pressable' },
  'expo-router': { useFocusEffect: effect => React.useEffect(effect, [effect]) },
  '@/application/authorized-client': { useAuthorizedClient: () => client },
  '@/api/monthly-review-api-client': reviewApi,
  'react-native': { View: 'View', Text: 'Text', Pressable: 'Pressable' },
  'react-native-svg': { default: 'Svg', Circle: 'Circle', __esModule: true },
  'lucide-react-native': new Proxy({}, { get: () => 'Icon' }),
  '@/components/buttons': { CompactAction: 'Action', PrimaryButton: 'Action', SecondaryButton: 'Action' },
  '@/components/choice-sheet': { ChoiceSheet: 'Sheet' },
  '@/components/inline-alert': { InlineAlert: 'InlineAlert' },
  '@/components/review-charts': { TrendSparkline: 'Trend' },
  '@/features/habits/habit-management-view': { habitSummary: String },
  '@/features/habits/habit-model': { homeHabitPriorities: () => [] },
  '@/navigation/app-theme': { useAppTheme: () => ({ palette: {}, fonts: {} }) },
  './monthly-review-ui': {
    Divider: 'Divider', ReviewCard: 'Card', ReviewCategoryIcon: 'Icon', ReviewLink: 'Link', ReviewText: 'Text',
    absolutePeso: value => '₱' + Math.abs(Number(value)), peso: value => '₱' + value, reviewRow: {}, reviewSplit: {},
  },
};
const module = { exports: {} };
new Function('require', 'module', built.outputFiles[0].text)(name => mocks[name] ?? require(name), module);
const { MonthlyHomeView, MonthPickerSheet, selectReviewMonth } = module.exports;

const november = '2026-11';
const december = '2026-12';
const october = '2026-10';

async function renderHome(t, scenario) {
  const setup = scenario === 'setup';
  const months = {
    currentMonth: december, latestCompleteMonth: setup ? null : november,
    months: [
      { month: december, status: 'in_progress' },
      { month: november, status: setup ? 'unconfirmed' : 'complete' },
      { month: october, status: 'incomplete' },
      ...(scenario === 'older-gap' || scenario === 'updated' ? [{ month: '2026-09', status: 'complete' }] : []),
    ],
  };
  const calls = [];
  function Home() {
    const [month, setMonth] = useState(() => selectReviewMonth(months));
    const [picker, setPicker] = useState(false);
    const [reviewed, setReviewed] = useState(false);
    const coverage = months.months.find(entry => entry.month === month).status;
    const updated = scenario === 'updated' && month === november;
    const report = {
      month, coverage: { status: coverage, accounts: setup ? [] : [{ accountId: '1' }] },
      findings: [], categories: [{ categoryId: '1', name: 'Food', assessment: { status: 'within' } }],
      assessment: coverage === 'complete' ? 'within-plan' : 'provisional',
      actual: setup ? '0.00' : '9500.00', allocated: '10000.00', variance: '-500.00', utilizationPercent: '95.00',
    };
    return React.createElement(React.Fragment, null,
      React.createElement(MonthlyHomeView, {
        review: {
          report, status: reviewed ? 'reviewed' : updated ? 'updated' : 'unreviewed',
          acknowledgement: updated ? { acknowledgedAt: '2026-12-03T00:00:00Z' } : null,
          changes: updated ? {
            totals: { before: { actual: '5500.00' }, after: { actual: '9500.00' } },
            categories: [{
              categoryId: '1',
              before: { actual: '5500.00', allocated: '10000.00' },
              after: { actual: '9500.00', allocated: '10000.00' },
            }],
          } : null,
        },
        months, onSelectMonth: setMonth, onMonth: () => setPicker(true),
        onCoverage: () => calls.push(['coverage', month]), onImport: () => calls.push(['import', month]),
        onExpenses() {}, onFindings() {}, onCategory() {}, onReport() {},
        onAcknowledge: () => { calls.push(['acknowledge', month]); setReviewed(true); },
      }),
      picker && React.createElement(MonthPickerSheet, {
        selected: month, options: months, onDismiss: () => setPicker(false),
        onSelect: selected => { setMonth(selected); setPicker(false); },
      }),
    );
  }
  let tree;
  await act(async () => { tree = create(React.createElement(Home)); });
  t.after(async () => { await act(async () => tree.unmount()); });
  const action = label => tree.root.findAllByType('Action').find(node => node.props.label === label);
  return {
    calls, action, text: () => tree.root.findAllByType('Text').flatMap(node => node.children.filter(child => typeof child === 'string')).join(''),
    row: label => tree.root.findAllByType('Pressable').find(node => node.props.accessibilityLabel === label),
    press: async label => { await act(async () => action(label).props.onPress()); },
  };
}

test('first visit guides users to import and exposes the coverage badge', async t => {
  const home = await renderHome(t, 'setup');
  assert.match(home.text(), /Identify your cards and wallets.*Import statements.*Check coverage/);
  assert.equal(home.action('Unconfirmed').props.accessibilityLabel, 'Statement coverage, Unconfirmed');
  await home.press('Unconfirmed');
  await home.press('Import statement');
  assert.deepEqual(home.calls, [['coverage', november], ['import', november]]);
  assert.equal(home.action('Mark November as reviewed'), undefined);
});

test('first complete month compares spending with its plan and makes earlier imports optional', async t => {
  const home = await renderHome(t, 'first-complete');
  assert.match(home.text(), /₱9500\.00 spent.*₱10000\.00.*₱500 under budget/);
  assert.match(home.text(), /first complete month compares spending with your plan.*Import earlier statements whenever you want/);
  assert.ok(home.action('Mark November as reviewed'));
});

test('older gaps stay in the picker and the current shortcut opens partial spending', async t => {
  const home = await renderHome(t, 'older-gap');
  assert.ok(home.action('November 2026'));
  assert.doesNotMatch(home.text(), /October/);
  await home.press('November 2026');
  assert.equal(home.row('October Incomplete').props.disabled, false);
  assert.equal(home.row('November Complete').props.accessibilityState.selected, true);
  await home.press('This month');
  assert.ok(home.action('December 2026'));
  assert.match(home.text(), /Partial spending/);
  assert.equal(home.action('Mark December as reviewed'), undefined);
  await home.press('December 2026');
  await act(async () => home.row('October Incomplete').props.onPress());
  assert.ok(home.action('October 2026'));
  assert.equal(home.action('Mark October as reviewed'), undefined);
  await home.press('Incomplete');
  assert.deepEqual(home.calls, [['coverage', october]]);
  await home.press('October 2026');
  await home.press('Latest complete month');
  assert.ok(home.action('November 2026'));
});

test('an updated review shows the previous acknowledgement and changed totals before re-review', async t => {
  const home = await renderHome(t, 'updated');
  assert.match(home.text(), /updated.*Previously reviewed .*2026-12-03.*₱5500\.00.*₱9500\.00/);
  assert.match(home.text(), /Food · ₱5500\.00 to ₱9500\.00 recorded/);
  assert.doesNotMatch(home.text(), /₱10000\.00 to ₱10000\.00 budgeted/);
  assert.deepEqual(home.calls, []);
  await home.press('Mark November as reviewed');
  assert.deepEqual(home.calls, [['acknowledge', november]]);
  assert.equal(home.action('Mark November as reviewed'), undefined);
});

test('Home saves the selected revision once and refreshes after acknowledgement', async t => {
  const saves = [];
  let revision = 'original';
  Object.assign(reviewApi, {
    loadReviewMonths: async () => ({ currentMonth: december, latestCompleteMonth: november, months: [] }),
    loadSpendingHabits: async () => { throw Error('Habits unavailable'); },
    loadMonthlyReview: async (_, space, month) => ({
      revision, report: { month, assessment: 'findings', coverage: { status: 'complete' } },
    }),
    acknowledgeMonthlyReview: async (_, ...args) => {
      saves.push(args);
      revision = 'updated';
    },
  });
  let home;
  function Home() {
    home = module.exports.useMonthlyHome('7', true);
    return null;
  }
  let tree;
  await act(async () => { tree = create(React.createElement(Home)); });
  t.after(async () => { await act(async () => tree.unmount()); });
  await act(async () => home.requestAcknowledgement());
  await act(async () => Promise.all([home.confirmation.confirm(), home.confirmation.confirm()]));
  assert.deepEqual(saves, [['7', november, 'original']]);
  assert.equal(home.confirmation, undefined);
  assert.equal(home.value.review.revision, 'updated');
});
