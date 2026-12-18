import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import {
  ANDROID_PACKAGE,
  REPO_ROOT,
  STACK_LOGS_DIR,
  STACK_STATE_PATH,
  loadLocalConfig,
  selectAvd,
} from '../lib/config.mjs';
import {
  composeDownVolumes,
  composeStop,
  composeUp,
  getComposePostgresStatus,
  runDocker,
} from '../lib/docker.mjs';
import {
  CliError,
  EXIT,
  emitResult,
  extractFailureExcerpt,
  statusTag,
} from '../lib/output.mjs';
import {
  commandExists,
  isManaged,
  processIdentity,
  httpGetText,
  isPidAlive,
  isWindows,
  killProcessTree,
  probePortBind,
  queryAdbDevices,
  resolveCommand,
  runSync,
  sleep,
  spawnDetached,
  waitFor,
} from '../lib/proc.mjs';
import { runDoctor } from './doctor.mjs';

export function stackUsage() {
  return [
    'Usage: node scripts/cli.mjs stack <subcommand> [options]',
    '',
    'Manage the local development stack (PostgreSQL, API, Android emulator, Metro/Expo).',
    '',
    'Subcommands:',
    '  status [--json]                                         Inspect running stack services',
    '  up [--target mobile|api] [--rebuild] [--attach] [--json] Start stack and wait until ready',
    '  down [--keep-db] [--json]                               Stop managed stack services',
    '  restart api [--migrate] [--json]                        Restart the API',
    '  restart metro [--prepare] [--rebuild] [--json]          Restart Metro',
    '  relaunch [--json]                                       Restore adb reverse and reopen app',
    '  logs <api|metro|emulator|postgres> [--tail N]           Print recent service logs',
    '  db-reset --yes [--json]                                 Destroy and recreate manual Postgres volume',
  ].join('\n');
}

export function readStackState(statePath = STACK_STATE_PATH) {
  if (!existsSync(statePath)) return null;
  try {
    const state = JSON.parse(readFileSync(statePath, 'utf8'));
    if (state?.repoRoot !== REPO_ROOT || !state.services) throw new Error('Invalid checkout or services');
    return state;
  } catch (error) {
    throw new CliError('Cannot use stack state at ' + statePath + ': ' + error.message, { code: EXIT.CONFIG });
  }
}

export function writeStackState(state, statePath = STACK_STATE_PATH) {
  mkdirSync(dirname(statePath), { recursive: true });
  const next = {
    version: 1,
    repoRoot: REPO_ROOT,
    ...state,
    updatedAt: new Date().toISOString(),
  };
  const temp = `${statePath}.${process.pid}.tmp`;
  writeFileSync(temp, `${JSON.stringify(next, null, 2)}\n`);
  renameSync(temp, statePath);
  return next;
}

export function clearStackState(statePath = STACK_STATE_PATH) {
  if (existsSync(statePath)) {
    rmSync(statePath, { force: true });
  }
}

export function parseAdbDevices(output) {
  const devices = [];
  for (const line of String(output || '').replace(/\r/g, '').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('List of devices')) continue;
    const parts = trimmed.split(/\s+/);
    if (parts.length < 2) continue;
    devices.push({ serial: parts[0], state: parts[1] });
  }
  return devices;
}

export function listEmulators() {
  if (!commandExists('adb')) return { adbAvailable: false, emulators: [] };
  const res = queryAdbDevices();
  if (!res.ok) return { adbAvailable: false, emulators: [] };
  const emulators = parseAdbDevices(res.stdout).filter((d) => d.serial.startsWith('emulator-'));
  return { adbAvailable: true, emulators };
}

export function isEmulatorBooted(serial) {
  const res = runSync('adb', ['-s', serial, 'shell', 'getprop', 'sys.boot_completed'], { timeoutMs: 10_000 });
  return res.ok && res.stdout.replace(/\r/g, '').trim() === '1';
}

function getAdbReverseList(serial) {
  const res = runSync('adb', ['-s', serial, 'reverse', '--list'], { timeoutMs: 10_000 });
  if (!res.ok) return [];
  return res.stdout.replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
}

function ensureAdbReverse(serial, port) {
  const res = runSync('adb', ['-s', serial, 'reverse', `tcp:${port}`, `tcp:${port}`], { timeoutMs: 10_000 });
  return res.ok;
}

function isAndroidAppInstalled(serial) {
  const res = runSync('adb', ['-s', serial, 'shell', 'pm', 'path', ANDROID_PACKAGE], { timeoutMs: 15_000 });
  return res.ok && res.stdout.replace(/\r/g, '').split('\n').some((line) => line.startsWith('package:'));
}

export function checkMobilePackageScripts(repoRoot = REPO_ROOT) {
  const pkgPath = resolve(repoRoot, 'mobile-app/package.json');
  if (!existsSync(pkgPath)) return { clean: true, warnings: [] };
  try {
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
    const warnings = [];
    if (pkg.scripts?.android && pkg.scripts.android !== 'expo start --android') {
      warnings.push(`mobile-app/package.json scripts.android was rewritten to "${pkg.scripts.android}" (expected "expo start --android").`);
    }
    if (pkg.scripts?.ios && pkg.scripts.ios !== 'expo start --ios') {
      warnings.push(`mobile-app/package.json scripts.ios was rewritten to "${pkg.scripts.ios}" (expected "expo start --ios").`);
    }
    return { clean: warnings.length === 0, warnings };
  } catch {
    return { clean: true, warnings: [] };
  }
}

