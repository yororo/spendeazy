import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { REPO_ROOT } from '../lib/config.mjs';
import { CliError, EXIT } from '../lib/output.mjs';

const usage = `First run bash scripts/cli/cloud/bootstrap.sh and source scripts/cli/cloud/env.sh.

Usage: node scripts/cli.mjs cloud validate [--bundle] [--migration-image]
       node scripts/cli.mjs cloud android --accept-licenses [--avd]`;

export function runCloudCommand([task, ...args]) {
  if (!task || task === '--help' || task === '-h' || args.includes('--help')) {
    console.log(usage);
    return EXIT.OK;
  }
  if (task !== 'validate' && task !== 'android') throw new CliError(usage, { code: EXIT.CONFIG });
  if (process.platform !== 'linux' || process.arch !== 'x64') {
    throw new CliError('Cloud setup requires Linux x86_64.', { code: EXIT.CONFIG });
  }
  const script = task === 'validate' ? 'validate.sh' : 'bootstrap-android.sh';
  const result = spawnSync('bash', [resolve(REPO_ROOT, 'scripts/cli/cloud', script), ...args], {
    cwd: REPO_ROOT, stdio: 'inherit',
  });
  if (result.error) throw result.error;
  return result.status ?? EXIT.FAIL;
}
