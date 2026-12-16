import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  let dbOk = false;
  try {
    await query('SELECT 1');
    dbOk = true;
  } catch {
    dbOk = false;
  }

  return NextResponse.json(
    {
      status: dbOk ? 'ok' : 'degraded',
      database: dbOk ? 'connected' : 'unavailable',
      thunderidBaseUrl: process.env.NEXT_PUBLIC_THUNDERID_BASE_URL ?? null,
    },
    { status: dbOk ? 200 : 503 },
  );
}