function buildMetroEnv(serial) {
  const env = { ...process.env };
  if (serial) env.ANDROID_SERIAL = serial;
  if (isWindows) {
    const existing = env.NODE_OPTIONS?.trim() || '';
    if (!existing.includes('--dns-result-order=ipv4first')) {
      env.NODE_OPTIONS = existing ? `${existing} --dns-result-order=ipv4first` : '--dns-result-order=ipv4first';
    }
  }
  return env;
}

async function isApiHealthy(apiPort) {
  const res = await httpGetText(`http://127.0.0.1:${apiPort}/health`, 2000);
  if (!res.ok) return false;
  try {
    const body = JSON.parse(res.text);
    return body.status === 'ok' && body.database === 'ready';
  } catch {
    return false;
  }
}

async function isMetroRunning(metroPort) {
  const res = await httpGetText(`http://127.0.0.1:${metroPort}/status`, 2000);
  return res.ok && res.text.trim() === 'packager-status:running';
}

function readLogTail(logFile, lines = 40) {
  if (!logFile || !existsSync(logFile)) return '';
  return extractFailureExcerpt(readFileSync(logFile, 'utf8'), lines);
}

function launchAndroidDevClient(serial, metroPort) {
  runSync('adb', ['-s', serial, 'shell', 'am', 'force-stop', ANDROID_PACKAGE], { timeoutMs: 10_000 });
  const devClientUrl = `spendeazymobile://expo-development-client/?url=${encodeURIComponent(`http://localhost:${metroPort}`)}`;
  const openUrl = runSync(
    'adb',
    ['-s', serial, 'shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', devClientUrl, ANDROID_PACKAGE],
    { timeoutMs: 15_000 },
  );
  if (openUrl.ok && !openUrl.stderr.includes('Error:') && !openUrl.stdout.includes('Error:')) {
    return { ok: true, method: 'dev-client-uri' };
  }
  const monkey = runSync(
    'adb',
    ['-s', serial, 'shell', 'monkey', '-p', ANDROID_PACKAGE, '-c', 'android.intent.category.LAUNCHER', '1'],
    { timeoutMs: 15_000 },
  );
  return { ok: monkey.ok, method: 'launcher-activity' };
}

export function stackReady(status, target) {
  return status.postgres.healthy && status.api.managedAlive && status.api.healthy &&
    (target === 'api' || (target === 'mobile' && status.emulator.managedAlive &&
      status.emulator.booted && status.emulator.metroReverse &&
      status.metro.managedAlive && status.metro.running));
}

async function collectStackStatus({ inspectAndroid = true, repoRoot = REPO_ROOT, statePath = STACK_STATE_PATH } = {}) {
  const config = loadLocalConfig({ repoRoot });
  const state = readStackState(statePath);
  const apiPort = config.apiPort ?? state?.apiPort ?? 3000;
  const metroPort = config.metroPort ?? state?.metroPort ?? 8081;

  const postgres = getComposePostgresStatus({ cwd: repoRoot });
  const apiPid = state?.services?.api?.pid ?? null;
  const apiPidAlive = isManaged(state?.services?.api);

  const metroPid = state?.services?.metro?.pid ?? null;
  const metroPidAlive = isManaged(state?.services?.metro);
  const [apiHealthy, metroRunning] = await Promise.all([
    isApiHealthy(apiPort), isMetroRunning(metroPort),
  ]);

  const emuPid = state?.services?.emulator?.pid ?? null;
  const emuPidAlive = isManaged(state?.services?.emulator);
  const { adbAvailable, emulators } = inspectAndroid ? listEmulators() : { adbAvailable: null, emulators: [] };
  const activeEmulator = state?.emulatorSerial
    ? emulators.find((e) => e.serial === state.emulatorSerial)
    : emulators.find((e) => e.state === 'device') ?? emulators[0];
  const emulatorBooted = activeEmulator?.state === 'device' ? isEmulatorBooted(activeEmulator.serial) : false;
  const reverseRules = activeEmulator?.state === 'device' ? getAdbReverseList(activeEmulator.serial) : [];
  const hasMetroReverse = reverseRules.some((r) => r.split(/\s+/).slice(-2).join(' ') === `tcp:${metroPort} tcp:${metroPort}`);

  return {
    stateFile: existsSync(statePath) ? statePath : null,
    target: state?.target ?? null,
    postgres,
    api: {
      port: apiPort,
      healthy: apiHealthy,
      pid: apiPid,
      managedAlive: apiPidAlive,
      logFile: state?.services?.api?.logFile ?? resolve(STACK_LOGS_DIR, 'api.log'),
    },
    emulator: {
      adbAvailable,
      serial: activeEmulator?.serial ?? null,
      state: !inspectAndroid ? 'unchecked' : !adbAvailable ? 'adb_unavailable' : activeEmulator?.state ?? 'stopped',
      booted: emulatorBooted,
      pid: emuPid,
      managedAlive: emuPidAlive,
      metroReverse: hasMetroReverse,
      reverseRules,
      logFile: state?.services?.emulator?.logFile ?? resolve(STACK_LOGS_DIR, 'emulator.log'),
    },
    metro: {
      port: metroPort,
      running: metroRunning,
      pid: metroPid,
      managedAlive: metroPidAlive,
      logFile: state?.services?.metro?.logFile ?? resolve(STACK_LOGS_DIR, 'metro.log'),
    },
  };
}

