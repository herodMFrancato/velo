import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT_PATH = path.resolve('scripts/assert-supabase-target.mjs');
const PREVIEW_REF = 'previewref12345678';
const PROD_REF = 'productionref87654';

const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'velo-guard-test-'));
  tempDirs.push(dir);
  return dir;
}

function runGuard(
  args: string[],
  envOverrides: Record<string, string | undefined> = {},
  cwd?: string
) {
  return spawnSync(process.execPath, [SCRIPT_PATH, ...args], {
    cwd,
    encoding: 'utf8',
    env: {
      ...process.env,
      SUPABASE_PREVIEW_PROJECT_REF: PREVIEW_REF,
      SUPABASE_PRODUCTION_PROJECT_REF: PROD_REF,
      ...envOverrides,
    },
  });
}

function makeFakeJwt(role: string): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ role })).toString('base64url');
  return `${header}.${payload}.signature`;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('assert-supabase-target.mjs', () => {
  it('fails when Preview and Production refs are missing or identical', () => {
    const missing = runGuard(['database-preview'], {
      SUPABASE_PREVIEW_PROJECT_REF: '',
    });
    expect(missing.status).not.toBe(0);

    const identical = runGuard(['database-preview'], {
      SUPABASE_PREVIEW_PROJECT_REF: PROD_REF,
    });
    expect(identical.status).not.toBe(0);
  });

  describe('database-preview mode', () => {
    it('accepts direct and pooler URLs targeting Preview', () => {
      const direct = runGuard(['database-preview'], {
        PLAYWRIGHT_DATABASE_URL: `postgresql://postgres:pass@${`db.${PREVIEW_REF}.supabase.co`}:5432/postgres?sslmode=require`,
      });
      expect(direct.status).toBe(0);

      const pooler = runGuard(['database-preview'], {
        PLAYWRIGHT_DATABASE_URL: `postgresql://postgres.${PREVIEW_REF}:pass@aws-0-sa-east-1.pooler.supabase.com:6543/postgres`,
      });
      expect(pooler.status).toBe(0);
    });

    it('rejects Production URLs, mixed refs, placeholders, and invalid protocols', () => {
      const cases = [
        `postgresql://postgres:pass@db.${PROD_REF}.supabase.co:5432/postgres`,
        `postgresql://postgres.${PROD_REF}:pass@aws-0-sa-east-1.pooler.supabase.com:6543/postgres`,
        `postgresql://postgres:pass@db.${PREVIEW_REF}.supabase.co:5432/postgres?ref=${PROD_REF}`,
        `postgresql://postgres:YOUR_DATABASE_PASSWORD@db.${PREVIEW_REF}.supabase.co:5432/postgres`,
        `http://db.${PREVIEW_REF}.supabase.co:5432/postgres`,
        '',
      ];

      for (const url of cases) {
        const result = runGuard(['database-preview'], {
          PLAYWRIGHT_DATABASE_URL: url,
        });
        expect(result.status, `Expected failure for URL: ${url}`).not.toBe(0);
      }
    });
  });

  describe('Vercel env verification modes', () => {
    it('accepts valid Preview and Production env files', () => {
      const workspace = createTempDir();
      const vercelDir = path.join(workspace, '.vercel');
      mkdirSync(vercelDir, { recursive: true });

      writeFileSync(
        path.join(vercelDir, '.env.preview.local'),
        [
          `VITE_SUPABASE_PROJECT_ID=${PREVIEW_REF}`,
          `VITE_SUPABASE_URL=https://${PREVIEW_REF}.supabase.co`,
          `VITE_SUPABASE_PUBLISHABLE_KEY=${makeFakeJwt('anon')}`,
        ].join('\n')
      );

      writeFileSync(
        path.join(vercelDir, '.env.production.local'),
        [
          `VITE_SUPABASE_PROJECT_ID=${PROD_REF}`,
          `VITE_SUPABASE_URL=https://${PROD_REF}.supabase.co`,
          `VITE_SUPABASE_PUBLISHABLE_KEY=${makeFakeJwt('anon')}`,
        ].join('\n')
      );

      expect(runGuard(['preview'], {}, workspace).status).toBe(0);
      expect(runGuard(['production'], {}, workspace).status).toBe(0);
    });

    it('rejects cross-environment refs and exposed secrets in VITE_* variables', () => {
      const workspace = createTempDir();
      const vercelDir = path.join(workspace, '.vercel');
      mkdirSync(vercelDir, { recursive: true });

      writeFileSync(
        path.join(vercelDir, '.env.preview.local'),
        [
          `VITE_SUPABASE_PROJECT_ID=${PROD_REF}`,
          `VITE_SUPABASE_URL=https://${PROD_REF}.supabase.co`,
          `VITE_SUPABASE_PUBLISHABLE_KEY=${makeFakeJwt('anon')}`,
        ].join('\n')
      );
      expect(runGuard(['preview'], {}, workspace).status).not.toBe(0);

      writeFileSync(
        path.join(vercelDir, '.env.preview.local'),
        [
          `VITE_SUPABASE_PROJECT_ID=${PREVIEW_REF}`,
          `VITE_SUPABASE_URL=https://${PREVIEW_REF}.supabase.co`,
          `VITE_SUPABASE_PUBLISHABLE_KEY=${makeFakeJwt('service_role')}`,
        ].join('\n')
      );
      expect(runGuard(['preview'], {}, workspace).status).not.toBe(0);

      writeFileSync(
        path.join(vercelDir, '.env.preview.local'),
        [
          `VITE_SUPABASE_PROJECT_ID=${PREVIEW_REF}`,
          `VITE_SUPABASE_URL=https://${PREVIEW_REF}.supabase.co`,
          `VITE_SUPABASE_PUBLISHABLE_KEY=${makeFakeJwt('anon')}`,
          'VITE_SUPABASE_SERVICE_ROLE_KEY=should-fail',
        ].join('\n')
      );
      expect(runGuard(['preview'], {}, workspace).status).not.toBe(0);
    });
  });

  describe('bundle verification modes', () => {
    it('accepts bundles embedding only their target project ref and rejects leaks', () => {
      const previewAssets = createTempDir();
      writeFileSync(
        path.join(previewAssets, 'index-preview.js'),
        `const url = "https://${PREVIEW_REF}.supabase.co";`
      );
      expect(runGuard(['bundle-preview', previewAssets]).status).toBe(0);
      expect(runGuard(['bundle-production', previewAssets]).status).not.toBe(0);

      const mixedAssets = createTempDir();
      writeFileSync(
        path.join(mixedAssets, 'index-mixed.js'),
        `const a = "${PREVIEW_REF}"; const b = "${PROD_REF}";`
      );
      expect(runGuard(['bundle-preview', mixedAssets]).status).not.toBe(0);
      expect(runGuard(['bundle-production', mixedAssets]).status).not.toBe(0);

      const leakedAssets = createTempDir();
      writeFileSync(
        path.join(leakedAssets, 'index-leak.js'),
        `const a = "${PREVIEW_REF}"; const b = {"role":"service_role"};`
      );
      expect(runGuard(['bundle-preview', leakedAssets]).status).not.toBe(0);

      const emptyAssets = createTempDir();
      expect(runGuard(['bundle-preview', emptyAssets]).status).not.toBe(0);
    });
  });
});
