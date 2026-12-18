import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/inter';
import Link from 'next/link';
import { CookieBanner } from '@/components/CookieBanner';
import { FeedbackWidget } from '@/components/Feedback';
import { LocaleProvider } from '@/components/LocaleProvider';
import { NavLinks } from '@/components/NavLinks';
import { SiteFooter } from '@/components/SiteFooter';
import { welcomeIdentity } from '@/lib/welcome-auth';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://saam-market-intelligence.vercel.app'),
  title: { default: 'Newsjacking · Veille marché et contenus sourcés', template: '%s · Newsjacking' },
  description: 'Veille marché et automatisation de contenu multi-canaux avec sources vérifiées et validation humaine.',
  openGraph: {
    type: 'website',
    locale: 'fr_FR',
    siteName: 'Newsjacking',
    title: 'Newsjacking · Veille marché et contenus sourcés',
    description: 'Des contenus sourcés, prêts à être validés, à partir des actualités récentes de vos clients.',
    images: [{ url: '/brand/horizontal-nuit.png', width: 1200, height: 630, alt: 'Newsjacking' }],
  },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#f5f5f7' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const identity = await welcomeIdentity().catch(() => null);
  return (
    <html lang="fr" className="bg-background">
      <body className="font-sans">
        <LocaleProvider>
          <a className="skip-link" href="#contenu">Aller au contenu</a>
          <header className="site-header">
            <div className="bar">
              <Link href="/" className="brand" aria-label="Newsjacking — Accueil">
                <img src="/brand/horizontal-nuit.png" alt="Newsjacking" className="brand-logo" width={148} height={30} />
              </Link>
              <nav aria-label="Navigation principale">
                <NavLinks signedIn={Boolean(identity)} userId={identity?.user?.id || ''} />
              </nav>
            </div>
          </header>
          <main id="contenu" tabIndex={-1}>{children}</main>
          <SiteFooter />
          <CookieBanner />
          <FeedbackWidget />
        </LocaleProvider>
      </body>
    </html>
  );
}
