import { createCipheriv, createDecipheriv, randomBytes, timingSafeEqual } from 'node:crypto';

const key = () => {
  const hex = process.env.TOKEN_KEY || '';
  if (!/^[a-f0-9]{64}$/i.test(hex)) throw new Error('TOKEN_KEY doit contenir 64 caractères hexadécimaux.');
  return Buffer.from(hex, 'hex');
};
/** Chiffrement AES-256-GCM des jetons LinkedIn : jamais stockés en clair. */
export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), data].map((b) => b.toString('base64')).join('.');
}
export function decrypt(blob: string): string {
  const [iv, tag, data] = blob.split('.').map((s) => Buffer.from(s, 'base64'));
  const d = createDecipheriv('aes-256-gcm', key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(data), d.final()]).toString('utf8');
}
export function safeEqual(a: string, b: string): boolean {
  const A = Buffer.from(a), B = Buffer.from(b);
  return A.length === B.length && timingSafeEqual(A, B);
}