function renderStatusHuman({ postgres, api, emulator, metro }) {
  function serviceLine(name, service, healthy) {
    const pid = service.pid ? ' (PID ' + service.pid + (service.managedAlive ? ')' : ', exited or unverified)') : '';
    const tag = healthy ? 'OK' : service.pid ? 'WARN' : 'INFO';
    const description = healthy ? 'ready' : service.managedAlive ? 'not ready' : 'unreachable';
    return statusTag(tag) + ' ' + name + ' (:' + service.port + '): ' + description + pid;
  }
  const lines = [
    statusTag(postgres.healthy ? 'OK' : postgres.running || !postgres.available ? 'WARN' : 'INFO') +
      ' PostgreSQL: ' + postgres.state,
    serviceLine('API', api, api.healthy),
  ];
  if (emulator.state !== 'unchecked') {
    const tag = emulator.booted && emulator.metroReverse ? 'OK'
      : emulator.serial || !emulator.adbAvailable || emulator.pid ? 'WARN' : 'INFO';
    const detail = emulator.serial
      ? `${emulator.serial} (${emulator.state}, booted=${emulator.booted}, reverse=${emulator.metroReverse})`
      : emulator.adbAvailable ? emulator.managedAlive ? 'waiting for ADB' : 'stopped' : 'ADB unavailable';
    lines.push(statusTag(tag) + ' Emulator: ' + detail, serviceLine('Metro', metro, metro.running));
  }
  return lines.join('\n');
}

