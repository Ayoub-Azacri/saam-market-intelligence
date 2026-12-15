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
  // Relecture obligatoire : les 4 points ont été cochés et chaque affirmation sourcée a été vérifiée.
  const c = body.checks || {};
  const claims = Array.isArray(r.run.state?.draft?.sources) ? r.run.state.draft.sources.length : 0;
  const complete = c.sources === true && c.facts === true && c.quotes === true && c.fit === true && Number(c.claims) >= claims;
  if (!complete) return json({ errors: ['Cochez chaque point de la relecture et vérifiez chaque affirmation dans sa source avant de valider.'] }, 422);
  const res = await runApprove(r.run, String(text ?? ''));
  return res.ok ? json({ ok: true }) : json({ errors: res.blocked }, 422);
}
