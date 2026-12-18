import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { parseUiArgs } from './commands/ui.mjs';
import { chooseFixturePort, restoreFixtureState, selectFixtureDevice } from './commands/ui-device.mjs';
import { REPO_ROOT } from './lib/config.mjs';

const catalog = ['spending', 'categories'].map((name) => ({ id: 'annual-report.' + name, description: name }));
const parse = (...argv) => parseUiArgs(argv, () => catalog);

test('lists scenarios offline and expands the capture matrix in request order', () => {
  assert.deepEqual(parse('list', '--json').scenarios, catalog);
  const result = parse('capture', '--scenario', catalog[1].id, '--scenario', catalog[0].id,
    '--theme', 'both', '--width', '360', '--font-scale', '1.3');
  assert.equal(result.width, 360);
  assert.equal(result.fontScale, 1.3);
  assert.deepEqual(result.matrix, [catalog[1], catalog[0]].flatMap(({ id }) => (
    ['light', 'dark'].map((theme) => ({ scenario: id, theme }))
  )));
});

test('rejects malformed requests before discovery', () => {
  assert.throws(() => parse('capture', '--scenario', 'bogus'), /Unknown fixture scenario/);
  assert.throws(() => parse('preview', '--scenario', catalog[0].id, '--theme', 'both'), /Unsupported theme/);
  assert.throws(() => parse('preview', '--scenario', catalog[0].id, '--width', '0'), /Invalid --width/);
  assert.throws(() => parse('capture', '--scenario', catalog[0].id, '--font-scale', 'Infinity'), /Invalid --font-scale/);
  assert.throws(() => parse('restore', '--serial', 'device-123'), /Unsupported Android emulator/);
  assert.throws(() => parse('list', '--serial', 'emulator-5554'), /Unknown option/);
  assert.throws(() => parse('preview', '--scenario', catalog[0].id, '--scenario', catalog[0].id), /exactly one/);
});

test('root CLI dispatches ui help and invalid JSON commands offline', () => {
  const cli = join(REPO_ROOT, 'scripts/cli.mjs');
  assert.match(execFileSync(process.execPath, [cli, 'ui', '--help'], { encoding: 'utf8' }), /preview --scenario/);
  assert.throws(() => execFileSync(process.execPath, [cli, 'ui', 'restore', '--serial', 'bad', '--json']), (error) => {
    assert.equal(error.status, 2);
    assert.match(JSON.parse(error.stdout).error, /Unsupported Android emulator serial/);
    return true;
  });
});

test('targets only booted Android emulators and refuses ambiguity', () => {
  const emulators = ['emulator-5554', 'emulator-5556', 'physical-device'].map((serial) => ({ serial, state: 'device' }));
  const discovery = { adbAvailable: true, emulators };
  assert.throws(() => selectFixtureDevice(discovery, undefined, () => true), /Multiple booted emulators/);
  assert.equal(selectFixtureDevice(discovery, 'emulator-5554', () => true), 'emulator-5554');
  assert.equal(selectFixtureDevice(discovery, undefined, (serial) => serial === 'emulator-5556'), 'emulator-5556');
  assert.throws(() => selectFixtureDevice(discovery, 'physical-device', () => true), /No matching/);
});

test('fixture Metro skips occupied host ports and existing reverse mappings', async () => {
  const adb = async (args) => {
    assert.deepEqual(args, ['reverse', '--list']);
    return 'host tcp:34001 tcp:8081';
  };
  const port = await chooseFixturePort(adb, {
    candidates: [34000, 34001, 34002],
    probe: async (candidate) => candidate === 34000 ? 'EADDRINUSE' : null,
  });
  assert.equal(port, 34002);
});

function recovery(t) {
  const directory = mkdtempSync(join(tmpdir(), 'ui-fixtures-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, 'journal.json');
  const state = {
    device: { avd: 'Pixel_10', boot: 'boot' },
    changes: [
      { key: 'density', original: '390', expected: '480' },
      { key: 'fontScale', original: null, expected: '1.3' },
    ],
    metro: { pid: 1234, identity: 'process-start' },
    reverse: { port: 34000 },
  };
  writeFileSync(path, JSON.stringify(state));
  const device = { density: '480', fontScale: '1.3', metro: true, reverse: 'tcp:34000' };
  const mutations = [];
  const adb = async (args) => {
    switch (args.join(' ')) {
      case 'shell wm size': return 'Physical size: 1080x2400';
      case 'shell wm density': return 'Physical density: 420\nOverride density: ' + device.density;
      case 'shell settings get system font_scale': return device.fontScale;
      case 'reverse --list': return 'host tcp:8081 tcp:8081\n' + (device.reverse ? 'host tcp:34000 ' + device.reverse : '');
      case 'reverse --remove tcp:34000': device.reverse = null; break;
      case 'shell settings delete system font_scale': device.fontScale = 'null'; break;
      case 'shell wm density 390': device.density = '390'; break;
      default: assert.fail('Unexpected adb operation ' + args.join(' '));
    }
    mutations.push(args.join(' '));
  };
  const restore = (overrides) => restoreFixtureState({
    adb, state, path, identify: async () => state.device, identifyProcess: () => state.metro.identity,
    alive: () => device.metro, stopProcess: async () => { device.metro = false; mutations.push('stop Metro'); },
    ...overrides,
  });
  return { path, device, restore, mutations };
}

test('recovery after interruption restores only owned resources and recorded overrides in reverse order', async (t) => {
  const { restore, mutations, path } = recovery(t);
  await restore();
  assert.deepEqual(mutations, [
    'reverse --remove tcp:34000', 'stop Metro', 'shell settings delete system font_scale', 'shell wm density 390',
  ]);
  assert.equal(existsSync(path), false);
  await restore();
  assert.equal(mutations.length, 4);
});

test('recovery keeps the journal and leaves device untouched when identity or a setting conflicts', async (t) => {
  const { restore, mutations, device, path } = recovery(t);
  await assert.rejects(restore({ identify: async () => ({ avd: 'Pixel_10', boot: 'other' }) }), /identity differs/);
  await assert.rejects(restore({ identifyProcess: () => 'recycled-pid' }), /process identity differs/);
  device.reverse = 'tcp:8081';
  await assert.rejects(restore(), /Conflicting ADB reverse mapping/);
  device.density = '400';
  await assert.rejects(restore(), /Conflicting Android density/);
  assert.equal(existsSync(path), true);
  assert.deepEqual(mutations, []);
});
