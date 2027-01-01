import * as theme from '../../constants/theme.ts';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import React from 'react';
import { act, create } from 'react-test-renderer';
import { build } from 'esbuild';
import { coverageReasons } from '../../api/financial-accounts-api-client.ts';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const require = createRequire(import.meta.url);
const built = await build({
  entryPoints: [fileURLToPath(new URL('./coverage-details-view.tsx', import.meta.url))],
  bundle: true, write: false, platform: 'node', format: 'cjs', jsx: 'automatic', packages: 'external',
  plugins: [{ name: 'boundaries', setup(builder) {
    builder.onResolve({ filter: /^@\/|^\.\/month-picker-sheet$/ }, ({ path }) => ({ path, external: true }));
  } }],
});
const module = { exports: {} };
new Function('require', 'module', built.outputFiles[0].text)(name => {
  if (name === '@/constants/theme') return theme;
  if (name === 'react-native') return { View: 'View' };
  if (name === '@/api/financial-accounts-api-client') return { coverageReasons, financialAccountLabel: account => account.nickname };
  if (name === '@/components/buttons') return { CompactAction: 'Action', PrimaryButton: 'Action', SecondaryButton: 'Action' };
  if (name === '@/components/screen') return { BodyText: 'BodyText', SupportingText: 'SupportingText' };
  if (name === '@/components/choice-sheet') return { ChoiceSheet: ({ visible, children }) => visible ? children : null };
  if (name === '@/components/design-surface') return { DesignSurface: 'Surface' };
  if (name === './month-picker-sheet') return { CoverageMark: 'Mark', coverageLabels: { complete: 'Complete', incomplete: 'Incomplete' } };
  return require(name);
}, module);

test('confirmation requires a selected reason and revocation is scoped to its evidence', async t => {
  const gap = { fromDate: '2026-11-16', toDate: '2026-11-30' };
  const confirmed = { ...gap, accountId: '4', reason: 'no_activity', id: '5' };
  const calls = [];
  function Fixture() {
    const [active, setActive] = React.useState(null);
    return React.createElement(module.exports.CoverageDetailsView, {
      coverage: { status: active ? 'complete' : 'incomplete', accounts: [
        { accountId: '4', gaps: active ? [] : [gap], statements: [], confirmations: active ? [gap] : [] },
      ] },
      accounts: [{ id: '4', nickname: 'Second card' }], confirmations: active ? [active] : [],
      onConfirm: async (...args) => { calls.push(args); setActive({ ...confirmed, reason: args[2] }); },
      onRevoke: async item => { calls.push(item); setActive(null); },
    });
  }
  let tree;
  await act(async () => { tree = create(React.createElement(Fixture)); });
  t.after(async () => { await act(async () => tree.unmount()); });
  const action = label => tree.root.findAllByType('Action').find(node => node.props.label === label);
  assert.ok(tree.root.findAllByType('BodyText').some(node => node.children.join('') === '0 of 1 account complete'));
  await act(async () => action('Confirm gap').props.onPress());
  assert.equal(action('Confirm Nov 16–30').props.disabled, true);
  const choices = tree.root.findAllByType('Action').filter(node => node.props.variant === 'segmented');
  assert.deepEqual(choices.map(node => node.props.label), [
    'No activity during these dates',
    'All expenses for these dates are already recorded',
    'I checked the records and confirmed coverage myself',
  ]);
  for (const [code, label] of Object.entries(coverageReasons)) {
    await act(async () => action(label).props.onPress());
    assert.equal(action(label).props.selected, true);
    assert.equal(action('Confirm Nov 16–30').props.disabled, false);
    await act(async () => action('Confirm Nov 16–30').props.onPress());
    assert.deepEqual(calls.at(-1), ['4', gap, code]);
    await act(async () => action('Revoke confirmation').props.onPress());
    assert.deepEqual(calls.at(-1), ['4', gap, code]);
    await act(async () => tree.root.findAllByType('Action').filter(node => node.props.label === 'Revoke confirmation').at(-1).props.onPress());
    assert.deepEqual(calls.at(-1), { ...confirmed, reason: code });
    assert.ok(action('Confirm gap'));
    await act(async () => action('Confirm gap').props.onPress());
    assert.equal(action('Confirm Nov 16–30').props.disabled, true);
  }
});
