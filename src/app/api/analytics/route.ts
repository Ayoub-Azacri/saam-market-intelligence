import { NextRequest } from 'next/server';
import { carnetKey, fail, json } from '@/lib/access';
import { computeAnalytics } from '@/lib/analytics';
import { db } from '@/lib/db';

export async function GET(req: NextRequest) {
  const who = carnetKey(req);
  if (!who) return fail('Code du profil manquant ou incorrect.', 401);

  const rawDays = parseInt(req.nextUrl.searchParams.get('days') || '30', 10);
  const days = rawDays === 7 || rawDays === 90 ? rawDays : 30;

  const { data: carnet } = await db()
    .from('carnets')
    .select('startup_name, linkedin, profile')
    .eq('profile_key', who.key)
    .maybeSingle();

  if (!carnet) return fail('Profil introuvable.', 404);

  const { data: runs } = await db()
    .from('runs')
    .select('id, status, created_at, updated_at, state')
    .eq('profile_key', who.key)
    .not('status', 'in', '(aborted,discarded)')
    .order('created_at', { ascending: false })
    .limit(200);

  const { data: feedbackRows } = await db()
    .from('feedback')
    .select('rating, created_at')
    .eq('survey_id', 'delivered-time-saved')
    .order('created_at', { ascending: false })
    .limit(200);

  const summary = computeAnalytics(runs || [], feedbackRows || [], days);

  return json({
    startup_name: carnet.startup_name || '',
    is_demo: Boolean(carnet.profile?.is_demo),
    linkedin_connected: Boolean(carnet.linkedin?.name),
    ...summary,
  });
}
