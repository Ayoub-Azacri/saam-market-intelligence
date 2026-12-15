import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/inter';
import Link from 'next/link';
import { FeedbackWidget } from '@/components/Feedback';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Founder Post Agent', template: '%s · Founder Post Agent' },
  description: 'Une veille sur les actualités de vos clients, des angles sourcés et un brouillon que vous relisez avant toute publication.',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#f5f5f7' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className="bg-background">
      <body className="font-sans">
        <a className="skip-link" href="#contenu">Aller au contenu</a>
        <header className="site-header">
          <div className="bar">
            <Link href="/" className="brand">Founder Post Agent</Link>
            <nav aria-label="Navigation principale">
              <Link href="/carnet">Mon carnet</Link>
              <Link href="/confidentialite" className="hide-sm">Confidentialité</Link>
              <Link href="/inscription" className="btn dark">Commencer</Link>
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
