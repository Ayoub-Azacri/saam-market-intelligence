'use client';

import { useEffect, useState, type KeyboardEvent } from 'react';
import { useLocale } from './LocaleProvider';

function SocialActions() {
  return (
    <div aria-hidden="true" className="nj-actions">
      <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 10v11H3V10h4l5-8q3 0 2 7h6q2 0 1 4l-2 8H7" /></svg>
      <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 3h16q2 0 2 3v9q0 2-3 2h-4l-5 5v-5H4q-2 0-2-2V6q0-3 2-3Z" /></svg>
      <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 20Q3 9 14 8V3l8 8-8 8v-5Q7 14 3 20Z" /></svg>
    </div>
  );
}

export function HeroShowcase() {
  const { t } = useLocale();
  const [active, setActive] = useState(1);
  const [paused, setPaused] = useState(false);
  const stackItems = [
    { key: 'one', className: 'stack-one', deco: '✦', title: t.scSlide1, page: '01', ring: false },
    { key: 'two', className: 'stack-two', deco: '', title: t.scSlide2, page: '02', ring: true },
    { key: 'three', className: 'stack-three', deco: '↗', title: t.scSlide3, page: '03', ring: false },
  ] as const;

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setActive((prev) => (prev + 1) % 3);
    }, 3200);
    return () => window.clearInterval(id);
  }, [paused]);

  function move(delta: number) {
    setActive((prev) => (prev + delta + stackItems.length) % stackItems.length);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      move(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      move(-1);
    }
  }

  return (
    <section className="nj-demo" aria-labelledby="nj-demo-heading">
      <h2 id="nj-demo-heading">{t.showcaseTitle}</h2>

      <div className="formats">
        <article>
          <h3>
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 3h18v18H3z M3 17l6-6 4 4 3-3 5 5 M8 7h1v1H8z" /></svg>
            {t.showcasePost}
            <span>{t.showcaseDraft}</span>
          </h3>
          <div className="sheet social">
            <div className="author">
              <img src="/showcase/camille-avatar.png" alt="Avatar illustratif de Camille Laurent" width={44} height={44} />
              <div>
                <b>Camille Laurent</b>
                <small>{t.scRole}</small>
              </div>
            </div>
            <div className="copy">
              <p>{t.scPost1}</p>
              <p>{t.scPost2}</p>
              <p>{t.scPost3}</p>
              <p className="nj-hashtags">{t.scPostTags}</p>
            </div>
            <div className="nj-lab-wrap">
              <img
                className="lab"
                src="/showcase/lab-genesis.webp"
                alt="Illustration générée par IA d’un laboratoire travaillant sur une peau artificielle"
                width={619}
                height={500}
              />
              <span className="nj-ai-tag">{t.showcaseAiImg}</span>
            </div>
            <SocialActions />
          </div>
        </article>

        <article>
          <h3>
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 4h12v16H6z M3 7v10 M21 7v10" /></svg>
            {t.showcaseCarousel}
            <span>{t.showcasePages}</span>
          </h3>
          <div className="sheet social">
            <div className="author">
              <img src="/showcase/camille-avatar.png" alt="Avatar illustratif de Camille Laurent" width={44} height={44} />
              <div>
                <b>Camille Laurent</b>
                <small>{t.scRole}</small>
              </div>
            </div>
            <div className="copy">
              <p>{t.scCar1}</p>
              <p>{t.scCar2}</p>
              <p>{t.scCar3}</p>
              <p className="nj-hashtags">{t.scPostTags}</p>
            </div>
            <div
              className="deck"
              tabIndex={0}
              onKeyDown={handleKeyDown}
              onMouseEnter={() => setPaused(true)}
              onMouseLeave={() => setPaused(false)}
              onFocus={() => setPaused(true)}
              onBlur={() => setPaused(false)}
              aria-label="Aperçu du carrousel de 3 pages, utilisez les flèches gauche et droite"
            >
              <div className="stack-gallery">
                {stackItems.map((item, idx) => (
                  <div
                    key={item.key}
                    className={`stack-image ${item.className}${idx === active ? ' is-active' : ''}`}
                    onClick={() => setActive(idx)}
                    style={{ cursor: 'pointer' }}
                  >
                    {item.ring
                      ? <span className="stack-decoration ring" aria-hidden="true" />
                      : <span className="stack-decoration" aria-hidden="true">{item.deco}</span>}
                    <strong>{item.title}</strong>
                    <span className="stack-page">{item.page}</span>
                  </div>
                ))}
              </div>
              <div className="pager">
                <button type="button" aria-label="Image précédente" onClick={() => move(-1)}>‹</button>
                <span aria-live="polite">{active + 1} / {stackItems.length}</span>
                <button type="button" aria-label="Image suivante" onClick={() => move(1)}>›</button>
              </div>
            </div>
            <SocialActions />
          </div>
        </article>

        <article>
          <h3>
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2 5h20v14H2z M2 6l10 7L22 6" /></svg>
            {t.showcaseNewsletter}
            <span>{t.showcaseDraft}</span>
          </h3>
          <div className="sheet mail">
            <div className="mast">{t.scNewsMast} <small>{t.scNewsTag}</small></div>
            <div className="nj-mail-lead">
              <strong>{t.scNewsTitle}</strong>
              {t.scNewsSub}
            </div>
            <div className="body">
              <h4>{t.scNewsH1}</h4>
              <p>{t.scNewsP1}</p>
              <h4>{t.scNewsH2}</h4>
              <p>{t.scNewsP2}</p>
              <p>{t.scNewsP3}</p>
            </div>
            <div className="outro">
              <h4>{t.scNewsH3}</h4>
              {t.scNewsOut}
            </div>
          </div>
        </article>
      </div>

      <p className="nj-demo-footnote">
        <span>{t.showcaseFootnote}</span>
        <span aria-hidden="true">·</span>
        <a href="https://urgomedical.fr/genesis/" target="_blank" rel="noopener noreferrer" className="hero-source-link">
          {t.showcaseSource}
        </a>
      </p>
    </section>
  );
}
