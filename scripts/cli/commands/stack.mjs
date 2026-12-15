import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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
  findCheckoutOrphanProcesses,
  httpGetText,
  isPidAlive,
  isWindows,
  killProcessTree,
  probePortBind,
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
    '  down [--keep-db] [--keep-emulator] [--json]             Stop managed stack services',
    '  restart <api|metro> [--migrate] [--prepare] [--json]    Restart a single service cleanly',
    '  relaunch [--json]                                       Restore adb reverse and reopen app',
    '  logs <api|metro|emulator|postgres> [--tail N]           Print recent service logs',
    '  db-reset --yes [--json]                                 Destroy and recreate manual Postgres volume',
  ].join('\n');
}

export function readStackState(statePath = STACK_STATE_PATH) {
  if (!existsSync(statePath)) return null;
  try {
    return JSON.parse(readFileSync(statePath, 'utf8'));
  } catch {
    return null;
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
  writeFileSync(statePath, `${JSON.stringify(next, null, 2)}\n`);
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

function listEmulators() {
  if (!commandExists('adb')) return { adbAvailable: false, emulators: [] };
  const res = runSync('adb', ['devices'], { timeoutMs: 15_000 });
  if (!res.ok) return { adbAvailable: false, emulators: [] };
  const emulators = parseAdbDevices(res.stdout).filter((d) => d.serial.startsWith('emulator-'));
  return { adbAvailable: true, emulators };
}

function isEmulatorBooted(serial) {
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
  return res.ok;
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
  if (openUrl.ok && !openUrl.stdout.includes('Error:')) {
    return { ok: true, method: 'dev-client-uri' };
  }
  const monkey = runSync(
    'adb',
    ['-s', serial, 'shell', 'monkey', '-p', ANDROID_PACKAGE, '-c', 'android.intent.category.LAUNCHER', '1'],
    { timeoutMs: 15_000 },
  );
  return { ok: monkey.ok, method: 'launcher-activity' };
}

async function collectStackStatus({ repoRoot = REPO_ROOT, statePath = STACK_STATE_PATH } = {}) {
  const config = loadLocalConfig({ repoRoot });
  const state = readStackState(statePath);
  const apiPort = config.apiPort ?? state?.apiPort ?? 3000;
  const metroPort = config.metroPort ?? state?.metroPort ?? 8081;

  const postgres = getComposePostgresStatus({ cwd: repoRoot });
  const apiPid = state?.services?.api?.pid ?? null;
  const apiPidAlive = isPidAlive(apiPid);
  const apiHealthy = await isApiHealthy(apiPort);

  const metroPid = state?.services?.metro?.pid ?? null;
  const metroPidAlive = isPidAlive(metroPid);
  const metroRunning = await isMetroRunning(metroPort);

  const emuPid = state?.services?.emulator?.pid ?? null;
  const emuPidAlive = isPidAlive(emuPid);
  const { adbAvailable, emulators } = listEmulators();
  const activeEmulator = emulators.find((e) => e.state === 'device') ?? emulators[0] ?? null;
  const emulatorBooted = activeEmulator?.state === 'device' ? isEmulatorBooted(activeEmulator.serial) : false;
  const reverseRules = activeEmulator?.state === 'device' ? getAdbReverseList(activeEmulator.serial) : [];
  const hasMetroReverse = reverseRules.some((r) => r.includes(`tcp:${metroPort}`));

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
      state: activeEmulator?.state ?? 'stopped',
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

function renderStatusHuman(status) {
  const lines = [
    `${statusTag(status.postgres.healthy ? 'OK' : status.postgres.running ? 'WARN' : 'INFO')} PostgreSQL: ${status.postgres.state}`,
    `${statusTag(status.api.healthy ? 'OK' : 'INFO')} API (:${status.api.port}): ${status.api.healthy ? 'healthy' : 'stopped'}${status.api.pid ? ` (pid ${status.api.pid}${status.api.managedAlive ? '' : ', exited'})` : ''}`,
    `${statusTag(status.emulator.booted ? 'OK' : status.emulator.serial ? 'WARN' : 'INFO')} Emulator: ${status.emulator.serial ? `${status.emulator.serial} (${status.emulator.state}, booted=${status.emulator.booted}, reverse=${status.emulator.metroReverse})` : 'stopped'}`,
    `${statusTag(status.metro.running ? 'OK' : 'INFO')} Metro (:${status.metro.port}): ${status.metro.running ? 'running' : 'stopped'}${status.metro.pid ? ` (pid ${status.metro.pid}${status.metro.managedAlive ? '' : ', exited'})` : ''}`,
  ];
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

async function startApiService({ repoRoot, apiPort, migrate = true }) {
  if (migrate) {
    await runMigrations(repoRoot);
  }
  const logFile = resolve(STACK_LOGS_DIR, 'api.log');
  const spawned = spawnDetached('npm', ['run', 'start:dev'], {
    cwd: resolve(repoRoot, 'api'),
    logFile,
  });
  try {
    await waitFor(() => isApiHealthy(apiPort), {
      timeoutMs: 120_000,
      intervalMs: 1500,
      isAlive: () => isPidAlive(spawned.pid),
      label: `API on port ${apiPort}`,
    });
  } catch (error) {
    await killProcessTree(spawned.pid);
    const tail = readLogTail(logFile, 30);
    throw new CliError(`${error.message}${tail ? `\n\nAPI log tail (${logFile}):\n${tail}` : ''}`, {
      code: EXIT.FAIL,
    });
  }
  return { pid: spawned.pid, logFile, startedAt: new Date().toISOString() };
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

async function startMetroService({ repoRoot, serial, metroPort, rebuild = false, prepare = true }) {
  if (prepare) {
    await runStatementImportPrepare(repoRoot);
  }
  const logFile = resolve(STACK_LOGS_DIR, 'metro.log');
  const env = buildMetroEnv(serial);
  const needsBuild = rebuild || (serial && !isAndroidAppInstalled(serial));
  const args = needsBuild
    ? ['expo', 'run:android', '--device', serial, '--port', String(metroPort)]
    : ['expo', 'start', '--dev-client', '--localhost', '--android', '--port', String(metroPort)];

  const spawned = spawnDetached('npx', args, {
    cwd: resolve(repoRoot, 'mobile-app'),
    env,
    logFile,
  });

  try {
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

  if (serial) {
    ensureAdbReverse(serial, metroPort);
    if (!needsBuild) {
      launchAndroidDevClient(serial, metroPort);
    }
  }

  return {
    pid: spawned.pid,
    logFile,
    builtNative: needsBuild,
    startedAt: new Date().toISOString(),
  };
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
  const spawnedThisRun = [];
  let emulatorSerial = existingState.emulatorSerial ?? null;
  const warnings = [];

  try {
    // 1. PostgreSQL via Docker Compose
    const pgUp = composeUp({ cwd: REPO_ROOT });
    if (!pgUp.ok) {
      throw new CliError(`docker compose up failed:\n${(pgUp.stderr || pgUp.stdout).trim()}`, { code: EXIT.FAIL });
    }

    // 2. API (reuse if already managed and healthy)
    if (isPidAlive(services.api?.pid) && (await isApiHealthy(apiPort))) {
      // Already running and healthy
    } else {
      const apiService = await startApiService({ repoRoot: REPO_ROOT, apiPort, migrate: true });
      services.api = apiService;
      spawnedThisRun.push({ label: 'api', pid: apiService.pid });
    }

    if (target === 'mobile') {
      // 3. Android emulator
      const { emulators } = listEmulators();
      const managedEmuAlive = isPidAlive(services.emulator?.pid);

      if (emulators.length > 0 && managedEmuAlive) {
        emulatorSerial = emulators[0].serial;
      } else if (emulators.length > 0) {
        throw new CliError(
          `An existing Android emulator (${emulators.map((e) => e.serial).join(', ')}) is already running outside this stack. Stop it or run \`node scripts/cli.mjs stack down\` first.`,
          { code: EXIT.CONFIG },
        );
      } else {
        const avd = selectedAvd || selectAvd(
          runSync('emulator', ['-list-avds'], { timeoutMs: 15_000 }).stdout.replace(/\r/g, '').split('\n'),
        );
        if (!avd) {
          throw new CliError('No Android AVD found. Create an AVD with a Google Play image.', { code: EXIT.CONFIG });
        }
        const emuLog = resolve(STACK_LOGS_DIR, 'emulator.log');
        const spawnedEmu = spawnDetached('emulator', ['-avd', avd], {
          cwd: REPO_ROOT,
          logFile: emuLog,
        });
        services.emulator = { pid: spawnedEmu.pid, logFile: emuLog, avd, startedAt: new Date().toISOString() };
        spawnedThisRun.push({ label: 'emulator', pid: spawnedEmu.pid });

        emulatorSerial = await waitFor(() => {
          const { emulators: current } = listEmulators();
          const ready = current.find((e) => e.state === 'device');
          if (!ready) return false;
          return isEmulatorBooted(ready.serial) ? ready.serial : false;
        }, {
          timeoutMs: 300_000,
          intervalMs: 2000,
          isAlive: () => isPidAlive(spawnedEmu.pid),
          label: `Android emulator (${avd})`,
        });
      }

      ensureAdbReverse(emulatorSerial, metroPort);

      // 4. Metro / Expo
      if (parsed.values.attach) {
        await runStatementImportPrepare(REPO_ROOT);
        const needsBuild = parsed.values.rebuild || !isAndroidAppInstalled(emulatorSerial);
        const expoArgs = needsBuild
          ? ['expo', 'run:android', '--device', emulatorSerial, '--port', String(metroPort)]
          : ['expo', 'start', '--dev-client', '--localhost', '--android', '--port', String(metroPort)];

        writeStackState({ target, apiPort, metroPort, avd: selectedAvd, emulatorSerial, services });

        const resolved = resolveCommand('npx', expoArgs);
        process.stdout.write(`Starting interactive Expo session (${needsBuild ? 'native build' : 'dev client'})...\n`);
        const child = spawn(resolved.bin, resolved.args, {
          cwd: resolve(REPO_ROOT, 'mobile-app'),
          env: buildMetroEnv(emulatorSerial),
          stdio: 'inherit',
        });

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

        // Clean up API and emulator like start-mobile.sh did while keeping PostgreSQL running.
        await stopManagedServices({ keepDb: true, keepEmulator: false });
        return exitCode;
      }

      if (!parsed.values.rebuild && isPidAlive(services.metro?.pid) && (await isMetroRunning(metroPort))) {
        ensureAdbReverse(emulatorSerial, metroPort);
      } else {
        if (isPidAlive(services.metro?.pid)) {
          await killProcessTree(services.metro.pid);
        }
        const metroService = await startMetroService({
          repoRoot: REPO_ROOT,
          serial: emulatorSerial,
          metroPort,
          rebuild: parsed.values.rebuild,
          prepare: true,
        });
        services.metro = metroService;
        spawnedThisRun.push({ label: 'metro', pid: metroService.pid });
      }

      const pkgCheck = checkMobilePackageScripts(REPO_ROOT);
      if (!pkgCheck.clean) warnings.push(...pkgCheck.warnings);
    }

    writeStackState({
      target,
      apiPort,
      metroPort,
      avd: selectedAvd,
      emulatorSerial,
      services,
    });

    const status = await collectStackStatus();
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
      await killProcessTree(item.pid);
    }
    if (emulatorSerial && spawnedThisRun.some((s) => s.label === 'emulator')) {
      runSync('adb', ['-s', emulatorSerial, 'emu', 'kill'], { timeoutMs: 10_000 });
    }
    throw error;
  }
}

async function stopManagedServices({ keepDb = false, keepEmulator = false } = {}) {
  const config = loadLocalConfig({ repoRoot: REPO_ROOT });
  const state = readStackState();
  const actions = [];
  const warnings = [];
  const stoppedPids = new Set();

  // 1. Stop tracked PIDs (Metro -> API -> Emulator)
  for (const key of ['metro', 'api']) {
    const pid = state?.services?.[key]?.pid;
    if (pid && isPidAlive(pid)) {
      await killProcessTree(pid);
      stoppedPids.add(pid);
      actions.push(`Stopped managed ${key} (PID ${pid}).`);
    }
  }

  // 2. Checkout-scoped orphan cleanup fallback
  const orphans = findCheckoutOrphanProcesses(REPO_ROOT);
  for (const orphan of orphans) {
    if (stoppedPids.has(orphan.pid)) continue;
    if (isPidAlive(orphan.pid)) {
      await killProcessTree(orphan.pid);
      stoppedPids.add(orphan.pid);
      actions.push(`Stopped ${orphan.label} orphan (PID ${orphan.pid}).`);
    }
  }

  // 3. Emulators
  if (!keepEmulator) {
    const { adbAvailable, emulators } = listEmulators();
    if (!adbAvailable) {
      actions.push('Skipped emulator shutdown (adb unavailable).');
    } else if (emulators.length === 0) {
      actions.push('No Android emulator running.');
    } else {
      for (const emu of emulators) {
        runSync('adb', ['-s', emu.serial, 'emu', 'kill'], { timeoutMs: 10_000 });
        actions.push(`Stopped Android emulator ${emu.serial}.`);
      }
      const deadline = Date.now() + 15_000;
      while (Date.now() < deadline) {
        if (listEmulators().emulators.length === 0) break;
        await sleep(1000);
      }
      const remaining = listEmulators().emulators;
      if (remaining.length > 0) {
        warnings.push(`Android emulator did not exit within 15s: ${remaining.map((e) => e.serial).join(', ')}`);
      }
    }

    const emuPid = state?.services?.emulator?.pid;
    if (emuPid && isPidAlive(emuPid)) {
      await killProcessTree(emuPid);
    }
  }

  // 4. PostgreSQL
  if (!keepDb) {
    const pg = composeStop({ cwd: REPO_ROOT });
    actions.push(pg.detail);
  }

  clearStackState();

  // 5. Verify ports
  const apiPort = config.apiPort ?? state?.apiPort ?? 3000;
  const metroPort = config.metroPort ?? state?.metroPort ?? 8081;
  const apiBindErr = await probePortBind(apiPort);
  if (apiBindErr === 'EADDRINUSE') {
    warnings.push(`API port ${apiPort} is still in use by another process; left running.`);
  }
  const metroBindErr = await probePortBind(metroPort);
  if (metroBindErr === 'EADDRINUSE') {
    warnings.push(`Metro port ${metroPort} is still in use by another process; left running.`);
  }

  return { ok: true, actions, warnings };
}

async function handleDown(argv) {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      options: {
        'keep-db': { type: 'boolean', default: false },
        'keep-emulator': { type: 'boolean', default: false },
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
    keepEmulator: parsed.values['keep-emulator'],
  });
  emitResult({
    json: parsed.values.json,
    payload: result,
    renderHuman: (data) => {
      const lines = data.actions.map((a) => `${statusTag('OK')} ${a}`);
      for (const w of data.warnings) lines.push(`${statusTag('WARN')} ${w}`);
      lines.push('Stack shutdown complete.');
      return lines.join('\n');
    },
  });
  return EXIT.OK;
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
  if (service !== 'api' && service !== 'metro') {
    throw new CliError('Usage: node scripts/cli.mjs stack restart <api|metro> [--migrate] [--prepare]', {
      code: EXIT.CONFIG,
    });
  }

  const config = loadLocalConfig({ repoRoot: REPO_ROOT });
  const state = readStackState() ?? { services: {} };
  const services = { ...(state.services ?? {}) };

  if (service === 'api') {
    const apiPort = config.apiPort ?? state.apiPort ?? 3000;
    if (isPidAlive(services.api?.pid)) {
      await killProcessTree(services.api.pid);
    }
    for (const orphan of findCheckoutOrphanProcesses(REPO_ROOT).filter((o) => o.label === 'API')) {
      await killProcessTree(orphan.pid);
    }
    services.api = await startApiService({
      repoRoot: REPO_ROOT,
      apiPort,
      migrate: parsed.values.migrate,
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
  if (isPidAlive(services.metro?.pid)) {
    await killProcessTree(services.metro.pid);
  }
  for (const orphan of findCheckoutOrphanProcesses(REPO_ROOT).filter((o) => o.label === 'Expo/Metro')) {
    await killProcessTree(orphan.pid);
  }
  const { emulators } = listEmulators();
  const serial = emulators.find((e) => e.state === 'device')?.serial ?? state.emulatorSerial ?? null;
  if (parsed.values.rebuild && !serial) {
    throw new CliError('No running Android emulator found for --rebuild.', { code: EXIT.CONFIG });
  }

  services.metro = await startMetroService({
    repoRoot: REPO_ROOT,
    serial,
    metroPort,
    rebuild: parsed.values.rebuild,
    prepare: parsed.values.prepare || parsed.values.rebuild,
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
  const active = emulators.find((e) => e.state === 'device');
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
  if (isPidAlive(state?.services?.api?.pid)) {
    await killProcessTree(state.services.api.pid);
  }
  for (const orphan of findCheckoutOrphanProcesses(REPO_ROOT).filter((o) => o.label === 'API')) {
    await killProcessTree(orphan.pid);
  }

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
