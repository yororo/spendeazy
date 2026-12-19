import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { isDocumentationPath } from '../ci/documentation-changes.mjs';
import { REPO_ROOT, VERIFY_DIR } from '../lib/config.mjs';
import { buildDockerEnv, withDisposablePostgres } from '../lib/docker.mjs';
import {
  CliError,
  EXIT,
  emitResult,
  extractFailureExcerpt,
  formatDuration,
  statusTag,
} from '../lib/output.mjs';
import { runAsync, runSync } from '../lib/proc.mjs';

const CHECK_TIMEOUT_MS = 20 * 60 * 1000;
const DEFAULT_CONCURRENCY = 3;

const documentationChecks = ['links', 'skills'].map((kind) => ({
  id: 'docs:' + kind,
  cloudName: 'docs-' + kind,
  scope: 'root',
  fast: true,
  optional: false,
  docker: false,
  dependsOn: [],
  cwd: '.',
  command: 'node',
  args: ['scripts/cli/ci/verify-docs.mjs', kind],
}));

export const CHECK_DEFINITIONS = [
  ...documentationChecks,
  {
    id: 'release-gates',
    cloudName: 'release-gates',
    scope: 'root',
    fast: true,
    optional: false,
    docker: false,
    dependsOn: [],
    cwd: '.',
    command: 'node',
    args: ['scripts/cli.mjs', 'ci', 'release-gates'],
  },
  {
    id: 'cli:unit',
    cloudName: 'cli-unit',
    scope: 'root',
    fast: true,
    optional: false,
    docker: false,
    dependsOn: [],
    cwd: '.',
    command: 'node',
    args: ['--test', 'scripts/cli/*.test.mjs'],
  },
  {
    id: 'api:lint',
    cloudName: 'api-lint',
    scope: 'api',
    fast: true,
    optional: false,
    docker: false,
    dependsOn: [],
    cwd: 'api',
    command: 'npx',
    args: ['--no-install', 'eslint', '{src,apps,libs,test}/**/*.ts'],
  },
  {
    id: 'api:build',
    cloudName: 'api-build',
    scope: 'api',
    fast: true,
    optional: false,
    docker: false,
    dependsOn: [],
    cwd: 'api',
    command: 'npm',
    args: ['run', 'build'],
  },
  {
    id: 'api:unit',
    cloudName: 'api-unit',
    scope: 'api',
    fast: true,
    optional: false,
    docker: false,
    dependsOn: [],
    cwd: 'api',
    command: 'npm',
    args: ['test', '--', '--runInBand'],
  },
  {
    id: 'api:contract',
    cloudName: 'api-contract',
    scope: 'api',
    fast: true,
    optional: false,
    docker: false,
    dependsOn: [],
    cwd: 'api',
    command: 'npm',
    args: ['run', 'openapi:check'],
  },
  {
    id: 'mobile:parser',
    cloudName: 'mobile-parser',
    scope: 'mobile',
    fast: true,
    optional: false,
    docker: false,
    dependsOn: [],
    cwd: 'mobile-app',
    command: 'npm',
    args: ['run', 'statement-import:test'],
  },
  {
    id: 'mobile:lint',
    cloudName: 'mobile-lint',
    scope: 'mobile',
    fast: true,
    optional: false,
    docker: false,
    dependsOn: ['mobile:parser'],
    cwd: 'mobile-app',
    command: 'npm',
    args: ['run', 'lint'],
  },
  {
    id: 'mobile:typecheck',
    cloudName: 'mobile-types',
    scope: 'mobile',
    fast: true,
    optional: false,
    docker: false,
    dependsOn: ['mobile:parser'],
    cwd: 'mobile-app',
    command: 'npm',
    args: ['run', 'typecheck'],
  },
  {
    id: 'mobile:unit',
    cloudName: 'mobile-unit',
    scope: 'mobile',
    fast: true,
    optional: false,
    docker: false,
    dependsOn: ['mobile:parser'],
    cwd: 'mobile-app',
    command: 'npm',
    args: ['test'],
  },
  {
    id: 'api:postgres',
    cloudName: 'api-postgres',
    scope: 'api',
    fast: false,
    optional: false,
    docker: true,
    dependsOn: [],
    cwd: 'api',
    command: 'npm',
    args: ['run', 'test:postgres'],
  },
  {
    id: 'mobile:bundle',
    cloudName: 'android-bundle',
    scope: 'mobile',
    fast: true,
    optional: true,
    docker: false,
    dependsOn: ['mobile:parser'],
    cwd: 'mobile-app',
    command: 'npx',
    args: ['--no-install', 'expo', 'export', '--platform', 'android'],
  },
  {
    id: 'api:migration-image',
    cloudName: 'migration-image',
    scope: 'api',
    fast: false,
    optional: true,
    docker: true,
    dependsOn: ['api:build'],
    cwd: 'api',
    command: 'npm',
    args: ['run', 'test:migration-image'],
  },
];

