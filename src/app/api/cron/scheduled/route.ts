import { NextRequest } from 'next/server';
import { fail, json } from '@/lib/access';
import { safeEqual } from '@/lib/crypto';
import { db } from '@/lib/db';
import { createRun, runSearch } from '@/lib/pipeline';
import { slotFor } from '@/lib/schedule';

export const maxDuration = 60;

/** Tâche planifiée Vercel : crée les lancements dus. Un index unique sur `slot_key` empêche tout doublon. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET || '';
  if (!secret || !safeEqual(req.headers.get('authorization') || '', 'Bearer ' + secret)) return fail('Non autorisé.', 401);
  const { data: carnets } = await db().from('carnets').select('profile_key, profile, query, schedule_days, schedule_time, timezone, last_slot_key').eq('watch_active', true);
  const started: string[] = [];
  for (const c of (carnets || []).slice(0, 200)) {
    const slot = slotFor(
      new Date(),
      c.timezone || 'Europe/Paris',
      c.schedule_days || [1, 4],
      c.schedule_time || '09:00',
      c.profile_key,
      c.profile?.schedule?.times,
      60,
      {
        frequency: c.profile?.frequency,
        dayOfMonth: c.profile?.schedule?.dayOfMonth,
        endDate: c.profile?.schedule?.endDate,
        onceDate: c.profile?.schedule?.onceDate,
      },
    );
    if (!slot.due || c.last_slot_key === slot.slotKey || started.length >= 2) continue;
    const updatePatch: Record<string, unknown> = { last_slot_key: slot.slotKey };
    if (c.profile?.frequency === 'Run once') updatePatch.watch_active = false;
    const claimed = await db().from('carnets').update(updatePatch).eq('profile_key', c.profile_key).neq('last_slot_key', slot.slotKey);
    if (claimed.error) continue;
    try {
      const id = await createRun(c.profile_key, c.profile, c.query, true, 'scheduled', slot.slotKey);
      const { data: run } = await db().from('runs').select('*').eq('id', id).single();
      await runSearch(run); started.push(id);
    } catch { /* créneau déjà pris : on passe */ }
  }
  return json({ started: started.length });
}
