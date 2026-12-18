import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/inter';
import Link from 'next/link';
import { FeedbackWidget } from '@/components/Feedback';
import { NavLinks } from '@/components/NavLinks';
import { welcomeIdentity } from '@/lib/welcome-auth';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Newsjacking · Veille marché et contenus sourcés', template: '%s · Newsjacking' },
  description: 'Veille marché et automatisation de contenu multi-canaux avec sources vérifiées et validation humaine.',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#f5f5f7' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const identity = await welcomeIdentity().catch(() => null);
  return (
    <html lang="fr" className="bg-background">
      <body className="font-sans">
        <a className="skip-link" href="#contenu">Aller au contenu</a>
        <header className="site-header">
          <div className="bar">
            <Link href="/" className="brand" aria-label="Newsjacking — Accueil">
              <img src="/brand/horizontal-nuit.png" alt="Newsjacking" className="brand-logo" width={148} height={30} />
            </Link>
            <nav aria-label="Navigation principale">
              <NavLinks signedIn={Boolean(identity)} />
            </nav>
          </div>
        </header>
        <main id="contenu" tabIndex={-1}>{children}</main>
        <footer className="site-footer">
          <div className="inner">
            <p>Les brouillons sont rédigés avec l’aide d’une IA, que vous relisez et validez. Rien n’est publié sans votre action.</p>
            <p><Link href="/confidentialite">Données et suppression</Link></p>
          </div>
        </footer>
        <FeedbackWidget />
      </body>
    </html>
  );
}
