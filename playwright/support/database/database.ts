import { Kysely, PostgresDialect } from 'kysely';
import { Pool, type PoolConfig } from 'pg';
import type { Database } from './schema';

let database: Kysely<Database> | undefined;

const UNSAFE_SSL_MODES = new Set(['disable', 'no-verify', 'allow', 'prefer']);

function normalizePemCertificate(rawCa: string): string {
  const normalized = rawCa.replace(/\\r\\n/g, '\n').replace(/\\n/g, '\n').trim();
  if (
    !normalized.includes('-----BEGIN CERTIFICATE-----') ||
    !normalized.includes('-----END CERTIFICATE-----')
  ) {
    throw new Error(
      'PLAYWRIGHT_DATABASE_SSL_CA must contain a valid PEM certificate.'
    );
  }
  return normalized;
}

export function buildPoolConfig(env: NodeJS.ProcessEnv = process.env): PoolConfig {
  const connectionString = env.PLAYWRIGHT_DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error(
      'PLAYWRIGHT_DATABASE_URL is required. Set it in .env.test.local before running database-backed tests.'
    );
  }
  if (connectionString.includes('YOUR_DATABASE_PASSWORD')) {
    throw new Error(
      'Replace YOUR_DATABASE_PASSWORD in .env.test.local before running database-backed tests.'
    );
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(connectionString);
  } catch {
    throw new Error('PLAYWRIGHT_DATABASE_URL is not a valid URL.');
  }

  if (parsedUrl.protocol !== 'postgres:' && parsedUrl.protocol !== 'postgresql:') {
    throw new Error(
      'PLAYWRIGHT_DATABASE_URL must use postgres:// or postgresql:// protocol.'
    );
  }

  const productionRef =
    env.SUPABASE_PRODUCTION_PROJECT_REF?.trim() || 'nlfmrednhswfkjcaeepq';
  const previewRef = env.SUPABASE_PREVIEW_PROJECT_REF?.trim();
  const target = [
    parsedUrl.hostname,
    decodeURIComponent(parsedUrl.username),
    decodeURIComponent(parsedUrl.pathname),
    decodeURIComponent(parsedUrl.search),
  ].join(' ');
  const identity = `${parsedUrl.hostname} ${decodeURIComponent(parsedUrl.username)}`;

  if (target.includes(productionRef)) {
    throw new Error(
      'Refusing to connect Playwright E2E tests to the Supabase Production database.'
    );
  }
  if (previewRef && !identity.includes(previewRef)) {
    throw new Error(
      'PLAYWRIGHT_DATABASE_URL does not match SUPABASE_PREVIEW_PROJECT_REF.'
    );
  }

  if (env.PLAYWRIGHT_DATABASE_SSL_REJECT_UNAUTHORIZED === 'false') {
    throw new Error(
      'Disabling TLS certificate verification (PLAYWRIGHT_DATABASE_SSL_REJECT_UNAUTHORIZED=false) is not allowed.'
    );
  }

  const sslMode = parsedUrl.searchParams.get('sslmode')?.toLowerCase();
  const sslParam = parsedUrl.searchParams.get('ssl')?.toLowerCase();
  if ((sslMode && UNSAFE_SSL_MODES.has(sslMode)) || sslParam === 'false' || sslParam === 'no-verify') {
    throw new Error(
      'Unsafe SSL mode in PLAYWRIGHT_DATABASE_URL is not allowed. Use sslmode=verify-full or sslmode=require with PLAYWRIGHT_DATABASE_SSL_CA.'
    );
  }

  const rawCa = env.PLAYWRIGHT_DATABASE_SSL_CA?.trim();
  const ssl: NonNullable<Exclude<PoolConfig['ssl'], boolean | undefined>> = {
    rejectUnauthorized: true,
    servername: parsedUrl.hostname,
    ...(rawCa ? { ca: normalizePemCertificate(rawCa) } : {}),
  };

  // Pass discrete connection fields instead of `connectionString` so
  // pg-connection-string cannot overwrite `ssl` (and drop `ssl.ca`).
  return {
    host: parsedUrl.hostname,
    port: parsedUrl.port ? Number(parsedUrl.port) : 5432,
    user: decodeURIComponent(parsedUrl.username),
    password: decodeURIComponent(parsedUrl.password),
    database: decodeURIComponent(parsedUrl.pathname.replace(/^\//, '')) || 'postgres',
    ssl,
  };
}

export function getDatabase(): Kysely<Database> {
  if (database) {
    return database;
  }

  const pool = new Pool(buildPoolConfig());

  database = new Kysely<Database>({
    dialect: new PostgresDialect({ pool }),
  });

  return database;
}

export async function closeDatabase(): Promise<void> {
  if (!database) {
    return;
  }

  const activeDatabase = database;
  database = undefined;
  await activeDatabase.destroy();
}
