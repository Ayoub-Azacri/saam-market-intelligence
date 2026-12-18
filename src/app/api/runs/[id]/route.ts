import { NextRequest } from 'next/server';
import { fail, json, loadRun } from '@/lib/access';
import { safeEqual } from '@/lib/crypto';
import { db } from '@/lib/db';
import { markRunOpened } from '@/lib/notifications';
import { publicView } from '@/lib/pipeline';

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const id = (await ctx.params).id;
  const token = (req.nextUrl.searchParams.get('t') || '').trim();

  if (token && /^[0-9a-f-]{36}$/.test(id)) {
    const { data: run } = await db().from('runs').select('*').eq('id', id).maybeSingle();
    if (!run || !run.review_token || !safeEqual(run.review_token, token)) {
      return fail('Ce lien de révision n’est pas valable ou a expiré.', 401);
    }
    await markRunOpened(run.id).catch(() => {});
    return json(publicView(run));
  }

  const r = await loadRun(req, id);
  if (r.error) return r.error;
  await markRunOpened(r.run.id).catch(() => {});
  return json(publicView(r.run));
}

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const id = (await ctx.params).id;
  const r = await loadRun(req, id);
  if (r.error) return r.error;
  await db().from('runs').delete().eq('id', r.run.id);
  return json({ ok: true });
}
