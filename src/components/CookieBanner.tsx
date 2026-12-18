'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useLocale } from './LocaleProvider';

const STORAGE_KEY = 'nj_cookie_notice_v1';

export function CookieBanner() {
  const { t } = useLocale();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(STORAGE_KEY)) setVisible(true);
    } catch {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  function dismiss() {
    try {
      localStorage.setItem(STORAGE_KEY, '1');
    } catch {
      /* stockage indisponible */
    }
    setVisible(false);
  }

  return (
    <aside className="cookie-banner" role="region" aria-label="Information sur les cookies et le stockage local">
      <p className="cookie-banner-text">
        {t.cookieText}
      </p>
      <div className="cookie-banner-actions">
        <button type="button" className="btn small" onClick={dismiss}>{t.cookieOk}</button>
        <Link href="/confidentialite#cookies" className="btn ghost small" onClick={dismiss}>{t.cookieMore}</Link>
      </div>
    </aside>
  );
}
