export const EXIT = Object.freeze({
  OK: 0,
  FAIL: 1,
  CONFIG: 2,
  STOP: 3,
});

export class CliError extends Error {
  constructor(message, { code = EXIT.FAIL, details = null } = {}) {
    super(message);
    this.name = 'CliError';
    this.code = code;
    this.details = details;
  }
}

export function statusTag(status) {
  const normalized = String(status || '').toUpperCase();
  const map = {
    OK: 'OK  ',
    PASS: 'PASS',
    FAIL: 'FAIL',
    STOP: 'STOP',
    WARN: 'WARN',
    SKIP: 'SKIP',
    INFO: 'INFO',
  };
  return map[normalized] ?? normalized.padEnd(4, ' ').slice(0, 4);
}

export function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '0.0s';
  const seconds = ms / 1000;
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  const mins = Math.floor(seconds / 60);
  const rem = (seconds - mins * 60).toFixed(1);
  return `${mins}m ${rem}s`;
}

export function extractFailureExcerpt(logText, maxLines = 40) {
  if (!logText) return '';
  const lines = String(logText).replace(/\r\n/g, '\n').split('\n');
  while (lines.length > 0 && lines.at(-1).trim() === '') {
    lines.pop();
  }
  if (lines.length === 0) return '';
  if (lines.length <= maxLines) return lines.join('\n');
  const omitted = lines.length - maxLines;
  return `... (${omitted} earlier lines omitted)\n${lines.slice(-maxLines).join('\n')}`;
}

export function emitResult({ json = false, payload, renderHuman, stream = process.stdout }) {
  if (json) {
    stream.write(`${JSON.stringify(payload, null, 2)}\n`);
    return;
  }
  if (typeof renderHuman === 'function') {
    const rendered = renderHuman(payload);
    if (typeof rendered === 'string' && rendered.length > 0) {
      stream.write(rendered.endsWith('\n') ? rendered : `${rendered}\n`);
    }
  }
}

export function worstExitCode(codes) {
  // Precedence: STOP (3) > CONFIG (2) > FAIL (1) > OK (0)
  // Wait: if an explicit runtime FAIL (1) occurs alongside CONFIG, we prioritize STOP first,
  // then CONFIG, then FAIL, so stop conditions are never masked.
  let best = EXIT.OK;
  const rank = {
    [EXIT.OK]: 0,
    [EXIT.FAIL]: 1,
    [EXIT.CONFIG]: 2,
    [EXIT.STOP]: 3,
  };
  for (const code of codes) {
    if ((rank[code] ?? 1) > (rank[best] ?? 0)) {
      best = code;
    }
  }
  return best;
}
