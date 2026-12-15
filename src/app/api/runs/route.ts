import { after, NextRequest } from 'next/server';
import { carnetKey, checkInvite, fail, json, limitUsage } from '@/lib/access';
import { db } from '@/lib/db';
import { createRun, runSearch } from '@/lib/pipeline';

export const maxDuration = 60;

/** Lance une veille : la réponse est immédiate, le travail continue en arrière-plan et le navigateur suit l'avancement. */
export async function POST(req: NextRequest) {
  const bad = checkInvite(req); if (bad) return bad;
  const who = carnetKey(req); if (!who) return fail('Code du carnet manquant ou incorrect.', 401);
  const { data: c } = await db().from('carnets').select('profile, query, watch_active').eq('profile_key', who.key).maybeSingle();
  if (!c) return fail('Carnet introuvable : enregistrez d’abord votre profil.', 404);
  const lim = await limitUsage(req, who.key); if (lim) return lim;
  const id = await createRun(who.key, c.profile, c.query, !!c.watch_active, 'manual');
  const { data: run } = await db().from('runs').select('*').eq('id', id).single();
  after(() => runSearch(run));
  return json({ id }, 202);
}
