'use client';

import { useEffect, useRef, useState } from 'react';
import { UI_LOCALES, type UiLocale } from '@/lib/i18n';
import { useLocale } from './LocaleProvider';

export function FlagIcon({ code }: { code: UiLocale }) {
  const clipId = `flag-clip-${code}`;
  return (
    <svg className="flag-svg" width="20" height="14" viewBox="0 0 20 14" aria-hidden="true">
      <defs>
        <clipPath id={clipId}>
          <rect width="20" height="14" rx="2" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {code === 'fr' && (
          <>
            <rect width="6.67" height="14" x="0" fill="#0055A4" />
            <rect width="6.67" height="14" x="6.67" fill="#FFFFFF" />
            <rect width="6.67" height="14" x="13.33" fill="#EF4135" />
          </>
        )}
        {code === 'en' && (
          <>
            <rect width="20" height="14" fill="#012169" />
            <path d="M0 0 L20 14 M20 0 L0 14" stroke="#FFFFFF" strokeWidth="2.8" />
            <path d="M0 0 L20 14 M20 0 L0 14" stroke="#C8102E" strokeWidth="1.2" />
            <path d="M10 0 V14 M0 7 H20" stroke="#FFFFFF" strokeWidth="4.2" />
            <path d="M10 0 V14 M0 7 H20" stroke="#C8102E" strokeWidth="2.4" />
          </>
        )}
        {code === 'es' && (
          <>
            <rect width="20" height="3.5" y="0" fill="#AA151B" />
            <rect width="20" height="7" y="3.5" fill="#F1BF00" />
            <rect width="20" height="3.5" y="10.5" fill="#AA151B" />
          </>
        )}
        {code === 'it' && (
          <>
            <rect width="6.67" height="14" x="0" fill="#009246" />
            <rect width="6.67" height="14" x="6.67" fill="#FFFFFF" />
            <rect width="6.67" height="14" x="13.33" fill="#CE2B37" />
          </>
        )}
        {code === 'de' && (
          <>
            <rect width="20" height="4.67" y="0" fill="#000000" />
            <rect width="20" height="4.67" y="4.67" fill="#DD0000" />
            <rect width="20" height="4.67" y="9.33" fill="#FFCE00" />
          </>
        )}
      </g>
      <rect width="19.5" height="13.5" x="0.25" y="0.25" rx="2" fill="none" stroke="rgba(24,24,27,0.16)" strokeWidth="0.5" />
    </svg>
  );
}

export function LanguageSwitcher() {
  const { locale, setLocale } = useLocale();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const current = UI_LOCALES.find((item) => item.code === locale) || UI_LOCALES[0];

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div className="lang-switcher" ref={rootRef}>
      <button
        type="button"
        className="lang-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Langue : ${current.name}`}
        onClick={() => setOpen((prev) => !prev)}
      >
        <FlagIcon code={current.code} />
        <span className="lang-code">{current.short}</span>
        <svg className={`lang-chev${open ? ' open' : ''}`} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <ul className="lang-menu" role="listbox" aria-label="Choisir la langue">
          {UI_LOCALES.map((item) => {
            const active = item.code === locale;
            return (
              <li key={item.code} role="option" aria-selected={active}>
                <button
                  type="button"
                  className={`lang-option${active ? ' active' : ''}`}
                  onClick={() => {
                    setLocale(item.code);
                    setOpen(false);
                  }}
                >
                  <FlagIcon code={item.code} />
                  <span className="lang-option-name">{item.name}</span>
                  <span className="lang-option-code">{item.short}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
