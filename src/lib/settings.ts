export const LANGUAGES: Record<string, string> = { 'Français': 'French', 'Anglais': 'English', 'Allemand': 'German', 'Italien': 'Italian', 'Espagnol': 'Spanish', 'Autre': 'Other' };
export const TONES: Record<string, string> = {
  'Clair et professionnel': 'Clair et professionnel, précis et accessible',
  'Conversationnel': 'Conversationnel, naturel et direct',
  'Pédagogique': 'Pédagogique, avec des explications concrètes',
  'Expert et analytique': 'Expert et analytique, orienté données',
  'Énergique': 'Énergique, avec un rythme dynamique',
};
export const FREQUENCIES: Record<string, string> = {
  'Une seule fois': 'Run once',
  'Une fois par semaine': 'Weekly',
  'Deux fois par semaine': 'Twice per week',
  'Une fois par mois': 'Monthly',
  'Personnalisée': 'Custom',
};
export const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
export const MONTH_DAYS = Array.from({ length: 31 }, (_, i) => String(i + 1));
export const DURATIONS = [
  { value: '0', label: 'En continu' },
  { value: '1', label: '1 mois' },
  { value: '2', label: '2 mois' },
  { value: '3', label: '3 mois' },
  { value: '4', label: '4 mois' },
  { value: '5', label: '5 mois' },
  { value: '6', label: '6 mois' },
] as const;
export const isRecurringFrequency = (freq: string) =>
  freq === 'Weekly' || freq === 'Twice per week' || freq === 'Monthly' || freq === 'Custom';
export const HOURS = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0') + ':00');

export const FORMATS = ['LinkedIn post', 'LinkedIn post + image', 'LinkedIn carousel', 'Blog article', 'Newsletter', 'One-pager PDF'] as const;
export type Format = (typeof FORMATS)[number];
export const FORMAT_LABELS: Record<string, string> = {
  'LinkedIn post': 'Post LinkedIn',
  'LinkedIn post + image': 'Post LinkedIn avec image',
  'LinkedIn carousel': 'Carrousel LinkedIn',
  'Blog article': 'Article de blog',
  'Newsletter': 'Newsletter',
  'One-pager PDF': 'Fiche PDF (une page)',
};
export const LANGS_RUN = ['English', 'French', 'German', 'Italian', 'Spanish', 'Other'];
export const SEARCH_WINDOW_DAYS = 30;
