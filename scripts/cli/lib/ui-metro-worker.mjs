import { setDefaultResultOrder } from 'node:dns';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { setTimeout as delay } from 'node:timers/promises';

const [journal, runId, expoCli, port] = process.argv.slice(2);
// Do not start Metro until the recovery journal contains this worker's pid.
const deadline = Date.now() + 15_000;
let authorized = false;
while (Date.now() < deadline && !authorized) {
  const state = JSON.parse(await readFile(journal, 'utf8').catch(() => '{}'));
  authorized = state.runId === runId && state.metro?.pid === process.pid && Boolean(state.metro.identity);
  if (!authorized) await delay(100);
}
if (!authorized) process.exit(1);
// ADB reverse connects to IPv4 loopback on Windows. Expo's localhost bind
// otherwise follows host DNS order, which can put Metro on IPv6 only.
setDefaultResultOrder('ipv4first');
process.argv = [process.execPath, expoCli, 'start', '--dev-client', '--localhost', '--port', port];
createRequire(import.meta.url)(expoCli);
