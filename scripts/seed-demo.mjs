#!/usr/bin/env node
/**
 * Script rejouable : npm run seed:demo
 * Crée ou réinitialise un compte démo complet (profil + planning mensuel actif + 12 contenus sur 90 jours)
 * sans aucun vrai jeton LinkedIn. Utilise SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY depuis .env.local.
 */
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

function loadEnvLocal() {
  if (!existsSync('.env.local')) return;
  for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || process.env[m[1]]) continue;
    process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

loadEnvLocal();

const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('Variables manquantes : SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont requises.');
  process.exit(1);
}

const demoCode = (process.env.DEMO_CARNET_CODE || 'd3e0a1b2c3d4e5f60718293a4b5c6d7e').trim().toLowerCase();
const profileKey = 'book-' + createHash('sha256').update(demoCode).digest('hex');
const db = createClient(url, key, { auth: { persistSession: false } });

const now = Date.now();
const daysAgo = (d, extraMin = 0) => new Date(now - d * 86400000 + extraMin * 60000).toISOString();

const profile = {
  profile_key: profileKey,
  startup_name: 'FactuPilot (Démo)',
  competitors: [],
  language: 'French',
  language_choice: 'French',
  content_type: 'LinkedIn post',
  frequency: 'Monthly',
  timezone: 'Europe/Paris',
  schedule: { days: [], time: '09:00', times: ['09:00'], dayOfMonth: 15, durationMonths: 6, endDate: new Date(now + 180 * 86400000).toISOString().slice(0, 10) },
  positioning: 'Facturation électronique simple et suivi de trésorerie pour les PME et cabinets comptables en France.',
  industry: 'Fintech B2B & Expertise comptable',
  keywords: ['facturation électronique', 'plateforme agréée', 'PME', 'trésorerie'],
  topics: 'réforme de la facturation électronique, délais de paiement B2B, gestion de trésorerie PME',
  tone: 'Clair et professionnel, précis et accessible',
  public_links: ['https://factupilot.example.fr'],
  is_demo: true,
};

const DEMO_RUNS = [
  { days: 2, valMin: 18, status: 'awaiting_approval', format: 'LinkedIn post + image', title: 'Facturation électronique : 3 réflexes pour préparer vos clients PME dès ce trimestre', source: 'https://www.impots.gouv.fr/professionnel/je-passe-la-facturation-electronique' },
  { days: 5, valMin: 24, status: 'approved', format: 'LinkedIn carousel', title: 'Plateformes agréées : comment choisir sans bloquer votre outil comptable', source: 'https://www.economie.gouv.fr/entreprises/facturation-electronique' },
  { days: 9, valMin: 15, status: 'published', format: 'LinkedIn post', title: 'Délais de paiement B2B : ce que la facture structurée change sur la trésorerie', source: 'https://www.lesechos.fr/pme-regions/actualite-pme' },
  { days: 14, valMin: 32, status: 'published', format: 'Newsletter', title: 'La Lettre PME : calendrier officiel et liste des formats acceptés (Factur-X)', source: 'https://www.service-public.fr/professionnels-entreprises' },
  { days: 21, valMin: 20, status: 'published', format: 'LinkedIn post + image', title: 'Cabinets comptables : réduire de moitié le temps de relance client', source: 'https://www.bpifrance.fr/nos-actualites' },
  { days: 29, valMin: 40, status: 'approved', format: 'Blog article', title: 'Guide pratique : passer à Factur-X sans perturber la facturation mensuelle', source: 'https://www.impots.gouv.fr/professionnel/je-passe-la-facturation-electronique' },
  { days: 38, valMin: 19, status: 'published', format: 'LinkedIn post', title: 'Pourquoi 60 % des retards de paiement viennent d’une facture incomplète', source: 'https://www.lesechos.fr/pme-regions/actualite-pme' },
  { days: 47, valMin: 27, status: 'published', format: 'Newsletter', title: 'Trésorerie dirigeant : 4 indicateurs à suivre chaque lundi matin', source: 'https://www.bpifrance.fr/nos-actualites' },
  { days: 58, valMin: 35, status: 'published', format: 'One-pager PDF', title: 'Checklist conformité e-invoicing en une page pour dirigeants de PME', source: 'https://www.economie.gouv.fr/entreprises/facturation-electronique' },
  { days: 68, valMin: 22, status: 'approved', format: 'LinkedIn carousel', title: 'Erreurs fréquentes sur les mentions obligatoires de facture en 2026', source: 'https://www.urssaf.fr/accueil.html' },
  { days: 79, valMin: 16, status: 'published', format: 'LinkedIn post', title: 'Automatiser le rapprochement bancaire sans perdre la main sur la validation', source: 'https://www.service-public.fr/professionnels-entreprises' },
  { days: 86, valMin: 28, status: 'published', format: 'LinkedIn post + image', title: 'Retours terrain : comment une PME industrielle a sécurisé son poste client', source: 'https://www.bpifrance.fr/nos-actualites' },
];

async function main() {
  await db.from('carnets').upsert({
    profile_key: profileKey,
    startup_name: profile.startup_name,
    profile,
    query: 'facturation électronique PME France',
    watch_active: true,
    schedule_days: [],
    schedule_time: '09:00',
    timezone: 'Europe/Paris',
    linkedin: null,
    last_activity: new Date().toISOString(),
  }, { onConflict: 'profile_key' });

  await db.from('runs').delete().eq('profile_key', profileKey);

  for (const item of DEMO_RUNS) {
    const id = randomUUID();
    const createdAt = daysAgo(item.days);
    const updatedAt = daysAgo(item.days, item.valMin);
    const body = `${item.title}.\n\nLes entreprises qui anticipent leur passage à la facturation structurée évitent les blocages de règlement et gagnent en visibilité sur leur trésorerie.\n\nSource vérifiée : ${item.source}`;
    const state = {
      stage: item.status,
      ctx: { profile },
      selection: { angleLabel: 'A', format: item.format, language: 'French' },
      draft: {
        title: item.title,
        format: item.format,
        language: 'French',
        draftText: body,
        assetInstructions: 'Illustration sobre de tableau de bord financier B2B',
        sources: [{ claim: item.title, supportingExcerpt: 'Extrait vérifié issu de la source officielle.', url: item.source }],
      },
      final_text: body,
      approval: ['approved', 'published'].includes(item.status) ? { ok: true, version: 1 } : null,
    };

    const { error } = await db.from('runs').insert({
      id,
      profile_key: profileKey,
      trigger: item.days % 2 === 0 ? 'scheduled' : 'manual',
      status: item.status,
      state,
      created_at: createdAt,
      updated_at: updatedAt,
      notify_stage: 'done',
    });
    if (error) throw error;
  }

  console.log(`Compte démo réinitialisé avec succès (${DEMO_RUNS.length} contenus sur 90 jours).`);
  console.log(`Ouvrir le profil démo : https://saam-market-intelligence.vercel.app/carnet#${demoCode}`);
}

main().catch((err) => {
  console.error('Échec seed:demo :', err.message || err);
  process.exit(1);
});