const CHECKS_BY_ID = new Map(CHECK_DEFINITIONS.map((check) => [check.id, check]));
const VALID_SCOPES = new Set(['all', 'api', 'mobile', 'changed']);

export function verifyUsage() {
  const checkIds = CHECK_DEFINITIONS.map((c) => c.id).join(', ');
  return [
    'Usage: node scripts/cli.mjs verify [options]',
    '',
    'Run deterministic verification checks with per-check logs and structured results.',
    '',
    'Options:',
    '  --scope <scope>         all (default), api, mobile, or changed',
    '  --fast                  Skip Docker-backed checks (api:postgres, api:migration-image)',
    '  --only <ids>            Comma-separated check IDs to run',
    '  --skip <ids>            Comma-separated check IDs to skip',
    '  --serial                Run checks sequentially instead of bounded parallelism',
    '  --with-bundle           Include optional mobile:bundle (Android Expo export)',
    '  --with-migration-image  Include optional api:migration-image check',
    '  --log-dir <path>        Override log output directory',
    '  --list                  List available check IDs and exit',
    '  --json                  Emit machine-readable JSON output',
    '  -h, --help              Show this help text',
    '',
    `Available checks: ${checkIds}`,
  ].join('\n');
}

export function getGitChangedFiles(repoRoot = REPO_ROOT) {
  const files = new Set();
  const statusRes = runSync('git', ['status', '--porcelain=v1', '-uall'], {
    cwd: repoRoot,
    timeoutMs: 15_000,
  });
  if (statusRes.ok) {
    for (const line of statusRes.stdout.replace(/\r/g, '').split('\n')) {
      if (!line) continue;
      let pathPart = line.slice(3).trim();
      if (pathPart.includes(' -> ')) {
        pathPart = pathPart.split(' -> ').at(-1).trim();
      }
      if (pathPart.startsWith('"') && pathPart.endsWith('"')) {
        pathPart = pathPart.slice(1, -1);
      }
      if (pathPart) files.add(pathPart.replace(/\\/g, '/'));
    }
  }

  // Also include committed changes on current branch relative to main/master if working tree is clean.
  if (files.size === 0) {
    const baseRes = runSync('git', ['merge-base', 'HEAD', 'main'], { cwd: repoRoot, timeoutMs: 10_000 });
    const baseRef = baseRes.ok && baseRes.stdout.trim() ? baseRes.stdout.trim() : null;
    if (baseRef) {
      const diffRes = runSync('git', ['diff', '--name-only', baseRef, 'HEAD'], { cwd: repoRoot, timeoutMs: 15_000 });
      if (diffRes.ok) {
        for (const line of diffRes.stdout.replace(/\r/g, '').split('\n')) {
          if (line.trim()) files.add(line.trim().replace(/\\/g, '/'));
        }
      }
    }
  }

  return [...files].sort();
}

