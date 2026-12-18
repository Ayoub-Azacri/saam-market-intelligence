'use client';

import Link from 'next/link';
import { useLocale } from './LocaleProvider';

export function SiteFooter() {
  const { t } = useLocale();
  return (
    <footer className="site-footer">
      <div className="inner">
        <p>{t.footerAi}</p>
        <nav className="footer-links" aria-label="Liens légaux">
          <Link href="/confidentialite">{t.footerPrivacy}</Link>
          <Link href="/confidentialite#vos-droits">{t.footerData}</Link>
          <Link href="/mentions-legales">{t.footerLegal}</Link>
        </nav>
      </div>
    </footer>
  );
}
