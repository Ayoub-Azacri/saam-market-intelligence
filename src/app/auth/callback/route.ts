import { NextRequest, NextResponse } from 'next/server';
import { welcomeClient } from '@/lib/welcome-auth';

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  const client = code ? await welcomeClient() : null;
  if (client && code) {
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL('/bienvenue', request.url));
  }
  return NextResponse.redirect(new URL('/inscription?mode=connexion&message=callback', request.url));
}
