import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { AuthCardClient } from '@/components/AuthCardClient';
import { decodePendingLinkedin, LINKEDIN_PENDING_COOKIE } from '@/lib/linkedin-pending';
import { welcomeClient, welcomeIdentity } from '@/lib/welcome-auth';

export const metadata: Metadata = { title: 'Connexion' };

const messages: Record<string, string> = {
  email: 'Consultez votre boîte mail, puis ouvrez le lien de confirmation pour commencer. Si vous avez déjà un compte, connectez-vous.',
  reset: 'Si un compte existe pour cette adresse, un lien de réinitialisation du mot de passe vient d’être envoyé.',
  invalid: 'Vérifiez le format de votre adresse et choisissez un mot de passe d’au moins huit caractères.',
  cgu: 'Vous devez accepter les Conditions Générales d’Utilisation et la politique de confidentialité pour créer un compte.',
  credentials: 'L’adresse ou le mot de passe ne correspond pas.',
  confirm: 'Confirmez votre adresse depuis le message que vous avez reçu avant de vous connecter.',
  wait: 'Il y a eu trop de tentatives. Réessayez un peu plus tard.',
  unavailable: 'La connexion est temporairement indisponible. Réessayez plus tard ou découvrez la démo.',
  callback: 'Ce lien n’est plus valable. Connectez-vous, ou recommencez l’inscription si votre adresse n’est pas confirmée.',
};

function resolveRedirectUrl() {
  const productionUrl = process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined);
  return (process.env.VERCEL_ENV !== 'production' ? process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL : undefined) || (productionUrl ? new URL('/auth/callback', productionUrl).href : undefined);
}

async function authenticate(data: FormData) {
  'use server';
  const mode = String(data.get('mode') || 'inscription');
  const login = mode === 'connexion';
  const reset = mode === 'reset';
  const suffix = login ? 'mode=connexion&' : reset ? 'mode=reset&' : '';
  const fail = (reason: string): never => redirect(`/inscription?${suffix}message=${reason}`);
  const email = String(data.get('email') || '').trim();
  const client = await welcomeClient();
  if (!client) return fail('unavailable');
  const redirectUrl = resolveRedirectUrl();

  if (reset) {
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('invalid');
    const { error } = await client.auth.resetPasswordForEmail(email, redirectUrl ? { redirectTo: redirectUrl } : undefined);
    if (error?.status === 429) return fail('wait');
    return redirect('/inscription?mode=connexion&message=reset');
  }

  const password = String(data.get('password') || '');
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || password.length > 128) return fail('invalid');
  if (!login && data.get('accept_cgu') !== 'on') return fail('cgu');
  if (!login && !redirectUrl) return fail('unavailable');

  const result = login
    ? await client.auth.signInWithPassword({ email, password })
    : await client.auth.signUp({ email, password, options: { emailRedirectTo: redirectUrl } });

  if (result.error) {
    if (result.error.status === 429) return fail('wait');
    if (result.error.code === 'email_not_confirmed') return fail('confirm');
    if (result.error.code === 'weak_password' || result.error.code === 'email_address_invalid') return fail('invalid');
    if (login && result.error.code === 'invalid_credentials') return fail('credentials');
    if (!login && ['user_already_exists', 'email_exists'].includes(result.error.code || '')) return fail('email');
    return fail('unavailable');
  }
  const wantLinkedin = !login && data.get('connect_linkedin') === 'on';
  redirect(result.data.session ? (wantLinkedin ? '/bienvenue?connect_linkedin=1' : '/bienvenue') : '/inscription?message=email');
}

async function signInWithGoogle() {
  'use server';
  const client = await welcomeClient();
  const redirectUrl = resolveRedirectUrl();
  if (!client || !redirectUrl) redirect('/inscription?mode=connexion&message=unavailable');
  const { data, error } = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirectUrl } });
  if (error || !data?.url) redirect('/inscription?mode=connexion&message=unavailable');
  redirect(data.url);
}

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ mode?: string; message?: string; linkedin?: string }> }) {
  const params = await searchParams;
  if (await welcomeIdentity()) redirect('/bienvenue');
  const login = params.mode === 'connexion';
  const reset = params.mode === 'reset';
  const message = params.message && Object.hasOwn(messages, params.message) ? messages[params.message] : '';
  const cookieStore = await cookies();
  const pendingLinkedin = decodePendingLinkedin(cookieStore.get(LINKEDIN_PENDING_COOKIE)?.value);
  return (
    <AuthCardClient
      login={login}
      reset={reset}
      message={message}
      messageKind={params.message === 'email' || params.message === 'reset' ? 'status' : 'alert'}
      linkedinOk={Boolean(pendingLinkedin) || params.linkedin === 'ok'}
      linkedinName={pendingLinkedin?.name || ''}
      linkedinErr={Boolean(params.linkedin && params.linkedin !== 'ok')}
      signInWithGoogle={signInWithGoogle}
      authenticate={authenticate}
    />
  );
}
