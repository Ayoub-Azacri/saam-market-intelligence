// Faux Tavily, Jina, Groq et Cloudflare pour tester sans dépenser de crédits. Port 3998.
import http from 'node:http';
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const SITE = 'FactuFacile aide les artisans du bâtiment à envoyer leurs factures électroniques sans erreur. Notre logiciel simple prépare les factures conformes et les relances de paiement. '.repeat(3);
const ARTICLE = 'Le ministère de l’Économie a publié le calendrier de la facture électronique. Les petites entreprises du bâtiment devront recevoir les factures électroniques dès septembre 2026. Une plateforme agréée sera nécessaire pour l’émission. Les artisans peuvent préparer leurs outils dès maintenant. '.repeat(2);
const body = (req) => new Promise((ok) => { let d = ''; req.on('data', (c) => (d += c)); req.on('end', () => { try { ok(JSON.parse(d || '{}')); } catch { ok({}); } }); });
const send = (res, o, code = 200) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
let n = 0;
const HOOKS = ['Le calendrier de la facture électronique est enfin connu pour les artisans', 'Plateforme agréée : ce que les artisans doivent regarder avant de choisir', 'Septembre 2026 approche : réorganiser ses devis et ses encaissements', 'Relances de paiement : rester serein face aux nouvelles règles de facturation', 'Chantiers et trésorerie : ce que change la réception des factures', 'Comptable et artisan : qui prépare quoi avant l’échéance', 'Petites entreprises du bâtiment : un délai court pour s’équiper', 'Logiciel de devis : trois questions à poser avant de signer', 'Factures reçues en retard : un risque nouveau pour les artisans', 'Mentions obligatoires : la liste à vérifier sur chaque facture', 'Sous-traitance : qui émet la facture électronique sur un chantier', 'Archivage des factures : ce que prévoit le calendrier officiel'];
http.createServer(async (req, res) => {
  const u = req.url || '';
  if (u === '/search') {
    const d = new Date(Date.now() - 4 * 86400000).toISOString();
    return send(res, { results: [
      { url: 'https://editeur-logiciel.fr/pricing', title: 'Nos tarifs', content: 'Choisissez votre offre.', raw_content: ARTICLE, score: 0.95, published_date: d },
      { url: 'https://presse-batiment.fr/2026/facture-electronique-calendrier', title: 'Facture électronique : le calendrier est confirmé', content: ARTICLE.slice(0, 250), raw_content: ARTICLE, score: 0.9, published_date: d },
      { url: 'https://blog-compta.fr/guide-facture', title: 'Guide complet de la facture', content: ARTICLE.slice(0, 250), raw_content: ARTICLE, score: 0.7 },
    ] });
  }
  if (u === '/extract') { const d = await body(req); return send(res, { results: (d.urls || []).map((url) => ({ url, raw_content: SITE })) }); }
  if (u.startsWith('/https://')) return send(res, { code: 200, data: { title: 'Page', text: ARTICLE, publishedTime: u.includes('presse-batiment') ? new Date(Date.now() - 4 * 86400000).toISOString() : undefined } });
  if (u.includes('/chat/completions')) {
    const d = await body(req); const sys = d.messages[0].content, user = d.messages[1].content;
    let out;
    if (/editorial strategist/.test(sys)) out = { formatRecommendation: { format: 'LinkedIn post', reason: 'Un fait précis et daté se prête bien à un post.' }, stories: [{ articleId: 'art-2', headline: 'Calendrier de la facture électronique confirmé', summary: 'Le ministère publie le calendrier pour les petites entreprises du bâtiment.', doubts: '' }], angles: [{ label: 'A', hook: HOOKS[(n * 2) % 12], stance: 'Préparer ses outils dès maintenant peut éviter la précipitation de septembre.', articleRefs: [{ articleId: 'art-2', explanation: 'Date de septembre 2026 et plateforme agréée' }] }, { label: 'B', hook: HOOKS[(n++ * 2 + 1) % 12], stance: 'Choisir une plateforme exige de comparer ce que chacune prend en charge.', articleRefs: [{ articleId: 'art-2', explanation: 'Plateforme agréée nécessaire' }] }] };
    else if (/content writer/.test(sys)) {
      const fmt = (user.match(/Format: ([^.]+?)\. Language/) || [])[1] || 'LinkedIn post';
      const sections = fmt === 'LinkedIn carousel' ? [['slide_1', 'Le ministère a publié le calendrier de la facture électronique.'], ['slide_2', 'Les petites entreprises du bâtiment devront recevoir des factures électroniques dès septembre 2026.'], ['slide_3', 'Préparez vos outils dès maintenant. Une plateforme agréée sera nécessaire pour émettre.']]
        : fmt === 'One-pager PDF' ? [['headline', 'Facture électronique : le calendrier'], ['key_facts', 'Réception obligatoire dès septembre 2026 pour les petites entreprises du bâtiment.'], ['takeaways', 'Préparer les outils dès maintenant.'], ['cta', 'Parlons de votre préparation.'], ['references', 'Ministère de l’Économie, calendrier publié.']]
        : [['hook', 'Le calendrier de la facture électronique est connu. « Nous allons tout simplifier » a affirmé un expert inconnu.'], ['body', 'Le ministère a publié le calendrier. Les petites entreprises du bâtiment devront recevoir des factures électroniques dès septembre 2026 — il faut s’y préparer.'], ['cta', 'Et vous, où en êtes-vous ?']];
      out = { title: 'Facture électronique : le calendrier', sections: sections.map(([key, text]) => ({ key, heading: '', body: text })), assetInstructions: 'Un atelier d’artisan avec un ordinateur portable ouvert sur un tableau de factures, lumière chaude, composition centrée.', sources: [{ claim: 'Calendrier publié par le ministère', evidenceId: 'S1-P1' }, { claim: 'Réception dès septembre 2026', evidenceId: 'S1-P2' }] };
    } else out = { name: 'FactuFacile', nameQuote: 'FactuFacile aide les artisans', pitch: 'Nous aidons les artisans du bâtiment à envoyer leurs factures électroniques sans erreur.', industry: 'Artisanat du bâtiment', keywords: ['facture électronique', 'artisan', 'bâtiment'], topics: ['réglementation facturation', 'calendrier des obligations'] };
    return send(res, { choices: [{ message: { content: JSON.stringify(out) } }] });
  }
  if (u.includes('/ai/run/')) return send(res, { result: { image: PNG }, success: true });
  send(res, { error: 'inconnu' }, 404);
}).listen(3998, () => console.log('mock providers :3998'));
