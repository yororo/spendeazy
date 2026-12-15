import { existsSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import {
  EXPECTED_NODE_VERSION,
  FALLBACK_API_PORTS,
  REPO_ROOT,
  STACK_STATE_PATH,
  loadLocalConfig,
  selectAvd,
} from '../lib/config.mjs';
import { checkDockerCompose } from '../lib/docker.mjs';
import { CliError, EXIT, emitResult, statusTag, worstExitCode } from '../lib/output.mjs';
import { commandExists, isManaged, probePortBind, queryAdbDevices, runSync } from '../lib/proc.mjs';

const VALID_SCOPES = new Set(['all', 'api', 'mobile']);

export function doctorUsage() {
  return [
    'Usage: node scripts/cli.mjs doctor [--scope all|api|mobile] [--json]',
    '',
    'Validate local prerequisites, .env.local configuration, and port availability.',
    '',
    'Options:',
    '  --scope <scope>  Checks to run: all (default), api, or mobile',
    '  --json           Emit machine-readable JSON output',
    '  -h, --help       Show this help text',
    '',
    'Exit codes:',
    '  0  All checks passed',
    '  1  Runtime or prerequisite failure',
    '  2  Invalid arguments or fixable local config mismatch',
    '  3  Stop condition (missing Clerk/Google secrets or foreign process holding a port)',
  ].join('\n');
}

function readManagedPids(statePath, config, repoRoot) {
  if (!existsSync(statePath)) return { api: false, metro: false };
  try {
    const state = JSON.parse(readFileSync(statePath, 'utf8'));
    return {
      api: state?.repoRoot === repoRoot && state.apiPort === config.apiPort && isManaged(state.services?.api),
      metro: state?.repoRoot === repoRoot && state.metroPort === config.metroPort && isManaged(state.services?.metro),
    };
  } catch {
    return { api: false, metro: false };
  }
}

export function evaluateConfigChecks(config, { scope = 'all' } = {}) {
  const checks = [];
  const needsMobile = scope === 'all' || scope === 'mobile';

  if (config.dbPortValid === false) {
    checks.push({ id: 'env:db-port', status: 'FAIL', exitCode: EXIT.CONFIG,
      message: 'SPENDEAZY_MANUAL_DB_PORT must be an integer between 1 and 65535.' });
  }
  if (needsMobile && (config.metroPortValid === false ||
      config.metroPort === config.apiPort || config.metroPort === config.dbPort)) {
    checks.push({ id: 'env:metro-port', status: 'FAIL', exitCode: EXIT.CONFIG,
      message: 'Set SPENDEAZY_METRO_PORT to a valid port distinct from the API and PostgreSQL.' });
  }

  if (!config.apiEnvExists) {
    checks.push({
      id: 'env:api-file',
      status: 'FAIL',
      exitCode: EXIT.CONFIG,
      message: 'Cannot read api/.env.local. Follow first-time setup in docs/testing/LOCAL_TESTING.md.',
    });
  } else if (config.apiEnvError) {
    checks.push({
      id: 'env:api-file',
      status: 'FAIL',
      exitCode: EXIT.CONFIG,
      message: `Failed to parse api/.env.local: ${config.apiEnvError}`,
    });
  } else {
    checks.push({
      id: 'env:api-file',
      status: 'OK',
      exitCode: EXIT.OK,
      message: 'api/.env.local loaded.',
    });
  }

  if (config.apiEnvExists && !config.apiEnvError) {
    if (config.missingApiLocalKeys.length > 0) {
      checks.push({
        id: 'env:api-local-keys',
        status: 'FAIL',
        exitCode: EXIT.CONFIG,
        message: `Missing local keys in api/.env.local: ${config.missingApiLocalKeys.join(', ')}. Generate 64-hex keys per docs/testing/LOCAL_TESTING.md.`,
      });
    } else {
      checks.push({
        id: 'env:api-local-keys',
        status: 'OK',
        exitCode: EXIT.OK,
        message: 'API local encryption/hash keys are set.',
      });
    }

    if (config.missingApiSecretKeys.length > 0) {
      checks.push({
        id: 'env:api-secrets',
        status: 'STOP',
        exitCode: EXIT.STOP,
        message: `Stop condition: missing Clerk secret(s) from api/.env.local and shell env: ${config.missingApiSecretKeys.join(', ')}. Never invent these values; ask the user.`,
      });
    } else {
      checks.push({
        id: 'env:api-secrets',
        status: 'OK',
        exitCode: EXIT.OK,
        message: 'API Clerk secrets are set.',
      });
    }

    if (!config.databaseUrlValid) {
      checks.push({
        id: 'env:database-url',
        status: 'FAIL',
        exitCode: EXIT.CONFIG,
        message: config.databaseUrlReason,
      });
    } else {
      checks.push({
        id: 'env:database-url',
        status: 'OK',
        exitCode: EXIT.OK,
        message: `DATABASE_URL targets local Compose PostgreSQL on port ${config.dbPort}.`,
      });
    }

    if (!config.apiPortValid) {
      checks.push({
        id: 'env:api-port',
        status: 'FAIL',
        exitCode: EXIT.CONFIG,
        message: `PORT (${config.apiPortRaw}) must be an integer between 1 and 65535.`,
      });
    } else if (config.apiPort === config.dbPort) {
      checks.push({
        id: 'env:api-port',
        status: 'FAIL',
        exitCode: EXIT.CONFIG,
        message: `API port ${config.apiPort} conflicts with PostgreSQL port ${config.dbPort}.`,
      });
    } else {
      checks.push({
        id: 'env:api-port',
        status: 'OK',
        exitCode: EXIT.OK,
        message: `API port configured as ${config.apiPort}.`,
      });
    }
  }

  if (needsMobile) {
    if (!config.mobileEnvExists) {
      checks.push({
        id: 'env:mobile-file',
        status: 'FAIL',
        exitCode: EXIT.CONFIG,
        message: 'Cannot read mobile-app/.env.local. Follow first-time setup in docs/testing/LOCAL_TESTING.md.',
      });
    } else if (config.mobileEnvError) {
      checks.push({
        id: 'env:mobile-file',
        status: 'FAIL',
        exitCode: EXIT.CONFIG,
        message: `Failed to parse mobile-app/.env.local: ${config.mobileEnvError}`,
      });
    } else {
      checks.push({
        id: 'env:mobile-file',
        status: 'OK',
        exitCode: EXIT.OK,
        message: 'mobile-app/.env.local loaded.',
      });
    }

    if (config.mobileEnvExists && !config.mobileEnvError) {
      if (config.missingMobileSecretKeys.length > 0) {
        checks.push({
          id: 'env:mobile-secrets',
          status: 'STOP',
          exitCode: EXIT.STOP,
          message: `Stop condition: missing Clerk/Google setting(s) from mobile-app/.env.local and shell env: ${config.missingMobileSecretKeys.join(', ')}. Never invent these values; ask the user.`,
        });
      } else {
        checks.push({
          id: 'env:mobile-secrets',
          status: 'OK',
          exitCode: EXIT.OK,
          message: 'Mobile Clerk/Google settings are set.',
        });
      }

      if (config.apiPortValid) {
        if (!config.mobileApiUrlMatches) {
          checks.push({
            id: 'env:mobile-api-url',
            status: 'FAIL',
            exitCode: EXIT.CONFIG,
            message: `Set EXPO_PUBLIC_API_BASE_URL=${config.expectedMobileApiUrl} in mobile-app/.env.local (currently ${config.actualMobileApiUrl || 'empty'}) and check shell overrides.`,
          });
        } else {
          checks.push({
            id: 'env:mobile-api-url',
            status: 'OK',
            exitCode: EXIT.OK,
            message: `EXPO_PUBLIC_API_BASE_URL matches ${config.expectedMobileApiUrl}.`,
          });
        }
      }
    }
  }

  return checks;
}

export async function runDoctor({
  scope = 'all',
  repoRoot = REPO_ROOT,
  allowManagedPorts = true,
  statePath = STACK_STATE_PATH,
} = {}) {
  if (!VALID_SCOPES.has(scope)) {
    throw new CliError(`Invalid --scope "${scope}". Use all, api, or mobile.`, { code: EXIT.CONFIG });
  }

  const checks = [];
  const needsMobile = scope === 'all' || scope === 'mobile';

  // 1. Node runtime
  const nodeVersion = process.versions.node;
  const nodeMajor = Number(nodeVersion.split('.')[0]);
  if (nodeVersion === EXPECTED_NODE_VERSION) {
    checks.push({
      id: 'tool:node',
      status: 'OK',
      exitCode: EXIT.OK,
      message: `Node ${nodeVersion} matches runbook version.`,
    });
  } else if (nodeMajor >= 24) {
    checks.push({
      id: 'tool:node',
      status: 'WARN',
      exitCode: EXIT.OK,
      message: `Node ${nodeVersion} detected (runbook pins ${EXPECTED_NODE_VERSION}).`,
    });
  } else {
    checks.push({
      id: 'tool:node',
      status: 'FAIL',
      exitCode: EXIT.CONFIG,
      message: `Node ${nodeVersion} is unsupported; use runbook version ${EXPECTED_NODE_VERSION}.`,
    });
  }

  // 2. Docker Compose
  const dockerCheck = checkDockerCompose({ cwd: repoRoot });
  if (dockerCheck.ok) {
    checks.push({
      id: 'tool:docker-compose',
      status: 'OK',
      exitCode: EXIT.OK,
      message: 'Docker Compose is reachable.',
    });
  } else {
    checks.push({
      id: 'tool:docker-compose',
      status: 'FAIL',
      exitCode: EXIT.FAIL,
      message: dockerCheck.detail,
      reason: dockerCheck.reason,
    });
  }

  // 3. Android tools (for mobile/all)
  let selectedAvd = null;
  if (needsMobile) {
    if (!commandExists('adb')) {
      checks.push({
        id: 'tool:adb',
        status: 'FAIL',
        exitCode: EXIT.FAIL,
        message: 'adb is missing from PATH. Add Android SDK platform-tools to PATH.',
      });
    } else {
      const adbRes = queryAdbDevices();
      if (adbRes.ok) {
        checks.push({
          id: 'tool:adb',
          status: 'OK',
          exitCode: EXIT.OK,
          message: 'ADB is reachable.',
        });
      } else {
        const raw = `${adbRes.stderr}\n${adbRes.stdout}`.toLowerCase();
        const denied = raw.includes('permission denied') || raw.includes('access denied') || raw.includes('operation not permitted');
        checks.push({
          id: 'tool:adb',
          status: 'FAIL',
          exitCode: EXIT.FAIL,
          message: denied
            ? 'ADB access denied. Check host or sandbox permissions.'
            : adbRes.timedOut ? 'ADB timed out twice (15s each). Check adb devices -l and host permissions.'
              : 'ADB failed. Check Android SDK and run `adb devices -l`.',
        });
      }
    }

    if (!commandExists('emulator')) {
      checks.push({
        id: 'tool:emulator',
        status: 'FAIL',
        exitCode: EXIT.FAIL,
        message: 'emulator is missing from PATH. Add Android SDK emulator to PATH.',
      });
    } else {
      const avdRes = runSync('emulator', ['-list-avds'], { timeoutMs: 15_000 });
      const avds = avdRes.ok ? avdRes.stdout.replace(/\r/g, '').split('\n').filter(Boolean) : [];
      selectedAvd = selectAvd(avds);
      if (!selectedAvd) {
        checks.push({
          id: 'tool:avd',
          status: 'FAIL',
          exitCode: EXIT.CONFIG,
          message: 'No Android AVD found. Create an AVD with a Google Play image.',
        });
      } else {
        checks.push({
          id: 'tool:avd',
          status: 'OK',
          exitCode: EXIT.OK,
          message: `Android AVD available (selected: ${selectedAvd}).`,
        });
      }
    }
  }

  // 4. Local .env.local configuration checks
  const config = loadLocalConfig({ repoRoot });
  checks.push(...evaluateConfigChecks(config, { scope }));

  // 5. Port bindability checks
  const managed = allowManagedPorts ? readManagedPids(statePath, config, repoRoot) : { api: false, metro: false };

  if (config.apiPortValid && config.apiPort !== config.dbPort) {
    const apiErr = await probePortBind(config.apiPort);
    if (!apiErr) {
      checks.push({
        id: 'port:api',
        status: 'OK',
        exitCode: EXIT.OK,
        message: `API port ${config.apiPort} can bind.`,
      });
    } else if (managed.api && apiErr === 'EADDRINUSE') {
      checks.push({
        id: 'port:api',
        status: 'OK',
        exitCode: EXIT.OK,
        message: `API port ${config.apiPort} is in use by the managed stack.`,
      });
    } else if (apiErr === 'EACCES') {
      let suggestion = '';
      for (const candidate of FALLBACK_API_PORTS) {
        if (candidate === config.apiPort || candidate === config.dbPort) continue;
        if (!(await probePortBind(candidate))) {
          suggestion = ` Suggested fallback: set PORT=${candidate} in api/.env.local and EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:${candidate} in mobile-app/.env.local.`;
          break;
        }
      }
      checks.push({
        id: 'port:api',
        status: 'FAIL',
        exitCode: EXIT.CONFIG,
        message: `API port ${config.apiPort} cannot bind (${apiErr}, likely Windows reserved port range).${suggestion}`,
      });
    } else {
      checks.push({
        id: 'port:api',
        status: 'STOP',
        exitCode: EXIT.STOP,
        message: `Stop condition: API port ${config.apiPort} is in use (${apiErr}) by an unrecognized process. Do not stop unrelated processes.`,
      });
    }
  }

  if (needsMobile) {
    const metroErr = await probePortBind(config.metroPort);
    if (!metroErr) {
      checks.push({
        id: 'port:metro',
        status: 'OK',
        exitCode: EXIT.OK,
        message: `Metro port ${config.metroPort} can bind.`,
      });
    } else if (managed.metro && metroErr === 'EADDRINUSE') {
      checks.push({
        id: 'port:metro',
        status: 'OK',
        exitCode: EXIT.OK,
        message: `Metro port ${config.metroPort} is in use by the managed stack.`,
      });
    } else {
      checks.push({
        id: 'port:metro',
        status: 'STOP',
        exitCode: EXIT.STOP,
        message: `Stop condition: Metro port ${config.metroPort} is in use (${metroErr}) by an unrecognized process. Stop it only if you recognize it.`,
      });
    }
  }

  const exitCode = worstExitCode(checks.map((check) => check.exitCode));
  return {
    ok: exitCode === EXIT.OK,
    exitCode,
    scope,
    config: {
      apiPort: config.apiPort,
      metroPort: config.metroPort,
      dbPort: config.dbPort,
      expectedMobileApiUrl: config.expectedMobileApiUrl,
      selectedAvd,
    },
    checks,
  };
}

export function renderDoctorHuman(report) {
  const lines = report.checks.map((check) => `${statusTag(check.status)} ${check.message}`);
  lines.push('');
  if (report.ok) {
    lines.push(`Doctor passed (scope: ${report.scope}).`);
  } else if (report.exitCode === EXIT.STOP) {
    lines.push(`Doctor hit a stop condition (exit ${EXIT.STOP}). Resolve with the user before continuing.`);
  } else {
    lines.push(`Doctor failed (exit ${report.exitCode}).`);
  }
  return lines.join('\n');
}

export async function runDoctorCommand(argv) {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      options: {
        scope: { type: 'string', default: 'all' },
        json: { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h', default: false },
      },
      allowPositionals: false,
    });
  } catch (error) {
    throw new CliError(`${error.message}\n\n${doctorUsage()}`, { code: EXIT.CONFIG });
  }

  if (parsed.values.help) {
    process.stdout.write(`${doctorUsage()}\n`);
    return EXIT.OK;
  }

  const report = await runDoctor({ scope: parsed.values.scope });
  emitResult({
    json: parsed.values.json,
    payload: report,
    renderHuman: renderDoctorHuman,
  });
  return report.exitCode;
}
