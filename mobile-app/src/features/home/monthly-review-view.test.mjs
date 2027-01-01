import * as theme from '../../constants/theme.ts';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import React from 'react';
import { act, create } from 'react-test-renderer';
import { build } from 'esbuild';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const require = createRequire(import.meta.url);
const built = await build({
  entryPoints: ['./review-findings-view.tsx', './category-investigation-view.tsx', '../habits/habit-management-view.tsx', '../habits/habit-model.ts'].map(path => fileURLToPath(new URL(path, import.meta.url))),
  outdir: 'test-build', bundle: true, write: false, platform: 'node', format: 'cjs', jsx: 'automatic', packages: 'external',
  plugins: [{ name: 'boundaries', setup(builder) {
    builder.onResolve({ filter: /^@\/|^\.\/monthly-review-ui$/ }, ({ path }) => ({ path, external: true }));
  } }],
});
const mocks = {
  '@/constants/theme': theme,
  '@/components/pressable': { Pressable: 'Pressable' },
  'react-native': { View: 'View', Pressable: 'Pressable', TextInput: 'TextInput' },
  'lucide-react-native': { ChevronDown: 'Icon', ChevronRight: 'Icon', CircleAlert: 'Icon', Target: 'Icon' },
  '@/components/choice-sheet': { ChoiceSheet: 'Sheet' },
  '@/components/buttons': { CompactAction: 'Action', PrimaryButton: 'Action', SecondaryButton: 'Action' },
  '@/features/coverage/month-picker-sheet': { monthTitle: month => month, coverageLabels: { complete: 'Complete', incomplete: 'Incomplete' } },
  '@/navigation/app-theme': { useAppTheme: () => ({ palette: {} }) },
  '@/features/home/home-format': { shiftMonth: () => '2026-12' },
  '@/features/home/monthly-review-ui': { Divider: 'Divider', ReviewCard: 'Card', ReviewLink: 'Link', ReviewText: 'Text', absolutePeso: String, peso: String, reviewRow: {}, reviewSplit: {} },
  './monthly-review-ui': { Divider: 'Divider', ReviewCard: 'Card', ReviewCategoryIcon: 'Icon', ReviewLink: 'Link', ReviewText: 'Text',
    absolutePeso: String, peso: String, formatFindingEvidence: String, reviewRow: {}, reviewSplit: {} },
};
const modules = Object.assign({}, ...built.outputFiles.map(file => {
  const module = { exports: {} };
  new Function('require', 'module', file.text)(name => mocks[name] ?? require(name), module);
  return module.exports;
}));

test('filtering fifteen findings to four and returning from investigation preserves the filter and open row', async t => {
  const categories = Array.from({ length: 15 }, (_, index) => ({
    categoryId: String(index + 1), name: index === 0 ? 'Food' : 'Category ' + (index + 1), variance: '4500.00',
  }));
  const report = { month: '2026-11', categories, findings: categories.map(({ categoryId }, index) => ({
    categoryIds: [categoryId], kind: index < 4 ? 'overrun' : index < 12 ? 'rising-spending' : 'underuse',
    severity: index < 4 ? 'critical' : index < 12 ? 'attention' : 'opportunity', explanations: ['Evidence'],
  })) };
  const visits = [];
  let returnToFindings;
  function HoldInStack() {
    const [target, setTarget] = React.useState();
    returnToFindings = () => setTarget(undefined);
    return React.createElement(React.Fragment, null,
      React.createElement('StackPage', { hidden: !!target }, React.createElement(modules.FindingsView, {
        report, onCategory: id => { visits.push(id); setTarget(id); },
      })), target ? React.createElement('Investigation', { target }) : null);
  }
  let tree;
  await act(async () => { tree = create(React.createElement(HoldInStack)); });
  t.after(async () => { await act(async () => tree.unmount()); });
  const action = label => tree.root.findAllByType('Action').find(node => node.props.label === label);
  const rows = () => tree.root.findAllByType('Pressable');
  assert.equal(rows().length, 15);
  await act(async () => action('Critical').props.onPress());
  assert.equal(rows().length, 4);
  await act(async () => rows()[0].props.onPress());
  await act(async () => action('Investigate').props.onPress());
  assert.deepEqual(visits, ['1']);
  assert.equal(tree.root.findByType('Investigation').props.target, '1');
  await act(async () => returnToFindings());
  assert.equal(action('Critical').props.selected, true);
  assert.equal(rows()[0].props.accessibilityState.expanded, true);
  await act(async () => action('All').props.onPress());
  assert.equal(rows().length, 15);
});