async function handleStatus(argv) {
  const parsed = parseArgs({
    args: argv,
    options: {
      json: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
    allowPositionals: false,
  });
  if (parsed.values.help) {
    process.stdout.write(`${stackUsage()}\n`);
    return EXIT.OK;
  }
  const status = await collectStackStatus();
  status.ready = stackReady(status, status.target);
  emitResult({ json: parsed.values.json, payload: status, renderHuman: renderStatusHuman });
  return EXIT.OK;
}

async function runMigrations(repoRoot) {
  const res = runSync('npm', ['run', 'migration:run'], {
    cwd: resolve(repoRoot, 'api'),
    timeoutMs: 120_000,
  });
  if (!res.ok) {
    throw new CliError(`API migrations failed:\n${extractFailureExcerpt(`${res.stdout}\n${res.stderr}`)}`, {
      code: EXIT.FAIL,
    });
  }
}

function trackService(spawned, onStart) {
  const identity = processIdentity(spawned.pid);
  if (!identity) throw new CliError('Could not verify process start time for PID ' + spawned.pid);
  const service = { ...spawned, identity, startedAt: new Date().toISOString() };
  onStart?.(service);
  return service;
}

async function startApiService({ repoRoot, apiPort, migrate = true, onStart }) {
  if (migrate) {
    await runMigrations(repoRoot);
  }
  const logFile = resolve(STACK_LOGS_DIR, 'api.log');
  const spawned = spawnDetached('npm', ['run', 'start:dev'], {
    cwd: resolve(repoRoot, 'api'),
    logFile,
  });
  try {
    const service = trackService(spawned, onStart);
    await waitFor(() => isApiHealthy(apiPort), {
      timeoutMs: 120_000,
      intervalMs: 1500,
      isAlive: () => isPidAlive(spawned.pid),
      label: `API on port ${apiPort}`,
    });
    return service;
  } catch (error) {
    await killProcessTree(spawned.pid);
    const tail = readLogTail(logFile, 30);
    throw new CliError(`${error.message}${tail ? `\n\nAPI log tail (${logFile}):\n${tail}` : ''}`, {
      code: EXIT.FAIL,
    });
  }
}

async function runStatementImportPrepare(repoRoot) {
  const res = runSync('npm', ['run', 'statement-import:prepare'], {
    cwd: resolve(repoRoot, 'mobile-app'),
    timeoutMs: 120_000,
  });
  if (!res.ok) {
    throw new CliError(`statement-import:prepare failed:\n${extractFailureExcerpt(`${res.stdout}\n${res.stderr}`)}`, {
      code: EXIT.FAIL,
    });
  }
}

async function startMetroService({ repoRoot, serial, metroPort, rebuild = false, prepare = true, onStart }) {
  if (prepare) {
    await runStatementImportPrepare(repoRoot);
  }
  const logFile = resolve(STACK_LOGS_DIR, 'metro.log');
  const env = buildMetroEnv(serial);
  const needsBuild = rebuild || (serial && !isAndroidAppInstalled(serial));
  const args = needsBuild
    ? ['expo', 'run:android', '--device', serial, '--port', String(metroPort)]
    : ['expo', 'start', '--dev-client', '--localhost', '--port', String(metroPort)];

  const spawned = spawnDetached('npx', args, {
    cwd: resolve(repoRoot, 'mobile-app'),
    env,
    logFile,
  });

  let service;
  try {
    service = trackService(spawned, onStart);
    await waitFor(() => isMetroRunning(metroPort), {
      timeoutMs: needsBuild ? 900_000 : 120_000,
      intervalMs: 2000,
      isAlive: () => isPidAlive(spawned.pid),
      label: needsBuild ? 'Android build & Metro' : `Metro on port ${metroPort}`,
    });
  } catch (error) {
    await killProcessTree(spawned.pid);
    const tail = readLogTail(logFile, 40);
    throw new CliError(`${error.message}${tail ? `\n\nMetro log tail (${logFile}):\n${tail}` : ''}`, {
      code: EXIT.FAIL,
    });
  }

  if (serial && (!ensureAdbReverse(serial, metroPort) || (!needsBuild && !launchAndroidDevClient(serial, metroPort).ok))) {
    await killProcessTree(spawned.pid);
    throw new CliError('Android reverse or app launch failed. Check adb devices and stack logs metro.');
  }

  return { ...service, builtNative: needsBuild };
}

export function canReuseEmulator({ adbAvailable, emulators }, managed, serial) {
  if (!adbAvailable) throw new CliError('ADB unavailable. Check adb devices -l and host permissions.');
  if (managed) {
    if (!serial || !selectDevice(emulators, serial)) {
      throw new CliError('Managed emulator is missing or offline in ADB. Check stack status and stack logs emulator.');
    }
    return true;
  }
  if (emulators.length) {
    throw new CliError('Close external emulators before startup: ' + emulators.map((e) => e.serial).join(', '),
      { code: EXIT.CONFIG });
  }
  return false;
}

async function handleUp(argv) {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      options: {
        target: { type: 'string', default: 'mobile' },
        rebuild: { type: 'boolean', default: false },
        attach: { type: 'boolean', default: false },
        json: { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h', default: false },
      },
      allowPositionals: false,
    });
  } catch (error) {
    throw new CliError(`${error.message}\n\n${stackUsage()}`, { code: EXIT.CONFIG });
  }

  if (parsed.values.help) {
    process.stdout.write(`${stackUsage()}\n`);
    return EXIT.OK;
  }

  const target = parsed.values.target;
  if (target !== 'mobile' && target !== 'api') {
    throw new CliError(`Invalid --target "${target}". Use mobile or api.`, { code: EXIT.CONFIG });
  }
  if (parsed.values.rebuild && target === 'api') {
    throw new CliError('--rebuild requires the mobile target.', { code: EXIT.CONFIG });
  }
  if (parsed.values.attach && parsed.values.json) {
    throw new CliError('--attach cannot be combined with --json.', { code: EXIT.CONFIG });
  }
  if (parsed.values.attach && target !== 'mobile') {
    throw new CliError('--attach is only supported with --target mobile.', { code: EXIT.CONFIG });
  }

  const doctorReport = await runDoctor({ scope: target, allowManagedPorts: true });
  if (!doctorReport.ok) {
    emitResult({
      json: parsed.values.json,
      payload: { ok: false, phase: 'doctor', doctor: doctorReport },
      renderHuman: () => doctorReport.checks
        .filter((c) => c.status !== 'OK')
        .map((c) => `${statusTag(c.status)} ${c.message}`)
        .join('\n'),
    });
    return doctorReport.exitCode;
  }

  const { apiPort, metroPort, selectedAvd } = doctorReport.config;
  const existingState = readStackState() ?? { services: {} };
  const services = { ...(existingState.services ?? {}) };
  const reuseEmulator = target === 'mobile' && canReuseEmulator(
    listEmulators(), isManaged(services.emulator), existingState.emulatorSerial,
  );
  const spawnedThisRun = [];
  let emulatorSerial = existingState.emulatorSerial ?? null;
  const saveState = () => writeStackState({
    target, apiPort, metroPort, avd: selectedAvd, emulatorSerial, services,
  });
  // Record detached children before long readiness waits so down can recover after interruption.
  const record = (key) => (service) => {
    services[key] = service;
    saveState();
  };
  const warnings = [];

  try {
    // 1. PostgreSQL via Docker Compose
    const pgUp = composeUp({ cwd: REPO_ROOT });
    if (!pgUp.ok) {
      throw new CliError(`docker compose up failed:\n${(pgUp.stderr || pgUp.stdout).trim()}`, { code: EXIT.FAIL });
    }

    // 2. API (reuse if already managed and healthy)
    if (isManaged(services.api)) {
      if (existingState.apiPort !== apiPort || !(await isApiHealthy(apiPort))) {
        throw new CliError('Managed API changed port or is unhealthy. Run stack restart api.', { code: EXIT.FAIL });
      }
    } else {
      const apiService = await startApiService({ repoRoot: REPO_ROOT, apiPort, migrate: true, onStart: record('api') });
      services.api = apiService;
      spawnedThisRun.push({ label: 'api', pid: apiService.pid });
    }

    if (target === 'mobile') {
      // 3. Android emulator
      if (!reuseEmulator) {
        const avd = selectedAvd || selectAvd(
          runSync('emulator', ['-list-avds'], { timeoutMs: 15_000 }).stdout.replace(/\r/g, '').split('\n'),
        );
        if (!avd) {
          throw new CliError('No Android AVD found. Create an AVD with a Google Play image.', { code: EXIT.CONFIG });
        }
        const emuLog = resolve(STACK_LOGS_DIR, 'emulator.log');
        const spawnedEmu = spawnDetached('emulator', ['-avd', avd, '-no-snapshot'], {
          cwd: REPO_ROOT,
          logFile: emuLog,
        });
        spawnedThisRun.push({ label: 'emulator', pid: spawnedEmu.pid });
        emulatorSerial = null;
        try {
          services.emulator = { ...trackService(spawnedEmu), avd };
        } catch (error) {
          await killProcessTree(spawnedEmu.pid);
          throw error;
        }
        saveState();

        emulatorSerial = await waitFor(() => {
          const { emulators: current } = listEmulators();
          const ready = selectDevice(current);
          if (!ready) return false;
          return isEmulatorBooted(ready.serial) ? ready.serial : false;
        }, {
          timeoutMs: 300_000,
          intervalMs: 2000,
          isAlive: () => isPidAlive(spawnedEmu.pid),
          label: `Android emulator (${avd})`,
        });
      }

      if (!ensureAdbReverse(emulatorSerial, metroPort)) {
        throw new CliError('Could not configure adb reverse on ' + emulatorSerial);
      }

      // 4. Metro / Expo
      if (parsed.values.attach) {
        if (isManaged(services.metro)) throw new CliError('Stop detached Metro with stack down before --attach.');
        await runStatementImportPrepare(REPO_ROOT);
        const needsBuild = parsed.values.rebuild || !isAndroidAppInstalled(emulatorSerial);
        const expoArgs = needsBuild
          ? ['expo', 'run:android', '--device', emulatorSerial, '--port', String(metroPort)]
          : ['expo', 'start', '--dev-client', '--localhost', '--android', '--port', String(metroPort)];

        saveState();

        const resolved = resolveCommand('npx', expoArgs);
        process.stdout.write(`Starting interactive Expo session (${needsBuild ? 'native build' : 'dev client'})...\n`);
        const child = spawn(resolved.bin, resolved.args, {
          cwd: resolve(REPO_ROOT, 'mobile-app'),
          env: buildMetroEnv(emulatorSerial),
          stdio: 'inherit',
        });

        if (child.pid) {
          spawnedThisRun.push({ label: 'metro', pid: child.pid });
          record('metro')(trackService({ pid: child.pid }));
        }
        const exitCode = await new Promise((resolvePromise) => {
          const cleanupOnSignal = async (signal) => {
            await killProcessTree(child.pid);
            resolvePromise(signal === 'SIGINT' ? 130 : 143);
          };
          process.once('SIGINT', () => cleanupOnSignal('SIGINT'));
          process.once('SIGTERM', () => cleanupOnSignal('SIGTERM'));
          child.once('close', (code) => resolvePromise(code ?? 0));
          child.once('error', () => resolvePromise(EXIT.FAIL));
        });

        // Interactive sessions leave PostgreSQL running.
        const cleanup = await stopManagedServices({ keepDb: true });
        if (!cleanup.ok) throw new CliError(cleanup.errors.join('\n'));
        return exitCode;
      }

      if (parsed.values.rebuild || !isManaged(services.metro) || !(await isMetroRunning(metroPort))) {
        await stopService(services.metro, 'metro');
        const metroService = await startMetroService({
          repoRoot: REPO_ROOT,
          serial: emulatorSerial,
          metroPort,
          rebuild: parsed.values.rebuild,
          prepare: true,
          onStart: record('metro'),
        });
        services.metro = metroService;
        spawnedThisRun.push({ label: 'metro', pid: metroService.pid });
      }

      const pkgCheck = checkMobilePackageScripts(REPO_ROOT);
      if (!pkgCheck.clean) warnings.push(...pkgCheck.warnings);
    }

    saveState();

    const status = await collectStackStatus({ inspectAndroid: target === 'mobile' });
    if (!stackReady(status, target)) {
      throw new CliError('Stack failed final readiness checks.', { code: EXIT.FAIL, details: status });
    }
    status.ready = true;
    const payload = { ok: true, target, warnings, status };
    emitResult({
      json: parsed.values.json,
      payload,
      renderHuman: (data) => {
        const lines = [renderStatusHuman(data.status)];
        for (const warning of data.warnings) {
          lines.push(`${statusTag('WARN')} ${warning}`);
        }
        lines.push('');
        lines.push(`Stack ready (target: ${data.target}). Logs: ${STACK_LOGS_DIR}`);
        return lines.join('\n');
      },
    });
    return EXIT.OK;
  } catch (error) {
    for (const item of spawnedThisRun.reverse()) {
      if (services[item.label]?.pid === item.pid && isManaged(services[item.label])) {
        await killProcessTree(item.pid);
      }
    }
    for (const key of Object.keys(services)) {
      if (!isPidAlive(services[key].pid)) delete services[key];
    }
    if (Object.keys(services).length) saveState();
    else clearStackState();

    throw error;
  }
}

