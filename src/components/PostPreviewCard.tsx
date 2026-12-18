'use client';

import { useEffect, useMemo, useState } from 'react';
import { buildBentoNewsletter } from '@/lib/newsletter';
import { StudioIcon } from './StudioFormatThumb';

export type PreviewSlide = { heading: string; body?: string; svg?: string };

export type PostPreviewProps = {
  authorName: string;
  authorSubtitle?: string;
  title: string;
  format: string;
  text: string;
  sources?: { url: string; claim?: string }[];
  slides?: PreviewSlide[];
  imageUrl?: string | null;
  showTabs?: boolean;
  compact?: boolean;
};

function initialsOf(name: string): string {
  const parts = String(name || 'NJ').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return (parts[0] || 'NJ').slice(0, 2).toUpperCase();
}

export function LinkedInSvg({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
      <rect width="24" height="24" rx="4" fill="#0A66C2" />
      <path fill="#ffffff" d="M7.5 18.5H5V10h2.5v8.5zM6.25 8.95A1.45 1.45 0 1 1 6.25 6.05a1.45 1.45 0 0 1 0 2.9zM19 18.5h-2.5v-4.25c0-1.01-.02-2.31-1.41-2.31-1.41 0-1.63 1.1-1.63 2.24v4.32H11V10h2.4v1.16h.03c.33-.63 1.15-1.3 2.37-1.3 2.54 0 3.2 1.67 3.2 3.84v4.8z" />
    </svg>
  );
}

/**
 * Composant d'aperçu unique partagé (onboarding, Angle & Format, Relecture, Remise).
 * Format carré 1:1 pour l'image et le carrousel, texte limité à 3 lignes + « …voir plus », zéro mention « PDF » sur carrousel.
 */
export function PostPreviewCard({
  authorName,
  authorSubtitle = 'À l’instant · Public',
  title,
  format,
  text,
  sources = [],
  slides = [],
  imageUrl = null,
  showTabs = true,
  compact = false,
}: PostPreviewProps) {
  const initialTab = format === 'Newsletter' ? 'newsletter' : format === 'LinkedIn carousel' ? 'carousel' : 'post';
  const [tab, setTab] = useState<'post' | 'carousel' | 'newsletter'>(initialTab);
  const [expanded, setExpanded] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    setTab(initialTab);
    setSlideIdx(0);
  }, [initialTab]);

  const company = authorName.trim() || 'Votre entreprise';
  const effectiveSlides: PreviewSlide[] = slides.length > 0
    ? slides
    : [
        { heading: title || 'Page 1', body: text.slice(0, 140) },
        { heading: 'Points clés', body: 'Idées principales issues de la source vérifiée.' },
        { heading: 'À retenir', body: `Publié par ${company} après relecture humaine.` },
      ];
  const safeSlideIdx = slideIdx % effectiveSlides.length;

  const bento = useMemo(() => {
    if (tab !== 'newsletter') return null;
    return buildBentoNewsletter({
      title: title || 'Votre veille',
      text: text || '',
      company,
      sources,
      imageUrl: imageUrl || undefined,
    });
  }, [tab, title, text, company, sources, imageUrl]);

  const isLong = text.length > 165 || text.split('\n').length > 3;

  return (
    <div className={`unified-preview${compact ? ' is-compact' : ''}`}>
      {showTabs && (
        <div className="unified-tabs" role="tablist" aria-label="Format d’aperçu">
          <button type="button" role="tab" aria-selected={tab === 'post'} className={`unified-tab${tab === 'post' ? ' active' : ''}`} onClick={() => setTab('post')}>
            <LinkedInSvg size={15} />
            <span>Post</span>
          </button>
          <button type="button" role="tab" aria-selected={tab === 'carousel'} className={`unified-tab${tab === 'carousel' ? ' active' : ''}`} onClick={() => setTab('carousel')}>
            <span>Carrousel ({safeSlideIdx + 1}/{effectiveSlides.length})</span>
          </button>
          <button type="button" role="tab" aria-selected={tab === 'newsletter'} className={`unified-tab${tab === 'newsletter' ? ' active' : ''}`} onClick={() => setTab('newsletter')}>
            <span>Newsletter</span>
          </button>
        </div>
      )}

      {tab === 'newsletter' && bento ? (
        <div className="unified-mail-shell">
          <iframe title="Aperçu de la newsletter" srcDoc={bento.html} sandbox="" className="unified-mail-iframe" />
        </div>
      ) : (
        <article className="unified-li-card" aria-label="Aperçu du post LinkedIn">
          <header className="unified-li-head">
            <span className="unified-avatar" aria-hidden="true">{initialsOf(company)}</span>
            <div className="unified-author-meta">
              <strong>{company}</strong>
              <span>{authorSubtitle}</span>
            </div>
          </header>

          <div className="unified-li-body">
            <p className={`unified-li-text${expanded ? ' expanded' : ''}`}>{text}</p>
            {isLong && (
              <button type="button" className="unified-more-btn" onClick={() => setExpanded((v) => !v)}>
                {expanded ? 'Réduire' : '…voir plus'}
              </button>
            )}
          </div>

          {tab === 'carousel' && (
            <div className="unified-square-box">
              {effectiveSlides[safeSlideIdx]?.svg ? (
                <img
                  src={'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(effectiveSlides[safeSlideIdx].svg!)))}
                  alt={`Page ${safeSlideIdx + 1} sur ${effectiveSlides.length} : ${title}`}
                  className="unified-square-img"
                />
              ) : (
                <div className="unified-square-slide">
                  <span className="unified-slide-num">{safeSlideIdx + 1} / {effectiveSlides.length}</span>
                  <strong>{effectiveSlides[safeSlideIdx]?.heading}</strong>
                  {effectiveSlides[safeSlideIdx]?.body && <p>{effectiveSlides[safeSlideIdx].body}</p>}
                </div>
              )}
              <span className="nj-ai-tag">Image générée par IA</span>
              <div className="unified-carousel-controls">
                <button
                  type="button"
                  className="unified-nav-btn"
                  aria-label="Page précédente"
                  onClick={() => setSlideIdx((n) => (n + effectiveSlides.length - 1) % effectiveSlides.length)}
                >
                  <StudioIcon name="chevronLeft" size={18} />
                </button>
                <span className="unified-carousel-count" aria-live="polite">{safeSlideIdx + 1} / {effectiveSlides.length}</span>
                <button
                  type="button"
                  className="unified-nav-btn"
                  aria-label="Page suivante"
                  onClick={() => setSlideIdx((n) => (n + 1) % effectiveSlides.length)}
                >
                  <StudioIcon name="chevronRight" size={18} />
                </button>
              </div>
            </div>
          )}

          {tab === 'post' && (imageUrl || format === 'LinkedIn post + image') && (
            <div className="unified-square-box">
              {imageUrl ? (
                <img src={imageUrl} alt={`Illustration générée pour ${title}`} className="unified-square-img" />
              ) : (
                <div className="unified-square-slide">
                  <span className="unified-slide-num">{company}</span>
                  <strong>{title}</strong>
                </div>
              )}
              <span className="nj-ai-tag">Image générée par IA</span>
            </div>
          )}

          <footer className="unified-li-actions" aria-hidden="true">
            <span>J’aime</span>
            <span>Commenter</span>
            <span>Republier</span>
            <span>Envoyer</span>
          </footer>
        </article>
      )}
    </div>
  );
}
