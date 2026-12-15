import { NextRequest, NextResponse } from 'next/server';
import { fail, loadRun } from '@/lib/access';
import { db } from '@/lib/db';

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const r = await loadRun(req, (await ctx.params).id);
  if (r.error) return r.error;
  const kind = req.nextUrl.searchParams.get('kind') || '';
  if (!['image', 'carousel_pdf', 'document_pdf'].includes(kind)) return fail('Fichier inconnu.', 404);
  const { data } = await db().from('assets').select('data_b64, mime, filename').eq('run_id', r.run.id).eq('kind', kind).maybeSingle();
  if (!data) return fail('Fichier introuvable.', 404);
  return new NextResponse(Buffer.from(data.data_b64, 'base64'), { headers: { 'content-type': data.mime, 'content-disposition': `attachment; filename="${data.filename}"`, 'cache-control': 'no-store' } });
}
