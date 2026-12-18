import { createHash } from 'node:crypto';
import { DAYS, FREQUENCIES, HOURS, isRecurringFrequency, LANGUAGES, TONES } from './settings';
import { computeEndDateIso } from './schedule';
import { clean, isPersonalProfile, linksFrom, normalizeLink, splitLinks, unreadable } from './text';

export type RawProfileInput = Record<string, string | undefined>;
export type ProfileInput = {
  startup: string; positioning: string; industry: string; keywordsRaw: string; topics: string;
  language: string; customLanguage: string; contentType: string; frequency: string; tone: string;
  publicLinks: string[]; days: number[]; time: string; times?: string[];
  dayOfMonth?: number; durationMonths?: number; endDate?: string; onceDate?: string; notebookId?: string;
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
  const freq = choice(FREQUENCIES, j.frequency || 'Une seule fois');
  const d1 = DAYS.indexOf(j.day1 || '') + 1;
  const d2 = DAYS.indexOf(j.day2 || '') + 1;
  const customDays = [...new Set(
    String(j.customDays || '')
      .split(',')
      .map((s) => s.trim())
      .map((s) => {
        const n = parseInt(s, 10);
        if (Number.isFinite(n) && n >= 1 && n <= 7) return n;
        const idx = DAYS.indexOf(s);
        return idx >= 0 ? idx + 1 : 0;
      })
      .filter((n) => n >= 1 && n <= 7),
  )].sort((a, b) => a - b);
  const days = freq === 'Weekly'
    ? (d1 ? [d1] : [])
    : freq === 'Custom'
      ? customDays
      : [d1, d2].filter(Boolean);
  const rawMonthDay = parseInt(String(j.dayOfMonth || '1'), 10);
  const dayOfMonth = Number.isFinite(rawMonthDay) ? Math.min(31, Math.max(1, rawMonthDay)) : 1;
  const rawDuration = parseInt(String(j.durationMonths || '0'), 10);
  const durationMonths = Number.isFinite(rawDuration) && rawDuration >= 1 && rawDuration <= 6 ? rawDuration : 0;
  const endDate = isRecurringFrequency(freq) && durationMonths > 0
    ? (j.endDate && /^\d{4}-\d{2}-\d{2}$/.test(j.endDate) ? j.endDate : computeEndDateIso(durationMonths))
    : undefined;
  const onceScheduled = freq === 'Run once' && j.onceMode === 'scheduled';
  const onceDate = onceScheduled && j.onceDate && /^\d{4}-\d{2}-\d{2}$/.test(j.onceDate) ? j.onceDate : undefined;

  const input: ProfileInput = {
    startup: clean(j.startup, 100),
    positioning: clean(j.pitch, 320),
    industry: clean(j.industry, 120),
    keywordsRaw: clean(j.keywords, 240),
    topics: clean(j.topics, 240),
    language: choice(LANGUAGES, j.language || 'Français'),
    customLanguage: clean(j.customLanguage, 70),
    contentType: 'LinkedIn post',
    frequency: freq,
    tone: choice(TONES, j.tone || 'Clair et professionnel'),
    publicLinks: linksFrom(j.website, j.social),
    days,
    time: h1,
    times: freq === 'Twice per week' ? [h1, h2] : freq === 'Custom' ? days.map(() => h1) : [h1],
    dayOfMonth: freq === 'Monthly' ? dayOfMonth : undefined,
    durationMonths: isRecurringFrequency(freq) ? durationMonths : 0,
    endDate,
    onceDate,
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
  if ((input.frequency === 'Weekly' || input.frequency === 'Monthly' || input.frequency === 'Custom' || onceScheduled) && !HOURS.includes(rawHour1)) errors.push('Choisissez une heure de veille.');
  const links = [j.website, ...splitLinks(j.social)].filter(Boolean) as string[];
  if (links.some((x) => !normalizeLink(x))) errors.push('Vérifiez vos liens publics ou retirez les adresses incorrectes.');
  if (new Set(links.map(normalizeLink).filter(Boolean)).size > 4) errors.push('Gardez au maximum quatre liens au total.');
  if (input.publicLinks.some(isPersonalProfile)) errors.push('Utilisez des pages d’entreprise (par exemple linkedin.com/company/…), pas des profils personnels.');
  if (!/[\p{L}\p{N}]/u.test(input.startup)) errors.push('Renseignez le nom de votre entreprise.');
  if (!input.language || (input.language === 'Other' && !input.customLanguage)) errors.push('Choisissez une langue de rédaction ou saisissez-la dans « Autre langue ».');
  if (!input.frequency) errors.push('Choisissez une fréquence de veille.');
  if (input.frequency === 'Twice per week' && (input.days.length !== 2 || input.days[0] === input.days[1])) errors.push('Choisissez deux jours de veille différents.');
  if (input.frequency === 'Weekly' && input.days.length !== 1) errors.push('Choisissez un jour de veille.');
  if (input.frequency === 'Custom' && input.days.length < 1) errors.push('Sélectionnez au moins un jour de veille pour le planning personnalisé.');
  if (onceScheduled && !onceDate) errors.push('Choisissez une date pour planifier ce lancement unique.');
  return { valid: errors.length === 0, errors, input };
}

export type Profile = {
  profile_key: string; startup_name: string; competitors: string[]; language: string; language_choice: string;
  content_type: string; frequency: string; timezone: string;
  schedule: { days: number[]; time: string; times?: string[]; dayOfMonth?: number; durationMonths?: number; endDate?: string; onceDate?: string };
  positioning?: string; industry?: string; keywords?: string[]; topics?: string; tone?: string; public_links?: string[];
};

/** Port de « 1c. Build JSON profile ». */
export function buildProfile(d: ProfileInput): { profile: Profile; query: string; persist: boolean; trigger: 'manual' } {
  const keywords = [...new Set(d.keywordsRaw.split(',').map((v) => v.trim()).filter(Boolean))];
  const language = d.language === 'Other' ? d.customLanguage : d.language;
  let schedule: Profile['schedule'];
  if (d.frequency === 'Weekly') {
    schedule = { days: [d.days[0] || 1], time: d.time, times: [d.time] };
  } else if (d.frequency === 'Monthly') {
    schedule = { days: [], time: d.time, times: [d.time], dayOfMonth: d.dayOfMonth || 1 };
  } else if (d.frequency === 'Run once' && d.onceDate) {
    schedule = { days: [], time: d.time, times: [d.time], onceDate: d.onceDate };
  } else if (d.frequency === 'Custom') {
    const sorted = [...new Set(d.days.filter((n) => n >= 1 && n <= 7))].sort((a, b) => a - b);
    const activeDays = sorted.length ? sorted : [1, 3, 5];
    schedule = { days: activeDays, time: d.time, times: activeDays.map(() => d.time) };
  } else {
    const pairs = d.days.length === 2
      ? [
          { day: d.days[0], time: d.times?.[0] || d.time },
          { day: d.days[1], time: d.times?.[1] || d.time },
        ].sort((a, b) => a.day - b.day)
      : [{ day: 1, time: d.time }, { day: 4, time: d.time }];
    schedule = { days: pairs.map((p) => p.day), time: pairs[0].time, times: pairs.map((p) => p.time) };
  }
  if (d.durationMonths && d.durationMonths > 0) {
    schedule.durationMonths = d.durationMonths;
    if (d.endDate) schedule.endDate = d.endDate;
  }

  const profile: Profile = {
    profile_key: 'book-' + d.notebookId,
    startup_name: d.startup,
    competitors: [],
    language, language_choice: d.language, content_type: d.contentType,
    frequency: d.frequency, timezone: 'Europe/Paris',
    schedule,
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
  return { profile, query, persist: isRecurringFrequency(d.frequency) || Boolean(d.onceDate), trigger: 'manual' };
}