export function selectCheckIdsForChangedFiles(changedFiles) {
  const normalized = changedFiles.map((p) => p.replace(/\\/g, '/')).filter(Boolean);
  if (normalized.length === 0) {
    return { checkIds: [], reason: 'no_changes' };
  }
  if (normalized.every((filePath) => isDocumentationPath(filePath))) {
    return { checkIds: documentationChecks.map((check) => check.id), reason: 'docs_only' };
  }

  const selected = new Set(documentationChecks.map((check) => check.id));
  const addScope = (scope) => {
    for (const check of CHECK_DEFINITIONS) {
      if (!check.optional && check.scope === scope) selected.add(check.id);
    }
  };

  for (const filePath of normalized) {
    if (isDocumentationPath(filePath) || /^(mobile-app\/)?skills-lock\.json$/.test(filePath)) continue;
    if (filePath.startsWith('api/')) {
      addScope('api');
    } else if (filePath.startsWith('mobile-app/')) {
      addScope('mobile');
    } else if (filePath === 'scripts/cli.mjs' || filePath.startsWith('scripts/cli/')) {
      selected.add('cli:unit');
      selected.add('release-gates');
    } else if (filePath.startsWith('.github/workflows/')) {
      selected.add('release-gates');
    } else if (filePath === 'package.json' || filePath === 'compose.yaml') {
      addScope('root');
      addScope('api');
      addScope('mobile');
    } else {
      selected.add('release-gates');
      selected.add('cli:unit');
    }
  }

  const ordered = CHECK_DEFINITIONS.map((c) => c.id).filter((id) => selected.has(id));
  return { checkIds: ordered, reason: 'matched' };
}

export function resolveSelectedChecks({
  scope = 'all',
  fast = false,
  only = null,
  skip = null,
  withBundle = false,
  withMigrationImage = false,
  changedFiles = null,
  repoRoot = REPO_ROOT,
} = {}) {
  if (!VALID_SCOPES.has(scope)) {
    throw new CliError(`Invalid --scope "${scope}". Use all, api, mobile, or changed.`, { code: EXIT.CONFIG });
  }

  const parseList = (raw, flagName) => {
    if (!raw) return [];
    const items = String(raw).split(',').map((s) => s.trim()).filter(Boolean);
    for (const id of items) {
      if (!CHECKS_BY_ID.has(id)) {
        throw new CliError(
          `Unknown check "${id}" in ${flagName}. Available checks: ${CHECK_DEFINITIONS.map((c) => c.id).join(', ')}`,
          { code: EXIT.CONFIG },
        );
      }
    }
    return items;
  };

  const onlyList = parseList(only, '--only');
  const skipSet = new Set(parseList(skip, '--skip'));

  let selectedIds;
  let selectionReason = `scope:${scope}`;

  if (onlyList.length > 0) {
    selectedIds = onlyList;
    selectionReason = 'explicit:--only';
  } else if (scope === 'changed') {
    const files = changedFiles ?? getGitChangedFiles(repoRoot);
    const derived = selectCheckIdsForChangedFiles(files);
    selectedIds = derived.checkIds;
    selectionReason = `scope:changed:${derived.reason}`;
  } else if (scope === 'all') {
    selectedIds = CHECK_DEFINITIONS.filter((c) => !c.optional).map((c) => c.id);
  } else {
    selectedIds = CHECK_DEFINITIONS.filter((c) => !c.optional && c.scope === scope).map((c) => c.id);
  }

  const selectedSet = new Set(selectedIds);
  if (withBundle) selectedSet.add('mobile:bundle');
  if (withMigrationImage) selectedSet.add('api:migration-image');

  if (fast && onlyList.length === 0) {
    for (const check of CHECK_DEFINITIONS) {
      if (!check.fast) selectedSet.delete(check.id);
    }
  }

  for (const id of skipSet) {
    selectedSet.delete(id);
  }

  const checks = CHECK_DEFINITIONS.filter((check) => selectedSet.has(check.id));
  return { checks, selectionReason };
}

function createRunLogDir(overrideLogDir) {
  if (overrideLogDir) {
    const resolved = resolve(overrideLogDir);
    mkdirSync(resolved, { recursive: true });
    return resolved;
  }
  const runId = `${Date.now()}-${randomBytes(3).toString('hex')}`;
  const dir = resolve(VERIFY_DIR, 'runs', runId);
  mkdirSync(dir, { recursive: true });
  return dir;
}

