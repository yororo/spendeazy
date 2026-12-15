import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { runVerify } from '../cli/commands/verify.mjs';
import { REPO_ROOT } from '../cli/lib/config.mjs';

const args = parseArgs({
  args: process.argv.slice(2),
  options: {
    bundle: { type: 'boolean', default: false },
    'migration-image': { type: 'boolean', default: false },
  },
  allowPositionals: false,
});

const state = process.env.SPENDEAZY_CLOUD_STATE;
if (!state) {
  throw new Error('Run through scripts/cloud/validate.sh.');
}

const logDir = resolve(state, 'logs', `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`);
mkdirSync(logDir, { recursive: true });
console.log(`Validation logs: ${logDir}`);

const report = await runVerify({
  scope: 'all',
  fast: false,
  withBundle: args.values.bundle,
  withMigrationImage: args.values['migration-image'],
  logDir,
  repoRoot: REPO_ROOT,
  unixSocket: true,
  containerLabel: 'spendeazy.cloud-validation',
  useCloudNames: true,
  serial: true,
  onCheckDone: (result) => {
    console.log(`${result.name}: ${result.passed ? 'PASS' : 'FAIL'}`);
  },
});

// Preserve the historical cloud results.json schema consumed by prior tooling.
const legacyResults = report.results.map((result) => ({
  name: result.name,
  passed: result.passed,
  seconds: result.seconds,
  error: result.error ?? undefined,
}));
writeFileSync(resolve(logDir, 'results.json'), `${JSON.stringify(legacyResults, null, 2)}\n`);

// Also keep the richer summary for agents and humans.
writeFileSync(resolve(logDir, 'summary.json'), `${JSON.stringify(report, null, 2)}\n`);

if (!report.ok) {
  for (const result of report.results.filter((item) => !item.passed)) {
    if (!result.excerpt) continue;
    console.error(`\n--- ${result.name} failure excerpt (${result.logFile}) ---`);
    console.error(result.excerpt);
  }
}

process.exitCode = report.exitCode;
