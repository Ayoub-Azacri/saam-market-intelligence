import { HomeClient } from '@/components/HomeClient';
import { welcomeIdentity } from '@/lib/welcome-auth';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const identity = await welcomeIdentity().catch(() => null);
  return <HomeClient signedIn={Boolean(identity)} />;
}
