export type NewsletterSource = { url: string; claim?: string };

export type BentoNewsletterInput = {
  title: string;
  text: string;
  company: string;
  sources: NewsletterSource[];
  dateLabel?: string;
  imageUrl?: string;
  unsubscribeUrl?: string;
  ctaUrl?: string;
};

function esc(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function extractKeyStat(text: string): string {
  const m = text.match(/(\d+(?:[.,]\d+)?\s?(?:%|€|M€|Md€|ans|mois|jours|heures|k|x))/i);
  return m ? m[1] : 'À retenir';
}

function hostOf(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; }
}

/**
 * Construit une newsletter HTML bento de 600 px compatible Gmail, Outlook et Apple Mail.
 * Charte Newsjacking : #6b3fd4, #efeafb, #e2d8f8, #18181b, #5e5e66, #f5f5f7, touche #FF645B.
 */
export function buildBentoNewsletter(input: BentoNewsletterInput): { html: string; plainText: string } {
  const paragraphs = input.text
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  const intro = paragraphs[0] || input.text.slice(0, 240);
  const impact = paragraphs.slice(1).join('\n\n') || intro;
  const keyStat = extractKeyStat(input.text);
  const firstSource = input.sources[0]?.url || 'https://saam-market-intelligence.vercel.app';
  const sourceDomain = hostOf(firstSource);
  const company = input.company || 'votre entreprise';
  const dateLabel = input.dateLabel || new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
  const unsub = input.unsubscribeUrl || 'https://saam-market-intelligence.vercel.app/carnet';
  const ctaUrl = input.ctaUrl || firstSource;

  const imgBlock = input.imageUrl
    ? `<tr><td style="padding:14px 0 0;"><img src="${esc(input.imageUrl)}" alt="${esc(input.title)}" width="544" style="display:block;width:100%;max-width:544px;height:auto;border-radius:16px;border:0;" /><p style="margin:6px 0 0;font-size:12px;color:#5e5e66;">Image générée par IA</p></td></tr>`
    : '';

  const sourcesHtml = input.sources.length
    ? input.sources.map((s) => `<a href="${esc(s.url)}" style="color:#6b3fd4;text-decoration:underline;">${esc(hostOf(s.url))}</a>`).join(' &middot; ')
    : `<a href="${esc(firstSource)}" style="color:#6b3fd4;text-decoration:underline;">${esc(sourceDomain)}</a>`;

  const html = `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="color-scheme" content="light dark" />
  <title>${esc(input.title)}</title>
  <style>
    @media only screen and (max-width: 620px) {
      .bento-wrap { width: 100% !important; padding: 12px !important; }
      .bento-col { display: block !important; width: 100% !important; padding: 0 0 12px 0 !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#f5f5f7;color:#18181b;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text',Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f5f5f7;">
    <tr>
      <td align="center" style="padding:24px 12px;">
        <table role="presentation" class="bento-wrap" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;">
          <!-- 1. En-tête -->
          <tr>
            <td style="padding:0 0 14px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="left" valign="middle">
                    <img src="https://saam-market-intelligence.vercel.app/brand/horizontal-nuit.png" alt="Newsjacking" width="136" height="28" style="display:block;border:0;height:auto;" />
                  </td>
                  <td align="right" valign="middle" style="font-size:13px;color:#5e5e66;">${esc(dateLabel)}</td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- 2. Grand bloc principal -->
          <tr>
            <td style="padding:0 0 14px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#ffffff;border:1px solid #e2e2e8;border-radius:24px;box-shadow:0 1px 2px rgba(0,0,0,0.04);">
                <tr>
                  <td style="padding:26px 28px;">
                    <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.04em;color:#6b3fd4;text-transform:uppercase;">Veille ${esc(company)}</p>
                    <h1 style="margin:0;font-size:24px;line-height:1.25;font-weight:700;color:#18181b;">${esc(input.title)}</h1>
                    ${imgBlock ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${imgBlock}</table>` : ''}
                    <p style="margin:14px 0 0;font-size:15px;line-height:1.55;color:#5e5e66;">${esc(intro)}</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- 3. Deux petits carrés côte à côte -->
          <tr>
            <td style="padding:0 0 14px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td class="bento-col" width="49%" valign="top" style="padding-right:7px;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#efeafb;border:1px solid #e2d8f8;border-radius:24px;">
                      <tr>
                        <td style="padding:20px 22px;">
                          <span style="display:inline-block;padding:3px 10px;border-radius:9999px;background-color:#FF645B;color:#ffffff;font-size:12px;font-weight:700;">Repère clé</span>
                          <p style="margin:12px 0 0;font-size:26px;line-height:1.15;font-weight:700;color:#18181b;">${esc(keyStat)}</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td class="bento-col" width="49%" valign="top" style="padding-left:7px;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#ffffff;border:1px solid #e2e2e8;border-radius:24px;">
                      <tr>
                        <td style="padding:20px 22px;">
                          <p style="margin:0;font-size:12px;font-weight:600;color:#5e5e66;">Source citée</p>
                          <p style="margin:10px 0 0;font-size:15px;line-height:1.4;font-weight:600;color:#18181b;">
                            <a href="${esc(firstSource)}" style="color:#6b3fd4;text-decoration:underline;">${esc(sourceDomain)}</a>
                          </p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- 4. Ce que ça change pour vous -->
          <tr>
            <td style="padding:0 0 14px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#ffffff;border:1px solid #e2e2e8;border-radius:24px;">
                <tr>
                  <td style="padding:24px 28px;">
                    <h2 style="margin:0 0 10px;font-size:18px;line-height:1.3;font-weight:700;color:#18181b;">Ce que ça change pour vous</h2>
                    <p style="margin:0;font-size:15px;line-height:1.6;color:#18181b;white-space:pre-line;">${esc(impact)}</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- 5. Appel à l'action -->
          <tr>
            <td style="padding:0 0 18px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#e2d8f8;border-radius:24px;">
                <tr>
                  <td style="padding:22px 28px;" align="left">
                    <p style="margin:0 0 14px;font-size:15px;line-height:1.5;font-weight:600;color:#18181b;">Consulter l’article d’origine et partager votre analyse.</p>
                    <a href="${esc(ctaUrl)}" style="display:inline-block;padding:12px 22px;border-radius:12px;background-color:#6b3fd4;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;">Lire la source complète</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- 6. Pied de page -->
          <tr>
            <td style="padding:4px 8px;font-size:12px;line-height:1.55;color:#5e5e66;">
              <p style="margin:0 0 6px;">Sources : ${sourcesHtml}</p>
              <p style="margin:0 0 6px;">Rédigé avec l’aide d’une IA, relu et validé par ${esc(company)}.</p>
              <p style="margin:0;"><a href="${esc(unsub)}" style="color:#6b3fd4;text-decoration:underline;">Gérer mes préférences ou me désinscrire</a></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const plainText = [
    `${input.title} (${dateLabel})`,
    '',
    intro,
    '',
    'Ce que ça change pour vous :',
    impact,
    '',
    `Source : ${firstSource}`,
    `Rédigé avec l’aide d’une IA, relu et validé par ${company}.`,
    `Désinscription : ${unsub}`,
  ].join('\n');

  return { html, plainText };
}
