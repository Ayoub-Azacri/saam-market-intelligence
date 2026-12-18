import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { decrypt, encrypt } from '@/lib/crypto';
import { exchangeCode, memberId } from '@/lib/linkedin';
import { encodePendingLinkedin, LINKEDIN_PENDING_COOKIE, safeLinkedinReturnPath } from '@/lib/linkedin-pending';

export async function GET(req: NextRequest) {
  let returnPath = '/carnet';
  const back = (q: string) => NextResponse.redirect(new URL(`${returnPath}?linkedin=${q}`, process.env.APP_URL || req.url));
  try {
    const code = req.nextUrl.searchParams.get('code'), state = req.nextUrl.searchParams.get('state');
    if (!code || !state) return back('refuse');
    const s = JSON.parse(decrypt(state)) as { k?: string | null; u?: string | null; pre?: boolean; next?: string; exp?: number };
    returnPath = safeLinkedinReturnPath(s.next);
    if ((!s.k && !s.u && !s.pre) || !s.exp || s.exp < Date.now()) return back('expire');

    const tok = await exchangeCode(code);
    const me = await memberId(tok.access_token);
    const record = {
      sub: me.sub,
      name: me.name,
      token: encrypt(tok.access_token),
      expires_at: new Date(Date.now() + tok.expires_in * 1000).toISOString(),
    };

    if (s.k) {
      await db().from('carnets').update({ linkedin: record }).eq('profile_key', s.k);
      return back('ok');
    }

    const res = back('ok');
    res.cookies.set(LINKEDIN_PENDING_COOKIE, encodePendingLinkedin(record), {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch {
    return back('erreur');
  }
}
