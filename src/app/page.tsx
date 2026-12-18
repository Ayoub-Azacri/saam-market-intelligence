import Link from 'next/link';
import { HeroShowcase } from '@/components/HeroShowcase';
import { welcomeIdentity } from '@/lib/welcome-auth';

export const dynamic = 'force-dynamic';

const CONTROLLED = [
  'Les articles sont triés : pages vendeur, offres d’emploi, pages sans date et doublons sont écartés avant l’IA.',
  'Les liens sont limités aux sources de l’angle choisi.',
  'Les citations qui ne figurent pas dans la source sont retirées du texte.',
  'Les promesses de conformité, de sanction évitée ou d’avantage fiscal sont retirées.',
  'Rien n’est publié sans votre validation.',
];

const CHECK_POINTS = [
  { key: 'numbers', title: 'Chiffres', desc: 'La source confirme-t-elle les chiffres ?' },
  { key: 'date', title: 'Date', desc: 'Est-ce bien la date de l’événement ?' },
  { key: 'quote', title: 'Attribution', desc: 'Qui a vraiment dit cela ?' },
  { key: 'product', title: 'Produit', desc: 'Votre produit tient-il cette promesse ?' },
] as const;

function TrustIcon({ kind }: { kind: (typeof CHECK_POINTS)[number]['key'] }) {
  if (kind === 'numbers') return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="19" y1="5" x2="5" y2="19" />
      <circle cx="6.5" cy="6.5" r="2.5" />
      <circle cx="17.5" cy="17.5" r="2.5" />
    </svg>
  );
  if (kind === 'date') return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="18" rx="3" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
      <circle cx="12" cy="15.5" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
  if (kind === 'quote') return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 11H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v6a4 4 0 0 1-4 4" />
      <path d="M20 11h-4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v6a4 4 0 0 1-4 4" />
    </svg>
  );
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

