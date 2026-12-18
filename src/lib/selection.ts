import { FORMATS, LANGS_RUN } from './settings';

const LANG_FR: Record<string, string> = { 'Français': 'French', 'Anglais': 'English', 'Allemand': 'German', 'Italien': 'Italian', 'Espagnol': 'Spanish', 'Autre': 'Other' };

export type SelectionInput = { angle: string; note?: string; format: string; language?: string; customLanguage?: string; confirmed?: boolean };

/** Port de « 4a. Read selection » : contrôle le choix du fondateur contre ce que le code a vérifié. */
export function readSelection(cp: { ctx: any; shortlist: any; articles: any[] }, f: SelectionInput) {
  const ctx = cp.ctx, sl = cp.shortlist;
  const angleLabel = String(f.angle || '').trim();
  if (['Abort', 'Arrêter ici'].includes(angleLabel)) return { valid: false, aborted: true, problems: [] as string[], ctx };
  const note = String(f.note || '').trim().slice(0, 600);
  const format = String(f.format || '').trim();
  const profileChoice = String(ctx?.profile?.language_choice || ctx?.profile?.language || 'French').trim();
  const rawLang = String(f.language || profileChoice).trim();
  let language = LANG_FR[rawLang] || rawLang;
  const custom = String(f.customLanguage || (profileChoice === 'Other' ? ctx?.profile?.language || '' : '')).trim().slice(0, 70);
  const problems: string[] = [];
  const angle = sl.angles.find((a: any) => a.label === angleLabel);
  if (!angle) problems.push('Choisissez un des angles proposés.');
  if (!(FORMATS as readonly string[]).includes(format)) problems.push('Type de contenu inconnu.');
  if (!LANGS_RUN.includes(language)) problems.push('Langue de rédaction inconnue.');
  if (language === 'Other') { if (!custom) problems.push('Une langue personnalisée est requise quand vous choisissez Autre.'); else language = custom; }
  const known: Record<string, any> = {};
  cp.articles.forEach((a) => { known[a.articleId] = a; });
  let refs: any[] = [], doubtful: any[] = [];
  if (angle) {
    refs = angle.articleRefs;
    if (!refs.length) problems.push('L’angle choisi n’a aucune référence valide.');
    refs.forEach((r) => { if (!known[r.articleId]) problems.push('La référence ' + r.articleId + ' n’est pas une source vérifiée.'); });
    doubtful = refs.filter((r) => r.dateStatus === 'doubtful');
    if (doubtful.length && !f.confirmed) problems.push('Vérifiez la date de la source avant de choisir cet angle.');
  }
  const authorizedArticles = refs.filter((r) => known[r.articleId]).map((r) => known[r.articleId]);
  return {
    valid: problems.length === 0, aborted: false, problems, ctx,
    selection: { angle, angleLabel, note, format, language, doubtfulIds: doubtful.map((d) => d.articleId), doubtfulConfirmed: doubtful.length ? !!f.confirmed : null },
    authorizedArticles,
  };
}