async function executeSingleCheck(check, {
  repoRoot,
  logDir,
  unixSocket,
  containerLabel,
  useCloudNames,
}) {
  const started = Date.now();
  const displayName = useCloudNames ? check.cloudName : check.id;
  const safeFile = displayName.replace(/[^a-zA-Z0-9._-]/g, '-');
  const logFile = resolve(logDir, `${safeFile}.log`);

  if (check.id === 'api:postgres') {
    try {
      const outcome = await withDisposablePostgres({
        unixSocket,
        label: containerLabel,
        fn: async ({ databaseEnv }) => {
          const env = { ...process.env, ...databaseEnv };
          return runAsync(check.command, check.args, {
            cwd: resolve(repoRoot, check.cwd),
            env,
            logFile,
            timeoutMs: CHECK_TIMEOUT_MS,
          });
        },
      });
      const logText = existsSync(logFile) ? readFileSync(logFile, 'utf8') : '';
      return {
        id: check.id,
        name: displayName,
        passed: outcome.ok,
        seconds: Number(((Date.now() - started) / 1000).toFixed(2)),
        logFile,
        error: outcome.timedOut
          ? `Timed out after ${Math.round(CHECK_TIMEOUT_MS / 60000)}m`
          : outcome.error?.message ?? null,
        excerpt: outcome.ok ? null : extractFailureExcerpt(logText),
      };
    } catch (error) {
      writeFileSync(logFile, `${error.stack || error.message}\n`);
      return {
        id: check.id,
        name: displayName,
        passed: false,
        seconds: Number(((Date.now() - started) / 1000).toFixed(2)),
        logFile,
        error: error.message,
        excerpt: error.message,
      };
    }
  }

  let args = [...check.args];
  let env = { ...process.env };
  if (check.id === 'mobile:bundle') {
    args = [...args, '--output-dir', resolve(logDir, 'android-export')];
  }
  if (check.id === 'api:migration-image') {
    env = buildDockerEnv(env, { unixSocket });
  }
  if (check.id === 'release-gates') {
    env.CI = 'true';
  }

  const outcome = await runAsync(check.command, args, {
    cwd: resolve(repoRoot, check.cwd),
    env,
    logFile,
    timeoutMs: CHECK_TIMEOUT_MS,
  });

  const logText = existsSync(logFile) ? readFileSync(logFile, 'utf8') : '';
  return {
    id: check.id,
    name: displayName,
    passed: outcome.ok,
    seconds: Number(((Date.now() - started) / 1000).toFixed(2)),
    logFile,
    error: outcome.timedOut
      ? `Timed out after ${Math.round(CHECK_TIMEOUT_MS / 60000)}m`
      : outcome.error?.message ?? null,
    excerpt: outcome.ok ? null : extractFailureExcerpt(logText),
  };
}

export async function runVerify({
  scope = 'all',
  fast = false,
  only = null,
  skip = null,
  serial = false,
  withBundle = false,
  withMigrationImage = false,
  logDir = null,
  repoRoot = REPO_ROOT,
  unixSocket = false,
  containerLabel = 'spendeazy.validation',
  useCloudNames = false,
  onCheckDone = null,
} = {}) {
  const startedAll = Date.now();
  const { checks, selectionReason } = resolveSelectedChecks({
    scope,
    fast,
    only,
    skip,
    withBundle,
    withMigrationImage,
    repoRoot,
  });

  const resolvedLogDir = createRunLogDir(logDir);
  const selectedIds = new Set(checks.map((c) => c.id));
  const resultsById = new Map();

  if (checks.length > 0) {
    const concurrency = serial ? 1 : DEFAULT_CONCURRENCY;
    const pending = [...checks];
    const completed = new Set();
    const inFlight = new Set();

    await new Promise((resolveAll) => {
      const launchNext = () => {
        if (pending.length === 0 && inFlight.size === 0) {
          resolveAll();
          return;
        }

        while (inFlight.size < concurrency) {
          const readyIndex = pending.findIndex((check) =>
            check.dependsOn.every((dep) => !selectedIds.has(dep) || completed.has(dep)),
          );
          if (readyIndex === -1) break;

          const [nextCheck] = pending.splice(readyIndex, 1);
          inFlight.add(nextCheck.id);

          executeSingleCheck(nextCheck, {
            repoRoot,
            logDir: resolvedLogDir,
            unixSocket,
            containerLabel,
            useCloudNames,
          }).then((result) => {
            inFlight.delete(nextCheck.id);
            completed.add(nextCheck.id);
            resultsById.set(nextCheck.id, result);
            if (typeof onCheckDone === 'function') {
              onCheckDone(result);
            }
            launchNext();
          });
        }
      };

      launchNext();
    });
  }

  // Keep output deterministic in canonical registry order.
  const results = checks.map((check) => resultsById.get(check.id));
  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.length - passedCount;
  const ok = failedCount === 0;
  const totalSeconds = Number(((Date.now() - startedAll) / 1000).toFixed(2));

  const payload = {
    ok,
    exitCode: ok ? EXIT.OK : EXIT.FAIL,
    selectionReason,
    logDir: resolvedLogDir,
    totalSeconds,
    summary: {
      total: results.length,
      passed: passedCount,
      failed: failedCount,
    },
    results,
  };

  writeFileSync(resolve(resolvedLogDir, 'results.json'), `${JSON.stringify(results, null, 2)}\n`);
  writeFileSync(resolve(resolvedLogDir, 'summary.json'), `${JSON.stringify(payload, null, 2)}\n`);

  return payload;
}

