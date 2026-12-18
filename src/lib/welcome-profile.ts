import { z } from 'zod';

export const sizes = ['Je travaille seul·e', '2 à 10 personnes', '11 à 50 personnes', 'Plus de 50 personnes'] as const;
export const tones = ['Clair et professionnel', 'Chaleureux et accessible', 'Direct et affirmé'] as const;
export const values = ['Dire les choses simplement', 'Privilégier les faits', 'Partager ce qui marche', 'Montrer les limites'] as const;
export const goals = ['Accroître ma visibilité et l’engagement', 'Partager mon expérience', 'Attirer les bons clients', 'Ouvrir la discussion'] as const;
export const limits = ['Pas de promesses', 'Pas de jargon', 'Pas de chiffres sans source', 'Pas de noms de clients'] as const;
export const fileLimit = 32 * 1024;
export const numberOfFiles = 3;
export const fileSchema = z.strictObject({ name: z.string().min(4).max(120).regex(/^[^/\\\u0000-\u001f]+\.md$/i), text: z.string().min(1).max(fileLimit).refine((text) => text.trim().length > 0 && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text) && new TextEncoder().encode(text).byteLength <= fileLimit) });
const selection = (max = 4) => z.array(z.string().trim().min(1).max(70)).max(max).refine((items) => new Set(items.map((s) => s.toLocaleLowerCase('fr'))).size === items.length);
const allowedChoices = <T extends readonly [string, ...string[]]>(options: T) => z.array(z.enum(options)).max(4).refine((items) => new Set(items).size === items.length);
const text = (max: number) => z.string().trim().max(max);
export const profileSchema = z.strictObject({
  company: text(100).min(2), context: text(1800).min(10), files: z.array(fileSchema).max(numberOfFiles), size: z.enum(['', ...sizes]).default(''),
  audience: text(320), competitors: selection(), tone: text(70).min(2), values: allowedChoices(values), goal: text(100),
  limits: selection(6), instructions: text(800),
});
export const demoPostInput = profileSchema.pick({ company: true, context: true, audience: true, tone: true, goal: true, limits: true, instructions: true });
export const suggestionInput = profileSchema.pick({ company: true, context: true, size: true, audience: true, files: true });
export const suggestionsSchema = z.strictObject({ options: z.array(z.strictObject({ label: text(64).min(2), detail: text(130).min(8) })).min(2).max(4) });
export type WelcomeProfile = z.infer<typeof profileSchema>;
export type Suggestion = z.infer<typeof suggestionsSchema>['options'][number];
export type Draft = Omit<WelcomeProfile, 'size' | 'tone'> & { size: WelcomeProfile['size'] | ''; tone: WelcomeProfile['tone'] | '' };
export const blank: Draft = { company: '', context: '', files: [], size: '', audience: '', competitors: [], tone: '', values: [], goal: '', limits: [], instructions: '' };

export const questions = [
  ['L’entreprise', 'Quel est le nom de votre entreprise ?', 'Écrivez-le comme vous voulez le voir apparaître dans vos publications.'],
  ['Votre activité', 'Que faites-vous au quotidien ?', 'Expliquez-le comme à quelqu’un qui vient de vous rencontrer.'],
  ['Vos documents', 'Des documents pour nous aider ?', 'Ajoutez jusqu’à 3 fichiers .md de 32 Ko chacun. Évitez les données confidentielles ou personnelles.'],
  ['Votre équipe', 'Vous êtes combien dans l’équipe ?', 'Choisissez la taille qui vous correspond aujourd’hui.'],
  ['Vos lecteurs', 'À qui voulez-vous parler ?', 'Pensez aux personnes qui devraient se reconnaître dès la première phrase.'],
  ['Les alternatives', 'Quelles autres options vos clients regardent-ils ?', 'Gardez les pistes qui vous semblent justes, ou ajoutez les vôtres. Ce ne sont pas des concurrents vérifiés.'],
  ['Votre voix', 'Quel ton vous ressemble ?', 'Essayez les différentes façons de dire la même chose.'],
  ['Vos convictions', 'Qu’est-ce qui compte pour vous ?', 'Choisissez les idées que vous voulez faire passer, même quand le sujet change.'],
  ['Votre objectif', 'Qu’attendez-vous de vos publications ?', 'Choisissez ce qui vous serait le plus utile aujourd’hui.'],
  ['Vos limites', 'Qu’est-ce qu’on doit éviter ?', 'Définissez ce que vous ne voulez pas voir dans vos textes.'],
  ['Vos consignes', 'Un dernier conseil avant d’écrire ?', 'Précisez une préférence qui n’apparaît pas ailleurs.'],
  ['Le récapitulatif', 'Votre profil vous ressemble ?', 'Relisez vos réponses. Vous pourrez les modifier après l’enregistrement.'],
] as const;

