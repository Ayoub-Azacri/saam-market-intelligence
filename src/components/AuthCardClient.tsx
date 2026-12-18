'use client';

import Link from 'next/link';
import { PasswordInput } from '@/components/PasswordInput';
import { useLocale } from '@/components/LocaleProvider';

export function AuthCardClient({
  login,
  reset,
  message,
  messageKind,
  linkedinOk,
  linkedinName,
  linkedinErr,
  signInWithGoogle,
  authenticate,
}: {
  login: boolean;
  reset: boolean;
  message: string;
  messageKind: 'status' | 'alert';
  linkedinOk: boolean;
  linkedinName: string;
  linkedinErr: boolean;
  signInWithGoogle: () => Promise<void>;
  authenticate: (data: FormData) => Promise<void>;
}) {
  const { t } = useLocale();

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-brand">
          <img src="/brand/icon.png" alt="" width={36} height={36} aria-hidden="true" />
        </div>
        <h1 id="account-title" className="auth-title" data-no-translate="1">
          {reset ? t.authResetTitle : login ? t.authLoginTitle : t.authSignupTitle}
        </h1>
        <p className="auth-subtitle" data-no-translate="1">
          {reset ? t.authResetSub : login ? t.authLoginSub : t.authSignupSub}
        </p>

        {message && (
          <p className="welcome-message" role={messageKind}>
            {message}
          </p>
        )}
        {linkedinOk && (
          <p className="welcome-message" role="status" style={{ background: '#f0fdf4', borderColor: '#bbf7d0', color: '#166534' }}>
            Compte LinkedIn connecté{linkedinName ? ` (${linkedinName})` : ''}. Finalisez votre compte ci-dessous pour publier en un clic.
          </p>
        )}
        {linkedinErr && (
          <p className="welcome-message" role="alert">
            La connexion LinkedIn n’a pas abouti. Vous pouvez réessayer ou continuer par e-mail.
          </p>
        )}

        {!reset && (
          <>
            <form action={signInWithGoogle}>
              <button type="submit" className="auth-oauth-btn" data-no-translate="1">
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                  <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z" />
                  <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z" />
                  <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                </svg>
                <span>{t.authGoogle}</span>
              </button>
            </form>
            <a
              href="/api/linkedin/connect?next=/inscription&redirect=1"
              className="auth-oauth-btn"
              data-no-translate="1"
              style={{ marginTop: 10, textDecoration: 'none', borderColor: linkedinOk ? '#bbf7d0' : undefined, background: linkedinOk ? '#f0fdf4' : undefined }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <rect width="24" height="24" rx="4" fill="#0A66C2" />
                <path fill="#ffffff" d="M7.5 18.5H5V10h2.5v8.5zM6.25 8.95A1.45 1.45 0 1 1 6.25 6.05a1.45 1.45 0 0 1 0 2.9zM19 18.5h-2.5v-4.25c0-1.01-.02-2.31-1.41-2.31-1.41 0-1.63 1.1-1.63 2.24v4.32H11V10h2.4v1.16h.03c.33-.63 1.15-1.3 2.37-1.3 2.54 0 3.2 1.67 3.2 3.84v4.8z" />
              </svg>
              <span>{linkedinOk ? `LinkedIn ✓${linkedinName ? ` (${linkedinName})` : ''}` : t.authLinkedin}</span>
            </a>
            <div className="auth-divider" aria-hidden="true" data-no-translate="1"><span>{t.authOrEmail}</span></div>
          </>
        )}

        <form action={authenticate} className="auth-form">
          <input type="hidden" name="mode" value={reset ? 'reset' : login ? 'connexion' : 'inscription'} />
          <label htmlFor="account-email" data-no-translate="1">{t.authEmail} <span className="required-star" aria-hidden="true">*</span></label>
          <input id="account-email" name="email" type="email" autoComplete="email" placeholder="nom@exemple.com" maxLength={254} required />
          {!reset && (
            <>
              <div className="auth-label-row" data-no-translate="1">
                <label htmlFor="account-password">{t.authPassword} <span className="required-star" aria-hidden="true">*</span></label>
                {login && <Link href="/inscription?mode=reset" className="auth-forgot">{t.authForgot}</Link>}
              </div>
              <PasswordInput id="account-password" name="password" autoComplete={login ? 'current-password' : 'new-password'} />
            </>
          )}
          {!login && !reset && (
            <>
              <p className="help" data-no-translate="1">{t.authMin8}</p>
              <label className="check auth-linkedin-opt" data-no-translate="1">
                <input type="checkbox" name="connect_linkedin" defaultChecked />
                <span>
                  <strong>{t.authLiOptTitle}</strong>
                  <span className="auth-linkedin-sub">{t.authLiOptSub}</span>
                </span>
              </label>
              <label className="check auth-cgu">
                <input type="checkbox" name="accept_cgu" required />
                <span>J’accepte les <Link href="/confidentialite">CGU et la politique RGPD</Link> <span className="required-star" aria-hidden="true">*</span></span>
              </label>
            </>
          )}
          <button className="btn auth-submit" data-no-translate="1">
            {reset ? t.authSubmitReset : login ? t.authSubmitLogin : t.authSubmitSignup}
          </button>
        </form>

        <p className="auth-switch" data-no-translate="1">
          {login || reset ? (
            <>{t.authNoAccount} <Link href="/inscription">{t.authCreateLink}</Link></>
          ) : (
            <>{t.authHasAccount} <Link href="/inscription?mode=connexion">{t.authSubmitLogin}</Link></>
          )}
        </p>
        <p className="auth-demo-link" data-no-translate="1">
          <Link href="/bienvenue/demo">{t.authDemoLink}</Link>
        </p>
      </div>
    </div>
  );
}