async function stopService(service, key, serial) {
  if (!isPidAlive(service?.pid)) return;
  if (!isManaged(service)) {
    throw new CliError('Cannot verify ownership of ' + key + ' PID ' + service.pid + '. Left it running. Inspect .local/stack/state.json.');
  }
  if (key === 'emulator' && serial) {
    const result = runSync('adb', ['-s', serial, 'emu', 'kill'], { timeoutMs: 10_000 });
    if (result.ok) {
      const deadline = Date.now() + 15000;
      while (isPidAlive(service.pid) && Date.now() < deadline) await sleep(500);
      if (!isPidAlive(service.pid)) return;
      if (!isManaged(service)) throw new CliError('Emulator PID changed during shutdown.');
    }
  }
  await killProcessTree(service.pid);
  if (isPidAlive(service.pid)) throw new CliError('Failed to stop ' + key + ' PID ' + service.pid);
}

export async function stopManagedServices({ keepDb = false,
  statePath = STACK_STATE_PATH, stopDatabase = composeStop } = {}) {
  const config = loadLocalConfig({ repoRoot: REPO_ROOT });
  const state = readStackState(statePath);
  const actions = [];
  const warnings = [];

  const errors = [];
  const remaining = { ...state?.services };
  for (const key of ['metro', 'api', 'emulator']) {
    const service = remaining[key];
    if (!service) continue;
    try {
      await stopService(service, key, state.emulatorSerial);
      delete remaining[key];
      actions.push(key + ' stopped (PID ' + service.pid + ').');
    } catch (error) {
      errors.push(error.message);
    }
  }

  if (!keepDb) {
    const pg = stopDatabase({ cwd: REPO_ROOT });
    (pg.ok ? actions : errors).push(pg.detail);
  }

  if (Object.keys(remaining).length) {
    writeStackState({ ...state, services: remaining, emulatorSerial: remaining.emulator ? state.emulatorSerial : null }, statePath);
  } else {
    clearStackState(statePath);
  }

  // ADB can keep the old device offline briefly after the emulator exits.
  if (state?.services?.emulator && state.emulatorSerial && !remaining.emulator) {
    const deadline = Date.now() + 15_000;
    while (true) {
      const { adbAvailable, emulators } = listEmulators();
      if (!adbAvailable) {
        warnings.push('ADB unavailable. Could not confirm device removal.');
        break;
      }
      if (!emulators.some((device) => device.serial === state.emulatorSerial)) break;
      if (Date.now() >= deadline) {
        errors.push('ADB still lists ' + state.emulatorSerial + '. Check stack status before restarting.');
        break;
      }
      await sleep(1000);
    }
  }

  // Verify ports
  const apiPort = state?.apiPort ?? config.apiPort ?? 3000;
  const metroPort = state?.metroPort ?? config.metroPort ?? 8081;
  const apiBindErr = await probePortBind(apiPort);
  if (apiBindErr === 'EADDRINUSE') {
    warnings.push(`API port ${apiPort} is still in use by another process; left running.`);
  }
  const metroBindErr = await probePortBind(metroPort);
  if (metroBindErr === 'EADDRINUSE') {
    warnings.push(`Metro port ${metroPort} is still in use by another process; left running.`);
  }

  return { ok: !errors.length, actions, warnings, errors };
}

