import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { reportCapture, runCapture } from './commands/ui-capture.mjs';
import { fixtureMarker } from './lib/ui-frame.mjs';

const mobileRequire = createRequire(new URL('../../mobile-app/package.json', import.meta.url));
let canvas;
try {
  canvas = mobileRequire('@napi-rs/canvas');
} catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND') throw error;
}
const requiresCanvas = { skip: !canvas && 'Install mobile development dependencies to test image generation.' };

async function options(t) {
  const directory = await mkdtemp(join(tmpdir(), 'spendeazy-ui-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const packageName = 'app.example';
  const settings = { width: 360, density: 480, fontScale: 1.3 };
  let active;
  let launcher = false;
  return {
    directory, serial: 'emulator-5554', packageName, settings,
    matrix: [{ scenario: 'annual-report.spending', theme: 'light' }],
    readSettings: async () => settings,
    launch: async (request) => { active = request; launcher = false; },
    cleanup: async () => ({ ok: true }),
    screenshot: async () => {
      launcher = active.theme === 'dark';
      return canvas.createCanvas(400, 800).toBuffer('image/png');
    },
    adb: async ([command, , service]) => {
      if (command === 'exec-out') return `<node content-desc="${fixtureMarker(active)}" />`;
      const component = launcher ? 'launcher/.Launcher' : `${packageName}/.MainActivity`;
      return service === 'window' ? `mCurrentFocus=Window{123 u0 ${component}}` :
        `topResumedActivity=ActivityRecord{456 u0 ${component} t123}`;
    },
  };
}

test('capture writes separate runs, a manifest, and evidence only for verified frames', requiresCanvas, async (t) => {
  const config = await options(t);
  config.matrix.push({ scenario: 'annual-report.spending', theme: 'dark' });
  const partial = await runCapture(config);
  const repeat = await runCapture(config);
  assert.equal(partial.ok, false);
  assert.notEqual(partial.runDir, repeat.runDir);
  assert.notEqual(partial.results[0].requestId, repeat.results[0].requestId);
  assert.deepEqual(partial.results.map(({ status }) => status), ['captured', 'failed']);
  assert.equal(partial.cleanup.ok, true);

  const { png, thumbnail } = partial.results[0].paths;
  assert.deepEqual((await readdir(partial.runDir)).sort(), [png, thumbnail, partial.contactSheet, partial.manifest].sort());
  assert.equal((await canvas.loadImage(join(partial.runDir, png))).width, 400);
  assert.ok((await canvas.loadImage(join(partial.runDir, thumbnail))).width < 400);
  assert.equal((await canvas.loadImage(join(partial.runDir, partial.contactSheet))).width, 280);
  const manifest = await readFile(join(partial.runDir, partial.manifest), 'utf8');
  assert.deepEqual(JSON.parse(manifest), partial);
});

test('capture reports artifact and cleanup failures as unsuccessful', requiresCanvas, async (t) => {
  const config = await options(t);
  const cleanFrames = await runCapture({ ...config, cleanup: async () => { throw new Error('cleanup failed'); } });
  assert.equal(cleanFrames.ok, false);
  assert.equal(cleanFrames.results[0].status, 'captured');
  assert.equal(cleanFrames.cleanup.error, 'cleanup failed');
  const badPng = await runCapture({ ...config, screenshot: async () => Buffer.from('bad PNG') });
  assert.equal(badPng.ok, false);
  assert.equal(badPng.results[0].status, 'artifact-failed');
  assert.deepEqual(await readdir(badPng.runDir), ['manifest.json']);
});

test('capture JSON contains the manifest and uses its outcome for the exit code', () => {
  for (const ok of [true, false]) {
    const manifest = { ok, results: [], cleanup: { ok }, errors: [] };
    let stdout = '';
    assert.equal(reportCapture(manifest, { json: true, stream: { write: (text) => { stdout += text; } } }), ok ? 0 : 1);
    assert.deepEqual(JSON.parse(stdout), manifest);
  }
});

test('Git excludes review evidence', () => {
  const evidencePath = '.local/ui/test-run/manifest.json';
  assert.equal(execFileSync('git', ['check-ignore', evidencePath], { encoding: 'utf8' }).trim(), evidencePath);
});
