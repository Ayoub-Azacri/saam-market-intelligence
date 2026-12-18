'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

function isActive(pathname: string, href: string) {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(href + '/');
}

export function NavLinks({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname() || '/';

  if (!signedIn) {
    const activePrivacy = isActive(pathname, '/confidentialite');
    return (
      <>
        <Link href="/confidentialite" className={`hide-sm${activePrivacy ? ' active' : ''}`} aria-current={activePrivacy ? 'page' : undefined}>
          Confidentialité
        </Link>
        <Link href="/inscription?mode=connexion" className="btn dark">
          Connexion / Inscription
        </Link>
      </>
    );
  }

  const items = [
    { href: '/generer', label: 'Générer', extraClass: '' },
    { href: '/carnet', label: 'Mon profil', extraClass: '' },
    { href: '/confidentialite', label: 'Confidentialité', extraClass: 'hide-sm' },
  ];

  return (
    <>
      {items.map((item) => {
        const active = isActive(pathname, item.href);
        const cls = [item.extraClass, active ? 'active' : ''].filter(Boolean).join(' ') || undefined;
        return (
          <Link key={item.href} href={item.href} className={cls} aria-current={active ? 'page' : undefined}>
            {item.label}
          </Link>
        );
      })}
      <form action="/auth/deconnexion" method="post" style={{ margin: 0 }}>
        <button type="submit" className="btn ghost small">Déconnexion</button>
      </form>
    </>
  );
}
