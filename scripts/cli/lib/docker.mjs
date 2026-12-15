import { randomBytes } from 'node:crypto';
import { REQUIRED_POSTGRES_TEST_DATABASES } from '../../../api/scripts/run-required-postgres-tests.mjs';
import { REPO_ROOT } from './config.mjs';
import { commandExists, runSync, sleep } from './proc.mjs';

const STRIPPED_DOCKER_ENV = [
  'DOCKER_HOST',
  'DOCKER_CONTEXT',
  'DOCKER_TLS',
  'DOCKER_TLS_VERIFY',
  'DOCKER_CERT_PATH',
];

export function buildDockerEnv(env = process.env, { unixSocket = false } = {}) {
  const next = { ...env };
  if (unixSocket) {
    for (const key of STRIPPED_DOCKER_ENV) {
      delete next[key];
    }
  }
  return next;
}

export function buildDockerArgs(args, { unixSocket = false } = {}) {
  return unixSocket ? ['--host=unix:///var/run/docker.sock', ...args] : [...args];
}

export function classifyDockerFailure(output) {
  const text = String(output || '').toLowerCase();
  if (
    text.includes('permission denied')
    || text.includes('access is denied')
    || text.includes('access denied')
    || text.includes('operation not permitted')
  ) {
    return 'access_denied';
  }
  return 'unavailable';
}

export function runDocker(args, { cwd = REPO_ROOT, unixSocket = false, timeoutMs = 120_000, env = process.env } = {}) {
  return runSync('docker', buildDockerArgs(args, { unixSocket }), {
    cwd,
    env: buildDockerEnv(env, { unixSocket }),
    timeoutMs,
  });
}

export function checkDockerCompose({ cwd = REPO_ROOT, unixSocket = false } = {}) {
  if (!commandExists('docker')) {
    return { ok: false, reason: 'missing', detail: 'docker is missing from PATH.' };
  }
  const res = runDocker(['compose', 'ps'], { cwd, unixSocket, timeoutMs: 20_000 });
  if (res.ok) {
    return { ok: true, reason: null, detail: res.stdout.trim() };
  }
  const combined = `${res.stderr}\n${res.stdout}`.trim();
  const reason = classifyDockerFailure(combined);
  return {
    ok: false,
    reason,
    detail: reason === 'access_denied'
      ? 'Docker access denied. Check host or sandbox permissions.'
      : 'Docker Compose is unavailable. Start Docker and check `docker compose ps`.',
    raw: combined,
  };
}

export function getComposePostgresStatus({ cwd = REPO_ROOT, unixSocket = false } = {}) {
  if (!commandExists('docker')) {
    return { available: false, running: false, healthy: false, state: 'docker_missing' };
  }
  const res = runDocker(['compose', 'ps', '--format', 'json', 'postgres'], { cwd, unixSocket, timeoutMs: 15_000 });
  if (!res.ok) {
    return {
      available: false,
      running: false,
      healthy: false,
      state: classifyDockerFailure(`${res.stderr}\n${res.stdout}`),
    };
  }
  const raw = res.stdout.trim();
  if (!raw) {
    return { available: true, running: false, healthy: false, state: 'stopped' };
  }
  try {
    // Docker Compose prints either a JSON array or newline-delimited JSON objects depending on version.
    const firstLine = raw.startsWith('[') ? JSON.parse(raw)[0] : JSON.parse(raw.split('\n')[0]);
    const state = String(firstLine?.State || 'unknown').toLowerCase();
    const health = String(firstLine?.Health || '').toLowerCase();
    const running = state === 'running';
    const healthy = running && (health === 'healthy' || health === '');
    return { available: true, running, healthy, state: health ? `${state} (${health})` : state };
  } catch {
    const running = raw.toLowerCase().includes('running');
    const healthy = raw.toLowerCase().includes('healthy');
    return { available: true, running, healthy, state: running ? 'running' : 'stopped' };
  }
}

export function composeUp({ cwd = REPO_ROOT } = {}) {
  return runDocker(['compose', 'up', '-d', '--wait'], { cwd, timeoutMs: 120_000 });
}

