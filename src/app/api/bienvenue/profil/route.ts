import { welcomeIdentity } from '@/lib/welcome-auth';
import { parseWelcomeBody, welcomeResponse } from '@/lib/welcome-http';
import { profileSchema } from '@/lib/welcome-profile';

export async function PUT(request: Request) {
  const identity = await welcomeIdentity();
  if (!identity) return welcomeResponse({ message: 'Connectez-vous pour continuer.' }, 401);
  const { client, user } = identity;
  const input = profileSchema.safeParse(await parseWelcomeBody(request));
  if (!input.success) return welcomeResponse({ message: 'Vérifiez vos réponses et la taille de vos fichiers.' }, 400);
  const { error } = await client.from('welcome_profiles').upsert({ user_id: user.id, profile: input.data, updated_at: new Date().toISOString() });
  if (error) return welcomeResponse({ message: 'Votre profil n’a pas pu être enregistré.' }, 503);
  return welcomeResponse({ saved: true });
}

export async function GET() {
  const identity = await welcomeIdentity();
  if (!identity) return welcomeResponse({ message: 'Connectez-vous pour continuer.' }, 401);
  const { data, error } = await identity.client.from('welcome_profiles').select('profile').eq('user_id', identity.user.id).maybeSingle();
  if (error) return welcomeResponse({ message: 'Le téléchargement est temporairement indisponible.' }, 503);
  if (!data) return welcomeResponse({ message: 'Aucun profil n’a été enregistré.' }, 404);
  return Response.json(data.profile, { headers: { 'Cache-Control': 'private, no-store', 'Content-Disposition': 'attachment; filename="profil-editorial.json"' } });
}

export async function DELETE(request: Request) {
  if (request.headers.get('sec-fetch-site') !== 'same-origin') return welcomeResponse({ message: 'Action non autorisée.' }, 403);
  const identity = await welcomeIdentity();
  if (!identity) return welcomeResponse({ message: 'Connectez-vous pour continuer.' }, 401);
  const { error } = await identity.client.from('welcome_profiles').delete().eq('user_id', identity.user.id);
  if (error) return welcomeResponse({ message: 'La suppression est temporairement indisponible.' }, 503);
  return welcomeResponse({ deleted: true });
}