export function renderVerifyHuman(report) {
  const lines = [];
  if (report.results.length === 0) {
    lines.push(`SKIP No checks selected (${report.selectionReason}).`);
    lines.push(`Logs: ${report.logDir}`);
    return lines.join('\n');
  }

  for (const item of report.results) {
    const tag = statusTag(item.passed ? 'PASS' : 'FAIL');
    const dur = formatDuration(item.seconds * 1000);
    const errSuffix = item.error ? ` (${item.error})` : '';
    lines.push(`${tag} ${item.name.padEnd(20, ' ')} ${dur.padStart(7, ' ')}${errSuffix}`);
  }

  const failed = report.results.filter((r) => !r.passed);
  if (failed.length > 0) {
    lines.push('');
    lines.push('Failures:');
    for (const item of failed) {
      lines.push(`--- ${item.name} (${item.logFile}) ---`);
      if (item.excerpt) lines.push(item.excerpt);
    }
  }

  lines.push('');
  lines.push(
    `Verify ${report.ok ? 'PASSED' : 'FAILED'}: ${report.summary.passed}/${report.summary.total} passed in ${formatDuration(report.totalSeconds * 1000)}.`,
  );
  lines.push(`Logs: ${report.logDir}`);
  return lines.join('\n');
}

export async function runVerifyCommand(argv) {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      options: {
        scope: { type: 'string', default: 'all' },
        fast: { type: 'boolean', default: false },
        only: { type: 'string' },
        skip: { type: 'string' },
        serial: { type: 'boolean', default: false },
        'with-bundle': { type: 'boolean', default: false },
        'with-migration-image': { type: 'boolean', default: false },
        'log-dir': { type: 'string' },
        list: { type: 'boolean', default: false },
        json: { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h', default: false },
      },
      allowPositionals: false,
    });
  } catch (error) {
    throw new CliError(`${error.message}\n\n${verifyUsage()}`, { code: EXIT.CONFIG });
  }

  if (parsed.values.help) {
    process.stdout.write(`${verifyUsage()}\n`);
    return EXIT.OK;
  }

  if (parsed.values.list) {
    const items = CHECK_DEFINITIONS.map((c) => ({
      id: c.id,
      scope: c.scope,
      fast: c.fast,
      docker: c.docker,
      optional: c.optional,
      dependsOn: c.dependsOn,
    }));
    emitResult({
      json: parsed.values.json,
      payload: { checks: items },
      renderHuman: ({ checks }) =>
        checks
          .map((c) => `${c.id.padEnd(20, ' ')} scope=${c.scope.padEnd(6, ' ')} ${c.docker ? 'docker' : 'local '} ${c.optional ? '(optional)' : ''}`.trimEnd())
          .join('\n'),
    });
    return EXIT.OK;
  }

  const report = await runVerify({
    scope: parsed.values.scope,
    fast: parsed.values.fast,
    only: parsed.values.only ?? null,
    skip: parsed.values.skip ?? null,
    serial: parsed.values.serial,
    withBundle: parsed.values['with-bundle'],
    withMigrationImage: parsed.values['with-migration-image'],
    logDir: parsed.values['log-dir'] ?? null,
  });

  emitResult({
    json: parsed.values.json,
    payload: report,
    renderHuman: renderVerifyHuman,
  });
  return report.exitCode;
}
