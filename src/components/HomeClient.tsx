'use client';

import Link from 'next/link';
import { HeroShowcase } from '@/components/HeroShowcase';
import { useLocale } from '@/components/LocaleProvider';

type TrustKind = 'numbers' | 'date' | 'quote' | 'product';

function TrustIcon({ kind }: { kind: TrustKind }) {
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

export function HomeClient({ signedIn }: { signedIn: boolean }) {
  const { t } = useLocale();
  const controlled = [t.ctrl1, t.ctrl2, t.ctrl3, t.ctrl4, t.ctrl5];
  const checkPoints: { key: TrustKind; title: string; desc: string }[] = [
    { key: 'numbers', title: t.trustNumbers, desc: t.trustNumbersDesc },
    { key: 'date', title: t.trustDate, desc: t.trustDateDesc },
    { key: 'quote', title: t.trustQuote, desc: t.trustQuoteDesc },
    { key: 'product', title: t.trustProduct, desc: t.trustProductDesc },
  ];

  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <div className="inner center">
          <h1 id="hero-title" className="hero-title">{t.heroTitle}</h1>
          <p className="lead">{t.heroLead}</p>
          <div className="actions">
            {signedIn ? (
              <>
                <Link className="btn" href="/generer">{t.heroOpenSpace}</Link>
                <Link className="btn ghost" href="/carnet">{t.navProfile}</Link>
              </>
            ) : (
              <>
                <Link className="btn" href="/inscription">{t.heroCreate}</Link>
                <Link className="btn ghost" href="/bienvenue/demo">{t.heroDemo}</Link>
              </>
            )}
          </div>
        </div>
        <HeroShowcase />
      </section>

      <section className="band parchment" aria-labelledby="how-title">
        <div className="inner">
          <h2 id="how-title" className="center">{t.howTitle}</h2>
          <div className="steps-showcase">
            <article className="card step-card">
              <h3>{t.howStep1Title}</h3>
              <p className="muted small">{t.howStep1Desc}</p>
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
              <p className="step-meta">{t.howStep1Meta}</p>
            </article>

            <article className="card step-card">
              <h3>{t.howStep2Title}</h3>
              <p className="muted small">{t.howStep2Desc}</p>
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
              <p className="step-meta">{t.howStep2Meta}</p>
            </article>

            <article className="card step-card">
              <h3>{t.howStep3Title}</h3>
              <p className="muted small">{t.howStep3Desc}</p>
              <svg className="step-illo" viewBox="0 0 240 108" fill="none" aria-hidden="true">
                <rect x="14" y="14" width="204" height="82" rx="12" fill="#ffffff" stroke="#e2e2e8" />
                <rect x="30" y="30" width="124" height="7" rx="3.5" fill="#c4b5fd" />
                <rect x="30" y="45" width="164" height="5" rx="2.5" fill="#d4d4dc" />
                <rect x="30" y="57" width="152" height="5" rx="2.5" fill="#e5e5ec" />
                <rect x="30" y="69" width="112" height="5" rx="2.5" fill="#e5e5ec" />
                <circle cx="206" cy="24" r="14" fill="#6b3fd4" />
                <path d="M200 24l4 4 8-8" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <p className="step-meta">{t.howStep3Meta}</p>
            </article>
          </div>
          <p className="center small muted" style={{ marginTop: 22 }}>{t.howFooter}</p>
        </div>
      </section>

      <section className="band" id="demo" aria-labelledby="demo-title">
        <div className="inner center">
          <h2 id="demo-title">{t.demoTitle}</h2>
          <p className="lead" style={{ marginTop: 10 }}>{t.demoLead}</p>
          <div className="demo-frame">
            <video controls muted playsInline preload="metadata" poster="/demo/poster.jpg" aria-describedby="demo-steps" width={1280} height={720}>
              <source src="/demo/demo.mp4" type="video/mp4" />
              <source src="/demo/demo.webm" type="video/webm" />
              Votre navigateur ne lit pas cette vidéo. Les étapes sont décrites juste en dessous.
            </video>
          </div>
          <ol className="demo-steps" id="demo-steps">
            <li>{t.demoStep1}</li>
            <li>{t.demoStep2}</li>
            <li>{t.demoStep3}</li>
            <li>{t.demoStep4}</li>
          </ol>
        </div>
      </section>

      <section className="band parchment" aria-labelledby="limits-title">
        <div className="inner">
          <div className="trust-head">
            <h2 id="limits-title">{t.trustTitle1} <span className="trust-accent">{t.trustTitle2}</span></h2>
            <p className="muted" style={{ marginTop: 8 }}>{t.trustLead}</p>
          </div>
          <div className="trust-grid">
            {checkPoints.map((item) => (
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
                <span>{t.trustAccordion}</span>
              </span>
              <svg className="trust-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </summary>
            <ul>
              {controlled.map((line) => <li key={line}>{line}</li>)}
            </ul>
          </details>
          <p className="trust-lock">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="11" width="18" height="11" rx="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <span>{t.howFooter}</span>
          </p>
        </div>
      </section>
    </>
  );
}