test('history offers all windows and purchases retain IDs for drill-down', async t => {
  const changes = [];
  const selected = [];
  const category = { actual: '14500.00', allocated: '10000.00', variance: '4500.00', utilizationPercent: '145.00',
    allocationStatus: 'funded', exceptionalActual: '0.00', averageExpense: '580.00', expenseCount: 25,
    comparison: { month: '2026-10', actual: '12000.00', allocated: '10000.00', expenseCount: 24, averageExpense: '500.00' } };
  const report = { month: '2026-11', category,
    history: [{ month: '2026-10', coverageStatus: 'incomplete', category }, { month: '2026-11', coverageStatus: 'complete', category }],
    expenses: ['4', '3', '2', '1'].map(id => ({ id, amount: id, description: 'Purchase ' + id, expenseDate: '2026-11-12' })) };
  let tree;
  await act(async () => { tree = create(React.createElement(modules.CategoryInvestigationView, {
    data: report, window: '6', onWindow: value => changes.push(value), onExpense: id => selected.push(id),
  })); });
  t.after(async () => { await act(async () => tree.unmount()); });
  const action = label => tree.root.findAllByType('Action').find(node => node.props.label === label);
  const links = () => tree.root.findAllByType('Link');
  assert.equal(action('6 months').props.selected, true);
  await act(async () => { action('12 months').props.onPress(); action('Year to date').props.onPress(); });
  assert.deepEqual(changes, ['12', 'ytd']);
  assert.ok(tree.root.findAllByType('View').some(node => node.props.accessibilityLabel === 'Oct, Incomplete'));
  assert.deepEqual(links().slice(0, 3).map(node => node.props.label), ['Purchase 4', 'Purchase 3', 'Purchase 2']);
  await act(async () => links()[0].props.onPress());
  assert.deepEqual(selected, ['4']);
  await act(async () => links().at(-1).props.onPress());
  assert.equal(links()[3].props.label, 'Purchase 1');
});

const habitBaseline = { month: '2026-10', actual: '17000.00', patternActual: '17000.00', allocated: '10000.00' };
function sampleHabit(id, status, baselineDelta, recentDelta) {
  return {
    id, categoryId: id, baseline: habitBaseline, origin: 'suggestion', sourceMonth: '2026-10', outcome: null,
    progress: { status, months: [{
      ...habitBaseline, month: '2026-11', status, changeFromBaseline: baselineDelta, changeFromPrevious: recentDelta,
      previousMonth: '2026-10',
    }] },
  };
}
const habitSuggestion = {
  categoryId: '6', firstIdentifiedMonth: '2026-11', reason: 'consecutive_overruns', evidence: [habitBaseline],
  assessment: { ...habitBaseline, month: '2026-11' }, nextAssessmentMonth: '2026-12',
};

test('Home ranks mixed or worsening habits, improvements and suggestions within three rows', () => {
  const data = {
    ongoing: [
      sampleHabit('1', 'unchanged', '0.00', '0.00'),
      sampleHabit('2', 'improving', '-5000.00', '-5000.00'),
      sampleHabit('3', 'improving', '-2500.00', '2500.00'),
      sampleHabit('4', 'recalibrated', '-200.00', '-200.00'),
    ],
    suggestions: [habitSuggestion], history: [], dismissals: [],
  };
  const priority = modules.homeHabitPriorities(data, '2026-11');
  assert.deepEqual(priority.map(({ item }) => item.categoryId), ['3', '2', '6']);
  assert.equal(data.ongoing.length, 4);
});

test('shared habit sheets confirm each lifecycle decision before writing', async t => {
  const decisions = [];
  const data = { ongoing: [sampleHabit('1', 'improving', '-2500.00', '2500.00')], suggestions: [habitSuggestion], history: [], dismissals: [] };
  let tree;
  const render = initial => React.createElement(modules.HabitManagementView, {
    data, shared: true, name: id => id === '1' ? 'Food' : 'Pet care',
    initial, onDecision: async decision => { decisions.push(decision); },
  });
  await act(async () => { tree = create(render()); });
  t.after(async () => { await act(async () => tree.unmount()); });
  const action = label => tree.root.findAllByType('Action').find(node => node.props.label === label);
  const link = label => tree.root.findAllByType('Link').find(node => node.props.label === label);
  await act(async () => link('Reduce Food spending').props.onPress());
  await act(async () => action('Stop working on this habit').props.onPress());
  assert.equal(tree.root.findByType('Sheet').props.title, 'Stop this habit?');
  assert.match(JSON.stringify(tree.toJSON()), /both members of this Shared Space/);
  assert.deepEqual(decisions, []);
  await act(async () => action('Keep working on this').props.onPress());
  assert.deepEqual(decisions, []);
  await act(async () => action('Stop working on this habit').props.onPress());
  await act(async () => action('Confirm discontinuation').props.onPress());
  assert.deepEqual(decisions, [{ kind: 'stop', habitId: '1' }]);
  await act(async () => action('Suggested').props.onPress());
  await act(async () => link('Reduce Pet care spending').props.onPress());
  assert.match(JSON.stringify(tree.toJSON()), /Both members of this Shared Space/);
  assert.equal(decisions.length, 1);
  await act(async () => action('Dismiss suggestion').props.onPress());
  await act(async () => link('Reduce Pet care spending').props.onPress());
  await act(async () => action('Start working on this').props.onPress());
  assert.deepEqual(decisions.slice(1), [
    { kind: 'dismiss', categoryId: '6', month: '2026-11' },
    { kind: 'accept', categoryId: '6', month: '2026-11' },
  ]);
  await act(async () => {
    tree.update(React.cloneElement(render({ kind: 'finding', item: {
      sourceMonth: '2026-11', categoryId: '3',
      baseline: { ...habitBaseline, month: '2026-11', actual: '900.00', patternActual: '900.00', allocated: '1200.00' },
      explanations: ['Spending rose over four complete months but stayed within budget.'],
    } }), { key: 'from-finding' }));
  });
  const findingText = tree.root.findByType('Sheet').findAllByType('Text').map(node => node.children.join('')).join('\n');
  assert.match(findingText, /Finding from 2026-11/);
  assert.match(findingText, /rose over four complete months but stayed within budget/);
  assert.match(findingText, /900.00 spent · 1200.00 budgeted/);
  assert.match(findingText, /From 2026-12/);
  assert.equal(tree.root.findAllByType('TextInput').length, 0);
  assert.equal(decisions.length, 3);
  await act(async () => action('Start working on this').props.onPress());
  assert.deepEqual(decisions.at(-1), { kind: 'initiate', categoryId: '3', month: '2026-11' });
});

