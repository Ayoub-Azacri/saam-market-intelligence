import { NextRequest, NextResponse } from 'next/server';
import { carnetKey, fail, json } from '@/lib/access';
import { encrypt } from '@/lib/crypto';
import { authUrl } from '@/lib/linkedin';
import { safeLinkedinReturnPath } from '@/lib/linkedin-pending';
import { welcomeIdentity } from '@/lib/welcome-auth';

/** Renvoie ou redirige vers l'autorisation LinkedIn (carnet actif, session inscrite ou pré-connexion depuis /inscription). */
export async function GET(req: NextRequest) {
  const who = carnetKey(req);
  const identity = who ? null : await welcomeIdentity().catch(() => null);
  const next = safeLinkedinReturnPath(req.nextUrl.searchParams.get('next'));
  const direct = req.nextUrl.searchParams.get('redirect') === '1';
  const allowPreSignup = next === '/inscription';

  if (!who && !identity && !allowPreSignup) {
    return fail('Connectez-vous ou ouvrez votre profil pour relier LinkedIn.', 401);
  }
  if (!process.env.LINKEDIN_CLIENT_ID) {
    if (direct) return NextResponse.redirect(new URL('/inscription?message=unavailable', process.env.APP_URL || req.url));
    return fail('LinkedIn n’est pas configuré.', 503);
  }

  const state = encrypt(JSON.stringify({
    k: who?.key || null,
    u: identity?.user?.id || null,
    pre: allowPreSignup && !who && !identity,
    next,
    exp: Date.now() + 10 * 60 * 1000,
  }));
  const target = authUrl(state);
  if (direct) return NextResponse.redirect(target);
  return json({ url: target });
}

export async function DELETE(req: NextRequest) {
  const who = carnetKey(req); if (!who) return fail('Code du carnet manquant ou incorrect.', 401);
  const { db } = await import('@/lib/db');
  await db().from('carnets').update({ linkedin: null }).eq('profile_key', who.key);
  return json({ ok: true });
}
