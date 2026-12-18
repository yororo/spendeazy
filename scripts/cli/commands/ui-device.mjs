import { randomInt, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { listEmulators, isEmulatorBooted, selectDevice } from './stack.mjs';
import { ANDROID_PACKAGE, LOCAL_DIR, REPO_ROOT } from '../lib/config.mjs';
import { CliError, EXIT, emitResult } from '../lib/output.mjs';
import { httpGetText, isPidAlive, killProcessTree, probePortBind, processIdentity, runAsync, spawnDetached, waitFor } from '../lib/proc.mjs';

const uiDir = resolve(LOCAL_DIR, 'ui');
const recoveryDir = resolve(LOCAL_DIR, 'ui-recovery');

export function selectFixtureDevice({ adbAvailable, emulators }, serial, booted = isEmulatorBooted) {
  if (!adbAvailable) throw new CliError('ADB unavailable. Check adb devices -l.');
  const eligible = emulators.filter((device) => /^emulator-\d+$/.test(device.serial)
    && device.state === 'device' && (!serial || device.serial === serial) && booted(device.serial));
  const device = selectDevice(eligible, serial);
  if (device) return device.serial;
  throw new CliError(eligible.length > 1
    ? 'Multiple booted emulators found. Select one with --serial. Available: ' + eligible.map((d) => d.serial).join(', ')
    : 'No matching booted Android emulator found' + (serial ? ' for ' + serial : '') + '.',
  { code: EXIT.CONFIG });
}

async function lockDevice(serial) {
  // A host socket releases automatically if the CLI is killed. Use the same
  // mapping across checkouts so two fixture sessions cannot change one emulator.
  const port = 20_000 + (Number(serial.slice('emulator-'.length)) % 10_000);
  const server = createServer((socket) => socket.destroy());
  await new Promise((accept, reject) => {
    server.once('error', reject);
    server.listen({ port, host: '127.0.0.1', exclusive: true }, accept);
  }).catch(() => {
    throw new CliError(serial + ' is locked or its fixture lock port is unavailable.', { code: EXIT.STOP });
  });
  return () => new Promise((done) => server.close(done));
}

function adbClient(serial) {
  return async (args, { timeoutMs = 15_000, signal } = {}) => {
    const result = await runAsync('adb', ['-s', serial, ...args], { timeoutMs, signal });
    signal?.throwIfAborted();
    if (!result.ok || /(?:^|\n)Error[: ]/i.test(result.stdout + '\n' + result.stderr)) {
      throw new Error('adb ' + args.slice(0, 3).join(' ') + ' failed: '
        + (result.stderr.trim() || result.stdout.trim() || (result.timedOut ? 'timed out' : result.error?.message ?? result.status)));
    }
    return result.stdout.trim();
  };
}

async function deviceIdentity(adb) {
  const consoleName = (await adb(['emu', 'avd', 'name']).catch(() => '')).split(/\r?\n/)[0].trim();
  const avd = consoleName && !/^(OK|KO[: ].*)$/.test(consoleName) ? consoleName
    : await adb(['shell', 'getprop', 'ro.boot.qemu.avd_name'])
      || await adb(['shell', 'getprop', 'ro.boot.serialno']);
  if (!avd) throw new Error('Could not read the Android emulator AVD name or hardware serial.');
  const bootId = await adb(['shell', 'cat', '/proc/sys/kernel/random/boot_id']).catch(() => null);
  if (bootId && /^[a-f0-9-]{36}$/i.test(bootId)) return { avd, boot: bootId };
  const androidId = await adb(['shell', 'settings', 'get', 'secure', 'android_id']);
  const bootCount = await adb(['shell', 'settings', 'get', 'global', 'boot_count']);
  if (!/^[a-f0-9]{16}$/i.test(androidId) || !/^\d+$/.test(bootCount)) {
    throw new Error('Could not read a stable Android emulator boot identity.');
  }
  return { avd, boot: androidId + ':' + bootCount };
}

export async function readDisplay(adb) {
  const size = await adb(['shell', 'wm', 'size']);
  const density = await adb(['shell', 'wm', 'density']);
  const font = await adb(['shell', 'settings', 'get', 'system', 'font_scale']);
  const overrideDensity = density.match(/Override density: (\d+)/)?.[1] ?? null;
  const effectiveDensity = Number(overrideDensity ?? density.match(/Physical density: (\d+)/)?.[1]);
  const dimensions = size.match(/Override size: (\d+)x(\d+)/) ?? size.match(/Physical size: (\d+)x(\d+)/);
  const fontScale = font === 'null' ? 1 : Number(font);
  if (!dimensions || !effectiveDensity || !Number.isFinite(fontScale) || fontScale <= 0) {
    throw new Error('Could not read Android display settings.');
  }
  const pixels = Math.min(Number(dimensions[1]), Number(dimensions[2]));
  return {
    pixels,
    overrides: { density: overrideDensity, fontScale: font === 'null' ? null : font },
    effective: { density: effectiveDensity, fontScale, width: Math.round(pixels * 160 / effectiveDensity) },
  };
}

function writeJournal(path, state) {
  mkdirSync(resolve(path, '..'), { recursive: true });
  const temporary = path + '.' + randomUUID() + '.tmp';
  writeFileSync(temporary, JSON.stringify(state, null, 2) + '\n', { flag: 'wx' });
  renameSync(temporary, path);
}

function comparable(key, value) {
  return value === null ? null : key === 'fontScale' ? String(Math.fround(Number(value))) : value;
}

function sameSetting(key, left, right) {
  return comparable(key, left) === comparable(key, right);
}

async function setOverride(adb, key, value) {
  if (key === 'density') await adb(['shell', 'wm', 'density', value ?? 'reset']);
  else if (value === null) await adb(['shell', 'settings', 'delete', 'system', 'font_scale']);
  else await adb(['shell', 'settings', 'put', 'system', 'font_scale', value]);
}

async function readReverse(adb, port) {
  const endpoint = 'tcp:' + port;
  const listing = await adb(['reverse', '--list']);
  const row = listing.split(/\r?\n/).map((line) => line.trim().split(/\s+/))
    .find((parts) => parts.at(-2) === endpoint);
  return row?.at(-1) ?? null;
}

export async function restoreFixtureState({ state, path, adb, identify = deviceIdentity, alive = isPidAlive,
  identifyProcess = processIdentity, stopProcess = killProcessTree }) {
  const identity = await identify(adb);
  if (state.device.avd !== identity.avd || state.device.boot !== identity.boot) {
    throw new Error('Emulator identity differs from the recovery journal.');
  }
  const current = (await readDisplay(adb)).overrides;
  for (const { key, original, expected } of state.changes) {
    if (!sameSetting(key, current[key], original) && !sameSetting(key, current[key], expected)) {
      throw new Error('Conflicting Android ' + key + ' override. Recovery journal retained.');
    }
  }
  const reverse = state.reverse ? await readReverse(adb, state.reverse.port) : null;
  if (reverse !== null && reverse !== 'tcp:' + state.reverse.port) {
    throw new Error('Conflicting ADB reverse mapping. Recovery journal retained.');
  }
  const metro = state.metro;
  if (metro && alive(metro.pid) && (!metro.identity || identifyProcess(metro.pid) !== metro.identity)) {
    throw new Error('Metro process identity differs from the recovery journal.');
  }
  if (reverse !== null) {
    await adb(['reverse', '--remove', 'tcp:' + state.reverse.port]);
    if (await readReverse(adb, state.reverse.port)) throw new Error('ADB reverse mapping was not removed.');
  }
  if (metro && alive(metro.pid)) {
    await stopProcess(metro.pid);
    await waitFor(() => !alive(metro.pid), { timeoutMs: 10_000, intervalMs: 100, label: 'owned Metro to stop' });
  }
  for (const { key, original, expected } of [...state.changes].reverse()) {
    const currentValue = (await readDisplay(adb)).overrides[key];
    if (sameSetting(key, currentValue, original)) continue;
    if (!sameSetting(key, currentValue, expected)) throw new Error('Conflicting Android ' + key + ' override.');
    await setOverride(adb, key, original);
    if (!sameSetting(key, (await readDisplay(adb)).overrides[key], original)) {
      throw new Error('Could not restore Android ' + key + ' override.');
    }
  }
  rmSync(path, { force: true });
}

async function applyDisplay({ options, state, path, adb, signal }) {
  const original = await readDisplay(adb);
  const density = options.width === undefined ? undefined : Math.round(original.pixels * 160 / options.width);
  if (density !== undefined && density < 72) throw new Error('The requested width requires an unsupported Android density.');
  const expected = { density: density?.toString(), fontScale: options.fontScale?.toString() };
  for (const key of Object.keys(expected)) {
    if (expected[key] !== undefined && !sameSetting(key, original.overrides[key], expected[key])) {
      state.changes.push({ key, original: original.overrides[key], expected: expected[key] });
    }
  }
  writeJournal(path, state);
  for (const change of state.changes) {
    signal.throwIfAborted();
    await setOverride(adb, change.key, change.expected);
  }
  const effective = (await readDisplay(adb)).effective;
  if ((options.width !== undefined && (Math.abs(effective.width - options.width) > 1 || effective.density !== density))
    || (options.fontScale !== undefined && !sameSetting('fontScale', effective.fontScale, options.fontScale))) {
    throw new Error('Android did not apply the requested display settings.');
  }
  return effective;
}

export async function chooseFixturePort(adb, { candidates = Array.from({ length: 24 }, () => randomInt(32000, 49000)),
  probe = probePortBind } = {}) {
  for (const port of candidates) {
    if (!await probe(port) && !await readReverse(adb, port)) return port;
  }
  throw new Error('No unused fixture Metro port found.');
}

async function startFixtureMetro({ adb, state, path, signal }) {
  const port = await chooseFixturePort(adb);
  signal.throwIfAborted();
  const cwd = resolve(REPO_ROOT, 'mobile-app');
  const metroCli = resolve(cwd, 'node_modules/expo/bin/cli');
  if (!existsSync(metroCli)) throw new Error('Install mobile development dependencies before starting fixture Metro.');
  const worker = fileURLToPath(new URL('../lib/ui-metro-worker.mjs', import.meta.url));
  const metro = spawnDetached(process.execPath, [worker, path, state.runId, metroCli, String(port)], {
    cwd,
    env: { ...process.env, CI: '1', EXPO_OFFLINE: '1', EXPO_NO_DOTENV: '1', EXPO_PUBLIC_UI_FIXTURES: '1' },
    logFile: resolve(recoveryDir, state.serial + '-metro.log'),
  });
  state.metro = { ...metro, identity: processIdentity(metro.pid) };
  if (!state.metro.identity) {
    await killProcessTree(metro.pid);
    throw new Error('Could not verify fixture Metro process identity.');
  }
  writeJournal(path, state);
  const checkAlive = () => isPidAlive(metro.pid);
  await waitFor(async () => {
    signal.throwIfAborted();
    const response = await httpGetText('http://127.0.0.1:' + port + '/status');
    return response.ok && response.text.trim() === 'packager-status:running';
  }, { isAlive: checkAlive, timeoutMs: 120_000, label: 'fixture Metro on port ' + port });
  state.reverse = { port };
  writeJournal(path, state);
  try {
    await adb(['reverse', '--no-rebind', 'tcp:' + port, 'tcp:' + port]);
  } catch (error) {
    // ADB explicitly rejects an existing mapping with --no-rebind. Keep the
    // journal entry when the outcome is indeterminate, such as a timeout.
    if (/cannot rebind|already (?:bound|exists)/i.test(error.message)) {
      state.reverse = null;
      writeJournal(path, state);
    }
    throw error;
  }
  return { port, checkAlive };
}

function restoreCommand(serial) {
  return 'node scripts/cli.mjs ui restore --serial ' + serial;
}

export async function runUiDeviceCommand(options) {
  const serial = selectFixtureDevice(listEmulators(), options.serial);
  const release = await lockDevice(serial);
  const path = resolve(recoveryDir, serial + '.json');
  const adb = adbClient(serial);
  const controller = new AbortController();
  const interrupt = () => controller.abort(new Error('UI fixture run interrupted.'));
  for (const name of ['SIGINT', 'SIGTERM']) process.on(name, interrupt);
  let cleanupResult;
  let state;
  const cleanup = async () => {
    if (cleanupResult) return cleanupResult;
    try {
      if (state) await restoreFixtureState({ state, path, adb });
      cleanupResult = { ok: true };
    } catch (error) {
      cleanupResult = { ok: false, error: error.message, restore: restoreCommand(serial) };
    }
    return cleanupResult;
  };
  try {
    if (options.action === 'restore') {
      const pending = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;
      if (pending && pending.serial !== serial) throw new Error('Recovery journal serial differs from requested emulator.');
      state = pending;
      const result = await cleanup();
      emitResult({ json: options.json, payload: { serial, ...result }, renderHuman: (data) => (
        data.ok ? 'Fixture recovery complete for ' + serial : data.error + '\nRetry with ' + data.restore
      ) });
      return result.ok ? EXIT.OK : EXIT.FAIL;
    }
    if (existsSync(path)) throw new CliError('Pending UI fixture recovery. Run ' + restoreCommand(serial), { code: EXIT.STOP });
    const installed = await adb(['shell', 'dumpsys', 'package', ANDROID_PACKAGE]);
    if (!/^\s*flags=\[[^\]\r\n]*\bDEBUGGABLE\b/m.test(installed)) {
      throw new Error('Install the Android development build first.');
    }
    state = { runId: randomUUID(), serial, device: await deviceIdentity(adb), changes: [] };
    writeJournal(path, state);
    const settings = await applyDisplay({ options, state, path, adb, signal: controller.signal });
    const { port, checkAlive } = await startFixtureMetro({ adb, state, path, signal: controller.signal });
    const open = async (url, budget) => adb(['shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d',
      "'" + url + "'", ANDROID_PACKAGE], budget);
    const devClientUrl = 'spendeazymobile://expo-development-client/?url=' + encodeURIComponent('http://localhost:' + port);
    await adb(['shell', 'am', 'force-stop', ANDROID_PACKAGE]);
    await open(devClientUrl);
    const deliver = ({ requestId, scenario, theme }, budget) => open('spendeazymobile://ui-fixture?'
      + new URLSearchParams({ requestId, scenario, theme }), budget);
    const readSettings = async (budget) => {
      const deadline = performance.now() + budget.timeoutMs;
      const display = await readDisplay((args) => adb(args, {
        signal: budget.signal,
        timeoutMs: Math.max(1, Math.ceil(deadline - performance.now())),
      }));
      return display.effective;
    };
    const { reportCapture, runCapture, waitForRequest } = await import('./ui-capture.mjs');
    const shared = { serial, packageName: ANDROID_PACKAGE, adb, readSettings, signal: controller.signal, deliver, checkAlive };
    if (options.action === 'capture') {
      const result = await runCapture({
        ...shared, directory: uiDir, matrix: options.matrix, settings, launch: deliver, cleanup,
      });
      return reportCapture(result, { json: options.json });
    }
    const request = { ...options.matrix[0], requestId: randomUUID() };
    await deliver(request);
    await waitForRequest({ ...shared, request, expectedSettings: settings });
    if (!options.json) process.stderr.write('Preview ready on ' + serial + '. Press Ctrl+C to close.\n');
    while (!controller.signal.aborted) {
      if (!checkAlive()) throw new Error('Fixture Metro exited during preview.');
      await delay(1_000, undefined, { signal: controller.signal }).catch((error) => {
        if (!controller.signal.aborted) throw error;
      });
    }
    const result = await cleanup();
    emitResult({
      json: options.json,
      payload: { ok: result.ok, serial, request, settings, cleanup: result },
      renderHuman: () => result.ok ? 'Fixture preview closed.' : result.error + '\nRun ' + result.restore,
    });
    return result.ok ? EXIT.OK : EXIT.FAIL;
  } catch (error) {
    const result = await cleanup();
    if (!result.ok) throw new CliError(error.message + '\nCleanup failed: ' + result.error + '\nRun ' + result.restore);
    throw error;
  } finally {
    for (const name of ['SIGINT', 'SIGTERM']) process.off(name, interrupt);
    await release();
  }
}
