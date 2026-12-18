import catalog from './catalog.json' with { type: 'json' };
import type { ColorScheme } from '../../navigation/appearance';
import type { ScenarioId } from './scenarios';

export type FixtureRequest = { scenario: ScenarioId; theme: ColorScheme; requestId: string };

function isScenarioId(id: string): id is ScenarioId {
  return catalog.some(entry => entry.id === id);
}

export function parseFixtureRequest(url: string | null): FixtureRequest | null {
  const prefix = /^spendeazymobile:\/\/\/?ui-fixture\?/u.exec(url ?? '');
  if (!url || !prefix) return null;
  const pairs = url.slice(prefix[0].length).split('&');
  if (pairs.length !== 3) return null;
  const params = new Map<string, string>();
  for (const pair of pairs) {
    // The protocol uses only URL-safe ASCII, so no native URL decoding is needed.
    const match = /^(scenario|theme|requestId)=([a-zA-Z0-9_.-]+)$/u.exec(pair);
    if (!match || params.has(match[1])) return null;
    params.set(match[1], match[2]);
  }
  const scenario = params.get('scenario');
  const theme = params.get('theme');
  const requestId = params.get('requestId');
  if (!scenario || !isScenarioId(scenario) || (theme !== 'light' && theme !== 'dark')) return null;
  if (!requestId || !/^[a-zA-Z0-9_-]{1,128}$/u.test(requestId)) return null;
  return { scenario, theme, requestId };
}

export function fixtureMarker({ scenario, theme, requestId }: FixtureRequest) {
  return `ui-fixture-ready:${requestId}:${scenario}:${theme}`;
}