async function handleDown(argv) {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      options: {
        'keep-db': { type: 'boolean', default: false },
        json: { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h', default: false },
      },
      allowPositionals: false,
    });
  } catch (error) {
    throw new CliError(`${error.message}\n\n${stackUsage()}`, { code: EXIT.CONFIG });
  }

  if (parsed.values.help) {
    process.stdout.write(`${stackUsage()}\n`);
    return EXIT.OK;
  }

  const result = await stopManagedServices({
    keepDb: parsed.values['keep-db'],
  });
  emitResult({
    json: parsed.values.json,
    payload: result,
    renderHuman: (data) => {
      const lines = data.actions.map((a) => `${statusTag('OK')} ${a}`);
      for (const w of data.warnings) lines.push(`${statusTag('WARN')} ${w}`);
      for (const error of data.errors) lines.push(statusTag('FAIL') + ' ' + error);
      lines.push(data.ok ? 'Stack shutdown complete.' : 'Stack shutdown incomplete.');
      return lines.join('\n');
    },
  });
  return result.ok ? EXIT.OK : EXIT.FAIL;
}

async function requireFreePort(port) {
  const error = await probePortBind(port);
  if (error) throw new CliError('Port ' + port + ' unavailable (' + error + '). Run doctor.', {
    code: error === 'EADDRINUSE' ? EXIT.STOP : EXIT.CONFIG,
  });
}

