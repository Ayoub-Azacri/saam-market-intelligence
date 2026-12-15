import { createHash, randomBytes } from 'node:crypto';
import { alike, cleanText, sameAngle, tokens } from './similarity';
// @ts-ignore port fidèle (voir en-tête)
import { validateApproval as validateApprovalCore } from './approval-core';

export type ApprovalResult = {
  decision: string; finalText: string; changed: boolean; blocked: string[]; ok: boolean; route: string; needsRegen: boolean; version: string;
};

/** Contrôle du texte validé : liens hors sources, carrousel de 3 blocs, PDF, texte vide. */
export function validateApproval(state: any, finalText: string): ApprovalResult {
  const out = validateApprovalCore(state, { Decision: 'Valider le contenu', editedText: finalText });
  const a = out.json.approval;
  // La version n'est plus un hachage de 32 bits : empreinte SHA-256 tronquée (sert au garde anti-doublon de publication).
  const version = 'v' + createHash('sha256').update(finalText).digest('hex').slice(0, 16);
  return { decision: a.decision, finalText: a.finalText, changed: a.changed, blocked: a.blocked, ok: a.ok, route: a.route, needsRegen: a.needsRegen, version };
}

export type HistoryEntry = { title: string; angle: string; format?: string; digest?: string; words?: string[]; at?: string; run?: string };

/** Port de « M5. Vérifier le texte final » : refuse un texte déjà validé ou très proche d'un contenu validé. */
export function buildHistoryEntry(draft: { title: string; format: string }, angleHook: string, finalText: string, runKey: string): HistoryEntry {
  const digest = createHash('sha256').update(cleanText(finalText)).digest('hex');
  const title = ((draft.format === 'Newsletter' ? finalText.split(/\r?\n/).map((s) => s.trim()).find((s) => s && !/^(objet|subject)\s*:?$/i.test(s)) : draft.title) || angleHook).slice(0, 220);
  return { title, angle: angleHook.slice(0, 320), format: draft.format, digest, words: tokens(finalText).slice(0, 1500), run: runKey };
}
export function findDuplicate(history: HistoryEntry[], entry: HistoryEntry): string | null {
  const match = history.find((h) => h.run !== entry.run && (h.digest === entry.digest || alike(h.words || [], entry.words || []) || sameAngle(h.angle, entry.angle)));
  if (!match) return null;
  const when = match.at ? ' le ' + new Date(match.at).toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' }) : '';
  return (match.digest === entry.digest ? 'Vous avez déjà validé ce texte' : 'Ce contenu est très proche d’un contenu déjà validé') + when + ' (« ' + match.title + ' »). Pour votre prochaine demande, développez une idée différente.';
}

/** Identifiants non devinables (audit, section 2) : jamais d'identifiant séquentiel ni de hachage court. */
export const randomId = (bytes = 16) => randomBytes(bytes).toString('hex');
