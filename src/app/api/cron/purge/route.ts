import { NextRequest } from 'next/server';
import { fail, json } from '@/lib/access';
import { safeEqual } from '@/lib/crypto';
import { db } from '@/lib/db';

/** Purge nocturne : lancements expirés (30 jours), carnets inactifs (RETENTION_DAYS), compteurs anciens. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET || '';
  if (!secret || !safeEqual(req.headers.get('authorization') || '', 'Bearer ' + secret)) return fail('Non autorisé.', 401);
  const r = await db().rpc('purge_expired', { p_retention_days: Number(process.env.RETENTION_DAYS || 90) });
  return json(r.data ?? {});
}
