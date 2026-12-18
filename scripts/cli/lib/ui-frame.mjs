import { execFile } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { promisify } from 'node:util';

const exec = promisify(execFile);

export function fixtureMarker({ requestId, scenario, theme }) {
  return `ui-fixture-ready:${requestId}:${scenario}:${theme}`;
}

function matches(state, request, expectedSettings) {
  return state.foreground && state.marker === fixtureMarker(request) &&
    Object.entries(expectedSettings).every(([key, value]) => value === state.settings?.[key]);
}

async function verify({ request, expectedSettings, readState, screenshot, deliver, checkAlive, signal,
  timeoutMs = 45_000, intervalMs = 250 }) {
  const timeout = AbortSignal.timeout(timeoutMs);
  const bounded = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const deadline = performance.now() + timeoutMs;
  let lastState;
  const options = () => {
    bounded.throwIfAborted();
    if (checkAlive && !checkAlive()) throw new Error('Fixture Metro exited.');
    return { signal: bounded, timeoutMs: Math.max(1, Math.ceil(deadline - performance.now())) };
  };

  try {
    let sawForeground = false;
    let nextDelivery = 0;
    while (true) {
      const before = await readState({
        ...options(),
        onForeground: async () => {
          lastState = { foreground: true };
          if (!deliver || performance.now() < nextDelivery) return;
          await deliver(request, options());
          nextDelivery = performance.now() + 2_000;
        },
      });
      lastState = before;
      options();
      if (matches(before, request, expectedSettings)) {
        if (!screenshot) return before;
        const png = await screenshot(options());
        const after = await readState(options());
        options();
        if (!matches(after, request, expectedSettings) || before.activity !== after.activity) {
          throw new Error('Fixture marker, activity or display settings changed during capture.');
        }
        return { png, settings: after.settings };
      }
      if (sawForeground && !before.foreground) throw new Error('Fixture app left the foreground.');
      sawForeground ||= before.foreground;
      await delay(intervalMs, undefined, { signal: bounded });
    }
  } catch (error) {
    if (timeout.aborted && !signal?.aborted) {
      const reason = lastState?.foreground
        ? (lastState.marker ? 'last marker ' + lastState.marker : 'no fixture marker visible')
        : 'fixture activity foreground could not be verified';
      throw new Error(`Timed out waiting for a verified frame for ${request.scenario} (${request.theme}): ${reason}.`);
    }
    throw error;
  }
}

export function verifyFixtureFrame(options) {
  return verify(options);
}

function focusedActivity(windowState, activityState, packageName) {
  const displayState = /^\s*mCurrentFocus=/m.test(windowState) ? windowState : activityState;
  const focused = displayState.match(/^\s*mCurrentFocus=Window\{([^}]+)\}/m)?.[1];
  const taskState = activityState + '\n' + windowState;
  const resumed = taskState.match(/^\s*topResumedActivity\s*[:=]\s*ActivityRecord\{([^}]+)\}/m)?.[1] ??
    taskState.match(/^\s*(?:mResumedActivity|ResumedActivity)\s*[:=]\s*ActivityRecord\{([^}]+)\}/m)?.[1];
  const component = (record) => {
    const parts = record?.match(/\s(u\d+)\s+([^\s/]+)\/(\S+)/);
    if (!parts) return null;
    const [, user, app, activity] = parts;
    return { user, app, activity: activity.startsWith('.') ? app + activity : activity };
  };
  const resumedComponent = component(resumed);
  if (resumedComponent?.app !== packageName) return null;
  if (focused) {
    const window = component(focused);
    return window?.user === resumedComponent.user && window.app === packageName &&
      window.activity === resumedComponent.activity ? `${focused}|${resumed}` : null;
  }
  // Some Android versions expose only the focused activity in this dump.
  const focusedApp = displayState.match(/^\s*mFocusedApp=ActivityRecord\{([^}]+)\}/m)?.[1];
  return focusedApp === resumed ? resumed : null;
}

export function androidFrameState({ adb, packageName, readSettings }) {
  return async ({ signal, timeoutMs = 15_000, onForeground }) => {
    const deadline = performance.now() + timeoutMs;
    const options = () => {
      signal?.throwIfAborted();
      return { signal, timeoutMs: Math.max(1, Math.ceil(deadline - performance.now())) };
    };
    const activity = async () => {
      const windows = await adb(['shell', 'dumpsys', 'window', 'displays'], options());
      const activities = await adb(['shell', 'dumpsys', 'activity', 'activities'], options());
      return focusedActivity(windows, activities, packageName);
    };

    const before = await activity();
    if (!before) return { foreground: false };
    await onForeground?.();
    let xml = '';
    try {
      const budget = options();
      xml = await adb(['exec-out', 'uiautomator', 'dump', '/dev/tty'],
        { ...budget, timeoutMs: Math.min(budget.timeoutMs, 7_000) });
    } catch (error) {
      if (!/could not get idle state|timed out|null root node returned/i.test(error.message)) throw error;
    }
    const settings = await readSettings(options());
    const after = await activity();
    const marker = xml.match(/\bcontent-desc="(ui-fixture-ready:[^"]+)"/)?.[1];
    return { foreground: Boolean(after), marker: before === after ? marker : undefined, activity: after, settings };
  };
}

export function waitForRequest(options) {
  return verify({ ...options, readState: androidFrameState(options) });
}

export function captureAndroidPng(serial, { signal, timeoutMs }) {
  return exec('adb', ['-s', serial, 'exec-out', 'screencap', '-p'], {
    encoding: 'buffer', maxBuffer: 32 * 1024 * 1024, windowsHide: true, signal, timeout: timeoutMs,
  }).then(({ stdout }) => stdout);
}
