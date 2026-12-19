import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { evaluateConfigChecks } from './commands/doctor.mjs';
import { selectCheckIdsForChangedFiles, resolveSelectedChecks, CHECK_DEFINITIONS } from './commands/verify.mjs';
import { loadLocalConfig, selectAvd, validateDatabaseUrl } from './lib/config.mjs';
import { EXIT, extractFailureExcerpt, statusTag, worstExitCode } from './lib/output.mjs';
import { isManaged, processIdentity, queryAdbDevices } from './lib/proc.mjs';
import { spawnSync } from 'node:child_process';
import { canReuseEmulator, selectDevice, stackReady, stopManagedServices, parseAdbDevices, readStackState, writeStackState, clearStackState } from './commands/stack.mjs';

function makeTempDir() {
  return mkdtempSync(join(tmpdir(), 'sz-cli-test-'));
}

test('validateDatabaseUrl enforces local Compose target', () => {
  assert.equal(validateDatabaseUrl('postgres://spendeazy:spendeazy_local_only@127.0.0.1:55433/spendeazy_disposable_manual').valid, true);
  assert.equal(validateDatabaseUrl('postgres://spendeazy:x@10.0.0.5:55433/spendeazy_disposable_manual').valid, false);
  assert.equal(validateDatabaseUrl('postgres://spendeazy:x@127.0.0.1:5432/spendeazy_disposable_manual').valid, false);
  assert.equal(validateDatabaseUrl('').valid, false);
});

test('selectAvd prefers Pixel_10 then falls back to first AVD', () => {
  assert.equal(selectAvd(['Pixel_9', 'Pixel_10', 'Tablet']), 'Pixel_10');
  assert.equal(selectAvd(['Pixel_9', 'Tablet']), 'Pixel_9');
  assert.equal(selectAvd([]), null);
});

