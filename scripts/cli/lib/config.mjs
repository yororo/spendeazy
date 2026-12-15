import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
export const LOCAL_DIR = resolve(REPO_ROOT, '.local');
export const STACK_DIR = resolve(LOCAL_DIR, 'stack');
export const STACK_STATE_PATH = resolve(STACK_DIR, 'state.json');
export const STACK_LOGS_DIR = resolve(STACK_DIR, 'logs');
export const VERIFY_DIR = resolve(LOCAL_DIR, 'verify');

export const EXPECTED_NODE_VERSION = '24.11.1';
export const ANDROID_PACKAGE = 'com.seyfsasy.spendeazymobile';
export const PREFERRED_AVD = 'Pixel_10';
export const DEFAULT_API_PORT = 3000;
export const DEFAULT_METRO_PORT = 8081;
export const DEFAULT_DB_PORT = 55433;
export const DEFAULT_DB_NAME = 'spendeazy_disposable_manual';
export const FALLBACK_API_PORTS = [4101, 4500, 5000, 8000, 9000];

export const API_LOCAL_KEYS = [
  'INVITATION_CODE_ENCRYPTION_KEY',
  'GCASH_REFERENCE_HASH_KEY',
];

export const API_SECRET_KEYS = [
  'CLERK_SECRET_KEY',
  'CLERK_JWT_KEY',
];

export const MOBILE_SECRET_KEYS = [
  'EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY',
  'EXPO_PUBLIC_CLERK_GOOGLE_WEB_CLIENT_ID',
  'EXPO_PUBLIC_CLERK_GOOGLE_ANDROID_CLIENT_ID',
];

export function readDotEnv(filePath) {
  if (!existsSync(filePath)) {
    return { exists: false, values: {}, error: `File not found: ${filePath}` };
  }
  try {
    const raw = readFileSync(filePath, 'utf8');
    return { exists: true, values: parseEnv(raw), error: null };
  } catch (error) {
    return { exists: true, values: {}, error: error.message };
  }
}

export function resolveEnvValue(fileValues, key, env = process.env) {
  const fromShell = env[key];
  const raw = fromShell !== undefined ? fromShell : fileValues?.[key];
  return typeof raw === 'string' ? raw.trim() : '';
}

export function parsePort(rawValue, fallback) {
  const text = rawValue === undefined || rawValue === null || String(rawValue).trim() === ''
    ? String(fallback)
    : String(rawValue).trim();
  const port = Number(text);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return { valid: false, port: null, raw: text };
  }
  return { valid: true, port, raw: text };
}

export function validateDatabaseUrl(rawUrl, dbPort = DEFAULT_DB_PORT) {
  if (!rawUrl) {
    return { valid: false, reason: 'DATABASE_URL is empty.' };
  }
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { valid: false, reason: 'DATABASE_URL is not a valid URL.' };
  }
  const protocolOk = parsed.protocol === 'postgres:' || parsed.protocol === 'postgresql:';
  const hostOk = parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost';
  const portOk = (parsed.port || '5432') === String(dbPort);
  const dbOk = parsed.pathname === `/${DEFAULT_DB_NAME}`;

  if (!protocolOk || !hostOk || !portOk || !dbOk) {
    return {
      valid: false,
      reason: `DATABASE_URL must point to local Compose database ${DEFAULT_DB_NAME} on 127.0.0.1:${dbPort}.`,
    };
  }
  return { valid: true, reason: null };
}

export function selectAvd(avdNames) {
  const cleaned = avdNames.map((name) => name.trim()).filter(Boolean);
  if (cleaned.length === 0) return null;
  if (cleaned.includes(PREFERRED_AVD)) return PREFERRED_AVD;
  return cleaned[0];
}

export function loadLocalConfig({ repoRoot = REPO_ROOT, env = process.env } = {}) {
  const apiEnvPath = resolve(repoRoot, 'api/.env.local');
  const mobileEnvPath = resolve(repoRoot, 'mobile-app/.env.local');

  const apiEnv = readDotEnv(apiEnvPath);
  const mobileEnv = readDotEnv(mobileEnvPath);

  const dbPortParsed = parsePort(env.SPENDEAZY_MANUAL_DB_PORT, DEFAULT_DB_PORT);
  const dbPort = dbPortParsed.valid ? dbPortParsed.port : DEFAULT_DB_PORT;

  const apiPortParsed = parsePort(resolveEnvValue(apiEnv.values, 'PORT', env), DEFAULT_API_PORT);
  const metroPortParsed = parsePort(env.SPENDEAZY_METRO_PORT, DEFAULT_METRO_PORT);

  const apiPort = apiPortParsed.valid ? apiPortParsed.port : null;
  const metroPort = metroPortParsed.valid ? metroPortParsed.port : DEFAULT_METRO_PORT;

  const expectedMobileApiUrl = apiPort ? `http://10.0.2.2:${apiPort}` : null;
  const actualMobileApiUrl = resolveEnvValue(mobileEnv.values, 'EXPO_PUBLIC_API_BASE_URL', env)
    .replace(/\/$/u, '');

  const databaseUrlRaw = resolveEnvValue(apiEnv.values, 'DATABASE_URL', env);
  const databaseUrlCheck = validateDatabaseUrl(databaseUrlRaw, dbPort);

  const missingApiLocalKeys = API_LOCAL_KEYS.filter(
    (key) => !resolveEnvValue(apiEnv.values, key, env),
  );
  const missingApiSecretKeys = API_SECRET_KEYS.filter(
    (key) => !resolveEnvValue(apiEnv.values, key, env),
  );
  const missingMobileSecretKeys = MOBILE_SECRET_KEYS.filter(
    (key) => !resolveEnvValue(mobileEnv.values, key, env),
  );

  return {
    repoRoot,
    apiEnvPath,
    mobileEnvPath,
    apiEnvExists: apiEnv.exists,
    apiEnvError: apiEnv.error,
    mobileEnvExists: mobileEnv.exists,
    mobileEnvError: mobileEnv.error,
    dbPort,
    dbPortValid: dbPortParsed.valid,
    apiPort,
    apiPortValid: apiPortParsed.valid,
    apiPortRaw: apiPortParsed.raw,
    metroPort,
    metroPortValid: metroPortParsed.valid,
    expectedMobileApiUrl,
    actualMobileApiUrl,
    mobileApiUrlMatches: Boolean(expectedMobileApiUrl && actualMobileApiUrl === expectedMobileApiUrl),
    databaseUrlValid: databaseUrlCheck.valid,
    databaseUrlReason: databaseUrlCheck.reason,
    missingApiLocalKeys,
    missingApiSecretKeys,
    missingMobileSecretKeys,
  };
}
