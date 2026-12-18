import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import React, { act } from 'react';
import { create } from 'react-test-renderer';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const frames = new Map();
let frameId = 0;
globalThis.requestAnimationFrame = callback => {
  frames.set(++frameId, callback);
  return frameId;
};
globalThis.cancelAnimationFrame = id => frames.delete(id);

test('fixture readiness follows layout and a fresh request restores fixed report state in both appearances', async t => {
  let receive;
  let tree;
  const light = { canvas: 'light canvas' };
  const dark = { canvas: 'dark canvas' };
  const themeContext = React.createContext(null);
  const custom = {
    'expo-linking': {
      addEventListener: (_, callback) => {
        receive = url => callback({ url });
        return { remove: () => { receive = undefined; } };
      },
      getInitialURL: async () => null,
    },
    'expo-splash-screen': { hide() {} },
    'expo-status-bar': { StatusBar: 'StatusBar' },
    'react-native': {
      View: 'View', StyleSheet: { create: styles => styles },
      useWindowDimensions: () => ({ width: 360, height: 800, fontScale: 1.3 }),
    },
    '@/components/screen': { Screen: 'Screen', SupportingText: 'SupportingText' },
    '@/components/choice-sheet': { ChoiceSheet: 'ChoiceSheet' },
    '@/constants/theme': { fontFamily: {}, paletteFor: scheme => ({ light, dark })[scheme] },
    '@/navigation/app-theme': {
      AppThemeProvider: ({ theme, children }) => React.createElement(themeContext.Provider, { value: theme }, children),
      useAppFonts: () => [true, null],
    },
    '@/features/reports/annual-report-view': {
      AnnualReportView: props => React.createElement('AnnualReport', { ...props, theme: React.useContext(themeContext) }),
    },
    '@/features/reports/annual-report-status': { AnnualReportStatus: 'ReportStatus' },
  };
  const imports = Object.keys(custom);
  const compiled = await build({
    entryPoints: [fileURLToPath(new URL('./root.tsx', import.meta.url))],
    bundle: true, write: false, platform: 'node', format: 'cjs', jsx: 'automatic', metafile: true,
    external: ['react', 'react/jsx-runtime', ...imports],
    define: { __DEV__: 'true', 'process.env.EXPO_PUBLIC_UI_FIXTURES': '"1"' },
  });
  const module = { exports: {} };
  new Function('require', 'module', compiled.outputFiles[0].text)(
    name => {
      if (Object.hasOwn(custom, name)) return custom[name];
      assert.ok(name === 'react' || name === 'react/jsx-runtime', name);
      return require(name);
    }, module,
  );
  for (const path of Object.keys(compiled.metafile.inputs)) assert.match(path, /dev\/fixtures\//u);
  await act(async () => { tree = create(React.createElement(module.exports.default)); });
  t.after(() => act(async () => tree.unmount()));

  const start = (scenario, theme, requestId) => act(async () =>
    receive('spendeazymobile://ui-fixture?scenario=annual-report.' + scenario + '&theme=' + theme + '&requestId=' + requestId));
  const view = () => tree.root.findByType('AnnualReport').props;
  const markers = () => tree.root.findAllByType('View').flatMap(node => node.props.testID ?? []);
  const frame = () => act(async () => {
    const pending = [...frames.values()];
    frames.clear();
    for (const callback of pending) callback();
  });
  assert.equal(tree.root.findAllByType('AnnualReport').length, 0);

  await start('spending', 'dark', 'a');
  assert.equal(view().mode, 'Spending');
  assert.equal(view().year, '2026');
  assert.equal(view().theme.palette, dark);
  const totals = view().report.comparison;
  assert.equal(view().report.completeMonthCount, 5);
  assert.deepEqual(markers(), []);
  await act(async () => tree.root.findAllByType('View').find(node => node.props.onLayout).props.onLayout());
  await frame();
  assert.deepEqual(markers(), []);
  await frame();
  assert.deepEqual(markers(), ['ui-fixture-ready:a:annual-report.spending:dark']);

  await act(async () => view().onYear('2025'));
  assert.equal(view().year, '2025');
  assert.notDeepEqual(view().report.comparison, totals);
  await start('spending', 'dark', 'a');
  assert.equal(view().year, '2025');
  await start('spending', 'light', 'b');
  assert.equal(view().year, '2026');
  assert.deepEqual(view().report.comparison, totals);
  assert.equal(view().theme.palette, light);
  assert.deepEqual(markers(), []);

  await start('categories', 'dark', 'c');
  assert.equal(view().mode, 'Categories');
  await act(async () => view().onCategoryRow('1'));
  assert.equal(view().categoryId, '1');
  assert.equal(view().mode, 'Spending');
  await start('forecast', 'light', 'd');
  assert.equal(view().mode, 'Forecast');
  assert.equal(view().categoryId, undefined);
  await start('empty', 'light', 'e');
  assert.equal(view().report.completeMonthCount, 0);
  await start('loading', 'light', 'f');
  assert.equal(view().report, undefined);
  assert.equal(tree.root.findByType('ReportStatus').props.failed, false);
  await start('error', 'light', 'g');
  assert.equal(tree.root.findByType('ReportStatus').props.failed, true);
  await act(async () => tree.root.findByType('ReportStatus').props.onRetry());
  assert.deepEqual(view().report.comparison, totals);
});
