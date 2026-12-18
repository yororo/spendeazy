import { randomUUID } from 'node:crypto';
import { emitResult, EXIT } from '../lib/output.mjs';
import { androidFrameState, captureAndroidPng, verifyFixtureFrame } from '../lib/ui-frame.mjs';
import { createUiEvidence } from '../lib/ui-evidence.mjs';

export { waitForRequest } from '../lib/ui-frame.mjs';

export function reportCapture(manifest, { json, stream }) {
  emitResult({
    json, stream, payload: manifest,
    renderHuman: ({ runDir, results, errors, cleanup }) => [
      runDir && `Review evidence: ${runDir}`,
      ...results.map(({ scenario, theme, status, error }) =>
        `${scenario} / ${theme}: ${status}${error ? ` (${error})` : ''}`),
      ...errors,
      !cleanup?.ok && `Cleanup failed${cleanup?.error ? `: ${cleanup.error}` : ''}. Run ui restore for this emulator.`,
    ].filter(Boolean).join('\n'),
  });
  return manifest.ok ? EXIT.OK : EXIT.FAIL;
}

export async function runCapture({ directory, serial, packageName, matrix, settings, readSettings,
  launch, deliver, adb, cleanup, signal, checkAlive, timeoutMs,
  screenshot = (options) => captureAndroidPng(serial, options) }) {
  const results = [];
  const errors = [];
  let recovery;
  let evidence;
  try {
    evidence = await createUiEvidence(directory);
    const readState = androidFrameState({ adb, packageName, readSettings });
    for (const [index, selection] of matrix.entries()) {
      const request = { ...selection, requestId: randomUUID() };
      const result = { ...request, status: 'failed', settings: null };
      results.push(result);
      try {
        signal?.throwIfAborted();
        if (checkAlive && !checkAlive()) throw new Error('Fixture Metro exited.');
        await launch(request);
        const frame = await verifyFixtureFrame({ request, expectedSettings: settings, readState,
          screenshot, deliver, checkAlive, signal, timeoutMs });
        result.settings = frame.settings;
        result.status = 'artifact-failed';
        await evidence.record(index, result, frame.png);
        result.status = 'captured';
      } catch (error) {
        result.error = error.message;
      }
    }
  } catch (error) {
    errors.push(error.message);
  } finally {
    try {
      recovery = await cleanup();
    } catch (error) {
      recovery = { ok: false, error: error.message };
    }
  }
  let contactSheet = null;
  try {
    contactSheet = await evidence?.contactSheet() ?? null;
  } catch (error) {
    errors.push(`Could not create contact sheet: ${error.message}`);
  }

  const manifest = {
    ok: Boolean(recovery?.ok) && errors.length === 0 && results.every(({ status }) => status === 'captured'),
    runId: evidence?.runId,
    runDir: evidence?.runDir,
    device: { serial, packageName },
    expectedSettings: settings,
    results,
    contactSheet,
    manifest: evidence ? 'manifest.json' : null,
    cleanup: recovery,
    errors,
  };
  if (evidence) {
    try {
      await evidence.writeManifest(manifest);
    } catch (error) {
      manifest.ok = false;
      manifest.manifest = null;
      errors.push(`Could not write manifest: ${error.message}`);
    }
  }
  return manifest;
}
