import type { Metadata } from 'next';
import Onboarding from '@/components/Onboarding';
import { controller } from '@/lib/legal';
import { welcomeIdentity } from '@/lib/welcome-auth';
import { profileSchema } from '@/lib/welcome-profile';

export const metadata: Metadata = { title: 'Générer un contenu' };
export const dynamic = 'force-dynamic';

export default async function GeneratePage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const sp = await searchParams;
  const identity = await welcomeIdentity().catch(() => null);
  const stored = identity ? await identity.client.from('welcome_profiles').select('profile').eq('user_id', identity.user.id).maybeSingle() : null;
  const profile = stored?.data ? profileSchema.safeParse(stored.data.profile) : null;
  const prefill = profile?.success ? { startup: profile.data.company, pitch: profile.data.context.slice(0, 320), tone: profile.data.tone } : undefined;
  const c = controller();
  const retention = Number(process.env.RETENTION_DAYS || 90);
  return (
    <div className="band parchment">
      <div className="inner narrow">
        <Onboarding edit={sp.edit === '1'} prefill={prefill} controller={{ name: c.name, email: c.email, complete: c.complete }} retentionDays={retention} />
      </div>
    </div>
  );
}
