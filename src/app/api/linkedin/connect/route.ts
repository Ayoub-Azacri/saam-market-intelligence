import { NextRequest } from 'next/server';
import { carnetKey, fail, json } from '@/lib/access';
import { encrypt } from '@/lib/crypto';
import { authUrl } from '@/lib/linkedin';

/** Renvoie l'adresse d'autorisation LinkedIn. Le paramètre `state` est chiffré et expire au bout de 10 minutes. */
export async function GET(req: NextRequest) {
  const who = carnetKey(req); if (!who) return fail('Code du carnet manquant ou incorrect.', 401);
  if (!process.env.LINKEDIN_CLIENT_ID) return fail('LinkedIn n’est pas configuré.', 503);
  const state = encrypt(JSON.stringify({ k: who.key, exp: Date.now() + 10 * 60 * 1000 }));
  return json({ url: authUrl(state) });
}
export async function DELETE(req: NextRequest) {
  const who = carnetKey(req); if (!who) return fail('Code du carnet manquant ou incorrect.', 401);
  const { db } = await import('@/lib/db');
  await db().from('carnets').update({ linkedin: null }).eq('profile_key', who.key);
  return json({ ok: true });
}
