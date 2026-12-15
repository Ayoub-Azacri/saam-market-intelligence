import { NextRequest } from 'next/server';
import { json, loadRun } from '@/lib/access';
import { discardRun } from '@/lib/pipeline';

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const r = await loadRun(req, (await ctx.params).id);
  if (r.error) return r.error;
  await discardRun(r.run);
  return json({ ok: true });
}
