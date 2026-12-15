import { spawn, spawnSync } from 'node:child_process';
import { accessSync, closeSync, constants as fsConstants, existsSync, mkdirSync, openSync, readdirSync, readFileSync, readlinkSync } from 'node:fs';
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

export function findCheckoutOrphanProcesses(repoRoot) {
  if (isWindows) {
    return findWindowsOrphans(repoRoot);
  }
  if (process.platform === 'linux') {
    return findLinuxOrphans(repoRoot);
  }
  return [];
}

function findWindowsOrphans(repoRoot) {
  const script = `
    $root = [regex]::Escape($env:SZ_REPO_ROOT)
    $rootFwd = [regex]::Escape($env:SZ_REPO_ROOT.Replace("\\", "/"))
    $apiPattern = "(?i)($root|$rootFwd)[\\\\/]api([\\\\/]|$|\\s|\\"|')"
    $mobilePattern = "(?i)($root|$rootFwd)[\\\\/]mobile-app([\\\\/]|$|\\s|\\"|')"

    $procs = Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId, CommandLine
    $byId = @{}
    foreach ($p in $procs) { $byId[[int]$p.ProcessId] = $p }

    $ancestors = New-Object "System.Collections.Generic.HashSet[int]"
    $cur = $PID
    while ($cur -and $ancestors.Add($cur)) {
      if ($byId.ContainsKey($cur)) { $cur = [int]$byId[$cur].ParentProcessId } else { break }
    }

    $targets = @()
    foreach ($p in $procs) {
      $procId = [int]$p.ProcessId
      if ($ancestors.Contains($procId)) { continue }
      $cmd = $p.CommandLine
      if ([string]::IsNullOrWhiteSpace($cmd)) { continue }
      if ($cmd -match $mobilePattern -and $cmd -match "(?i)(expo|metro)") {
        $targets += [pscustomobject]@{ order = 1; label = "Expo/Metro"; pid = $procId }
      } elseif ($cmd -match $apiPattern -and $cmd -match "(?i)(nest|dist[\\\\/]main|start:dev)") {
        $targets += [pscustomobject]@{ order = 2; label = "API"; pid = $procId }
      }
    }
    $targets | Sort-Object order, pid | ConvertTo-Json -Compress
  `;
  const res = runSync('powershell.exe', ['-NoProfile', '-Command', script], {
    env: { ...process.env, SZ_REPO_ROOT: repoRoot },
    timeoutMs: 20_000,
  });
  if (!res.ok || !res.stdout.trim()) return [];
  try {
    const parsed = JSON.parse(res.stdout.trim());
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return [];
  }
}

function findLinuxOrphans(repoRoot) {
  const ancestors = new Set();
  let cur = process.pid;
  while (cur && cur > 0 && !ancestors.has(cur)) {
    ancestors.add(cur);
    try {
      const statusText = readFileSync(`/proc/${cur}/status`, 'utf8');
      const match = statusText.match(/^PPid:\s+(\d+)/m);
      cur = match ? Number(match[1]) : 0;
    } catch {
      break;
    }
  }

  const targets = [];
  let entries = [];
  try {
    entries = readdirSync('/proc');
  } catch {
    return [];
  }

  for (const entry of entries) {
    if (!/^\d+$/.test(entry)) continue;
    const pid = Number(entry);
    if (ancestors.has(pid)) continue;
    let cmdline = '';
    let cwd = '';
    try {
      cmdline = readFileSync(`/proc/${pid}/cmdline`, 'utf8').replace(/\0/g, ' ').trim();
      if (!cmdline) continue;
      cwd = readlinkSync(`/proc/${pid}/cwd`);
    } catch {
      continue;
    }

    const inMobile = cwd.startsWith(`${repoRoot}/mobile-app`) || cmdline.includes(`${repoRoot}/mobile-app`);
    const inApi = cwd.startsWith(`${repoRoot}/api`) || cmdline.includes(`${repoRoot}/api`);
    if (inMobile && /(expo|metro)/i.test(cmdline)) {
      targets.push({ order: 1, label: 'Expo/Metro', pid });
    } else if (inApi && /(nest|dist\/main|start:dev)/i.test(cmdline)) {
      targets.push({ order: 2, label: 'API', pid });
    }
  }
  return targets.sort((a, b) => a.order - b.order || a.pid - b.pid);
}
