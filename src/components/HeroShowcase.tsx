'use client';

import { useEffect, useState } from 'react';

const SLIDES = [
  { src: '/showcase/carousel-1.jpg', alt: 'Page 1 du carrousel PDF généré sur la peau artificielle' },
  { src: '/showcase/carousel-2.jpg', alt: 'Page 2 du carrousel PDF généré sur la peau artificielle' },
  { src: '/showcase/carousel-3.jpg', alt: 'Page 3 du carrousel PDF généré sur la peau artificielle' },
] as const;

export function HeroShowcase() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => setActive((n) => (n + 1) % SLIDES.length), 3200);
    return () => clearInterval(id);
  }, []);

  const next = () => setActive((n) => (n + 1) % SLIDES.length);

  return (
    <div className="hero-showcase" aria-label="Une actualité déclinée en trois formats par l’agent">
      <p className="hero-showcase-caption">Exemple réel : une même actualité, rédigée par l’agent en trois formats.</p>
      <div className="hero-showcase-grid">
        <figure className="nj-fig">
          <figcaption className="nj-cap">
            <span className="nj-cap-title">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="3" />
                <path d="M7 15l3-3 3 3 2-2 2 2" />
                <circle cx="9" cy="8" r="1.2" />
              </svg>
              <span>Post LinkedIn avec image</span>
            </span>
            <span className="nj-pill">Brouillon</span>
          </figcaption>
          <div className="nj-surface">
            <img src="/showcase/linkedin-post.jpg" alt="Post LinkedIn avec image généré sur la peau artificielle" className="nj-post-img" width={540} height={920} />
          </div>
        </figure>

        <figure className="nj-fig">
          <figcaption className="nj-cap">
            <span className="nj-cap-title">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="6" y="4" width="12" height="16" rx="2" />
                <path d="M3 7v10M21 7v10" />
              </svg>
              <span>Carrousel PDF</span>
            </span>
            <span className="nj-pill accent">3 pages</span>
          </figcaption>
          <div className="nj-deck-wrap">
            <button type="button" className="nj-deck" onClick={next} aria-label={`Voir la page suivante du carrousel (page ${active + 1} sur 3)`}>
              {SLIDES.map((sl, i) => {
                const pos = (i - active + 3) % 3;
                return <img key={sl.src} src={sl.src} alt={sl.alt} className={`nj-slide pos-${pos}`} width={720} height={720} />;
              })}
            </button>
          </div>
        </figure>

        <figure className="nj-fig">
          <figcaption className="nj-cap">
            <span className="nj-cap-title">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="M3 7l9 6 9-6" />
              </svg>
              <span>Newsletter</span>
            </span>
            <span className="nj-pill">Brouillon</span>
          </figcaption>
          <article className="nj-surface nj-newsletter">
            <div className="nj-nl-head">
              <div className="nj-nl-kicker">Objet</div>
              <div className="nj-nl-subject">Nouvelle ère pour les traitements cutanés : anticiper les futures régulations</div>
              <div className="nj-nl-preheader">Les avancées en peau artificielle incitent les fabricants de cosmétiques à se préparer dès maintenant.</div>
            </div>
            <div className="nj-nl-body">
              <div>
                <div className="nj-nl-sec">Introduction</div>
                <p>Récemment, URGO et ses partenaires ont présenté une peau artificielle prête à être greffée, une avancée qui s’inscrit dans la dynamique d’innovation décrite par l’Établissement français du sang.</p>
              </div>
              <div>
                <div className="nj-nl-sec">À la une</div>
                <p>Cette prouesse technologique soulève des questions importantes quant aux futures exigences réglementaires pour les traitements cutanés. Les autorités pourraient bientôt imposer de nouvelles normes de sécurité, d’évaluation clinique et de traçabilité pour les produits destinés à la réparation ou à la protection de la peau. Les fabricants de cosmétiques, notamment ceux qui développent des solutions apaisantes et réparatrices, gagneraient à suivre de près ces évolutions afin d’ajuster leurs formulations, leurs dossiers techniques et leurs stratégies de mise sur le marché. En anticipant ces changements, ils pourront garantir la conformité de leurs produits, rassurer les consommateurs et préserver leur compétitivité sur un marché en mutation.</p>
              </div>
              <div>
                <div className="nj-nl-sec">À suivre</div>
                <p>Découvrez comment Aromazone prépare ses formulations aux exigences réglementaires à venir et restez informés des meilleures pratiques du secteur.</p>
              </div>
            </div>
          </article>
        </figure>
      </div>
    </div>
  );
}
