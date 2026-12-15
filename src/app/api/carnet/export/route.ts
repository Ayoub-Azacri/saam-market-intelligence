import { NextRequest } from 'next/server';
import { carnetKey, fail } from '@/lib/access';
import { db } from '@/lib/db';

/** Portabilité (art. 20 RGPD) : toutes les données du carnet dans un fichier JSON lisible. */
export async function GET(req: NextRequest) {
  const who = carnetKey(req); if (!who) return fail('Ce code de carnet est absent ou incorrect.', 401);
  const { data: c } = await db().from('carnets').select('profile, query, watch_active, schedule_days, schedule_time, created_at').eq('profile_key', who.key).maybeSingle();
  if (!c) return fail('Carnet introuvable.', 404);
  const { data: runs } = await db().from('runs').select('id, status, trigger, created_at, state').eq('profile_key', who.key).order('created_at', { ascending: false });
  const out = {
    exporte_le: new Date().toISOString(),
    profil: c.profile, veille_active: c.watch_active, jours: c.schedule_days, heure: c.schedule_time, cree_le: c.created_at,
    lancements: (runs || []).map((r: any) => ({ id: r.id, statut: r.status, declenchement: r.trigger, date: r.created_at, titre: r.state?.draft?.title || null, texte_valide: r.state?.final_text || null, sources: r.state?.draft?.sources || null })),
  };
  return new Response(JSON.stringify(out, null, 2), { headers: { 'content-type': 'application/json; charset=utf-8', 'content-disposition': 'attachment; filename="mon-carnet.json"', 'cache-control': 'no-store' } });
}
