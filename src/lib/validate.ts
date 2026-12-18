import { createHash } from 'node:crypto';
import { DAYS, FREQUENCIES, HOURS, LANGUAGES, TONES } from './settings';
import { clean, isPersonalProfile, linksFrom, normalizeLink, splitLinks, unreadable } from './text';

export type RawProfileInput = Record<string, string | undefined>;
export type ProfileInput = {
  startup: string; positioning: string; industry: string; keywordsRaw: string; topics: string;
  language: string; customLanguage: string; contentType: string; frequency: string; tone: string;
  publicLinks: string[]; days: number[]; time: string; times?: string[]; notebookId?: string;
};

const choice = (map: Record<string, string>, value: string | undefined) => (value && Object.hasOwn(map, value) ? map[value] : '');
export const hashCarnet = (code: string) => createHash('sha256').update(code.trim().toLowerCase()).digest('hex');
export const isCarnetCode = (code: unknown) => /^[a-f0-9]{32}$/.test(String(code || '').trim().toLowerCase());

/** Port de « 1b8. Valider le profil relu » : mêmes règles, mêmes messages. */
export function validateProfileInput(j: RawProfileInput): { valid: boolean; errors: string[]; input: ProfileInput } {
  const rawHour1 = j.hour1 || j.hour || '';
  const rawHour2 = j.hour2 || j.hour || '';
  const h1 = HOURS.includes(rawHour1) ? rawHour1 : '09:00';
  const h2 = HOURS.includes(rawHour2) ? rawHour2 : h1;
  const input: ProfileInput = {
    startup: clean(j.startup, 100),
    positioning: clean(j.pitch, 320),
    industry: clean(j.industry, 120),
    keywordsRaw: clean(j.keywords, 240),
    topics: clean(j.topics, 240),
    language: choice(LANGUAGES, j.language || 'Français'),
    customLanguage: clean(j.customLanguage, 70),
    contentType: 'LinkedIn post',
    frequency: choice(FREQUENCIES, j.frequency || 'Une seule fois'),
    tone: choice(TONES, j.tone || 'Clair et professionnel'),
    publicLinks: linksFrom(j.website, j.social),
    days: [DAYS.indexOf(j.day1 || '') + 1, DAYS.indexOf(j.day2 || '') + 1].filter(Boolean),
    time: h1,
    times: [h1, h2],
  };
  const errors: string[] = [];
  for (const [label, value] of [['Nom de l’entreprise', input.startup], ['Pitch', input.positioning], ['Secteur', input.industry], ['Mots-clés', input.keywordsRaw], ['Sujets à suivre', input.topics]] as const) {
    if (unreadable(value)) errors.push(label + ' : remplacez la saisie par des informations compréhensibles sur votre activité.');
  }
  const code = String(j.carnet || '').trim().toLowerCase();
  if (!isCarnetCode(code)) errors.push('Le code du carnet doit comporter 32 caractères.');
  else input.notebookId = hashCarnet(code);
  if (!input.tone) errors.push('Sélectionnez un ton dans la liste.');
  if (input.frequency === 'Twice per week' && (!HOURS.includes(rawHour1) || !HOURS.includes(rawHour2))) errors.push('Choisissez une heure de veille.');
  const links = [j.website, ...splitLinks(j.social)].filter(Boolean) as string[];
  if (links.some((x) => !normalizeLink(x))) errors.push('Vérifiez vos liens publics ou retirez les adresses incorrectes.');
  if (new Set(links.map(normalizeLink).filter(Boolean)).size > 4) errors.push('Gardez au maximum quatre liens au total.');
  if (input.publicLinks.some(isPersonalProfile)) errors.push('Utilisez des pages d’entreprise (par exemple linkedin.com/company/…), pas des profils personnels.');
  if (!/[\p{L}\p{N}]/u.test(input.startup)) errors.push('Renseignez le nom de votre entreprise.');
  if (!input.language || (input.language === 'Other' && !input.customLanguage)) errors.push('Choisissez une langue de rédaction ou saisissez-la dans « Autre langue ».');
  if (!input.frequency) errors.push('Choisissez une fréquence de veille.');
  if (input.frequency === 'Twice per week' && (input.days.length !== 2 || input.days[0] === input.days[1])) errors.push('Choisissez deux jours de veille différents.');
  return { valid: errors.length === 0, errors, input };
}

export type Profile = {
  profile_key: string; startup_name: string; competitors: string[]; language: string; language_choice: string;
  content_type: string; frequency: string; timezone: string; schedule: { days: number[]; time: string; times?: string[] };
  positioning?: string; industry?: string; keywords?: string[]; topics?: string; tone?: string; public_links?: string[];
};

/** Port de « 1c. Build JSON profile ». */
export function buildProfile(d: ProfileInput): { profile: Profile; query: string; persist: boolean; trigger: 'manual' } {
  const keywords = [...new Set(d.keywordsRaw.split(',').map((v) => v.trim()).filter(Boolean))];
  const language = d.language === 'Other' ? d.customLanguage : d.language;
  const pairs = d.days.length === 2
    ? [
        { day: d.days[0], time: d.times?.[0] || d.time },
        { day: d.days[1], time: d.times?.[1] || d.time },
      ].sort((a, b) => a.day - b.day)
    : [{ day: 1, time: d.time }, { day: 4, time: d.time }];
  const profile: Profile = {
    profile_key: 'book-' + d.notebookId,
    startup_name: d.startup,
    competitors: [],
    language, language_choice: d.language, content_type: d.contentType,
    frequency: d.frequency, timezone: 'Europe/Paris',
    schedule: { days: pairs.map((p) => p.day), time: pairs[0].time, times: pairs.map((p) => p.time) },
  };
  if (d.positioning) profile.positioning = d.positioning;
  if (d.industry) profile.industry = d.industry;
  if (keywords.length) profile.keywords = keywords;
  if (d.topics) profile.topics = d.topics;
  if (d.tone) profile.tone = d.tone;
  if (d.publicLinks.length) profile.public_links = d.publicLinks;
  const market = [d.industry, ...d.topics.split(',').map((v) => v.trim()), ...keywords].filter(Boolean).slice(0, 4);
  const subject = d.startup.replace(/["\\]/g, ' ').trim();
  const search = market.length ? market.slice(0, 2).join(' ') : d.positioning.slice(0, 170);
  const query = (search ? search : '"' + subject + '" actualités').slice(0, 380);
  return { profile, query, persist: d.frequency === 'Twice per week', trigger: 'manual' };
}
