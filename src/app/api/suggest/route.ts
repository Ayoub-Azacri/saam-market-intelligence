import { NextRequest } from 'next/server';
import { checkInvite, fail, json, limitIp } from '@/lib/access';
import { suggestProfile } from '@/lib/pipeline';

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const bad = checkInvite(req); if (bad) return bad;
  const lim = await limitIp(req, 'suggest', 20); if (lim) return lim;
  const body = await req.json().catch(() => ({}));
  try { return json(await suggestProfile(body)); } catch { return fail('Les suggestions sont indisponibles. Vous pouvez remplir le profil à la main.', 503); }
}
