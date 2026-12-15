import { NextRequest } from 'next/server';
import { fail, json, loadRun } from '@/lib/access';
import { db } from '@/lib/db';
import { publishRun } from '@/lib/pipeline';

export const maxDuration = 60;

/** Publication LinkedIn : déclenchée uniquement par un clic humain après validation du texte. */
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const r = await loadRun(req, (await ctx.params).id);
  if (r.error) return r.error;
  const { data: carnet } = await db().from('carnets').select('linkedin').eq('profile_key', r.who!.key).maybeSingle();
  try { return json(await publishRun(r.run, carnet || {})); } catch (e: any) { return fail(e?.message || 'Publication impossible.', 422); }
}
