// @ts-nocheck
/** Base en mémoire qui imite la partie de l'API Supabase utilisée par l'application. Pour les tests et le mode démo hors ligne seulement. */
import { randomUUID } from 'node:crypto';

const T: Record<string, any[]> = { carnets: [], runs: [], seen_urls: [], approved: [], assets: [], publications: [], usage: [], feedback: [], events: [] };
const globalStore = globalThis as any;
const tables: Record<string, any[]> = (globalStore.__fpaMem ||= T);
const unique: Record<string, string[][]> = { carnets: [['profile_key']], runs: [['id']], seen_urls: [['profile_key', 'url']], approved: [['run_id']], publications: [['run_id', 'version']] };
const now = () => new Date().toISOString();

function defaults(table: string, row: any) {
  const r = { ...row };
  if (['assets', 'approved'].includes(table)) r.id ||= randomUUID();
  if (table === 'runs') { r.id ||= randomUUID(); r.status ||= 'running'; r.created_at ||= now(); r.updated_at ||= now(); r.expires_at ||= new Date(Date.now() + 30 * 864e5).toISOString(); r.slot_key ??= null; }
  if (table === 'carnets') { r.created_at ||= now(); r.last_activity ||= now(); r.watch_active ??= false; r.last_slot_key ??= null; r.linkedin ??= null; }
  if (table === 'approved') r.approved_at ||= now();
  if (table === 'seen_urls') r.first_seen ||= now();
  if (table === 'feedback') { r.id ||= randomUUID(); r.created_at ||= now(); }
  return r;
}
const violates = (table: string, row: any) => {
  const rows = tables[table];
  if (unique[table]?.some((cols) => rows.some((x) => cols.every((c) => x[c] === row[c])))) return true;
  if (table === 'runs' && row.slot_key && rows.some((x) => x.slot_key === row.slot_key)) return true;
  return false;
};
function cascade(table: string, removed: any[]) {
  if (table === 'carnets') for (const c of removed) { cascadeDelete('runs', (r) => r.profile_key === c.profile_key); for (const t of ['seen_urls', 'approved']) tables[t] = tables[t].filter((r) => r.profile_key !== c.profile_key); }
  if (table === 'runs') for (const c of removed) for (const t of ['assets', 'approved', 'publications']) tables[t] = tables[t].filter((r) => r.run_id !== c.id);
}
function cascadeDelete(table: string, pred: (r: any) => boolean) { const gone = tables[table].filter(pred); tables[table] = tables[table].filter((r) => !pred(r)); cascade(table, gone); }

class Q {
  op = 'select'; payload: any; filters: ((r: any) => boolean)[] = []; ord: any = null; lim = Infinity; mode = 'many'; opts: any = {};
  constructor(public table: string) {}
  select() { return this; }
  insert(p: any) { this.op = 'insert'; this.payload = p; return this; }
  update(p: any) { this.op = 'update'; this.payload = p; return this; }
  upsert(p: any, o: any = {}) { this.op = 'upsert'; this.payload = p; this.opts = o; return this; }
  delete() { this.op = 'delete'; return this; }
  eq(c: string, v: any) { this.filters.push((r) => r[c] === v); return this; }
  neq(c: string, v: any) { this.filters.push((r) => r[c] !== null && r[c] !== undefined && r[c] !== v); return this; }
  order(c: string, o: any = {}) { this.ord = [c, o.ascending !== false]; return this; }
  limit(n: number) { this.lim = n; return this; }
  maybeSingle() { this.mode = 'maybe'; return this; }
  single() { this.mode = 'single'; return this; }
  then(res: any, rej: any) { try { res(this.run()); } catch (e) { rej?.(e); } }
  run() {
    const rows = tables[this.table], match = (r: any) => this.filters.every((f) => f(r));
    if (this.op === 'insert') {
      for (const p of [].concat(this.payload)) { const row = defaults(this.table, p); if (violates(this.table, row)) return { data: null, error: { message: 'duplicate key value violates unique constraint' } }; rows.push(row); }
      return { data: null, error: null };
    }
    if (this.op === 'upsert') {
      const keys = String(this.opts.onConflict || unique[this.table]?.[0]?.join(',') || '').split(',');
      for (const p of [].concat(this.payload)) {
        const hit = rows.find((x) => keys.every((k) => x[k] === p[k]));
        if (hit) { if (!this.opts.ignoreDuplicates) Object.assign(hit, p); } else rows.push(defaults(this.table, p));
      }
      return { data: null, error: null };
    }
    if (this.op === 'update') { rows.filter(match).forEach((r) => Object.assign(r, this.payload)); return { data: null, error: null }; }
    if (this.op === 'delete') { cascadeDelete(this.table, match); return { data: null, error: null }; }
    let out = rows.filter(match).map((r) => ({ ...r }));
    if (this.ord) out.sort((a, b) => (a[this.ord[0]] > b[this.ord[0]] ? 1 : -1) * (this.ord[1] ? 1 : -1));
    out = out.slice(0, this.lim);
    if (this.mode === 'many') return { data: out, error: null };
    if (this.mode === 'maybe') return { data: out[0] ?? null, error: null };
    return out[0] ? { data: out[0], error: null } : { data: null, error: { message: 'aucune ligne' } };
  }
}
export function memoryDb() {
  return {
    from: (t: string) => new Q(t),
    rpc: async (fn: string, args: any) => {
      if (fn === 'bump_usage') {
        const day = new Date().toISOString().slice(0, 10);
        let r = tables.usage.find((x) => x.scope === args.p_scope && x.day === day);
        if (!r) tables.usage.push((r = { scope: args.p_scope, day, count: 0 }));
        r.count++; return { data: r.count, error: null };
      }
      if (fn === 'bump_event') {
        const day = new Date().toISOString().slice(0, 10);
        let r = tables.events.find((x) => x.name === args.p_name && x.day === day);
        if (!r) tables.events.push((r = { name: args.p_name, day, count: 0 }));
        r.count++; return { data: r.count, error: null };
      }
      if (fn === 'purge_expired') { cascadeDelete('runs', (r) => Date.parse(r.expires_at) < Date.now()); cascadeDelete('carnets', (c) => Date.parse(c.last_activity) < Date.now() - args.p_retention_days * 864e5); return { data: { ok: true }, error: null }; }
      return { data: null, error: { message: 'rpc inconnue' } };
    },
  };
}
