import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { decrypt, encrypt } from '@/lib/crypto';
import { exchangeCode, memberId } from '@/lib/linkedin';

export async function GET(req: NextRequest) {
  const back = (q: string) => NextResponse.redirect(new URL('/carnet?linkedin=' + q, process.env.APP_URL || req.url));
  try {
    const code = req.nextUrl.searchParams.get('code'), state = req.nextUrl.searchParams.get('state');
    if (!code || !state) return back('refuse');
    const s = JSON.parse(decrypt(state));
    if (!s.k || s.exp < Date.now()) return back('expire');
    const tok = await exchangeCode(code);
    const me = await memberId(tok.access_token);
    await db().from('carnets').update({ linkedin: { sub: me.sub, name: me.name, token: encrypt(tok.access_token), expires_at: new Date(Date.now() + tok.expires_in * 1000).toISOString() } }).eq('profile_key', s.k);
    return back('ok');
  } catch { return back('erreur'); }
}
