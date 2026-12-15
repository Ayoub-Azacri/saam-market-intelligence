import { NextRequest } from 'next/server';
import { carnetKey, fail, json } from '@/lib/access';
import { db, must } from '@/lib/db';

/** Arrête ou reprend la veille planifiée. */
export async function POST(req: NextRequest) {
  const who = carnetKey(req); if (!who) return fail('Code du carnet manquant ou incorrect.', 401);
  const { active } = await req.json().catch(() => ({ active: false }));
  must(await db().from('carnets').update({ watch_active: !!active }).eq('profile_key', who.key), 'veille');
  return json({ ok: true, watch_active: !!active });
}