async function handleRestart(argv) {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      options: {
        migrate: { type: 'boolean', default: false },
        prepare: { type: 'boolean', default: false },
        rebuild: { type: 'boolean', default: false },
        json: { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h', default: false },
      },
      allowPositionals: true,
    });
  } catch (error) {
    throw new CliError(`${error.message}\n\n${stackUsage()}`, { code: EXIT.CONFIG });
  }

  if (parsed.values.help) {
    process.stdout.write(`${stackUsage()}\n`);
    return EXIT.OK;
  }

  const service = parsed.positionals[0];
  if (parsed.positionals.length !== 1 || !['api', 'metro'].includes(service) ||
      (service === 'api' ? parsed.values.prepare || parsed.values.rebuild : parsed.values.migrate)) {
    throw new CliError('Usage: node scripts/cli.mjs stack restart api [--migrate] or stack restart metro [--prepare] [--rebuild]', {
      code: EXIT.CONFIG,
    });
  }

  const config = loadLocalConfig({ repoRoot: REPO_ROOT });
  const state = readStackState() ?? { services: {} };
  const services = { ...(state.services ?? {}) };

  if (service === 'api') {
    const apiPort = config.apiPort ?? state.apiPort ?? 3000;
    await stopService(services.api, 'api');
    await requireFreePort(apiPort);
    services.api = await startApiService({
      repoRoot: REPO_ROOT,
      apiPort,
      migrate: parsed.values.migrate,
      onStart: (api) => writeStackState({ ...state, apiPort, services: { ...services, api } }),
    });
    writeStackState({ ...state, apiPort, services });
    const payload = { ok: true, service: 'api', port: apiPort, pid: services.api.pid, logFile: services.api.logFile };
    emitResult({
      json: parsed.values.json,
      payload,
      renderHuman: (d) => `${statusTag('OK')} API restarted on port ${d.port} (PID ${d.pid}). Log: ${d.logFile}`,
    });
    return EXIT.OK;
  }

  // service === 'metro'
  const metroPort = config.metroPort ?? state.metroPort ?? 8081;
  const { emulators } = listEmulators();
  const serial = selectDevice(emulators, state.emulatorSerial)?.serial;
  if (!serial) throw new CliError('Start the managed emulator with stack up first.');

  await stopService(services.metro, 'metro');
  await requireFreePort(metroPort);
  services.metro = await startMetroService({
    repoRoot: REPO_ROOT,
    serial,
    metroPort,
    rebuild: parsed.values.rebuild,
    prepare: parsed.values.prepare || parsed.values.rebuild,
    onStart: (metro) => writeStackState({ ...state, metroPort, emulatorSerial: serial, services: { ...services, metro } }),
  });
  writeStackState({ ...state, metroPort, emulatorSerial: serial, services });
  const pkgCheck = checkMobilePackageScripts(REPO_ROOT);
  const payload = {
    ok: true,
    service: 'metro',
    port: metroPort,
    pid: services.metro.pid,
    serial,
    warnings: pkgCheck.warnings,
    logFile: services.metro.logFile,
  };
  emitResult({
    json: parsed.values.json,
    payload,
    renderHuman: (d) => {
      const lines = [`${statusTag('OK')} Metro restarted on port ${d.port} (PID ${d.pid}). Log: ${d.logFile}`];
      for (const w of d.warnings) lines.push(`${statusTag('WARN')} ${w}`);
      return lines.join('\n');
    },
  });
  return EXIT.OK;
}

export function selectDevice(emulators, serial) {
  const devices = emulators.filter((e) => e.state === 'device');
  if (serial) return devices.find((e) => e.serial === serial);
  return devices.length === 1 ? devices[0] : undefined;
}

async function handleRelaunch(argv) {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      options: {
        json: { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h', default: false },
      },
      allowPositionals: false,
    });
  } catch (error) {
    throw new CliError(`${error.message}\n\n${stackUsage()}`, { code: EXIT.CONFIG });
  }
  if (parsed.values.help) {
    process.stdout.write(`${stackUsage()}\n`);
    return EXIT.OK;
  }

  const config = loadLocalConfig({ repoRoot: REPO_ROOT });
  const metroPort = config.metroPort ?? 8081;
  const { adbAvailable, emulators } = listEmulators();
  if (!adbAvailable) {
    throw new CliError('ADB is unavailable.', { code: EXIT.FAIL });
  }
  const active = selectDevice(emulators, readStackState()?.emulatorSerial);
  if (!active) {
    throw new CliError('No booted Android emulator found. Run `node scripts/cli.mjs stack up` first.', { code: EXIT.FAIL });
  }

  const reverseOk = ensureAdbReverse(active.serial, metroPort);
  const launch = launchAndroidDevClient(active.serial, metroPort);
  const pkgCheck = checkMobilePackageScripts(REPO_ROOT);

  const payload = {
    ok: reverseOk && launch.ok,
    serial: active.serial,
    metroPort,
    reverseOk,
    launch,
    warnings: pkgCheck.warnings,
  };
  emitResult({
    json: parsed.values.json,
    payload,
    renderHuman: (d) => {
      const lines = [
        `${statusTag(d.reverseOk ? 'OK' : 'FAIL')} adb reverse tcp:${d.metroPort} on ${d.serial}`,
        `${statusTag(d.launch.ok ? 'OK' : 'FAIL')} Relaunched ${ANDROID_PACKAGE} (${d.launch.method})`,
      ];
      for (const w of d.warnings) lines.push(`${statusTag('WARN')} ${w}`);
      return lines.join('\n');
    },
  });
  return payload.ok ? EXIT.OK : EXIT.FAIL;
}

