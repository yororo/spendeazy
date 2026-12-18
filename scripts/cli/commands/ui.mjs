import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { REPO_ROOT } from '../lib/config.mjs';
import { CliError, EXIT, emitResult } from '../lib/output.mjs';

const common = {
  help: { type: 'boolean', short: 'h' },
  json: { type: 'boolean' },
};
const target = { serial: { type: 'string', multiple: true } };
const fixture = {
  ...target,
  scenario: { type: 'string', multiple: true },
  theme: { type: 'string', multiple: true },
  width: { type: 'string', multiple: true },
  'font-scale': { type: 'string', multiple: true },
};
const commands = { list: {}, preview: fixture, capture: fixture, restore: target };

export function uiUsage() {
  return [
    'Usage: node scripts/cli.mjs ui <command> [options]',
    '  list [--json]',
    '  preview --scenario ID [--theme light|dark] [--serial SERIAL] [--width DP] [--font-scale SCALE] [--json]',
    '  capture --scenario ID [--scenario ID ...] [--theme light|dark|both] [--serial SERIAL] [--width DP] [--font-scale SCALE] [--json]',
    '  restore [--serial SERIAL] [--json]',
  ].join('\n');
}

function invalid(message) {
  return new CliError(message, { code: EXIT.CONFIG });
}

export function readUiCatalog() {
  return JSON.parse(readFileSync(resolve(REPO_ROOT, 'mobile-app/src/dev/fixtures/catalog.json'), 'utf8'));
}

export function parseUiArgs(argv, readCatalog = readUiCatalog) {
  const [action, ...args] = argv;
  if (!action || action === '--help' || action === '-h') return { help: true };
  if (!Object.hasOwn(commands, action)) throw invalid('Unknown UI command "' + action + '".\n' + uiUsage());
  const { values } = parseArgs({ args, options: { ...common, ...commands[action] } });
  if (values.help) return { help: true };
  const one = (key) => {
    const options = values[key] ?? [];
    if (options.length > 1) throw invalid('Supply --' + key + ' once.');
    return options[0];
  };
  const serial = one('serial');
  if (serial !== undefined && !/^emulator-\d+$/.test(serial)) {
    throw invalid('Unsupported Android emulator serial "' + serial + '".');
  }
  const parsed = { action, json: values.json, serial };
  if (action === 'restore') return parsed;
  if (action === 'list') return { ...parsed, scenarios: readCatalog() };
  const scenarios = values.scenario ?? [];
  if (!scenarios.length || (action === 'preview' && scenarios.length !== 1)) {
    throw invalid(action === 'preview' ? 'Supply exactly one --scenario.' : 'Supply at least one --scenario.');
  }
  const theme = one('theme') ?? 'light';
  const themes = action === 'capture' && theme === 'both' ? ['light', 'dark'] : [theme];
  if (themes.some((value) => !['light', 'dark'].includes(value))) throw invalid('Unsupported theme "' + theme + '".');
  const readNumber = (key, pattern) => {
    const raw = one(key);
    if (raw === undefined) return undefined;
    const number = Number(raw);
    if (!pattern.test(raw) || !Number.isFinite(number) || number <= 0) {
      throw invalid('Invalid --' + key + ' value "' + raw + '".');
    }
    return number;
  };
  const width = readNumber('width', /^\d+$/);
  if (width !== undefined && !Number.isSafeInteger(width)) throw invalid('Invalid --width value.');
  const fontScale = readNumber('font-scale', /^\d+(\.\d+)?$/);
  const catalog = readCatalog();
  for (const scenario of scenarios) {
    if (!catalog.some(({ id }) => id === scenario)) throw invalid('Unknown fixture scenario "' + scenario + '".');
  }
  return { ...parsed, width, fontScale, matrix: scenarios.flatMap((scenario) => themes.map((value) => ({ scenario, theme: value }))) };
}

export async function runUiCommand(argv) {
  const options = parseUiArgs(argv);
  if (options.help) {
    process.stdout.write(uiUsage() + '\n');
    return EXIT.OK;
  }
  if (options.action === 'list') {
    emitResult({
      json: options.json,
      payload: { ok: true, scenarios: options.scenarios },
      renderHuman: ({ scenarios }) => scenarios.map(({ id, description }) => id + '\t' + description).join('\n'),
    });
    return EXIT.OK;
  }
  const { runUiDeviceCommand } = await import('./ui-device.mjs');
  return runUiDeviceCommand(options);
}
