import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { WelcomeWizard } from '@/components/WelcomeWizard';
import { welcomeIdentity } from '@/lib/welcome-auth';
import { profileSchema } from '@/lib/welcome-profile';

export const metadata: Metadata = { title: 'Votre profil éditorial', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ modifier?: string }> }) {
  const sp = await searchParams;
  const identity = await welcomeIdentity();
  if (!identity) redirect('/inscription?mode=connexion');
  const { data, error } = await identity.client.from('welcome_profiles').select('profile').eq('user_id', identity.user.id).maybeSingle();
  const existing = data ? profileSchema.safeParse(data.profile) : null;
  if (error || existing?.success === false) return <div className="band parchment"><div className="inner narrow"><h1>Votre profil n’est pas accessible pour le moment.</h1><p className="welcome-help">Réessayez dans un instant ou parcourez la démo sans compte.</p><div className="actions"><a className="btn" href="/bienvenue">Réessayer</a><Link href="/bienvenue/demo">Voir la démo</Link></div></div></div>;
  if (existing?.success && sp.modifier !== '1') redirect('/carnet');
  return <WelcomeWizard initial={existing?.data} />;
}
