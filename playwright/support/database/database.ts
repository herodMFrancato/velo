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