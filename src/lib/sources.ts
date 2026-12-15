/** Port de « 2a/2c/2d » : tri des pages trouvées par la recherche, statut de date, texte exploitable. */
export type RawArticle = { articleId: string; url: string; title: string; publishedDate: string; rawContent: string; excerpt: string; score: number | null };
export type Reader = { publishedTime?: string; text?: string; content?: string; title?: string } | null;
export type CheckedArticle = {
  articleId: string; url: string; title: string; domain: string; publishedDate: string | null;
  dateStatus: 'ok' | 'doubtful' | 'ineligible'; eligible: boolean; reasons: string[];
  textSource: 'jina' | 'tavily_raw_content' | 'tavily_excerpt' | 'none'; score: number | null; text: string;
};

export function normUrl(value: string): string {
  const match = String(value || '').trim().match(/^https?:\/\/([^/?#]+)([^?#]*)(?:\?([^#]*))?/i);
  if (!match) return String(value || '').trim();
  const [, host, path, query = ''] = match;
  const params = query.split('&').filter((part) => part && !/^(utm_[^=]*|fbclid|gclid|msclkid|mc_cid|mc_eid|igshid|trk)(=|$)/i.test(part)).sort();
  return host.toLowerCase().replace(/^www\./, '').replace(/:443$/, '') + path.replace(/\/+$/, '') + (params.length ? '?' + params.join('&') : '');
}

export function checkArticle(args: {
  article: RawArticle; seen: string[]; reader: Reader; nowMs: number; searchWindow?: number; seenInRun: Set<string>;
}): CheckedArticle {
  const { article: a, seen, reader: jd, nowMs, seenInRun } = args;
  const searchWindow = args.searchWindow || 30;
  const reasons: string[] = [];
  let domain = '';
  let httpsOk = false;
  const um = String(a.url).match(/^https:\/\/([a-zA-Z0-9.-]+)(:[0-9]+)?([/?#]|$)/);
  if (um && um[1].indexOf('.') > 0 && um[1].indexOf('..') < 0 && !/\s/.test(a.url)) {
    httpsOk = true;
    domain = um[1].toLowerCase().replace(/^www\./, '');
  }
  const path = a.url.replace(/^https:\/\/[^/]+/i, '');
  if (/^https:\/\/(?:www\.)?apprentus\.[a-z.]+\/(?:cours-|private-lessons\/)/i.test(a.url) || /cours particuliers à domicile par nos professeurs|find (?:a |your )?(?:private )?tutor near you/i.test(a.title)) reasons.push('Annonce de cours, pas un article daté');
  if (/(^|\.)linkedin\.com$/.test(domain) && /\/(?:jobs|job)\b/i.test(path)) reasons.push('Offre d’emploi, pas une actualité éditoriale');
  if (/(^|\.)(indeed\.[a-z.]+|glassdoor\.[a-z.]+|welcometothejungle\.com)$/.test(domain) && /\/(?:jobs|job|viewjob|emplois)(?:[/?#]|$)/i.test(path)) reasons.push('Offre d’emploi, pas une actualité éditoriale');
  if (/\/(?:catalogue-formations|formations|explorer-metiers|fiche-metier|emploi|topic)(?:[/?#]|$)/i.test(path) || /\b(?:fiche de poste|user ratings\s*&\s*feedback)\b/i.test(a.title)) {
    reasons.push('Catalogue de formation, fiche de poste ou page d’avis, sans événement éditorial');
  }
  if (!httpsOk) reasons.push('L’adresse n’est pas une URL HTTPS valide');
  const pagePath = path.split(/[?#]/)[0].replace(/\/+$/, '').toLowerCase();
  const legalOrFaq = /(privacy|confidentialit|mentions-legales|legal-notice|cookie-policy|terms-of|conditions-generales|\bcgu\b|\bcgv\b|faq|questions-frequentes)/;
  const vendorSegment = /(?:^|\/)(products?|produits?|shop|boutique|store|pricing|tarifs|contact|about|a-propos|qui-sommes-nous)(?:\/|\.html?|$)/;
  const isHome = /^(\/[a-z]{2}(-[a-z]{2})?)?$/.test(pagePath);
  if (isHome || legalOrFaq.test(pagePath) || vendorSegment.test(pagePath) || /(^|\.)(play\.google\.com|apps\.apple\.com|amazon\.[a-z.]+)$/.test(domain) || /(privacy policy|politique de confidentialit|questions fréquentes|\bfaq\b|applis sur google play|conditions générales)/i.test(a.title || '')) {
    reasons.push('Page vendeur, légale, FAQ ou page d’accueil : pas un article daté');
  }
  if (domain === 'tavily.com' && /^https:\/\/(?:www\.)?tavily\.com\/knowledge(?:\/|$)/i.test(a.url)) reasons.push('Fiche d’annuaire, pas un article');
  const key = normUrl(a.url);
  if (seen.map(normUrl).indexOf(key) >= 0) reasons.push('Sujet déjà présenté à ce fondateur (aucune nouvelle source)');

  const sourceDate = jd?.publishedTime;
  const rawDate = sourceDate && Number.isFinite(Date.parse(sourceDate)) ? sourceDate : a.publishedDate || '';
  let dateStatus: CheckedArticle['dateStatus'] = 'doubtful';
  let iso: string | null = null;
  if (rawDate) {
    const t = Date.parse(rawDate);
    if (!isNaN(t)) {
      iso = new Date(t).toISOString();
      if (t > nowMs + 5 * 60 * 1000) { dateStatus = 'ineligible'; reasons.push('Date de publication dans le futur'); }
      else if (nowMs - t > searchWindow * 86400000) { dateStatus = 'ineligible'; reasons.push('Date de publication hors de la fenêtre de recherche'); }
      else dateStatus = 'ok';
    }
  }
  let text = '';
  let textSource: CheckedArticle['textSource'] = 'none';
  const jt = [jd?.text, jd?.content].filter((v): v is string => typeof v === 'string').map((v) => v.trim()).find((v) => v.length >= 300) || '';
  if (jt.length >= 300) { text = jt; textSource = 'jina'; }
  else if ((a.rawContent || '').trim().length >= 300) { text = a.rawContent.trim(); textSource = 'tavily_raw_content'; }
  else if (a.excerpt.length >= 200) { text = a.excerpt; textSource = 'tavily_excerpt'; }
  if (!text) reasons.push('Aucun texte exploitable (lecture Jina, contenu Tavily et extrait absents ou trop courts)');
  if (!reasons.length) {
    if (seenInRun.has(key)) reasons.push('URL en double dans cette recherche');
    else seenInRun.add(key);
  }
  return { articleId: a.articleId, url: a.url, title: a.title || jd?.title || domain, domain, publishedDate: iso, dateStatus, eligible: reasons.length === 0, reasons, textSource, score: a.score, text: text.slice(0, 4000) };
}

export function groupArticles(articles: CheckedArticle[]) {
  const hasDated = articles.some((a) => a.eligible && a.dateStatus === 'ok');
  if (hasDated) {
    for (const article of articles) {
      if (article.eligible && article.dateStatus === 'doubtful') {
        article.eligible = false;
        article.reasons.push('Date non vérifiée et sources datées exploitables disponibles.');
      }
    }
  }
  const usable = articles.filter((a) => a.eligible);
  articles.sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0) || (Date.parse(b.publishedDate || '') || 0) - (Date.parse(a.publishedDate || '') || 0));
  return { articles, usable_count: usable.length, doubtful_count: usable.filter((a) => a.dateStatus === 'doubtful').length };
}