export const exampleOptions: Suggestion[] = [
  { label: 'Un prestataire spécialisé', detail: 'Vos clients peuvent préférer déléguer à une personne experte.' },
  { label: 'Un outil en libre-service', detail: 'Certains préfèrent avancer seuls avec un outil prêt à l’emploi.' },
  { label: 'Le faire en interne', detail: 'Votre client peut aussi décider de s’en occuper lui-même.' },
];

export function previewText(d: Draft, step: number): string {
  const company = d.company.trim() || 'Studio Sillage';
  if (step === 0) return `Je vous présente ${company}. Ici, je partage ce que j’apprends en développant mon activité.`;
  if (step === 1) return d.context.trim()
    ? `Chez ${company}, voici ce que nous faisons : ${d.context.trim().slice(0, 145)}${d.context.trim().length > 145 ? '…' : ''}`
    : 'Nous aidons les petits commerces à vendre en ligne. Voici une chose simple à faire avant de lancer sa boutique.';
  if (step === 2) return d.files.length
    ? `Une idée à développer à partir de ${d.files[0].name} : partager une leçon du terrain, sans révéler les détails internes.`
    : 'Un guide interne peut donner une idée de publication : voici la question que nous posons à chaque début de projet.';
  if (step === 3 && d.size) return ({ [sizes[0]]: 'Je travaille à mon compte. Voici ce que cette expérience m’a appris.', [sizes[1]]: 'Dans notre petite équipe, on teste les idées sur le terrain avant de les partager.', [sizes[2]]: 'En grandissant, notre équipe a dû changer sa façon de se passer le relais. Voici ce qui a aidé.', [sizes[3]]: 'Comment garder la même exigence quand plusieurs équipes travaillent sur un sujet ? Voici un exemple.' } as Record<string, string>)[d.size] || 'Quand on construit un projet en équipe, la façon de travailler compte autant que le résultat.';
  if (step === 3) return 'Quand on construit un projet en équipe, la façon de travailler compte autant que le résultat. Voici ce que nous avons appris.';
  if (step === 4) return d.audience.trim()
    ? `À qui s’adresse ce retour d’expérience ? ${d.audience.trim().slice(0, 120)}`
    : 'Vous ouvrez votre premier commerce ? Voici la question que nous aurions aimé nous poser avant de choisir un outil de vente.';
  if (step === 5) return d.competitors.length
    ? `Et si on comparait les options avant de choisir ? Parmi les pistes : ${d.competitors.join(', ')}.`
    : 'Faire soi-même ou se faire accompagner ? Avant de choisir, regardons le temps et le budget dont on dispose.';
  if (step === 7) return d.values.length
    ? `Ce qui guide notre façon de travailler : ${d.values.join(', ').toLocaleLowerCase('fr')}.`
    : 'On partage autant nos essais ratés que nos réussites. Voici une chose que nous ne referions pas de la même manière.';
  if (step === 8 && d.goal) return ({ [goals[0]]: 'Vous découvrez notre travail ? Voici pourquoi on s’est lancé.', [goals[1]]: 'Voici une chose que j’aurais aimé savoir en commençant.', [goals[2]]: 'Si vous vous reconnaissez dans cette situation, parlons-en.', [goals[3]]: 'Et vous, comment faites-vous dans cette situation ?' } as Record<string, string>)[d.goal] || `Objectif prioritaire : ${d.goal}. Voici un retour concret du terrain.`;
  if (step === 9 && d.limits.length) return d.limits.map((limit) => ({ [limits[0]]: 'Voici ce que nous avons essayé et ce qui reste à vérifier.', [limits[1]]: 'On a retiré une étape inutile. Voici laquelle.', [limits[2]]: 'Je préfère vous montrer la méthode plutôt que citer un chiffre sans preuve.', [limits[3]]: 'Une petite équipe nous a partagé ce retour. On garde son nom pour nous.' } as Record<string, string>)[limit] || `Règle respectée : ${limit}.`).join(' ');
  if (step === 8) return 'Pourquoi partager ce retour d’expérience ? Pour que la prochaine personne qui se lance gagne un peu de temps.';
  if (step === 9) return 'Voici ce qui a fonctionné dans notre cas. Ce n’est pas une promesse de résultat : à vous de voir ce qui convient au vôtre.';
  if (step === 10) return 'Un exemple du quotidien vaut mieux qu’une longue explication. Voici ce que nous avons changé et pourquoi.';
  if (d.tone === tones[1]) return 'Vous avez déjà repoussé une décision faute d’informations claires ? Ça nous est arrivé aussi. Voici ce qui nous a aidés.';
  if (d.tone === tones[2]) return 'Arrêtons de compliquer les choses. Une décision utile commence par une question simple : qu’est-ce qui nous bloque vraiment ?';
  return 'Pour prendre une bonne décision, commencez par identifier ce qui vous bloque. Voici une méthode simple pour y voir plus clair.';
}
