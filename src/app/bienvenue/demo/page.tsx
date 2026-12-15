import type { Metadata } from 'next';
import { WelcomeWizard } from '@/components/WelcomeWizard';

export const metadata: Metadata = { title: 'Essayer le parcours éditorial' };

export default function DemoPage() {
  return <WelcomeWizard demo />;
}
