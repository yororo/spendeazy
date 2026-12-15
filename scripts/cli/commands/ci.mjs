import { CliError, EXIT } from '../lib/output.mjs';

const usage = `Usage: node scripts/cli.mjs ci <task>

  release-gates          Check workflow requirements locally
  documentation-changes  Classify the GitHub event's changed files
  release-plan           Determine whether to publish the API
  migrate-api            Run the Azure migration job for the published image`;

export async function runCiCommand([task, ...extra]) {
  if (!task || task === '--help' || task === '-h') {
    console.log(usage);
    return EXIT.OK;
  }
  if (extra.length) throw new CliError(usage, { code: EXIT.CONFIG });
  switch (task) {
    case 'documentation-changes':
      (await import('../ci/documentation-changes.mjs')).classifyChanges();
      break;
    case 'release-plan':
      (await import('../ci/release-plan.mjs')).planRelease();
      break;
    case 'release-gates':
      await import('../ci/verify-release-gates.mjs');
      break;
    case 'migrate-api':
      await import('../ci/run-api-migration-job.mjs');
      return process.exitCode ?? EXIT.OK;
    default:
      throw new CliError(usage, { code: EXIT.CONFIG });
  }
  return EXIT.OK;
}
