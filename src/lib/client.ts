'use client';
/** Aides côté navigateur : le code du carnet et le code d'invitation restent dans le navigateur (localStorage). */
const safe = {
  get: (k: string) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* stockage indisponible */ } },
  del: (k: string) => { try { localStorage.removeItem(k); } catch { /* idem */ } },
};
export const store = {
  carnet: () => safe.get('fpa.carnet'),
  setCarnet: (v: string) => {
    safe.set('fpa.carnet', v);
    const owner = safe.get('fpa.owner');
    if (owner && v) safe.set('fpa.carnet.' + owner, v);
  },
  clearCarnet: () => safe.del('fpa.carnet'),
  syncOwner: (userId: string) => {
    if (!userId) return;
    const prevOwner = safe.get('fpa.owner');
    const current = safe.get('fpa.carnet');
    const hashCode = typeof window !== 'undefined' ? window.location.hash.replace(/^#/, '').trim() : '';
    if (prevOwner && prevOwner !== userId) {
      if (current && current !== hashCode) safe.set('fpa.carnet.' + prevOwner, current);
      const saved = safe.get('fpa.carnet.' + userId);
      if (saved) safe.set('fpa.carnet', saved);
      else if (!hashCode) safe.del('fpa.carnet');
    } else if (!prevOwner) {
      const saved = safe.get('fpa.carnet.' + userId);
      if (saved) safe.set('fpa.carnet', saved);
      else if (current && current !== hashCode) safe.del('fpa.carnet');
    }
    safe.set('fpa.owner', userId);
  },
  signOutClear: () => {
    const owner = safe.get('fpa.owner');
    const current = safe.get('fpa.carnet');
    if (owner && current) safe.set('fpa.carnet.' + owner, current);
    safe.del('fpa.carnet');
    safe.del('fpa.owner');
  },
  invite: () => safe.get('fpa.invite'), setInvite: (v: string) => safe.set('fpa.invite', v),
};

export function newCarnetCode(): string {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

export class ApiFailure extends Error { constructor(message: string, public errors: string[] = [], public status = 0) { super(message); } }

const BY_STATUS: Record<number, string> = {
  400: 'Certaines informations sont à corriger. Vérifiez les champs signalés.',
  401: 'Votre session n’est plus active. Reconnectez-vous ou rechargez la page.',
  404: 'Ce contenu n’existe plus. Les lancements sont supprimés au bout de 30 jours.',
  409: 'Cette étape a déjà été faite. Actualisez la page pour voir où en est votre contenu.',
  422: 'Cette action n’a pas pu aboutir. Vérifiez les points signalés, puis réessayez.',
  429: 'Trop de demandes pour le moment. Patientez un peu avant de réessayer.',
  503: 'Le service n’est pas disponible pour l’instant. Vos informations sont conservées : réessayez dans une minute.',
};

/** Appel d'API : toute erreur devient un message qui dit ce qui s'est passé et ce qu'on peut faire. */
export async function api<T = any>(path: string, opts: { method?: string; body?: unknown; carnet?: string } = {}): Promise<T> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  const carnet = opts.carnet ?? store.carnet();
  if (carnet) headers['x-carnet'] = carnet;
  if (store.invite()) headers['x-invite'] = store.invite();
  let r: Response;
  try {
    r = await fetch(path, { method: opts.method || (opts.body ? 'POST' : 'GET'), headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
  } catch {
    throw new ApiFailure('Impossible de joindre le service. Vérifiez votre connexion, puis réessayez. Ce que vous avez saisi est conservé.', [], 0);
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const fallback = BY_STATUS[r.status] || (r.status >= 500 ? 'Le service a rencontré un problème. Réessayez dans une minute ; si cela continue, utilisez « Donner un avis ».' : 'Une erreur est survenue. Réessayez.');
    throw new ApiFailure(data.error || data.errors?.[0] || fallback, data.errors || [], r.status);
  }
  return data as T;
}

/** Retour libre ou réponse à un micro-sondage (aucun identifiant envoyé). */
export const sendFeedback = (body: Record<string, unknown>) => fetch('/api/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(async (r) => {
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiFailure(d.error || 'Votre retour n’a pas pu être envoyé. Réessayez dans un instant.', [], r.status);
});

export async function download(path: string, filename: string) {
  const r = await fetch(path, { headers: { 'x-carnet': store.carnet() } });
  if (!r.ok) throw new ApiFailure('Le fichier n’a pas pu être téléchargé. Réessayez ; s’il est introuvable, relancez la validation.', [], r.status);
  const url = URL.createObjectURL(await r.blob());
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** Convertit une diapositive SVG en PNG 1080 x 1080 et la télécharge. */
export async function downloadSlidePng(svg: string, filename: string) {
  const img = new Image();
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  await new Promise<void>((ok, ko) => { img.onload = () => ok(); img.onerror = () => ko(new Error('Image illisible')); img.src = url; });
  const c = document.createElement('canvas'); c.width = c.height = 1080;
  c.getContext('2d')!.drawImage(img, 0, 0);
  URL.revokeObjectURL(url);
  const blob: Blob = await new Promise((ok) => c.toBlob((b) => ok(b!), 'image/png'));
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click();
}
