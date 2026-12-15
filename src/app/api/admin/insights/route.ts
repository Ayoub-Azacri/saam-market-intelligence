import { NextRequest } from 'next/server';
import { fail, json } from '@/lib/access';
import { safeEqual } from '@/lib/crypto';
import { db } from '@/lib/db';

/** Lecture des retours et de l'entonnoir pour l'équipe (jeton CRON_SECRET). Sert à la revue hebdomadaire. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET || '';
  if (!secret || !safeEqual(req.headers.get('authorization') || '', 'Bearer ' + secret)) return fail('Non autorisé.', 401);
  const days = Math.min(90, Math.max(1, Number(req.nextUrl.searchParams.get('days') || 14)));
  const since = new Date(Date.now() - days * 86400000).toISOString();
  const day0 = since.slice(0, 10);
  const { data: ev } = await db().from('events').select('name, day, count').order('day', { ascending: false });
  const { data: fb } = await db().from('feedback').select('kind, survey_id, rating, message, page, stage, created_at').order('created_at', { ascending: false }).limit(200);
  const funnel: Record<string, number> = {};
  for (const e of (ev || []) as any[]) if (e.day >= day0) funnel[e.name] = (funnel[e.name] || 0) + e.count;
  const recent = ((fb || []) as any[]).filter((f) => f.created_at >= since);
  const surveys: Record<string, Record<string, number>> = {};
  for (const f of recent) if (f.kind === 'survey') { surveys[f.survey_id] ||= {}; surveys[f.survey_id][f.rating] = (surveys[f.survey_id][f.rating] || 0) + 1; }
  return json({ days, funnel, surveys, feedback: recent.filter((f) => f.kind !== 'survey' || f.message) });
}
