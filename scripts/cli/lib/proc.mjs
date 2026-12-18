import { spawn, spawnSync } from 'node:child_process';
import { accessSync, closeSync, constants as fsConstants, existsSync, mkdirSync, openSync, readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { delimiter, dirname, join, resolve } from 'node:path';

export const isWindows = process.platform === 'win32';

function resolveWindowsNpmEntrypoint(command) {
  if (!isWindows) return null;
  if (command !== 'npm' && command !== 'npx') return null;
  const scriptName = command === 'npm' ? 'npm-cli.js' : 'npx-cli.js';
  const candidate = resolve(dirname(process.execPath), 'node_modules', 'npm', 'bin', scriptName);
  return existsSync(candidate) ? candidate : null;
}

export function resolveCommand(command, args = []) {
  const npmEntrypoint = resolveWindowsNpmEntrypoint(command);
  if (npmEntrypoint) {
    return { bin: process.execPath, args: [npmEntrypoint, ...args] };
  }
  return { bin: command, args: [...args] };
}

export function commandExists(name, env = process.env) {
  if (!name) return false;
  if (name === 'node') return true;
  if (isWindows && (name === 'npm' || name === 'npx') && resolveWindowsNpmEntrypoint(name)) {
    return true;
  }

  const pathValue = env.PATH || env.Path || '';
  const dirs = pathValue.split(delimiter).filter(Boolean);
  const exts = isWindows
    ? (env.PATHEXT || '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean)
    : [''];

  for (const dir of dirs) {
    for (const ext of exts) {
      const candidate = join(dir, isWindows && !name.toLowerCase().endsWith(ext.toLowerCase()) ? `${name}${ext}` : name);
      if (!existsSync(candidate)) continue;
      if (isWindows) return true;
      try {
        accessSync(candidate, fsConstants.X_OK);
        return true;
      } catch {
        // Keep searching PATH
      }
    }
  }
  return false;
}

export function runSync(command, args = [], options = {}) {
  const resolved = resolveCommand(command, args);
  const result = spawnSync(resolved.bin, resolved.args, {
    cwd: options.cwd,
    env: options.env ?? process.env,
    encoding: 'utf8',
    timeout: options.timeoutMs,
    maxBuffer: options.maxBuffer ?? 16 * 1024 * 1024,
    stdio: options.stdio ?? ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });

  const timedOut = Boolean(result.error && result.error.code === 'ETIMEDOUT');
  return {
    status: result.status,
    signal: result.signal,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    error: result.error ?? null,
    timedOut,
    ok: !result.error && result.status === 0,
  };
}

// During Android startup or teardown the host ADB server can temporarily stall.
// Retry only the read-only inventory query, never a device action.
export function queryAdbDevices(run = runSync) {
  const query = () => run('adb', ['devices', '-l'], { timeoutMs: 15_000 });
  const result = query();
  return result.timedOut ? query() : result;
}

export function runAsync(command, args = [], options = {}) {
  const resolved = resolveCommand(command, args);
  const started = Date.now();

  return new Promise((resolvePromise) => {
    let fd = null;
    let stdio = options.stdio ?? ['ignore', 'pipe', 'pipe'];
    if (options.logFile) {
      mkdirSync(dirname(options.logFile), { recursive: true });
      fd = openSync(options.logFile, 'w');
      stdio = ['ignore', fd, fd];
    }

    const child = spawn(resolved.bin, resolved.args, {
      cwd: options.cwd,
      env: options.env ?? process.env,
      stdio,
      signal: options.signal,
      windowsHide: true,
    });

    if (fd !== null) {
      closeSync(fd);
      fd = null;
    }

    let stdout = '';
    let stderr = '';
    if (!options.logFile && child.stdout) {
      child.stdout.on('data', (chunk) => { stdout += chunk.toString('utf8'); });
    }
    if (!options.logFile && child.stderr) {
      child.stderr.on('data', (chunk) => { stderr += chunk.toString('utf8'); });
    }

    let timedOut = false;
    let timer = null;
    if (options.timeoutMs) {
      timer = setTimeout(() => {
        timedOut = true;
        killProcessTree(child.pid).catch(() => {});
      }, options.timeoutMs);
      timer.unref();
    }

    let settled = false;
    const finish = ({ status = null, signal = null, error = null }) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      resolvePromise({
        status,
        signal,
        stdout,
        stderr,
        error,
        timedOut,
        durationMs: Date.now() - started,
        ok: !error && !timedOut && status === 0,
      });
    };

    child.on('error', (error) => finish({ error }));
    child.on('close', (status, signal) => finish({ status, signal }));
  });
}

export function spawnDetached(command, args = [], { cwd, env = process.env, logFile }) {
  const resolved = resolveCommand(command, args);
  mkdirSync(dirname(logFile), { recursive: true });
  const fd = openSync(logFile, 'w');
  try {
    const child = spawn(resolved.bin, resolved.args, {
      cwd,
      env,
      detached: true,
      windowsHide: true,
      stdio: ['ignore', fd, fd],
    });
    if (!child.pid) {
      // spawn reports missing binaries via an asynchronous error event.
      child.once('error', () => {});
      throw new Error('Could not start ' + command + '. Check PATH and working directory: ' + cwd);
    }
    child.unref();
    return { pid: child.pid, logFile };
  } finally {
    closeSync(fd);
  }
}

export function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error?.code === 'EPERM';
  }
}

