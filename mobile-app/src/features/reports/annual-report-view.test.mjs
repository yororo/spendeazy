import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import React, { act, useState } from 'react';
import { create } from 'react-test-renderer';
import { build } from 'esbuild';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const require = createRequire(import.meta.url);
async function loadComponent(file, extraMocks = {}) {
  const built = await build({
    entryPoints: [fileURLToPath(new URL(file, import.meta.url))],
    bundle: true, write: false, platform: 'node', format: 'cjs', jsx: 'automatic', packages: 'external',
    plugins: [{ name: 'boundaries', setup(builder) {
      builder.onResolve({ filter: /^@\// }, ({ path }) => ({ path, external: true }));
    } }],
  });
  const module = { exports: {} };
  new Function('require', 'module', built.outputFiles[0].text)(
    name => extraMocks[name] ?? mocks[name] ?? require(name), module,
  );
  return module.exports;
}
const monthTitle = month => ({ '05': 'May', '11': 'November', '12': 'December' })[month.slice(5)] + ' ' + month.slice(0, 4);
const mocks = {
  'react-native': { View: 'View', Pressable: 'Pressable', Text: 'Text', useWindowDimensions: () => ({ width: 360, fontScale: 1.3 }) },
  'lucide-react-native': { ChevronDown: 'Icon', ChevronUp: 'Icon', ChevronLeft: 'Icon', ChevronRight: 'Icon', TriangleAlert: 'Icon', CircleAlert: 'Icon', RefreshCw: 'Icon', Info: 'Icon' },
  '@/components/buttons': { CompactAction: 'Action' },
  '@/components/choice-sheet': { ChoiceSheet: 'Sheet' },
  '@/components/design-surface': { DesignSurface: 'Surface' },
  '@/constants/theme': { comparisonChart: { labelWidth: 34, amountWidth: 108 }, controlSize: { minimumTarget: 48 }, radius: { control: 14 }, space: { rowGap: 4 }, typeScale: {} },
  '@/features/coverage/month-picker-sheet': { monthTitle },
  '@/features/home/monthly-review-ui': { Divider: 'Divider', ReviewCard: 'Card', ReviewText: 'ReviewText', ReviewLink: 'Link', absolutePeso: value => value.replace(/^-/, ''), peso: value => '₱' + value, reviewSplit: {} },
  '@/navigation/app-theme': { useAppTheme: () => ({ palette: { chartBar: 'spending', meterExcess: 'excess' }, fonts: {} }) },
};
mocks['@/constants/theme'].alertStyle = { fillAlpha: '0D', borderAlpha: '66' };
mocks['@/components/inline-alert'] = await loadComponent('../../components/inline-alert.tsx');
const { AnnualReportView } = await loadComponent('./annual-report-view.tsx');

test('coverage groups only adjacent months with the same exclusion and skips future months', async () => {
  const { groupExcludedMonths } = await loadComponent('./annual-report-model.ts');
  const months = Array.from({ length: 12 }, (_, index) => ({
    month: '2026-' + String(index + 1).padStart(2, '0'),
    coverageStatus: index === 11 ? 'in_progress' : 'unconfirmed',
    comparison: null,
  }));
  assert.deepEqual(groupExcludedMonths(months), [
    { first: '2026-01', last: '2026-11', status: 'unconfirmed' },
    { first: '2026-12', last: '2026-12', status: 'in_progress' },
  ]);
  months[1] = { ...months[1], coverageStatus: 'complete', comparison: {} };
  months[11].coverageStatus = 'future';
  assert.deepEqual(groupExcludedMonths(months), [
    { first: '2026-01', last: '2026-01', status: 'unconfirmed' },
    { first: '2026-03', last: '2026-11', status: 'unconfirmed' },
  ]);
});

test('a failed report offers Retry and removes the alert when loading resumes', async t => {
  const { AnnualReportStatus } = await loadComponent('./annual-report-status.tsx', {
    '@/components/screen': { SupportingText: 'Text' },
  });
  let retries = 0;
  let tree;
  const render = failed => React.createElement(AnnualReportStatus, { failed, onRetry: () => retries++ });
  await act(async () => { tree = create(render(true)); });
  t.after(() => act(async () => tree.unmount()));
  assert.equal(tree.root.findByProps({ accessibilityRole: 'alert' }).props.children, 'Report unavailable');
  const retry = tree.root.findByType('Pressable');
  assert.equal(retry.findByType('Text').props.children, 'Retry');
  await act(async () => { retry.props.onPress(); });
  assert.equal(retries, 1);
  await act(async () => tree.update(render(false)));
  assert.equal(tree.root.findAllByType('Pressable').length, 0);
});

const amounts = (actual, allocated) => ({
  actual: actual.toFixed(2), allocated: allocated.toFixed(2), variance: (actual - allocated).toFixed(2),
});
const report = {
  year: '2026', completeMonthCount: 10, comparison: amounts(644300, 657500), forecastAllocated: '801500.00',
  months: [
    { month: '2026-05', coverageStatus: 'incomplete', comparison: null, forecastAllocated: '20000.00' },
    { month: '2026-11', coverageStatus: 'complete', comparison: amounts(14500, 10000), forecastAllocated: '10000.00' },
    { month: '2026-12', coverageStatus: 'in_progress', comparison: null, forecastAllocated: '40000.00' },
  ],
  categories: [
    { categoryId: '1', name: 'Food', comparison: amounts(113300, 97500), forecastAllocated: '117000.00', months: [] },
    { categoryId: '2', name: 'Housing', comparison: amounts(240000, 240000), forecastAllocated: '288000.00', months: [] },
    { categoryId: '3', name: 'Bills', comparison: amounts(291000, 320000), forecastAllocated: '396500.00', months: [] },
  ],
};

test('annual reports retain context across perspectives and expose dated comparisons, gaps and forecast allocations', async t => {
  const visits = [];
  function Harness() {
    const [year, setYear] = useState('2026');
    const [mode, setMode] = useState('Spending');
    const [categoryId, setCategoryId] = useState();
    return React.createElement(AnnualReportView, {
      mode, year, categoryId, report,
      onMode: setMode, onYear: setYear, onCategory: setCategoryId,
      onCategoryRow: id => visits.push(id), onMonth: month => visits.push(month.month),
    });
  }
  let tree;
  await act(async () => { tree = create(React.createElement(Harness)); });
  t.after(() => act(async () => tree.unmount()));
  const action = label => tree.root.findAllByType('Action').find(node => node.props.label === label);
  const link = label => tree.root.findAllByType('Link').find(node => node.props.label === label);
  const tab = index => tree.root.findAllByType('Pressable').filter(node => node.props.accessibilityRole === 'tab')[index];
  const rows = () => tree.root.findAllByType('Pressable').filter(node => node.props.accessibilityLabel);
  const hasText = text => tree.root.findAll(node => node.type === 'ReviewText' || node.type === 'Text')
    .some(node => React.Children.toArray(node.props.children).join('') === text);
  const alert = () => tree.root.findByType(mocks['@/components/inline-alert'].InlineAlert);
  const disclosure = () => alert().findByType('Pressable');
  const details = () => alert().findAllByType('ReviewText').map(node => node.props.children);
  assert.ok(hasText('Incomplete months excluded'));
  assert.deepEqual(details(), []);
  await act(async () => disclosure().props.onPress());
  assert.deepEqual(details(), ['May', 'Missing statement', 'Dec', 'In progress']);
  assert.ok(hasText('₱644300.00'));
  assert.ok(hasText('of ₱657500.00 planned'));
  await act(async () => tab(1).props.onPress());
  assert.ok(hasText('10 complete months'));
  assert.equal(disclosure().props.accessibilityState.expanded, true);
  await act(async () => disclosure().props.onPress());
  assert.deepEqual(details(), []);
  assert.ok(hasText('₱644300.00'));
  assert.ok(hasText('of ₱657500.00 planned'));
  assert.match(rows().find(row => row.props.accessibilityLabel.startsWith('Food,')).props.accessibilityLabel,
    /Food, actual ₱113300\.00, budget ₱97500\.00, 15800\.00 over/u);
  await act(async () => tab(0).props.onPress());
  assert.match(rows()[0].props.accessibilityLabel, /May 2026, Missing statement, Plan ₱20000\.00/u);
  assert.match(rows()[1].props.accessibilityLabel, /November 2026, ₱14500\.00, of ₱10000\.00, Over budget/u);
  assert.ok(tree.root.findAllByType('View').some(node => node.props.style?.backgroundColor === 'excess' && node.props.style.width === '11.25%'));
  await act(async () => rows()[1].props.onPress());
  await act(async () => action('Previous year').props.onPress());
  assert.ok(hasText('2025'));
  await act(async () => action('All categories').props.onPress());
  await act(async () => link('Food').props.onPress());
  await act(async () => tab(2).props.onPress());
  assert.ok(action('Food'));
  assert.ok(hasText('₱117000.00'));
  assert.ok(hasText('2025'));
  await act(async () => tab(1).props.onPress());
  assert.equal(rows()[0].props.accessibilityLabel.split(',')[0], 'Bills');
  for (const [order, expected] of [
    ['Largest overrun', ['Food', 'Housing', 'Bills']],
    ['Largest unused allocation', ['Bills', 'Housing', 'Food']],
    ['Alphabetical', ['Bills', 'Food', 'Housing']],
  ]) {
    const sort = tree.root.findAllByType('Action').find(node => node.props.accessibilityLabel?.startsWith('Sort categories'));
    await act(async () => sort.props.onPress());
    await act(async () => link(order).props.onPress());
    assert.deepEqual(rows().map(node => node.props.accessibilityLabel.split(',')[0]), expected);
  }
  await act(async () => rows()[1].props.onPress());
  assert.deepEqual(visits, ['2026-11', '1']);
  await act(async () => tab(0).props.onPress());
  assert.ok(action('Food'));
  await act(async () => tab(1).props.onPress());
  assert.ok(action('Alphabetical'));
});

test('Budget opens planning and its shortcut opens Forecast while Reports starts in Spending', async t => {
  const routes = [];
  let params = {};
  const routeMocks = {
    'expo-router': {
      useRouter: () => ({ push: route => routes.push(route), back: () => routes.pop() }),
      useLocalSearchParams: () => params,
      useFocusEffect: () => {},
    },
    '@/application/spaces/provider': { useSpaces: () => ({ active: { id: '7' } }) },
    '@/components/review-header': { ReviewHeader: 'Header' },
    '@/components/space-status': { SpaceStatus: 'SpaceStatus' },
    '@/features/reports/annual-report-entry': { AnnualReportEntry: 'Report' },
    '@/features/categories/scheduled-budget-view': { BudgetPlanView: 'Plan', currentBudgetMonth: () => '2026-12' },
    '@/features/categories/use-budget-plan': { useBudgetPlan: () => ({ state: { data: [], error: null } }) },
  };
  const [Budget, Reports, AnnualReport] = await Promise.all([
    '../../app/(app)/(tabs)/budget.tsx',
    '../../app/(app)/(tabs)/reports.tsx',
    '../../app/(app)/annual-report.tsx',
  ].map(async file => (await loadComponent(file, routeMocks)).default));
  let tree;
  await act(async () => { tree = create(React.createElement(Budget)); });
  t.after(() => act(async () => tree.unmount()));
  const planning = tree.root.findByType('Plan');
  assert.equal(planning.props.month, '2026-12');
  await act(async () => planning.props.onForecast());
  assert.deepEqual(routes, [{ pathname: '/annual-report', params: { sourceSpaceId: '7' } }]);
  params = routes[0].params;
  await act(async () => tree.update(React.createElement(AnnualReport)));
  assert.equal(tree.root.findByType('Report').props.mode, 'Forecast');
  assert.equal(tree.root.findByType('Report').props.accessMessage, undefined);
  await act(async () => tree.update(React.createElement(Reports)));
  assert.equal(tree.root.findByType('Report').props.mode, 'Spending');
  params = { sourceSpaceId: '7', year: '2025', categoryId: '1' };
  await act(async () => tree.update(React.createElement(AnnualReport)));
  assert.equal(tree.root.findByType('Report').props.mode, 'Spending');
  assert.equal(tree.root.findByType('Report').props.initialYear, '2025');
  assert.equal(tree.root.findByType('Report').props.initialCategoryId, '1');
});

test('Category drill-down passes the selected year and Category to nested monthly investigation', async t => {
  const routes = [];
  const options = { scope: { spaceId: '7', generation: 1 } };
  const reportWithCategoryMonths = {
    ...report,
    categories: report.categories.map(category => ({ ...category, months: report.months })),
  };
  const { AnnualReportEntry } = await loadComponent('./annual-report-entry.tsx', {
    'expo-router': { useRouter: () => ({ push: route => routes.push(route) }) },
    '@/application/spaces/provider': { useSpaces: () => ({ active: { id: '7' } }) },
    '@/application/authorized-client': { useAuthorizedClient: () => options },
    '@/api/monthly-review-api-client': {},
    '@/features/home/use-focused-review-data': { useFocusedReviewData: () => ({ value: reportWithCategoryMonths }) },
    '@/components/screen': { Screen: 'Screen' },
  });
  let tree;
  await act(async () => { tree = create(React.createElement(AnnualReportEntry, { mode: 'Categories', initialYear: '2026' })); });
  t.after(() => act(async () => tree.unmount()));
  const food = tree.root.findAllByType('Pressable').find(row => row.props.accessibilityLabel?.startsWith('Food,'));
  await act(async () => food.props.onPress());
  assert.deepEqual(routes.pop(), {
    pathname: '/annual-report', params: { sourceSpaceId: '7', year: '2026', categoryId: '1' },
  });

  // A pushed report is its own route instance and receives the selected Category.
  let detail;
  await act(async () => { detail = create(React.createElement(AnnualReportEntry, { mode: 'Spending', initialYear: '2026', initialCategoryId: '1' })); });
  t.after(() => act(async () => detail.unmount()));
  const month = detail.root.findAllByType('Pressable').find(row => row.props.accessibilityLabel?.startsWith('November'));
  await act(async () => month.props.onPress());
  assert.deepEqual(routes.pop(), {
    pathname: '/category-investigation', params: { spaceId: '7', month: '2026-11', categoryId: '1' },
  });
  assert.equal(tree.root.findAllByType('Pressable').find(row => row.props.accessibilityLabel?.startsWith('Food,')), food);
});
