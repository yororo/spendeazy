#!/usr/bin/env node
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CliError, EXIT } from './cli/lib/output.mjs';

export function rootUsage() {
  return [
    'Spendeazy CLI — deterministic local stack and verification runner',
    '',
    'Usage: node scripts/cli.mjs <command> [options]',
    '       npm run cli -- <command> [options]',
    '',
    'Commands:',
    '  doctor   Validate local tools, .env.local settings, and port availability',
    '  stack    Manage local PostgreSQL, API, Android emulator, and Metro/Expo',
    '  ui       List, preview, and capture Android UI fixtures',
    '  verify   Run deterministic CI-parity verification checks with isolated Postgres',
    '  cloud    Validate a Linux cloud checkout or install Android tools',
    '  ci       Run GitHub Actions release and deployment tasks',
    '',
    'Run `node scripts/cli.mjs <command> --help` for subcommand options.',
    '',
    'Exit codes:',
    '  0  Success',
    '  1  Check failure or runtime error',
    '  2  Invalid arguments or fixable local config mismatch',
    '  3  Stop condition (missing secrets or unrecognized process holding a port)',
  ].join('\n');
}

export async function runCli(argv) {
  const [command, ...rest] = argv;
  if (!command || command === '-h' || command === '--help') {
    process.stdout.write(`${rootUsage()}\n`);
    return EXIT.OK;
  }

  switch (command) {
    case 'doctor':
      return (await import('./cli/commands/doctor.mjs')).runDoctorCommand(rest);
    case 'stack':
      return (await import('./cli/commands/stack.mjs')).runStackCommand(rest);
    case 'ui':
      return (await import('./cli/commands/ui.mjs')).runUiCommand(rest);
    case 'verify':
      return (await import('./cli/commands/verify.mjs')).runVerifyCommand(rest);
    case 'ci':
      return (await import('./cli/commands/ci.mjs')).runCiCommand(rest);
    case 'cloud':
      return (await import('./cli/commands/cloud.mjs')).runCloudCommand(rest);
    default:
      throw new CliError(`Unknown command "${command}".\n\n${rootUsage()}`, { code: EXIT.CONFIG });
  }
}

async function main() {
  const wantsJson = process.argv.slice(2).includes('--json');
  try {
    const code = await runCli(process.argv.slice(2));
    process.exitCode = code;
  } catch (error) {
    const code = error instanceof CliError ? error.code
      : error.code?.startsWith('ERR_PARSE_ARGS') ? EXIT.CONFIG : EXIT.FAIL;
    if (wantsJson) {
      process.stdout.write(`${JSON.stringify({
        ok: false,
        exitCode: code,
        error: error.message,
        details: error instanceof CliError ? error.details : null,
      }, null, 2)}\n`);
    } else {
      process.stderr.write(`Error: ${error.message}\n`);
    }
    process.exitCode = code;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