export async function killProcessTree(pid, { graceMs = 5000 } = {}) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  if (!isPidAlive(pid)) return false;

  if (isWindows) {
    runSync('taskkill.exe', ['/PID', String(pid), '/T', '/F'], { timeoutMs: 15_000 });
    return true;
  }

  try {
    process.kill(-pid, 'SIGTERM');
  } catch {
    try {
      process.kill(pid, 'SIGTERM');
    } catch {
      return false;
    }
  }

  const deadline = Date.now() + graceMs;
  while (Date.now() < deadline) {
    if (!isPidAlive(pid)) return true;
    await sleep(250);
  }

  try {
    process.kill(-pid, 'SIGKILL');
  } catch {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {
      // Already dead
    }
  }
  return true;
}

export function probePortBind(port) {
  return new Promise((resolvePromise) => {
    const server = createServer((socket) => socket.destroy());
    server.once('error', (error) => resolvePromise(error.code || 'ERROR'));
    server.listen(port, () => server.close(() => resolvePromise(null)));
  });
}

export function sleep(ms) {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}

export async function waitFor(checkFn, {
  timeoutMs = 60_000,
  intervalMs = 1500,
  isAlive = null,
  label = 'resource',
} = {}) {
  const deadline = Date.now() + timeoutMs;
  while (true) {
    const result = await checkFn();
    if (result) return result;
    if (typeof isAlive === 'function' && !isAlive()) {
      throw new Error(`${label} exited before it became ready.`);
    }
    if (Date.now() >= deadline) {
      throw new Error(`Timed out waiting for ${label} (${Math.round(timeoutMs / 1000)}s).`);
    }
    await sleep(intervalMs);
  }
}

export async function httpGetText(url, timeoutMs = 2000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  timer.unref();
  try {
    const response = await fetch(url, { signal: controller.signal });
    const text = await response.text();
    return { ok: response.ok, status: response.status, text, error: null };
  } catch (error) {
    return { ok: false, status: null, text: '', error: error.message };
  } finally {
    clearTimeout(timer);
  }
}

// PIDs are recycled. Only signal a process whose OS start time still matches.
export function processIdentity(pid) {
  if (!isPidAlive(pid)) return null;
  if (process.platform === 'linux') {
    try {
      const stat = readFileSync('/proc/' + pid + '/stat', 'utf8');
      const boot = readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim();
      return boot + ':' + stat.slice(stat.lastIndexOf(')') + 2).split(' ')[19];
    } catch {
      return null;
    }
  }
  const result = isWindows
    ? runSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      '(Get-Process -Id ' + pid + ' -ErrorAction Stop).StartTime.ToUniversalTime().Ticks'], { timeoutMs: 5000 })
    : runSync('ps', ['-p', String(pid), '-o', 'lstart='], { timeoutMs: 5000 });
  return result.ok && result.stdout.trim() || null;
}

export function isManaged(service) {
  return Boolean(service?.identity && service.identity === processIdentity(service.pid));
}
