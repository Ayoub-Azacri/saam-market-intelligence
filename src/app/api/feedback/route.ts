import { NextRequest } from 'next/server';
import { fail, json, limitIp } from '@/lib/access';
import { db } from '@/lib/db';

const KINDS = ['praise', 'problem', 'idea', 'survey'];
const SURVEYS = ['delivered-time-saved', 'no-news-expected'];
const RATINGS = ['oui', 'un-peu', 'non', 'oui-attendu', 'non-attendu'];

/** Avis libre ou réponse à un micro-sondage. Aucun identifiant de personne n'est enregistré. */
export async function POST(req: NextRequest) {
  const lim = await limitIp(req, 'feedback', 12); if (lim) return lim;
  const b = await req.json().catch(() => ({}));
  const kind = String(b.kind || '');
  if (!KINDS.includes(kind)) return fail('Choisissez le type de retour avant d’envoyer.');
  const message = String(b.message || '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, 1000);
  const survey = kind === 'survey';
  if (survey && !SURVEYS.includes(String(b.survey_id))) return fail('Ce sondage n’existe pas.');
  if (survey && !RATINGS.includes(String(b.rating))) return fail('Choisissez une réponse avant d’envoyer.');
  if (!survey && message.length < 3) return fail('Écrivez au moins quelques mots pour que nous puissions vous répondre utilement.');
  // Le chemin est nettoyé : jamais d'identifiant de lancement ni de code de carnet.
  const page = String(b.page || '').split(/[?#]/)[0].replace(/\/run\/[^/]+/, '/run/:id').slice(0, 80);
  const stage = String(b.stage || '').replace(/[^a-z_]/g, '').slice(0, 30);
  const row = { kind, survey_id: survey ? String(b.survey_id) : null, rating: survey ? String(b.rating) : null, message: message || null, page, stage: stage || null };
  const r = await db().from('feedback').insert(row);
  if (r.error) return fail('Votre retour n’a pas pu être enregistré. Réessayez dans un instant.', 503);
  return json({ ok: true }, 201);
}
