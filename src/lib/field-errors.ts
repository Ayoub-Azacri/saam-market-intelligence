/** Associe un message d'erreur du serveur au champ concerné, pour l'afficher à côté du champ. */
export type FieldKey = 'invite' | 'startup' | 'pitch' | 'industry' | 'keywords' | 'topics' | 'links' | 'code' | 'language' | 'tone' | 'schedule' | 'form';

const RULES: [RegExp, FieldKey][] = [
  [/code d’invitation|invitation/i, 'invite'],
  [/^Nom de l’entreprise|nom de votre entreprise/i, 'startup'],
  [/^Pitch/i, 'pitch'],
  [/^Secteur/i, 'industry'],
  [/^Mots-clés/i, 'keywords'],
  [/^Sujets/i, 'topics'],
  [/liens|pages d’entreprise|profils personnels/i, 'links'],
  [/code du carnet|code de carnet/i, 'code'],
  [/langue/i, 'language'],
  [/ton\b/i, 'tone'],
  [/fréquence|jours|heure/i, 'schedule'],
];
export const fieldFor = (message: string): FieldKey => RULES.find(([re]) => re.test(message))?.[1] ?? 'form';

/** Id de l'élément à focaliser pour chaque champ (étape 1 puis étape 2). */
export const FIELD_IDS: Record<FieldKey, string> = { invite: 'invite', startup: 'startup', pitch: 'pitch', industry: 'industry', keywords: 'keywords', topics: 'topics', links: 'website', code: 'code', language: 'language', tone: 'tone', schedule: 'frequency', form: '' };
