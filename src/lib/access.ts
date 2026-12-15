import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { db } from './db';
import { hashCarnet, isCarnetCode } from './validate';
import { safeEqual } from './crypto';

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { 'cache-control': 'no-store' } });
export const fail = (message: string, status = 400) => json({ error: message }, status);

/** Code d'invitation : exigé en production pour toute action qui coûte (recherche, modèle). */
export function checkInvite(req: NextRequest): NextResponse | null {
  const expected = process.env.INVITE_CODE || '';
  if (!expected) return process.env.NODE_ENV === 'production' ? fail('L’outil n’est pas encore ouvert. Réessayez plus tard ou contactez la personne qui vous a invité.', 503) : null;
  const given = req.headers.get('x-invite') || '';
  return safeEqual(given, expected) ? null : fail('Ce code d’invitation n’est pas reconnu. Vérifiez-le auprès de la personne qui vous l’a donné.', 401);
}

export function carnetKey(req: NextRequest): { key: string; code: string } | null {
  const code = (req.headers.get('x-carnet') || '').trim().toLowerCase();
  return isCarnetCode(code) ? { key: 'book-' + hashCarnet(code), code } : null;
}

/** Plafond d'usage par carnet et par jour, plus un plafond par adresse IP (hachée). */
export async function limitUsage(req: NextRequest, key: string): Promise<NextResponse | null> {
  const max = Number(process.env.MAX_RUNS_PER_DAY || 3);
  const ip = (req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
  const ipScope = 'ip:' + createHash('sha256').update(ip + (process.env.CRON_SECRET || '')).digest('hex').slice(0, 24);
  const [c, i] = await Promise.all([
    db().rpc('bump_usage', { p_scope: 'carnet:' + key }),
    db().rpc('bump_usage', { p_scope: ipScope }),
  ]);
  if ((c.data as number) > max) return fail(`Vous avez atteint la limite de ${max} lancements par jour. Vous pourrez en lancer un nouveau demain.`, 429);
  if ((i.data as number) > max * 5) return fail('Trop de demandes depuis cette connexion. Patientez un peu avant de réessayer.', 429);
  return null;
}

export async function loadRun(req: NextRequest, id: string) {
  const who = carnetKey(req);
  if (!who) return { error: fail('Ce code de carnet est absent ou incorrect. Ouvrez votre lien personnel ou saisissez les 32 caractères de votre code.', 401) };
  if (!/^[0-9a-f-]{36}$/.test(id)) return { error: fail('Ce contenu n’existe plus. Les lancements sont supprimés au bout de 30 jours.', 404) };
  const { data } = await db().from('runs').select('*').eq('id', id).eq('profile_key', who.key).maybeSingle();
  if (!data) return { error: fail('Ce contenu n’existe plus. Les lancements sont supprimés au bout de 30 jours.', 404) };
  return { run: data as any, who };
}

/** Plafond simple par adresse IP (hachée) pour une action donnée. */
export async function limitIp(req: NextRequest, action: string, max: number): Promise<NextResponse | null> {
  const ip = (req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
  const scope = `${action}:` + createHash('sha256').update(ip + (process.env.CRON_SECRET || '')).digest('hex').slice(0, 24);
  const n = await db().rpc('bump_usage', { p_scope: scope });
  return (n.data as number) > max ? fail('Trop de demandes depuis cette connexion. Patientez un peu avant de réessayer.', 429) : null;
}

/** Compteur d'entonnoir : un nom, un jour, un total. Aucune donnée de personne. Ne doit jamais faire échouer une requête. */
export async function track(name: string) {
  try { await db().rpc('bump_event', { p_name: name }); } catch { /* mesure facultative */ }
}
