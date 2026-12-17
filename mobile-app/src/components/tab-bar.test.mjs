import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import React from 'react';
import { act, create } from 'react-test-renderer';
import { build } from 'esbuild';
import { palette } from '../constants/theme.ts';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const require = createRequire(import.meta.url);
let recovering = false;
let fontScale = 1;
let width = 390;
const listeners = new Set();
const destinations = [];
const compiled = await build({
  entryPoints: [fileURLToPath(new URL('./tab-bar.tsx', import.meta.url))],
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external', jsx: 'automatic',
  plugins: [{ name: 'boundaries', setup(builder) {
    builder.onResolve({ filter: /^@\// }, ({ path }) => ({ path, external: true }));
  } }],
});
const module = { exports: {} };
new Function('require', 'module', compiled.outputFiles[0].text)(name => {
  if (name === 'expo-router') return { useRouter: () => ({ push: path => destinations.push(path) }), usePathname: () => '/' };
  if (name === 'react-native-reanimated') return {
    __esModule: true,
    default: { View: 'AnimatedView' },
    useSharedValue: initial => ({ value: initial }),
    useAnimatedStyle: factory => factory(),
    withSpring: value => value,
  };
  if (name === 'lucide-react-native') return new Proxy({}, { get: (_, icon) => icon });
  if (name === 'react-native') return { Pressable: 'Pressable', Text: 'Text', View: 'View', useWindowDimensions: () => ({ width, fontScale }) };
  if (name === 'react-native-safe-area-context') return { useSafeAreaInsets: () => ({ bottom: 34 }) };
  if (name === '@/components/design-surface') return { DesignSurface: 'Surface', SelectedTabBackground: 'Selection' };
  if (name === '@/constants/theme') return { controlSize: {}, radius: {}, space: {} };
  if (name === '@/navigation/app-theme') return { useAppTheme: () => ({ palette: palette.light, fonts: { medium: 'Manrope Medium', semibold: 'Manrope Semibold' } }) };
  if (name === '@/application/session-runtime') return { session: { confirmation: {
    subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener); },
    hasReceipt: () => recovering,
  } } };
  return require(name);
}, module);

test('a retained receipt keeps browsing tabs visible and replaces Add with recovery until acknowledgment', async () => {
  const state = { index: 0, routes: ['index', 'expenses', 'budget', 'reports'].map(name => ({ name, key: name })) };
  const navigated = [];
  let tree;
  await act(async () => { tree = create(React.createElement(module.exports.SpendeazyTabBar, { state, navigateToTab: key => navigated.push(key) })); });
  const home = tree.root.findByProps({ accessibilityLabel: 'Home', accessibilityRole: 'tab' });
  assert.deepEqual(home.props.accessibilityState, { selected: true });
  assert.equal(home.findAllByType('House').length, 1);
  const action = label => tree.root.findByProps({ accessibilityLabel: label, accessibilityRole: 'button' });
  await act(async () => action('Add').props.onPress());
  assert.equal(destinations.at(-1), '/add');
  await act(async () => { recovering = true; for (const listener of listeners) listener(); });
  assert.equal(tree.root.findAllByProps({ accessibilityRole: 'tab' }).length, 4);
  await act(async () => tree.root.findByProps({ accessibilityLabel: 'Reports', accessibilityRole: 'tab' }).props.onPress());
  assert.deepEqual(navigated, ['reports']);
  assert.equal(tree.root.findAllByProps({ accessibilityLabel: 'Add' }).length, 0);
  await act(async () => action('Check import status').props.onPress());
  assert.equal(destinations.at(-1), '/import-statement');
  await act(async () => { recovering = false; for (const listener of listeners) listener(); });
  assert.ok(action('Add'));
  await act(async () => tree.unmount());
});


test('the tab bar retains accessible names and action order at large type on a narrow screen', async () => {
  width = 320;
  fontScale = 2;
  let tree;
  await act(async () => { tree = create(React.createElement(module.exports.TabBarView, {
    current: 'budget', recovering: true, onSelectTab() {}, onAdd() {},
  })); });
  const controls = tree.root.findAllByType('Pressable');
  assert.deepEqual(controls.map(control => control.props.accessibilityLabel),
    ['Home', 'Expenses', 'Budget', 'Reports', 'Check import status']);
  assert.equal(controls[2].props.accessibilityState.selected, true);
  assert.equal(tree.root.findAllByType('Text').length, 0);
  await act(async () => tree.unmount());
});

function luminance(hex) {
  const channels = [1, 3, 5].map(offset => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

test('shared text, status and action colors have contrast in both themes', () => {
  for (const [scheme, colors] of Object.entries(palette)) {
    const pairs = [
      ['textPrimary', 'canvas'],
      ['textSecondary', 'surfaceModal'],
      ['textSecondary', 'navigation'],
      ['brandPrimary', 'selectedSpace'],
      ['statePositive', 'sharedCard'],
      ['stateWarning', 'sharedCard'],
      ['stateNegative', 'sharedCard'],
      ['onBrand', 'brandPrimary'],
      ['onNegative', 'stateNegative'],
      ['onAdd', 'add'],
    ];
    for (const [foreground, background] of pairs) {
      const values = [luminance(colors[foreground]), luminance(colors[background])];
      const ratio = (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
      assert.ok(ratio >= 4.5, `${scheme} ${foreground} on ${background} has ${ratio.toFixed(2)}:1 contrast`);
    }
  }
});
