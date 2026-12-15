import { memoryDb } from './db-memory';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;
/** Client serveur (clé service role). Ne jamais l'importer depuis un composant client. */
export function db(): SupabaseClient {
  // Mode test : base en mémoire (jamais en production).
  if (process.env.FPA_MEMORY_DB === '1' && !process.env.VERCEL) return memoryDb() as unknown as SupabaseClient;
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error('Supabase n’est pas configuré (NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY).');
    client = createClient(url, key, { auth: { persistSession: false } });
  }
  return client;
}
export const must = <T>(r: { data: T | null; error: { message: string } | null }, what: string): T => {
  if (r.error) throw new Error(`${what} : ${r.error.message}`);
  return r.data as T;
};
