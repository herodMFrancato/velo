import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import type { Database } from './schema';

let database: Kysely<Database> | undefined;

export function getDatabase(): Kysely<Database> {
  if (database) {
    return database;
  }

  const connectionString = process.env.PLAYWRIGHT_DATABASE_URL;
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

  const productionRef =
    process.env.SUPABASE_PRODUCTION_PROJECT_REF?.trim() || 'nlfmrednhswfkjcaeepq';
  const previewRef = process.env.SUPABASE_PREVIEW_PROJECT_REF?.trim();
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

  const pool = new Pool({
    connectionString,
    ...(process.env.PLAYWRIGHT_DATABASE_SSL_REJECT_UNAUTHORIZED === 'false'
      ? { ssl: { rejectUnauthorized: false } }
      : {}),
  });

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