async function handleLogs(argv) {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      options: {
        tail: { type: 'string', default: '80' },
        help: { type: 'boolean', short: 'h', default: false },
      },
      allowPositionals: true,
    });
  } catch (error) {
    throw new CliError(`${error.message}\n\n${stackUsage()}`, { code: EXIT.CONFIG });
  }

  if (parsed.values.help) {
    process.stdout.write(`${stackUsage()}\n`);
    return EXIT.OK;
  }

  const service = parsed.positionals[0];
  const tailLines = Number(parsed.values.tail);
  if (!Number.isInteger(tailLines) || tailLines < 1) {
    throw new CliError('--tail must be a positive integer.', { code: EXIT.CONFIG });
  }

  if (parsed.positionals.length !== 1) {
    throw new CliError('Specify exactly one service for logs.', { code: EXIT.CONFIG });
  }
  if (service === 'postgres') {
    const res = runDocker(['compose', 'logs', '--tail', String(tailLines), 'postgres'], { cwd: REPO_ROOT });
    if (!res.ok) {
      throw new CliError((res.stderr || res.stdout || 'Failed to read postgres logs.').trim(), { code: EXIT.FAIL });
    }
    process.stdout.write(res.stdout);
    return EXIT.OK;
  }

  if (!['api', 'metro', 'emulator'].includes(service)) {
    throw new CliError('Usage: node scripts/cli.mjs stack logs <api|metro|emulator|postgres> [--tail N]', {
      code: EXIT.CONFIG,
    });
  }

  const logFile = resolve(STACK_LOGS_DIR, `${service}.log`);
  if (!existsSync(logFile)) {
    throw new CliError(`No log file found for ${service} at ${logFile}.`, { code: EXIT.FAIL });
  }
  const content = readLogTail(logFile, tailLines);
  process.stdout.write(`${content}\n`);
  return EXIT.OK;
}

async function handleDbReset(argv) {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      options: {
        yes: { type: 'boolean', default: false },
        json: { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h', default: false },
      },
      allowPositionals: false,
    });
  } catch (error) {
    throw new CliError(`${error.message}\n\n${stackUsage()}`, { code: EXIT.CONFIG });
  }

  if (parsed.values.help) {
    process.stdout.write(`${stackUsage()}\n`);
    return EXIT.OK;
  }

  if (!parsed.values.yes) {
    throw new CliError(
      'Refusing to delete the manual PostgreSQL volume without --yes. Re-run with `stack db-reset --yes`.',
      { code: EXIT.CONFIG },
    );
  }

  // Stop API before dropping volume so connections don't block reset.
  const state = readStackState();
  await stopService(state?.services?.api, 'api');
  const downRes = composeDownVolumes({ cwd: REPO_ROOT });
  if (!downRes.ok) {
    throw new CliError(`docker compose down --volumes failed:\n${(downRes.stderr || downRes.stdout).trim()}`, {
      code: EXIT.FAIL,
    });
  }
  const upRes = composeUp({ cwd: REPO_ROOT });
  if (!upRes.ok) {
    throw new CliError(`docker compose up -d --wait failed:\n${(upRes.stderr || upRes.stdout).trim()}`, {
      code: EXIT.FAIL,
    });
  }
  await runMigrations(REPO_ROOT);

  const payload = {
    ok: true,
    note: 'Database reset and migrated. Restart the API and sign out/in of Clerk on the device to provision a fresh User.',
  };
  emitResult({
    json: parsed.values.json,
    payload,
    renderHuman: (d) => `${statusTag('OK')} ${d.note}`,
  });
  return EXIT.OK;
}

export async function runStackCommand(argv) {
  const [subcommand, ...rest] = argv;
  if (!subcommand || subcommand === '-h' || subcommand === '--help') {
    process.stdout.write(`${stackUsage()}\n`);
    return EXIT.OK;
  }

  switch (subcommand) {
    case 'status':
      return handleStatus(rest);
    case 'up':
      return handleUp(rest);
    case 'down':
      return handleDown(rest);
    case 'restart':
      return handleRestart(rest);
    case 'relaunch':
      return handleRelaunch(rest);
    case 'logs':
      return handleLogs(rest);
    case 'db-reset':
      return handleDbReset(rest);
    default:
      throw new CliError(`Unknown stack subcommand "${subcommand}".\n\n${stackUsage()}`, { code: EXIT.CONFIG });
  }
}