export default async function Home() {
  const identity = await welcomeIdentity().catch(() => null);
  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <div className="inner center">
          <h1 id="hero-title" className="hero-title">Des contenus sourcés sur l’actualité de vos clients.</h1>
          <p className="lead">L’agent analyse votre marché, sélectionne des actualités vérifiées et rédige des brouillons prêts à publier. Vous relisez, vous validez.</p>
          <div className="actions">
            {identity ? (
              <>
                <Link className="btn" href="/generer">Ouvrir mon espace</Link>
                <Link className="btn ghost" href="/carnet">Mon profil</Link>
              </>
            ) : (
              <>
                <Link className="btn" href="/inscription">Créer mon profil</Link>
                <Link className="btn ghost" href="/bienvenue/demo">Démo</Link>
              </>
            )}
          </div>
        </div>
        <HeroShowcase />
      </section>

      <section className="band parchment" aria-labelledby="how-title">
        <div className="inner">
          <h2 id="how-title" className="center">De l’actualité à votre brouillon</h2>
          <div className="steps-showcase">
            <article className="card step-card">
              <h3>Newsjacking cherche</h3>
              <p className="muted small">Il lit votre site, puis trouve des actualités des 30 derniers jours qui concernent vos clients.</p>
              <svg className="step-illo" viewBox="0 0 240 108" fill="none" aria-hidden="true">
                <rect x="8" y="10" width="224" height="40" rx="10" fill="#ffffff" stroke="#e2e2e8" />
                <rect x="18" y="20" width="28" height="20" rx="5" fill="#ede9fe" />
                <rect x="54" y="22" width="120" height="6" rx="3" fill="#d4d4dc" />
                <rect x="54" y="33" width="84" height="5" rx="2.5" fill="#e5e5ec" />
                <rect x="8" y="58" width="224" height="40" rx="10" fill="#ffffff" stroke="#e2e2e8" />
                <rect x="18" y="68" width="28" height="20" rx="5" fill="#ede9fe" />
                <rect x="54" y="70" width="138" height="6" rx="3" fill="#d4d4dc" />
                <rect x="54" y="81" width="96" height="5" rx="2.5" fill="#e5e5ec" />
              </svg>
              <p className="step-meta">30 derniers jours</p>
            </article>

            <article className="card step-card">
              <h3>Vous choisissez l’angle</h3>
              <p className="muted small">Il propose un à trois angles, chacun lié à un article précis. Vous ouvrez la source avant de choisir.</p>
              <svg className="step-illo" viewBox="0 0 240 108" fill="none" aria-hidden="true">
                <rect x="8" y="8" width="224" height="28" rx="8" fill="#f5f1ff" stroke="#6b3fd4" strokeWidth="1.5" />
                <circle cx="24" cy="22" r="5" fill="#6b3fd4" />
                <rect x="38" y="19" width="146" height="6" rx="3" fill="#6b3fd4" opacity="0.45" />
                <rect x="8" y="42" width="224" height="26" rx="8" fill="#ffffff" stroke="#e2e2e8" />
                <circle cx="24" cy="55" r="5" stroke="#b4b4c0" strokeWidth="1.5" />
                <rect x="38" y="52" width="126" height="6" rx="3" fill="#d4d4dc" />
                <rect x="8" y="74" width="224" height="26" rx="8" fill="#ffffff" stroke="#e2e2e8" />
                <circle cx="24" cy="87" r="5" stroke="#b4b4c0" strokeWidth="1.5" />
                <rect x="38" y="84" width="108" height="6" rx="3" fill="#d4d4dc" />
              </svg>
              <p className="step-meta">Ouvrir la source</p>
            </article>

            <article className="card step-card">
              <h3>Vous relisez et validez</h3>
              <p className="muted small">Vous vérifiez chaque affirmation dans sa source. Sans votre validation, rien ne sort.</p>
              <svg className="step-illo" viewBox="0 0 240 108" fill="none" aria-hidden="true">
                <rect x="14" y="14" width="204" height="82" rx="12" fill="#ffffff" stroke="#e2e2e8" />
                <rect x="30" y="30" width="124" height="7" rx="3.5" fill="#c4b5fd" />
                <rect x="30" y="45" width="164" height="5" rx="2.5" fill="#d4d4dc" />
                <rect x="30" y="57" width="152" height="5" rx="2.5" fill="#e5e5ec" />
                <rect x="30" y="69" width="112" height="5" rx="2.5" fill="#e5e5ec" />
                <circle cx="206" cy="24" r="14" fill="#6b3fd4" />
                <path d="M200 24l4 4 8-8" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <p className="step-meta">En attente de validation</p>
            </article>
          </div>
          <p className="center small muted" style={{ marginTop: 22 }}>Rien n’est publié sans votre validation.</p>
        </div>
      </section>

      <section className="band" id="demo" aria-labelledby="demo-title">
        <div className="inner center">
          <h2 id="demo-title">Le parcours en une minute.</h2>
          <p className="lead" style={{ marginTop: 10 }}>De votre profil éditorial à la remise du contenu validé.</p>
          <div className="demo-frame">
            <video controls muted playsInline preload="metadata" poster="/demo/poster.jpg" aria-describedby="demo-steps" width={1280} height={720}>
              <source src="/demo/demo.mp4" type="video/mp4" />
              <source src="/demo/demo.webm" type="video/webm" />
              Votre navigateur ne lit pas cette vidéo. Les étapes sont décrites juste en dessous.
            </video>
          </div>
          <ol className="demo-steps" id="demo-steps">
            <li>Vous présentez votre entreprise et votre ton en quelques questions.</li>
            <li>L’agent repère les actualités récentes pertinentes pour vos clients.</li>
            <li>Vous choisissez un angle en ouvrant sa source exacte.</li>
            <li>Vous relisez le brouillon, cochez la validation et publiez sur votre clic.</li>
          </ol>
        </div>
      </section>

      <section className="band parchment" aria-labelledby="limits-title">
        <div className="inner">
          <div className="trust-head">
            <h2 id="limits-title">L’IA prépare le brouillon. <span className="trust-accent">Vous décidez.</span></h2>
            <p className="muted" style={{ marginTop: 8 }}>L’IA peut se tromper. Avant de publier, vérifiez ces quatre points.</p>
          </div>
          <div className="trust-grid">
            {CHECK_POINTS.map((item) => (
              <article className="trust-card" key={item.key}>
                <div className="trust-icon"><TrustIcon kind={item.key} /></div>
                <h3>{item.title}</h3>
                <p className="small muted">{item.desc}</p>
              </article>
            ))}
          </div>
          <details className="trust-accordion">
            <summary>
              <span className="trust-summary-left">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  <path d="m9 12 2 2 4-4" />
                </svg>
                <span>Que contrôle Newsjacking automatiquement ?</span>
              </span>
              <svg className="trust-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </summary>
            <ul>
              {CONTROLLED.map((t) => <li key={t}>{t}</li>)}
            </ul>
          </details>
          <p className="trust-lock">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="11" width="18" height="11" rx="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <span>Rien n’est publié sans votre validation.</span>
          </p>
        </div>
      </section>
    </>
  );
}
