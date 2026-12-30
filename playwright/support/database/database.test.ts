import { describe, expect, it } from 'vitest';
import { buildPoolConfig } from './database';

const PREVIEW_REF = 'wyepjxwuwyqazltrizpl';
const PROD_REF = 'nlfmrednhswfkjcaeepq';
const FAKE_CA = '-----BEGIN CERTIFICATE-----\nMIIFAKECERTDATA\n-----END CERTIFICATE-----';

describe('buildPoolConfig', () => {
  it('passes discrete fields and preserves strict ssl.ca when sslmode is in the URL', () => {
    const config = buildPoolConfig({
      PLAYWRIGHT_DATABASE_URL: `postgresql://postgres:fake%40pass@db.${PREVIEW_REF}.supabase.co:5432/postgres?sslmode=require`,
      PLAYWRIGHT_DATABASE_SSL_CA: FAKE_CA,
      SUPABASE_PREVIEW_PROJECT_REF: PREVIEW_REF,
      SUPABASE_PRODUCTION_PROJECT_REF: PROD_REF,
    });

    expect(config.connectionString).toBeUndefined();
    expect(config.host).toBe(`db.${PREVIEW_REF}.supabase.co`);
    expect(config.port).toBe(5432);
    expect(config.user).toBe('postgres');
    expect(config.password).toBe('fake@pass');
    expect(config.database).toBe('postgres');
    expect(config.ssl).toEqual({
      rejectUnauthorized: true,
      servername: `db.${PREVIEW_REF}.supabase.co`,
      ca: FAKE_CA,
    });
  });

  it('normalizes escaped newlines in PLAYWRIGHT_DATABASE_SSL_CA', () => {
    const escapedCa = FAKE_CA.replace(/\n/g, '\\n');
    const config = buildPoolConfig({
      PLAYWRIGHT_DATABASE_URL: `postgresql://postgres:fakepass@db.${PREVIEW_REF}.supabase.co:5432/postgres?sslmode=verify-full`,
      PLAYWRIGHT_DATABASE_SSL_CA: escapedCa,
    });

    expect(config.ssl).toEqual({
      rejectUnauthorized: true,
      servername: `db.${PREVIEW_REF}.supabase.co`,
      ca: FAKE_CA,
    });
  });

  it('keeps rejectUnauthorized=true and hostname verification when CA is not set', () => {
    const config = buildPoolConfig({
      PLAYWRIGHT_DATABASE_URL: `postgresql://postgres:fakepass@db.${PREVIEW_REF}.supabase.co:5432/postgres?sslmode=verify-full`,
    });

    expect(config.ssl).toEqual({
      rejectUnauthorized: true,
      servername: `db.${PREVIEW_REF}.supabase.co`,
    });
  });

  it('rejects disabling SSL verification via env var or URL params', () => {
    expect(() =>
      buildPoolConfig({
        PLAYWRIGHT_DATABASE_URL: `postgresql://postgres:fakepass@db.${PREVIEW_REF}.supabase.co:5432/postgres`,
        PLAYWRIGHT_DATABASE_SSL_REJECT_UNAUTHORIZED: 'false',
      })
    ).toThrow(/not allowed/i);

    for (const query of ['sslmode=disable', 'sslmode=no-verify', 'sslmode=prefer', 'ssl=false', 'ssl=no-verify']) {
      expect(() =>
        buildPoolConfig({
          PLAYWRIGHT_DATABASE_URL: `postgresql://postgres:fakepass@db.${PREVIEW_REF}.supabase.co:5432/postgres?${query}`,
        })
      ).toThrow(/unsafe ssl/i);
    }
  });

  it('rejects invalid PEM content without leaking the value', () => {
    const badValue = 'not-a-real-cert-marker-xyz';
    expect(() =>
      buildPoolConfig({
        PLAYWRIGHT_DATABASE_URL: `postgresql://postgres:fakepass@db.${PREVIEW_REF}.supabase.co:5432/postgres`,
        PLAYWRIGHT_DATABASE_SSL_CA: badValue,
      })
    ).toThrow(/valid PEM certificate/i);

    try {
      buildPoolConfig({
        PLAYWRIGHT_DATABASE_URL: `postgresql://postgres:fakepass@db.${PREVIEW_REF}.supabase.co:5432/postgres`,
        PLAYWRIGHT_DATABASE_SSL_CA: badValue,
      });
    } catch (error) {
      expect(String(error)).not.toContain(badValue);
    }
  });

  it('refuses Production database URLs and non-matching Preview refs', () => {
    expect(() =>
      buildPoolConfig({
        PLAYWRIGHT_DATABASE_URL: `postgresql://postgres:fakepass@db.${PROD_REF}.supabase.co:5432/postgres`,
      })
    ).toThrow(/Production/i);

    expect(() =>
      buildPoolConfig({
        PLAYWRIGHT_DATABASE_URL: `postgresql://postgres:fakepass@db.otherref123456.supabase.co:5432/postgres`,
        SUPABASE_PREVIEW_PROJECT_REF: PREVIEW_REF,
      })
    ).toThrow(/SUPABASE_PREVIEW_PROJECT_REF/);
  });
});
