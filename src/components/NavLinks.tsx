'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { store } from '@/lib/client';
import { LanguageSwitcher } from './LanguageSwitcher';
import { useLocale } from './LocaleProvider';

function isActive(pathname: string, href: string) {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(href + '/');
}

export function NavLinks({ signedIn, userId = '' }: { signedIn: boolean; userId?: string }) {
  const pathname = usePathname() || '/';
  const { t } = useLocale();
  if (typeof window !== 'undefined' && signedIn && userId) {
    store.syncOwner(userId);
  }

  if (!signedIn) {
    return (
      <>
        <Link href="/generer" className="btn small nav-generate-btn">
          {t.navGenerate}
        </Link>
        <Link href="/inscription?mode=connexion" className="btn dark small">
          {t.navAuth}
        </Link>
        <LanguageSwitcher />
      </>
    );
  }

  const items = [
    { href: '/carnet', label: t.navProfile, extraClass: '' },
    { href: '/analytics', label: t.navStats, extraClass: '' },
  ];

  return (
    <>
      <Link href="/generer" className="btn small nav-generate-btn" aria-current={isActive(pathname, '/generer') ? 'page' : undefined}>
        {t.navGenerate}
      </Link>
      {items.map((item) => {
        const active = isActive(pathname, item.href);
        const cls = [item.extraClass, active ? 'active' : ''].filter(Boolean).join(' ') || undefined;
        return (
          <Link key={item.href} href={item.href} className={cls} aria-current={active ? 'page' : undefined}>
            {item.label}
          </Link>
        );
      })}
      <form action="/auth/deconnexion" method="post" style={{ margin: 0 }} onSubmit={() => store.signOutClear()}>
        <button type="submit" className="btn ghost small">{t.navLogout}</button>
      </form>
      <LanguageSwitcher />
    </>
  );
}
