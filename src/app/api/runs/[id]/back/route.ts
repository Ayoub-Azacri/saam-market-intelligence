import { NextRequest } from 'next/server';
import { fail, json, loadRun } from '@/lib/access';
import { db } from '@/lib/db';

export const maxDuration = 15;

/** Retour en arrière depuis la relecture vers le choix d'angle sans perdre les actualités. */
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const r = await loadRun(req, (await ctx.params).id);
  if (r.error) return r.error;
  if (r.run.status !== 'awaiting_approval') return fail('Ce lancement ne peut pas revenir au choix d’angle.', 409);
  const nextState = { ...r.run.state, stage: 'awaiting_angle', draft: null };
  const { error } = await db().from('runs').update({ status: 'awaiting_angle', state: nextState, updated_at: new Date().toISOString() }).eq('id', r.run.id);
  if (error) return fail('Retour en arrière impossible.', 500);
  return json({ ok: true });
}
