import { NextRequest, NextResponse } from 'next/server';
import { carnetKey, checkInvite, fail, json } from '@/lib/access';
import { db, must } from '@/lib/db';
import { decodePendingLinkedin, LINKEDIN_PENDING_COOKIE } from '@/lib/linkedin-pending';
import { isRecurringFrequency } from '@/lib/settings';
import { buildProfile, validateProfileInput } from '@/lib/validate';
import { welcomeIdentity } from '@/lib/welcome-auth';

/** Crée ou met à jour le carnet (profil + réglages de veille). Le code du carnet n'est jamais stocké : seulement son hachage. */
export async function POST(req: NextRequest) {
  const bad = checkInvite(req); if (bad) return bad;
  const who = carnetKey(req); if (!who) return fail('Code du carnet manquant ou incorrect.', 401);
  const body = await req.json().catch(() => ({}));
  const v = validateProfileInput({ ...body, carnet: who.code });
  if (!v.valid) return json({ errors: v.errors }, 400);
  const { profile, query } = buildProfile(v.input);
  const watch = isRecurringFrequency(v.input.frequency) || Boolean(v.input.onceDate);
  const identity = await welcomeIdentity().catch(() => null);
  const row: Record<string, unknown> = {
    profile_key: profile.profile_key, startup_name: profile.startup_name, profile, query, watch_active: watch,
    schedule_days: profile.schedule.days, schedule_time: profile.schedule.time, last_activity: new Date().toISOString(),
  };
  if (identity?.user?.email) row.notify_email = identity.user.email;
  const pendingLinkedin = decodePendingLinkedin(req.cookies.get(LINKEDIN_PENDING_COOKIE)?.value);
  if (pendingLinkedin) row.linkedin = pendingLinkedin;
  must(await db().from('carnets').upsert(row, { onConflict: 'profile_key' }), 'enregistrement du carnet');
  const res = NextResponse.json({ ok: true, profile, linkedinConnected: Boolean(pendingLinkedin) });
  if (pendingLinkedin) res.cookies.delete(LINKEDIN_PENDING_COOKIE);
  return res;
}

export async function GET(req: NextRequest) {
  const who = carnetKey(req); if (!who) return fail('Code du carnet manquant ou incorrect.', 401);
  const { data: c } = await db().from('carnets').select('profile, query, watch_active, schedule_days, schedule_time, linkedin, notify_email, created_at').eq('profile_key', who.key).maybeSingle();
  if (!c) return fail('Carnet introuvable.', 404);
  const identity = await welcomeIdentity().catch(() => null);
  const isDemo = who.code === 'd3e0a1b2c3d4e5f60718293a4b5c6d7e';
  if (!isDemo && identity?.user?.email && c.notify_email && c.notify_email.toLowerCase() !== identity.user.email.toLowerCase()) {
    return fail('Carnet introuvable pour ce compte.', 404);
  }
  const { data: runs } = await db().from('runs').select('id, status, trigger, created_at, state').eq('profile_key', who.key).not('status', 'in', '(aborted,discarded)').order('created_at', { ascending: false }).limit(30);
  await db().from('carnets').update({ last_activity: new Date().toISOString() }).eq('profile_key', who.key);
  return json({
    profile: c.profile, watch_active: c.watch_active, schedule_days: c.schedule_days, schedule_time: c.schedule_time,
    linkedin: c.linkedin ? { connected: true, name: c.linkedin.name, expires_at: c.linkedin.expires_at } : { connected: false },
    runs: (runs || []).map((r: any) => ({
      id: r.id,
      status: r.status,
      trigger: r.trigger,
      created_at: r.created_at,
      title: r.state?.draft?.title || '',
      format: r.state?.draft?.format || '',
      message: r.state?.message || '',
    })),
  });
}

/** « Supprimer mon carnet » : efface le profil, les lancements, les fichiers et l'historique (suppression en cascade). */
export async function DELETE(req: NextRequest) {
  const who = carnetKey(req); if (!who) return fail('Code du carnet manquant ou incorrect.', 401);
  must(await db().from('carnets').delete().eq('profile_key', who.key), 'suppression');
  return json({ ok: true });
}
