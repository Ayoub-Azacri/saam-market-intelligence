import { after, NextRequest } from 'next/server';
import { fail, json, loadRun } from '@/lib/access';
import { runDraft, saveState } from '@/lib/pipeline';
import { readSelection } from '@/lib/selection';

export const maxDuration = 60;

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const r = await loadRun(req, (await ctx.params).id);
  if (r.error) return r.error;
  const run = r.run;
  if (run.status !== 'awaiting_angle') return fail('Ce lancement n’attend pas de choix d’angle.', 409);
  const body = await req.json().catch(() => ({}));
  const check: any = readSelection({ ctx: run.state.ctx, shortlist: run.state.shortlist, articles: run.state.articles }, body);
  if (check.aborted) { await runDraft(run, body); return json({ aborted: true }); }
  if (!check.valid) return json({ errors: check.problems }, 400);
  await saveState(run.id, 'drafting', { ...run.state, stage: 'drafting' });
  after(async () => {
    try {
      const res: any = await runDraft(run, body);
      if (res.problems) await saveState(run.id, 'awaiting_angle', { ...run.state, stage: 'awaiting_angle', message: res.problems.join(' ') });
    } catch {
      await saveState(run.id, 'awaiting_angle', { ...run.state, stage: 'awaiting_angle', message: 'La rédaction a échoué. Réessayez dans un instant.' });
    }
  });
  return json({ ok: true }, 202);
}
