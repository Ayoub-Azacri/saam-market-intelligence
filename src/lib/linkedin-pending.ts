import { decrypt, encrypt } from '@/lib/crypto';

export const LINKEDIN_PENDING_COOKIE = 'nj_li_pending';

export interface LinkedInTokenRecord {
  sub: string;
  name: string;
  token: string;
  expires_at: string;
}

const ALLOWED_RETURN_PATHS = ['/bienvenue', '/carnet', '/generer', '/inscription'] as const;

export function safeLinkedinReturnPath(raw: string | null | undefined): string {
  if (!raw) return '/carnet';
  const trimmed = raw.trim();
  if (ALLOWED_RETURN_PATHS.includes(trimmed as (typeof ALLOWED_RETURN_PATHS)[number])) {
    return trimmed;
  }
  return '/carnet';
}

export function encodePendingLinkedin(record: LinkedInTokenRecord): string {
  return encrypt(JSON.stringify(record));
}

export function decodePendingLinkedin(cookieValue: string | undefined): LinkedInTokenRecord | null {
  if (!cookieValue) return null;
  try {
    const parsed = JSON.parse(decrypt(cookieValue)) as Partial<LinkedInTokenRecord>;
    if (!parsed.sub || !parsed.token || !parsed.expires_at) return null;
    if (new Date(parsed.expires_at).getTime() <= Date.now()) return null;
    return {
      sub: String(parsed.sub),
      name: String(parsed.name || ''),
      token: String(parsed.token),
      expires_at: String(parsed.expires_at),
    };
  } catch {
    return null;
  }
}
