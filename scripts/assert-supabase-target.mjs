import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

const mode = process.argv[2];
const customBundleDir = process.argv[3];
const previewRef = process.env.SUPABASE_PREVIEW_PROJECT_REF?.trim();
const productionRef = process.env.SUPABASE_PRODUCTION_PROJECT_REF?.trim();

function fail(message) {
  console.error(`ERROR: ${message}`);
  process.exit(1);
}

function isServiceRoleJwt(value) {
  if (typeof value !== 'string') return false;
  const parts = value.split('.');
  if (parts.length !== 3) return false;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    return payload?.role === 'service_role';
  } catch {
    return false;
  }
}

function verifyDatabasePreview() {
  const connectionString = process.env.PLAYWRIGHT_DATABASE_URL?.trim();
  if (!connectionString) {
    fail('PLAYWRIGHT_DATABASE_URL is missing.');
  }
  if (
    connectionString.includes('YOUR_DATABASE_PASSWORD') ||
    connectionString.includes('your-preview-project-ref') ||
    connectionString.includes('your-supabase-project-ref')
  ) {
    fail('PLAYWRIGHT_DATABASE_URL still contains placeholder values.');
  }

  let databaseUrl;
  try {
    databaseUrl = new URL(connectionString);
  } catch {
    fail('PLAYWRIGHT_DATABASE_URL is not a valid URL.');
  }

  if (databaseUrl.protocol !== 'postgres:' && databaseUrl.protocol !== 'postgresql:') {
    fail('PLAYWRIGHT_DATABASE_URL must use postgres:// or postgresql:// protocol.');
  }

  const target = [
    databaseUrl.hostname,
    decodeURIComponent(databaseUrl.username),
    decodeURIComponent(databaseUrl.pathname),
    decodeURIComponent(databaseUrl.search),
  ].join(' ');
  const identity = `${databaseUrl.hostname} ${decodeURIComponent(databaseUrl.username)}`;
  if (!identity.includes(previewRef) || target.includes(productionRef)) {
    fail('E2E database URL does not identify the isolated Supabase Preview project.');
  }

  console.log('Verified: E2E database URL targets the isolated Supabase Preview project.');
}

function verifyVercelEnv(envMode) {
  const expectedRef = envMode === 'preview' ? previewRef : productionRef;
  const forbiddenRef = envMode === 'preview' ? productionRef : previewRef;
  const envPath = `.vercel/.env.${envMode}.local`;

  if (!existsSync(envPath)) {
    fail(`Vercel ${envMode} environment file (${envPath}) is missing after vercel pull.`);
  }

  const variables = dotenv.parse(readFileSync(envPath, 'utf8'));

  let actualUrl;
  try {
    actualUrl = new URL(variables.VITE_SUPABASE_URL ?? '');
  } catch {
    fail(`VITE_SUPABASE_URL is missing or invalid in Vercel ${envMode} variables.`);
  }

  if (
    variables.VITE_SUPABASE_PROJECT_ID !== expectedRef ||
    actualUrl.protocol !== 'https:' ||
    actualUrl.hostname !== `${expectedRef}.supabase.co` ||
    !variables.VITE_SUPABASE_PUBLISHABLE_KEY
  ) {
    fail(`Vercel ${envMode} variables do not point to the expected Supabase ${envMode} project.`);
  }

  if (
    variables.VITE_SUPABASE_PROJECT_ID === forbiddenRef ||
    actualUrl.hostname.includes(forbiddenRef)
  ) {
    fail(`Vercel ${envMode} variables cross-reference the wrong Supabase environment.`);
  }

  for (const [key, value] of Object.entries(variables)) {
    if (/^VITE_.*(SERVICE_ROLE|DATABASE_URL|DB_PASSWORD)/i.test(key)) {
      fail(`Sensitive variable "${key}" must not use the VITE_ prefix in Vercel ${envMode}.`);
    }
    if (/^VITE_/i.test(key) && isServiceRoleJwt(value)) {
      fail(`Variable "${key}" in Vercel ${envMode} appears to contain a service_role JWT.`);
    }
  }

  console.log(`Verified: Vercel ${envMode} environment targets Supabase ${envMode} safely.`);
}

function verifyBundle(envMode) {
  const expectedRef = envMode === 'preview' ? previewRef : productionRef;
  const forbiddenRef = envMode === 'preview' ? productionRef : previewRef;
  const bundleDir = customBundleDir ?? path.join('.vercel', 'output', 'static', 'assets');

  if (!existsSync(bundleDir)) {
    fail(`Build assets directory (${bundleDir}) was not found.`);
  }

  const jsFiles = readdirSync(bundleDir).filter((file) => file.endsWith('.js'));
  if (jsFiles.length === 0) {
    fail(`No JavaScript bundle files found in ${bundleDir}.`);
  }

  let foundExpected = false;
  for (const file of jsFiles) {
    const content = readFileSync(path.join(bundleDir, file), 'utf8');
    if (content.includes(expectedRef)) {
      foundExpected = true;
    }
    if (content.includes(forbiddenRef)) {
      fail(`Built ${envMode} bundle (${file}) contains the wrong Supabase project ref.`);
    }
    if (content.includes('"role":"service_role"')) {
      fail(`Built ${envMode} bundle (${file}) appears to contain a service_role marker.`);
    }
  }

  if (!foundExpected) {
    fail(`Built ${envMode} bundle does not contain the expected Supabase ${envMode} project ref.`);
  }

  console.log(`Verified: built ${envMode} bundle embeds only the Supabase ${envMode} project ref.`);
}

if (!previewRef || !productionRef || previewRef === productionRef) {
  fail('SUPABASE_PREVIEW_PROJECT_REF and SUPABASE_PRODUCTION_PROJECT_REF must both be set and different.');
}

switch (mode) {
  case 'database-preview':
    verifyDatabasePreview();
    break;
  case 'preview':
  case 'production':
    verifyVercelEnv(mode);
    break;
  case 'bundle-preview':
    verifyBundle('preview');
    break;
  case 'bundle-production':
    verifyBundle('production');
    break;
  default:
    fail('Usage: node scripts/assert-supabase-target.mjs <preview|production|database-preview|bundle-preview|bundle-production> [assetsDir]');
}
