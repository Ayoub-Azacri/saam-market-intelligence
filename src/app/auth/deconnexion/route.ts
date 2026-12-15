import { NextRequest, NextResponse } from 'next/server';
import { welcomeClient } from '@/lib/welcome-auth';

export async function POST(request: NextRequest) {
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite !== 'same-origin') return new Response(null, { status: 403 });
  const client = await welcomeClient();
  await client?.auth.signOut({ scope: 'local' });
  return NextResponse.redirect(new URL('/inscription', request.url), 303);
}
