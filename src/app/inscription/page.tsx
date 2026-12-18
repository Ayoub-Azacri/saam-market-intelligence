import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PasswordInput } from '@/components/PasswordInput';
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
  redirect(result.data.session ? '/bienvenue' : '/inscription?message=email');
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

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ mode?: string; message?: string }> }) {
  const params = await searchParams;
  if (await welcomeIdentity()) redirect('/bienvenue');
  const login = params.mode === 'connexion';
  const reset = params.mode === 'reset';
  const message = params.message && Object.hasOwn(messages, params.message) ? messages[params.message] : '';
  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-brand">
          <img src="/brand/icon.png" alt="" width={36} height={36} aria-hidden="true" />
        </div>
        <h1 id="account-title" className="auth-title">
          {reset ? 'Mot de passe oublié' : login ? 'Connexion à Newsjacking' : 'Créer votre compte'}
        </h1>
        <p className="auth-subtitle">
          {reset
            ? 'Recevez un lien pour définir un nouveau mot de passe.'
            : login
              ? 'Accédez à votre veille marché et à vos contenus sourcés.'
              : 'Configurez votre voix éditoriale et lancez votre première veille.'}
        </p>

        {message && (
          <p className="welcome-message" role={params.message === 'email' || params.message === 'reset' ? 'status' : 'alert'}>
            {message}
          </p>
        )}

        {!reset && (
          <>
            <form action={signInWithGoogle}>
              <button type="submit" className="auth-oauth-btn">
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                  <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z" />
                  <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z" />
                  <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                </svg>
                <span>Continuer avec Google</span>
              </button>
            </form>
            <div className="auth-divider" aria-hidden="true"><span>ou par e-mail</span></div>
          </>
        )}

        <form action={authenticate} className="auth-form">
          <input type="hidden" name="mode" value={reset ? 'reset' : login ? 'connexion' : 'inscription'} />
          <label htmlFor="account-email">Adresse e-mail <span className="required-star" aria-hidden="true">*</span></label>
          <input id="account-email" name="email" type="email" autoComplete="email" placeholder="nom@exemple.com" maxLength={254} required />
          {!reset && (
            <>
              <div className="auth-label-row">
                <label htmlFor="account-password">Mot de passe <span className="required-star" aria-hidden="true">*</span></label>
                {login && <Link href="/inscription?mode=reset" className="auth-forgot">Oublié ?</Link>}
              </div>
              <PasswordInput id="account-password" name="password" autoComplete={login ? 'current-password' : 'new-password'} />
            </>
          )}
          {!login && !reset && (
            <>
              <p className="help">Au moins huit caractères.</p>
              <label className="check auth-cgu">
                <input type="checkbox" name="accept_cgu" required />
                <span>J’accepte les <Link href="/confidentialite">CGU et la politique RGPD</Link> <span className="required-star" aria-hidden="true">*</span></span>
              </label>
            </>
          )}
          <button className="btn auth-submit">{reset ? 'Envoyer le lien' : login ? 'Se connecter' : 'Créer mon compte'}</button>
        </form>

        <p className="auth-switch">
          {login || reset ? (
            <>Pas encore de compte ? <Link href="/inscription">Créer un compte</Link></>
          ) : (
            <>Déjà un compte ? <Link href="/inscription?mode=connexion">Se connecter</Link></>
          )}
        </p>
        <p className="auth-demo-link">
          <Link href="/bienvenue/demo">Tester la démo sans compte</Link>
        </p>
      </div>
    </div>
  );
}
