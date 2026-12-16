import fs from 'node:fs';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { Pool, QueryResultRow } from 'pg';

export interface DbClient {
  query: <T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[],
  ) => Promise<{ rows: T[] }>;
}

declare global {
  var __certtrustPool: Pool | undefined;
  var __certtrustPglite: Promise<PGlite> | undefined;
}

function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL?.trim();
  if (url) return url;
  if (process.env.NODE_ENV !== 'production') {
    return 'pglite://.data/pglite';
  }
  throw new Error('DATABASE_URL environment variable is not set.');
}

function isPgliteUrl(url: string): boolean {
  return url.startsWith('pglite://');
}

async function getPglite(): Promise<PGlite> {
  if (!globalThis.__certtrustPglite) {
    globalThis.__certtrustPglite = (async () => {
      const { PGlite: PGliteClass } = await import('@electric-sql/pglite');
      const rawUrl = getDatabaseUrl();
      const relDir = rawUrl.replace(/^pglite:\/\//, '') || '.data/pglite';
      const dataDir = path.resolve(process.cwd(), relDir);
      fs.mkdirSync(path.dirname(dataDir), { recursive: true });
      const instance = new PGliteClass(dataDir);
      await instance.waitReady;
      return instance;
    })();
  }
  return globalThis.__certtrustPglite;
}

export function getPool(): Pool {
  if (!globalThis.__certtrustPool) {
    const connectionString = getDatabaseUrl();
    if (isPgliteUrl(connectionString)) {
      throw new Error('getPool() called while using pglite:// DATABASE_URL');
    }
    const requiresSsl =
      process.env.DATABASE_SSL === 'true' ||
      connectionString.includes('supabase.co') ||
      connectionString.includes('supabase.com') ||
      connectionString.includes('sslmode=require');

    globalThis.__certtrustPool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      ...(requiresSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    });
  }
  return globalThis.__certtrustPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[],
): Promise<{ rows: T[] }> {
  const url = getDatabaseUrl();
  if (isPgliteUrl(url)) {
    const pg = await getPglite();
    const res = await pg.query<T>(text, params);
    return { rows: res.rows };
  }
  const res = await getPool().query<T>(text, params);
  return { rows: res.rows };
}

export async function execSchemaSql(sql: string): Promise<void> {
  const url = getDatabaseUrl();
  if (isPgliteUrl(url)) {
    const pg = await getPglite();
    await pg.exec(sql);
    return;
  }
  await getPool().query(sql);
}

export async function withTransaction<T>(fn: (client: DbClient) => Promise<T>): Promise<T> {
  const url = getDatabaseUrl();
  if (isPgliteUrl(url)) {
    const pg = await getPglite();
    return pg.transaction(async (tx) => {
      return fn({
        query: async <R extends QueryResultRow = QueryResultRow>(text: string, params?: unknown[]) => {
          const res = await tx.query<R>(text, params);
          return { rows: res.rows };
        },
      });
    });
  }

  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function closeDb(): Promise<void> {
  if (globalThis.__certtrustPool) {
    await globalThis.__certtrustPool.end();
    globalThis.__certtrustPool = undefined;
  }
  if (globalThis.__certtrustPglite) {
    const pg = await globalThis.__certtrustPglite;
    await pg.close();
    globalThis.__certtrustPglite = undefined;
  }
}
