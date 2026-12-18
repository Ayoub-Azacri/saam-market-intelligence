import { NextRequest } from 'next/server';
import { fail, json, limitIp } from '@/lib/access';

export const maxDuration = 30;
const MAX_AUDIO_BYTES = 10 * 1024 * 1024;

/** Transcrit une note vocale en français via Groq Whisper (whisper-large-v3-turbo). */
export async function POST(req: NextRequest) {
  const limited = await limitIp(req, 'transcribe', 30);
  if (limited) return limited;

  const key = process.env.GROQ_API_KEY || '';
  if (!key) return fail('La dictée vocale n’est pas configurée sur ce serveur.', 503);

  const form = await req.formData().catch(() => null);
  const file = form?.get('audio');
  if (!(file instanceof Blob) || file.size === 0) return fail('Aucun enregistrement audio reçu.', 400);
  if (file.size > MAX_AUDIO_BYTES) return fail('L’enregistrement est trop long (10 Mo maximum).', 413);

  const upstream = new FormData();
  const ext = file.type.includes('mp4') ? 'm4a' : file.type.includes('ogg') ? 'ogg' : 'webm';
  upstream.append('file', file, `dictation.${ext}`);
  upstream.append('model', 'whisper-large-v3-turbo');
  upstream.append('language', 'fr');
  upstream.append('response_format', 'json');

  const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + key },
    body: upstream,
    signal: AbortSignal.timeout(25000),
  }).catch(() => null);

  if (!res || !res.ok) return fail('La transcription vocale a échoué. Réessayez dans un instant.', 502);
  const data = (await res.json().catch(() => null)) as { text?: string } | null;
  const text = String(data?.text || '').trim();
  if (!text) return fail('Aucune parole détectée. Parlez un peu plus près du micro.', 422);
  return json({ text });
}
