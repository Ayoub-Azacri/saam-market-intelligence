import { after, NextRequest } from 'next/server';
import { fail, json } from '@/lib/access';
import { safeEqual } from '@/lib/crypto';
import { db } from '@/lib/db';
import { onRunFailed, processDueNotifications } from '@/lib/notifications';
import { createRun, runSearch } from '@/lib/pipeline';
import { slotFor } from '@/lib/schedule';

export const maxDuration = 60;

/**
 * Tick planifié (appelé toutes les 5 min avec Authorization: Bearer $CRON_SECRET).
 * Job 1 : démarre les veilles planifiées dues dans la fenêtre [slot, slot + 15 min) sans bloquer le tick.
 * Job 2 : envoie les relances (+1h, +3h) ou clôture (+1h) les lancements sans réponse.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET || '';
  if (!secret || !safeEqual(req.headers.get('authorization') || '', 'Bearer ' + secret)) return fail('Non autorisé.', 401);

  const now = new Date();
  const { data: carnets } = await db()
    .from('carnets')
    .select('profile_key, profile, query, schedule_days, schedule_time, timezone, last_slot_key')
    .eq('watch_active', true);

  const startedIds: string[] = [];
  for (const c of (carnets || []).slice(0, 200)) {
    const slot = slotFor(now, c.timezone || 'Europe/Paris', c.schedule_days || [1, 4], c.schedule_time || '09:00', c.profile_key, c.profile?.schedule?.times, 15, {
      frequency: c.profile?.frequency,
      dayOfMonth: c.profile?.schedule?.dayOfMonth,
      endDate: c.profile?.schedule?.endDate,
      onceDate: c.profile?.schedule?.onceDate,
    });
    if (!slot.due || c.last_slot_key === slot.slotKey || startedIds.length >= 3) continue;
    const updatePatch: Record<string, unknown> = { last_slot_key: slot.slotKey };
    if (c.profile?.frequency === 'Run once') updatePatch.watch_active = false;
    const claimed = await db().from('carnets').update(updatePatch).eq('profile_key', c.profile_key).neq('last_slot_key', slot.slotKey);
    if (claimed.error) continue;
    try {
      const id = await createRun(c.profile_key, c.profile, c.query, true, 'scheduled', slot.slotKey);
      startedIds.push(id);
    } catch {
      /* slot_key déjà créé par un autre tick */
    }
  }

  if (startedIds.length > 0) {
    after(async () => {
      for (const id of startedIds) {
        const { data: run } = await db().from('runs').select('*').eq('id', id).maybeSingle();
        if (!run) continue;
        let res = await runSearch(run).catch(() => ({ status: 'failed' as const, message: 'Erreur inattendue lors de la veille.' }));
        if (res.status === 'failed') {
          res = await runSearch(run).catch(() => ({ status: 'failed' as const, message: 'Erreur inattendue après nouvelle tentative.' }));
          if (res.status === 'failed') await onRunFailed(run, res.message).catch(() => {});
        }
      }
    });
  }

  const { reminded, expired } = await processDueNotifications(now);
  return json({ ok: true, started: startedIds.length, reminded, expired });
}