test('habit history retains the old commitment while a returning pattern requires fresh acceptance', async t => {
  const unchanged = sampleHabit('1', 'unchanged', '0.00', '0.00');
  const skipped = sampleHabit('2', 'awaiting_assessment', '-17000.00', '-17000.00');
  Object.assign(skipped.progress.months[0], { actual: '0.00', patternActual: '0.00', allocated: '0.00' });
  const past = { ...sampleHabit('3', 'improving', '-7500.00', '-7500.00'), categoryId: '6',
    outcome: 'resolved', endedAt: '2026-10-01T01:00:00+08:00' };
  const decisions = [];
  function Habits() {
    const [data, setData] = React.useState({ ongoing: [unchanged, skipped], history: [past], dismissals: [], suggestions: [habitSuggestion] });
    return React.createElement(modules.HabitManagementView, {
      data, shared: true, name: id => ({ 1: 'Coffee', 2: 'Tuition', 6: 'Food' })[id],
      onDecision: async decision => {
        decisions.push(decision);
        setData(current => ({ ...current, suggestions: [], ongoing: [...current.ongoing, {
          ...sampleHabit('4', 'awaiting_assessment', '0.00', '0.00'), categoryId: '6',
          baseline: habitSuggestion.assessment, progress: { status: 'awaiting_assessment', months: [] },
        }] }));
      },
    });
  }
  let tree;
  await act(async () => { tree = create(React.createElement(Habits)); });
  t.after(async () => { await act(async () => tree.unmount()); });
  const action = label => tree.root.findAllByType('Action').find(node => node.props.label === label);
  const link = name => tree.root.findAllByType('Link').find(node => node.props.label === 'Reduce ' + name + ' spending');
  const sheet = () => tree.root.findByType('Sheet');
  const sheetText = () => sheet().findAllByType('Text').map(node => node.children.join('')).join('\n');
  const close = () => act(async () => sheet().props.onDismiss());
  assert.equal(link('Food'), undefined);
  await act(async () => link('Coffee').props.onPress());
  assert.match(sheetText(), /Unchanged since 2026-10/);
  assert.match(sheetText(), /2026-11 · Unchanged/);
  await close();
  await act(async () => link('Tuition').props.onPress());
  const rendered = sheetText();
  assert.match(rendered, /Awaiting assessment/);
  assert.match(rendered, /2026-11 · 0.00 spent · No allocation/);
  assert.doesNotMatch(rendered, /less since 2026-10/);
  await close();
  await act(async () => action('History').props.onPress());
  await act(async () => link('Food').props.onPress());
  assert.match(JSON.stringify(tree.toJSON()), /Resolved/);
  assert.equal(action('Stop working on this habit'), undefined);
  await close();
  await act(async () => action('Suggested').props.onPress());
  await act(async () => link('Food').props.onPress());
  assert.match(sheetText(), /First identified 2026-11/);
  assert.equal(tree.root.findAllByType('TextInput').length, 0);
  assert.deepEqual(decisions, []);
  await act(async () => action('Start working on this').props.onPress());
  assert.deepEqual(decisions, [{ kind: 'accept', categoryId: '6', month: '2026-11' }]);
  assert.ok(link('Food'));
  await act(async () => action('History').props.onPress());
  assert.match(JSON.stringify(tree.toJSON()), /Resolved/);
});
