import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { fixtureMarker, parseFixtureRequest } from './request.ts';
import { scenarioFactories } from './scenarios.ts';

const catalog = createRequire(import.meta.url)('./catalog.json');

test('fixture catalog exposes unique stable IDs with exactly one factory each', () => {
  const ids = catalog.map(entry => entry.id);
  assert.deepEqual([...new Set(ids)].sort(), Object.keys(scenarioFactories).sort());
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(catalog.every(({ id, description }) => /^[a-z-]+\.[a-z-]+$/u.test(id) && description.trim()));
});

test('fixture deep links select only registered scenarios and supported appearances', () => {
  const link = 'spendeazymobile://ui-fixture?';
  const params = 'scenario=annual-report.spending&theme=light&requestId=x-1';
  const request = parseFixtureRequest(link + params);
  assert.deepEqual(request, { scenario: 'annual-report.spending', theme: 'light', requestId: 'x-1' });
  assert.deepEqual(parseFixtureRequest('spendeazymobile:///ui-fixture?' + params), request);
  assert.equal(fixtureMarker(request), 'ui-fixture-ready:x-1:annual-report.spending:light');
  for (const invalid of [
    null, 'https://ui-fixture?' + params, link,
    link + params.replace('spending', 'unknown'),
    link + params.replace('light', 'system'),
    link + params.replace('x-1', 'bad%20id'),
    link + params.replace('x-1', '%'),
    link + params.replace('x-1', 'x=1'),
    link + params.replace('&requestId=x-1', ''),
    link + params + '&theme=dark',
  ]) assert.equal(parseFixtureRequest(invalid), null);
});
