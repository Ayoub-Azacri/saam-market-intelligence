import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { welcomeClient, welcomeIdentity } from '@/lib/welcome-auth';

export const metadata: Metadata = { title: 'Votre compte' };

const messages: Record<string, string> = {
  email: 'Consultez votre boîte mail, puis ouvrez le lien de confirmation pour commencer. Si vous avez déjà un compte, connectez-vous.',
  invalid: 'Vérifiez le format de votre adresse et choisissez un mot de passe d’au moins huit caractères.',
  credentials: 'L’adresse ou le mot de passe ne correspond pas.',
  confirm: 'Confirmez votre adresse depuis le message que vous avez reçu avant de vous connecter.',
  wait: 'Il y a eu trop de tentatives. Réessayez un peu plus tard.',
  unavailable: 'La connexion est temporairement indisponible. Réessayez plus tard ou découvrez la démo.',
  callback: 'Ce lien n’est plus valable. Connectez-vous, ou recommencez l’inscription si votre adresse n’est pas confirmée.',
};

async function authenticate(data: FormData) {
  'use server';
  const login = data.get('mode') === 'connexion';
  const suffix = login ? 'mode=connexion&' : '';
  const fail = (reason: string): never => redirect(`/inscription?${suffix}message=${reason}`);
  const email = String(data.get('email') || '').trim();
  const password = String(data.get('password') || '');
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || password.length > 128) return fail('invalid');
  const client = await welcomeClient();
  if (!client) return fail('unavailable');
  const productionUrl = process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined);
  const redirectUrl = (process.env.VERCEL_ENV !== 'production' ? process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL : undefined) || (productionUrl ? new URL('/auth/callback', productionUrl).href : undefined);
  if (!login && !redirectUrl) return fail('unavailable');
  const result = login ? await client.auth.signInWithPassword({ email, password }) : await client.auth.signUp({ email, password, options: { emailRedirectTo: redirectUrl } });
  if (result.error) {
    if (result.error.status === 429) return fail('wait');
    if (result.error.code === 'email_not_confirmed') return fail('confirm');
    if (result.error.code === 'weak_password' || result.error.code === 'email_address_invalid') return fail('invalid');
    if (login && result.error.code === 'invalid_credentials') return fail('credentials');
    if (!login && ['user_already_exists', 'email_exists'].includes(result.error.code || '')) return fail('email');
    return fail('unavailable');
  }
  redirect(result.data.session ? '/bienvenue' : '/inscription?message=email');
}

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ mode?: string; message?: string }> }) {
  const params = await searchParams;
  if (await welcomeIdentity()) redirect('/bienvenue');
  const login = params.mode === 'connexion';
  const message = params.message && Object.hasOwn(messages, params.message) ? messages[params.message] : '';
  return <div className="welcome-shell"><div className="welcome-wrap"><div className="welcome-top"><span>VOTRE PROFIL ÉDITORIAL</span><Link href="/bienvenue/demo">Essayer sans compte</Link></div><div className="welcome-grid welcome-account"><section className="welcome-main" aria-labelledby="account-title"><h1 id="account-title">{login ? 'Bon retour.' : 'Des textes qui vous ressemblent.'}</h1><p className="welcome-help">{login ? 'Connectez-vous pour retrouver votre profil.' : 'Créez votre compte, puis décrivez votre entreprise et la façon dont vous voulez prendre la parole.'}</p>{message && <p className="welcome-message" role={params.message === 'email' ? 'status' : 'alert'}>{message}</p>}<form action={authenticate}>
    <input type="hidden" name="mode" value={login ? 'connexion' : 'inscription'} />
    <label htmlFor="account-email">Adresse e-mail</label><input id="account-email" name="email" type="email" autoComplete="email" maxLength={254} required />
    <label htmlFor="account-password">Mot de passe</label><input id="account-password" name="password" type="password" autoComplete={login ? 'current-password' : 'new-password'} minLength={8} maxLength={128} required />
    {!login && <p className="help">Au moins huit caractères. <Link href="/confidentialite#profil-editorial">Comment vos réponses sont utilisées</Link></p>}
    <div className="actions"><button className="btn">{login ? 'Me connecter' : 'Créer mon compte'}</button><Link href={login ? '/inscription' : '/inscription?mode=connexion'}>{login ? 'Créer un compte' : 'J’ai déjà un compte'}</Link></div>
  </form></section><aside className="welcome-aside" aria-label="Ce que vous allez préparer"><div className="welcome-aside-title"><span className="welcome-dot" aria-hidden="true" /> VOTRE POINT DE DÉPART</div><div className="welcome-post"><h2>Une question à la fois.</h2><p>Votre activité, vos lecteurs et les mots que vous employez. Vous verrez un exemple à chaque étape.</p></div><p className="small muted">Vous gardez la main sur ce qui est écrit et publié.</p></aside></div></div></div>;
}