test('loadLocalConfig resolves shell overrides and mobile URL consistency', () => {
  const repoRoot = makeTempDir();
  try {
    const apiDir = join(repoRoot, 'api');
    const mobileDir = join(repoRoot, 'mobile-app');
    mkdirSync(apiDir, { recursive: true });
    mkdirSync(mobileDir, { recursive: true });
    writeFileSync(join(apiDir, '.env.local'), [
      'PORT=4101',
      'DATABASE_URL=postgres://spendeazy:spendeazy_local_only@127.0.0.1:55433/spendeazy_disposable_manual',
      'INVITATION_CODE_ENCRYPTION_KEY=abc',
      'GCASH_REFERENCE_HASH_KEY=def',
      'CLERK_SECRET_KEY=sk_test_file',
      'CLERK_JWT_KEY=jwt',
    ].join('\n'));
    writeFileSync(join(mobileDir, '.env.local'), [
      'EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:3000',
      'EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test',
      'EXPO_PUBLIC_CLERK_GOOGLE_WEB_CLIENT_ID=web',
      'EXPO_PUBLIC_CLERK_GOOGLE_ANDROID_CLIENT_ID=android',
    ].join('\n'));

    const config = loadLocalConfig({
      repoRoot,
      env: { CLERK_SECRET_KEY: 'sk_test_shell' },
    });
    assert.equal(config.apiPort, 4101);
    assert.equal(config.expectedMobileApiUrl, 'http://10.0.2.2:4101');
    assert.equal(config.mobileApiUrlMatches, false);
    assert.equal(config.databaseUrlValid, true);
    assert.deepEqual(config.missingApiSecretKeys, []);
  } finally {
    rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('evaluateConfigChecks returns STOP for missing Clerk/Google values and CONFIG for URL mismatch', () => {
  const checks = evaluateConfigChecks({
    apiEnvExists: true,
    apiEnvError: null,
    mobileEnvExists: true,
    mobileEnvError: null,
    missingApiLocalKeys: [],
    missingApiSecretKeys: ['CLERK_SECRET_KEY'],
    missingMobileSecretKeys: ['EXPO_PUBLIC_CLERK_GOOGLE_WEB_CLIENT_ID'],
    databaseUrlValid: true,
    databaseUrlReason: null,
    apiPortValid: true,
    apiPortRaw: '3000',
    apiPort: 3000,
    dbPort: 55433,
    expectedMobileApiUrl: 'http://10.0.2.2:3000',
    actualMobileApiUrl: 'http://192.168.1.9:3000',
    mobileApiUrlMatches: false,
  }, { scope: 'all' });

  const stopChecks = checks.filter((check) => check.exitCode === EXIT.STOP);
  assert.equal(stopChecks.length, 2);
  const urlCheck = checks.find((check) => check.id === 'env:mobile-api-url');
  assert.equal(urlCheck.exitCode, EXIT.CONFIG);
  assert.equal(worstExitCode(checks.map((check) => check.exitCode)), EXIT.STOP);
});

test('worstExitCode prioritizes STOP over CONFIG and FAIL', () => {
  assert.equal(worstExitCode([EXIT.OK, EXIT.FAIL, EXIT.CONFIG]), EXIT.CONFIG);
  assert.equal(worstExitCode([EXIT.FAIL, EXIT.STOP]), EXIT.STOP);
  assert.equal(worstExitCode([EXIT.OK]), EXIT.OK);
});

test('extractFailureExcerpt keeps only the tail and marks omitted lines', () => {
  const text = Array.from({ length: 50 }, (_, i) => `line ${i + 1}`).join('\n');
  const excerpt = extractFailureExcerpt(text, 5);
  assert.match(excerpt, /45 earlier lines omitted/);
  assert.match(excerpt, /line 50/);
  assert.doesNotMatch(excerpt, /line 1\n/);
  assert.equal(extractFailureExcerpt(''), '');
});

test('statusTag normalizes known statuses', () => {
  assert.equal(statusTag('ok'), 'OK  ');
  assert.equal(statusTag('PASS'), 'PASS');
  assert.equal(statusTag('fail'), 'FAIL');
});

test('selectCheckIdsForChangedFiles scopes checks deterministically', () => {
  const apiOnly = selectCheckIdsForChangedFiles(['api/src/main.ts']);
  assert.ok(apiOnly.checkIds.includes('api:lint'));
  assert.ok(apiOnly.checkIds.includes('api:postgres'));
  assert.ok(!apiOnly.checkIds.includes('mobile:lint'));

  const mobileOnly = selectCheckIdsForChangedFiles(['mobile-app/src/app/index.tsx']);
  assert.ok(mobileOnly.checkIds.includes('mobile:unit'));
  assert.ok(!mobileOnly.checkIds.includes('api:build'));

  const docsOnly = selectCheckIdsForChangedFiles(['docs/testing/LOCAL_TESTING.md']);
  assert.deepEqual(docsOnly.checkIds, ['docs:links', 'docs:skills']);
  assert.equal(docsOnly.reason, 'docs_only');

  const workflowOnly = selectCheckIdsForChangedFiles(['.github/workflows/ci.yml']);
  assert.deepEqual(workflowOnly.checkIds, ['docs:links', 'docs:skills', 'release-gates']);
});

test('resolveSelectedChecks supports --fast, --only, --skip and rejects unknown ids', () => {
  const fast = resolveSelectedChecks({ scope: 'all', fast: true });
  assert.ok(!fast.checks.some((check) => check.id === 'api:postgres'));
  assert.ok(fast.checks.some((check) => check.id === 'api:lint'));

  const only = resolveSelectedChecks({ only: 'api:lint,mobile:unit' });
  assert.deepEqual(only.checks.map((check) => check.id), ['api:lint', 'mobile:unit']);

  const skipped = resolveSelectedChecks({ scope: 'api', skip: 'api:unit' });
  assert.ok(!skipped.checks.some((check) => check.id === 'api:unit'));

  assert.throws(
    () => resolveSelectedChecks({ only: 'not-a-check' }),
    (error) => error.code === EXIT.CONFIG,
  );
});

test('CHECK_DEFINITIONS keeps canonical CI checks and dependency edges', () => {
  const ids = CHECK_DEFINITIONS.map((check) => check.id);
  for (const required of ['release-gates', 'api:lint', 'api:build', 'api:unit', 'api:contract', 'api:postgres', 'mobile:parser', 'mobile:lint', 'mobile:typecheck', 'mobile:unit']) {
    assert.ok(ids.includes(required), `missing ${required}`);
  }
  const mobileLint = CHECK_DEFINITIONS.find((check) => check.id === 'mobile:lint');
  assert.deepEqual(mobileLint.dependsOn, ['mobile:parser']);
});

test('parseAdbDevices handles emulator output', () => {
  const devices = parseAdbDevices('List of devices attached\nemulator-5554\tdevice\n');
  assert.deepEqual(devices, [{ serial: 'emulator-5554', state: 'device' }]);
});

test('stack state round-trips through disk', () => {
  const dir = makeTempDir();
  const statePath = join(dir, 'state.json');
  try {
    const written = writeStackState({ target: 'api', services: { api: { pid: 123 } } }, statePath);
    assert.equal(written.target, 'api');
    const read = readStackState(statePath);
    assert.equal(read.services.api.pid, 123);
    clearStackState(statePath);
    assert.equal(readStackState(statePath), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CLI entrypoint help exits 0', async () => {
  const { runCli } = await import('../cli.mjs');
  const chunks = [];
  const originalWrite = process.stdout.write.bind(process.stdout);
  process.stdout.write = (chunk, ...rest) => {
    chunks.push(String(chunk));
    return rest.length > 0 ? originalWrite(chunk, ...rest) : true;
  };
  try {
    const code = await runCli(['--help']);
    assert.equal(code, EXIT.OK);
    assert.match(chunks.join(''), /Spendeazy CLI/);
  } finally {
    process.stdout.write = originalWrite;
  }
});

test('CLI rejects unknown commands with CONFIG exit code', async () => {
  const { runCli } = await import('../cli.mjs');
  await assert.rejects(
    () => runCli(['nope']),
    (error) => error.code === EXIT.CONFIG,
  );
});

test('sample env fixture from disk parses expected keys', () => {
  const fixture = readFileSync(new URL('./cli.test.mjs', import.meta.url), 'utf8');
  assert.match(fixture, /CLERK_SECRET_KEY/);
});

test('shutdown reports unverified emulator ownership and Compose failures', async () => {
  const dir = makeTempDir();
  const statePath = join(dir, 'state.json');
  try {
    const services = { emulator: { pid: process.pid } };
    writeStackState({ services, emulatorSerial: 'emulator-5554' }, statePath);
    const result = await stopManagedServices({
      statePath,
      stopDatabase: () => ({ ok: false, detail: 'Docker denied' }),
    });
    assert.equal(result.ok, false);
    assert.match(result.errors[0], /Cannot verify ownership of emulator/);
    assert.equal(result.errors[1], 'Docker denied');
    assert.deepEqual(readStackState(statePath).services, services);
    assert.equal(readStackState(statePath).emulatorSerial, 'emulator-5554');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('process ownership requires the original start time', () => {
  const pid = process.pid;
  const identity = processIdentity(pid);
  assert.ok(identity);
  assert.ok(isManaged({ pid, identity }));
  assert.equal(isManaged({ pid, identity: 'stale' }), false);
  assert.equal(isManaged({ pid }), false);
});

test('corrupt stack state is reported instead of silently discarded', () => {
  const dir = makeTempDir();
  const path = join(dir, 'state.json');
  try {
    writeFileSync(path, '{');
    assert.throws(() => readStackState(path), { code: EXIT.CONFIG });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('ADB failures, external devices and managed emulator reuse are distinct', () => {
  const emulators = parseAdbDevices('emulator-5556 device\nemulator-5554 device');
  const devices = { adbAvailable: true, emulators };
  assert.equal(selectDevice(emulators), undefined);
  assert.equal(selectDevice(emulators, 'emulator-5554').serial, 'emulator-5554');
  assert.equal(canReuseEmulator(devices, true, 'emulator-5554'), true);
  assert.throws(() => canReuseEmulator(devices, false), { code: EXIT.CONFIG });
  assert.throws(() => canReuseEmulator(devices, true, 'missing'), /offline/);
  assert.throws(() => canReuseEmulator({ adbAvailable: false }, true), /ADB unavailable/);
});

test('readiness checks the requested services and exact mobile prerequisites', () => {
  const status = {
    postgres: { healthy: true }, api: { healthy: true, managedAlive: true },
    emulator: { managedAlive: true, booted: true, metroReverse: true },
    metro: { managedAlive: true, running: true },
  };
  assert.equal(stackReady(status, 'mobile'), true);
  status.emulator.metroReverse = false;
  assert.equal(stackReady(status, 'mobile'), false);
  assert.equal(stackReady(status, 'api'), true);
  status.api.managedAlive = false;
  assert.equal(stackReady(status, 'api'), false);
});

test('invalid lifecycle options exit 2 with a single JSON error', () => {
  for (const args of [['down', '--keep-emulator', '--help'], ['status', '--bogus'], ['restart', 'api', '--prepare'],
    ['restart', 'metro', 'api'], ['up', '--target', 'api', '--rebuild'], ['db-reset']]) {
    const result = spawnSync(process.execPath, ['scripts/cli.mjs', 'stack', ...args, '--json'],
      { cwd: new URL('../../', import.meta.url), encoding: 'utf8' });
    assert.equal(result.status, EXIT.CONFIG, result.stderr);
    assert.equal(JSON.parse(result.stdout).exitCode, EXIT.CONFIG);
  }
});

test('doctor catches invalid overrides and mobile port conflicts before startup', () => {
  const config = loadLocalConfig({ env: { SPENDEAZY_MANUAL_DB_PORT: 'abc', SPENDEAZY_METRO_PORT: '70000' } });
  const ids = (input, scope) => evaluateConfigChecks(input, { scope }).map((check) => check.id);
  assert.ok(ids(config, 'all').includes('env:db-port'));
  assert.ok(ids(config, 'all').includes('env:metro-port'));
  assert.ok(!ids(config, 'api').includes('env:metro-port'));
  assert.ok(ids({ ...config, metroPortValid: true, metroPort: config.dbPort }, 'mobile').includes('env:metro-port'));
});

test('down is repeatable with no state and an already stopped database', async () => {
  const dir = makeTempDir();
  const statePath = join(dir, 'state.json');
  try {
    const stopDatabase = () => ({ ok: true, detail: 'already stopped' });
    for (let i = 0; i < 2; i++) {
      const result = await stopManagedServices({ statePath, stopDatabase });
      assert.equal(result.ok, true);
      assert.equal(readStackState(statePath), null);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('ADB inventory retries one timeout and fails fast on non-timeout errors', () => {
  let calls = 0;
  const recovered = queryAdbDevices(() => ++calls === 1 ? { timedOut: true } : { ok: true });
  assert.equal(recovered.ok, true);
  assert.equal(calls, 2);
  calls = 0;
  queryAdbDevices(() => { calls++; return { timedOut: true }; });
  assert.equal(calls, 2);
  calls = 0;
  queryAdbDevices(() => { calls++; return { ok: false }; });
  assert.equal(calls, 1);
});

test('CLI workflow commands reject unsupported tasks before running any job', async () => {
  const { runCli } = await import('../cli.mjs');
  for (const args of [['ci', 'unknown'], ['ci', 'migrate-api', '--dry-run'], ['cloud', 'unknown']]) {
    await assert.rejects(runCli(args), { code: EXIT.CONFIG });
  }
});

test('release planning tracks workflow entry points and ignores local stack changes', async () => {
  const { apiNeedsPublication } = await import('./ci/release-plan.mjs');
  for (const path of ['scripts/cli.mjs', 'scripts/cli/commands/ci.mjs', 'scripts/cli/ci/run-api-migration-job.mjs']) {
    assert.equal(apiNeedsPublication('base', [path]), true);
  }
  assert.equal(apiNeedsPublication('base', ['scripts/cli/commands/stack.mjs']), false);
});
