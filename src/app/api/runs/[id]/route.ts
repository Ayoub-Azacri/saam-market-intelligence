import { NextRequest } from 'next/server';
import { json, loadRun } from '@/lib/access';
import { publicView } from '@/lib/pipeline';

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const r = await loadRun(req, (await ctx.params).id);
  if (r.error) return r.error;
  return json(publicView(r.run));
}
