import { NextRequest } from 'next/server';
import { fail, json, loadRun } from '@/lib/access';
import { runApprove } from '@/lib/pipeline';

export const maxDuration = 30;

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const r = await loadRun(req, (await ctx.params).id);
  if (r.error) return r.error;
  if (r.run.status !== 'awaiting_approval') return fail('Ce lancement n’attend pas de validation.', 409);
  const body = await req.json().catch(() => ({} as any));
  const text = body.text;
  const c = body.checks || {};
  const legacyComplete = c.sources === true && c.facts === true && c.quotes === true && c.fit === true;
  const complete = c.verifiedAll === true || legacyComplete;
  if (!complete) return json({ errors: ['Cochez la case de validation après relecture avant de continuer.'] }, 422);
  const res = await runApprove(r.run, String(text ?? ''));
  return res.ok ? json({ ok: true }) : json({ errors: res.blocked }, 422);
}
