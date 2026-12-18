import assert from 'node:assert/strict';
import test from 'node:test';
import { androidFrameState, fixtureMarker, verifyFixtureFrame, waitForRequest } from './lib/ui-frame.mjs';

const request = { requestId: 'fresh', scenario: 'annual-report.spending', theme: 'light' };
const settings = { width: 360, fontScale: 1.3, density: 480 };
const ready = { foreground: true, marker: fixtureMarker(request), settings, activity: 'activity-a' };
const image = Buffer.from('screenshot');

function verify(readState, options) {
  return verifyFixtureFrame({ request, expectedSettings: settings, intervalMs: 1,
    timeoutMs: 1000, screenshot: async () => image, readState, ...options });
}

test('capture ignores stale requests and verifies the effective settings before and after', async () => {
  const states = [{ ...ready, marker: fixtureMarker({ ...request, requestId: 'stale' }) },
    { ...ready, settings: { ...settings, width: 361 } }, ready, ready];
  let screenshots = 0;
  assert.deepEqual(await verify(async () => states.shift(), {
    screenshot: async () => {
      screenshots++;
      assert.deepEqual(states, [ready]);
      return image;
    },
  }), { png: image, settings });
  assert.equal(screenshots, 1);
});

test('a stale marker times out without taking a screenshot', async () => {
  await assert.rejects(verify(async () => ({ ...ready, marker: 'stale' }), {
    timeoutMs: 20, screenshot: () => assert.fail('Unverified screenshot attempted'),
  }), /Timed out waiting/);
});

test('capture discards a screenshot when Android restarts the activity or returns to the launcher', async () => {
  for (const after of [{ ...ready, activity: 'activity-b' }, { foreground: false }]) {
    const states = [ready, after];
    await assert.rejects(verify(async () => states.shift()), /changed during capture/);
  }
});

test('capture stops if the fixture app or Metro exits before readiness', async () => {
  const states = [{ ...ready, marker: undefined }, { foreground: false }];
  const screenshot = () => assert.fail('Unverified screenshot attempted');
  await assert.rejects(verify(async () => states.shift(), { screenshot }), /left the foreground/);
  await assert.rejects(verify(async () => ready, { checkAlive: () => false, screenshot }), /Metro exited/);
});

test('Android frame state requires foreground ownership and retains a stable activity token', async () => {
  const packageName = 'app.example';
  const outputs = [
    'mCurrentFocus=Window{123 u0 app.example/app.example.MainActivity}',
    'topResumedActivity=ActivityRecord{456 u0 app.example/.MainActivity t123}',
    `<?xml version="1.0"?><node content-desc="${ready.marker}" />`,
  ];
  const readState = androidFrameState({ packageName, readSettings: async () => settings,
    adb: async ([command, , service]) => command === 'exec-out' ? outputs[2] :
      outputs[service === 'window' ? 0 : 1],
  });
  assert.deepEqual(await readState({}), { foreground: true, marker: ready.marker, settings,
    activity: '123 u0 app.example/app.example.MainActivity|456 u0 app.example/.MainActivity t123' });
  const focusedApp = 'mFocusedApp=ActivityRecord{456 u0 app.example/.MainActivity t123}';
  outputs[0] = 'mCurrentFocus=null\n' + focusedApp;
  outputs[1] = '  ResumedActivity: ActivityRecord{456 u0 app.example/.MainActivity t123}\r\n';
  assert.deepEqual(await readState({}), { foreground: true, marker: ready.marker, settings,
    activity: '456 u0 app.example/.MainActivity t123' });
  outputs[0] = 'mCurrentFocus=Window{123 u0 launcher/.MainActivity}\n' + focusedApp;
  assert.deepEqual(await readState({}), { foreground: false });
  outputs[1] += '\nmCurrentFocus=null\n' + focusedApp;
  outputs[0] = '';
  assert.deepEqual(await readState({}), { foreground: true, marker: ready.marker, settings,
    activity: '456 u0 app.example/.MainActivity t123' });
  [outputs[0], outputs[1]] = [outputs[1], ''];
  assert.deepEqual(await readState({}), { foreground: true, marker: ready.marker, settings,
    activity: '456 u0 app.example/.MainActivity t123' });
});

test('readiness redelivers before a potentially slow accessibility dump', async () => {
  let delivered = false;
  let dumps = 0;
  const state = await waitForRequest({
    packageName: 'app.example', request, expectedSettings: settings, intervalMs: 1,
    readSettings: async () => settings,
    deliver: async (selection) => {
      assert.deepEqual(selection, request);
      delivered = true;
    },
    adb: async ([command, , service], options) => {
      if (command !== 'exec-out') return service === 'window'
        ? 'mCurrentFocus=null\nmFocusedApp=ActivityRecord{456 u0 app.example/.MainActivity t123}'
        : 'topResumedActivity=ActivityRecord{456 u0 app.example/.MainActivity t123}';
      assert.equal(delivered, true);
      assert.ok(options.timeoutMs <= 7_000);
      if (++dumps === 1) throw new Error('null root node returned by UiTestAutomationBridge');
      if (dumps === 2) throw new Error('could not get idle state');
      return `<node content-desc="${ready.marker}" />`;
    },
  });
  assert.equal(state.marker, ready.marker);
  assert.equal(dumps, 3);
});