export function composeStop({ cwd = REPO_ROOT } = {}) {
  const runningRes = runDocker(['compose', 'ps', '--status', 'running', '--services'], { cwd, timeoutMs: 20_000 });
  if (!runningRes.ok) {
    return { ok: false, skipped: true, detail: 'Docker daemon is unavailable.' };
  }
  if (!runningRes.stdout.trim()) {
    return { ok: true, skipped: false, alreadyStopped: true, detail: 'PostgreSQL is already stopped.' };
  }
  const stopRes = runDocker(['compose', 'stop'], { cwd, timeoutMs: 60_000 });
  return {
    ok: stopRes.ok,
    skipped: false,
    alreadyStopped: false,
    detail: stopRes.ok ? 'PostgreSQL stopped.' : (stopRes.stderr || stopRes.stdout).trim(),
  };
}

export function composeDownVolumes({ cwd = REPO_ROOT } = {}) {
  return runDocker(['compose', 'down', '--volumes'], { cwd, timeoutMs: 60_000 });
}

export async function withDisposablePostgres({
  unixSocket = false,
  label = 'spendeazy.validation',
  env = process.env,
  fn,
}) {
  const dockerOpts = { unixSocket, env, timeoutMs: 120_000 };
  const info = runDocker(['info'], dockerOpts);
  if (!info.ok) {
    const detail = (info.stderr || info.stdout || info.error?.message || 'Docker info failed').trim();
    throw new Error(`Docker unavailable: ${detail}`);
  }

  const container = `spendeazy-validation-${randomBytes(6).toString('hex')}`;
  let created = false;
  let cleanupError = null;

  let primaryError = null;
  let result;
  try {
    created = true;
    const started = runDocker([
      'run', '-d',
      '--name', container,
      '--label', label,
      '-e', 'POSTGRES_USER=validation',
      '-e', 'POSTGRES_PASSWORD=validation_local_only',
      '-e', 'POSTGRES_DB=validation',
      '-p', '127.0.0.1::5432',
      '--health-cmd', 'pg_isready -U validation -d validation',
      '--health-interval', '1s',
      '--health-retries', '30',
      'postgres:16-alpine',
    ], dockerOpts);

    if (!started.ok) {
      throw new Error(`Failed to start disposable PostgreSQL: ${(started.stderr || started.stdout).trim()}`);
    }

    let healthy = false;
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const inspect = runDocker(['inspect', '-f', '{{.State.Health.Status}}', container], dockerOpts);
      if (inspect.ok && inspect.stdout.trim() === 'healthy') {
        healthy = true;
        break;
      }
      await sleep(1000);
    }
    if (!healthy) {
      throw new Error('Disposable PostgreSQL did not become healthy within 60s.');
    }

    const portRes = runDocker(['port', container, '5432/tcp'], dockerOpts);
    const portMatch = portRes.stdout.trim().match(/^127\.0\.0\.1:(\d+)$/m);
    if (!portRes.ok || !portMatch) {
      throw new Error(`Unexpected PostgreSQL port mapping: ${portRes.stdout.trim()}`);
    }
    const port = portMatch[1];

    const databaseEnv = {};
    for (const [index, envKey] of REQUIRED_POSTGRES_TEST_DATABASES.entries()) {
      const dbName = `suite_${index}`;
      const createRes = runDocker(['exec', container, 'createdb', '-U', 'validation', dbName], dockerOpts);
      if (!createRes.ok) {
        throw new Error(`Failed to create database ${dbName}: ${(createRes.stderr || createRes.stdout).trim()}`);
      }
      databaseEnv[envKey] = `postgres://validation:validation_local_only@127.0.0.1:${port}/${dbName}`;
    }

    result = await fn({ container, port, databaseEnv });
  } catch (error) {
    primaryError = error;
  } finally {
    if (created) {
      const rm = runDocker(['rm', '-f', '-v', container], dockerOpts);
      if (!rm.ok) {
        cleanupError = new Error(`Failed to remove disposable container ${container}: ${(rm.stderr || rm.stdout).trim()}`);
      }
    }
  }

  if (primaryError) throw primaryError;
  if (cleanupError) throw cleanupError;
  return result;
}
