/** Publication LinkedIn : uniquement après validation humaine, jamais en automatique (politique IA de LinkedIn). */
const API = 'https://api.linkedin.com';
const version = () => process.env.LINKEDIN_VERSION || '202609';
const rest = (token: string, extra: Record<string, string> = {}) => ({
  authorization: 'Bearer ' + token, 'Linkedin-Version': version(), 'X-Restli-Protocol-Version': '2.0.0', ...extra,
});

export function authUrl(state: string): string {
  const p = new URLSearchParams({
    response_type: 'code', client_id: process.env.LINKEDIN_CLIENT_ID || '', redirect_uri: (process.env.APP_URL || '') + '/api/linkedin/callback',
    state, scope: 'openid profile w_member_social',
  });
  return 'https://www.linkedin.com/oauth/v2/authorization?' + p.toString();
}

export async function exchangeCode(code: string): Promise<{ access_token: string; expires_in: number }> {
  const r = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, client_id: process.env.LINKEDIN_CLIENT_ID || '', client_secret: process.env.LINKEDIN_CLIENT_SECRET || '', redirect_uri: (process.env.APP_URL || '') + '/api/linkedin/callback' }),
  });
  if (!r.ok) throw new Error('Connexion LinkedIn refusée (' + r.status + ')');
  return r.json();
}
export async function memberId(token: string): Promise<{ sub: string; name: string }> {
  const r = await fetch(API + '/v2/userinfo', { headers: { authorization: 'Bearer ' + token } });
  if (!r.ok) throw new Error('Profil LinkedIn illisible (' + r.status + ')');
  const j = await r.json();
  return { sub: j.sub, name: j.name || '' };
}

/** LinkedIn tronque le texte au premier caractère réservé non échappé : on les échappe (le # reste actif pour les hashtags). */
export const escapeCommentary = (t: string) => t.replace(/[\\|{}@\[\]()<>*_~]/g, (c) => '\\' + c);

async function post(token: string, body: unknown): Promise<string> {
  const r = await fetch(API + '/rest/posts', { method: 'POST', headers: rest(token, { 'content-type': 'application/json' }), body: JSON.stringify(body) });
  if (r.status !== 201) throw new Error('Publication refusée par LinkedIn (' + r.status + ')');
  return r.headers.get('x-restli-id') || '';
}
const base = (sub: string, text: string) => ({
  author: 'urn:li:person:' + sub, commentary: escapeCommentary(text), visibility: 'PUBLIC',
  distribution: { feedDistribution: 'MAIN_FEED', targetEntities: [], thirdPartyDistributionChannels: [] },
  lifecycleState: 'PUBLISHED', isReshareDisabledByAuthor: false,
});

export const publishText = (token: string, sub: string, text: string) => post(token, base(sub, text));

async function upload(token: string, path: 'images' | 'documents', sub: string, bytes: Uint8Array, mime: string): Promise<string> {
  const r = await fetch(`${API}/rest/${path}?action=initializeUpload`, { method: 'POST', headers: rest(token, { 'content-type': 'application/json' }), body: JSON.stringify({ initializeUploadRequest: { owner: 'urn:li:person:' + sub } }) });
  if (!r.ok) throw new Error('Préparation du téléversement refusée (' + r.status + ')');
  const v = (await r.json()).value;
  const put = await fetch(v.uploadUrl, { method: 'PUT', headers: { 'content-type': mime }, body: bytes as any });
  if (!put.ok) throw new Error('Téléversement refusé (' + put.status + ')');
  return v.image || v.document;
}
export async function publishImage(token: string, sub: string, text: string, image: Uint8Array, mime: string, alt: string) {
  const id = await upload(token, 'images', sub, image, mime);
  return post(token, { ...base(sub, text), content: { media: { id, altText: alt.slice(0, 300) } } });
}
export async function publishDocument(token: string, sub: string, text: string, pdf: Uint8Array, title: string) {
  const id = await upload(token, 'documents', sub, pdf, 'application/pdf');
  return post(token, { ...base(sub, text), content: { media: { title: title.slice(0, 200), id } } });
}
