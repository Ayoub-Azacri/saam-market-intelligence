# Founder Post Agent · Carnet éditorial (Next.js + Supabase)

Portage du workflow n8n « Founder Post Agent · Carnet éditorial (VF) » du 20/11/2026 vers une application Next.js 15 (App Router, React 19, TypeScript) avec Supabase, déployable sur Vercel. Le front est entièrement libre : pages React, un seul fichier de styles (`src/app/globals.css`), aucune dépendance à n8n.

Le principe est celui du workflow : un fondateur décrit son entreprise, l'outil lit son site, cherche des actualités des 30 derniers jours, propose 1 à 3 angles liés à un article, rédige un brouillon qui ne peut citer que ces sources, le fondateur relit et valide, puis récupère le contenu (texte, image, carrousel, PDF) ou le publie sur LinkedIn. **Rien n'est publié sans un clic humain.**

## Correspondance avec le workflow n8n

| Module n8n | Où dans le code |
| --- | --- |
| M1 Profil fondateur (`1b`, `1b4`, `1b6`, `1b8`, `1c`) | `src/lib/validate.ts`, `src/lib/prompts.ts` (`buildSuggestPrompt`, `parseSuggestion`), `pipeline.suggestProfile`, composant `Onboarding` |
| M2 Recherche et tri des sources (`2`, `2a`, `2b`, `2c`, `2d`) | `src/lib/providers.ts` (Tavily, Jina), `src/lib/sources.ts` |
| M3 Sélection et angles (`2f`, `3`, `3b`) | `src/lib/prompts-core.ts` (prompt), `src/lib/shortlist.ts` (contrôles) |
| M4 Choix humain (`3z`, `4a`) | `src/lib/selection.ts`, page `src/app/run/[id]` (étape « Choisissez votre angle ») |
| M5 Rédaction et contrôles (`4f`, `5`, `5a`, `5b`, `5d`) | `prompts-core.ts`, `src/lib/draft.ts`, `pipeline.runDraft` (image : Cloudflare) |
| M6 Validation, remise, publication (`6c`, `M5`, `6o`, `7*`) | `src/lib/approval.ts`, `approval-core.ts`, `carousel.ts`, `pdf.ts`, `linkedin.ts`, `pipeline.runApprove/publishRun` |
| Veille planifiée (`S0` à `S3`, `R0`) | `src/app/api/cron/scheduled`, `src/lib/schedule.ts` ; la relecture se fait depuis « Mon carnet » (plus de formulaire « Run ID ») |
| Data Tables `fpa_*` | `supabase/migrations/001_init.sql` |

Les prompts et les règles de contrôle sont repris **tels quels** des nœuds de code (fichiers `*-core.ts`, `shortlist.ts`, `draft.ts`, marqués `@ts-nocheck` pour rester fidèles au JavaScript d'origine). Toute modification passe par `tests/`.

## Ce qui change par rapport à n8n (suites de l'audit)

- Identifiants de lancement et de fichiers aléatoires (UUID) : plus de numéro d'exécution séquentiel ni de hachage de 32 bits.
- Code du carnet : seule son empreinte SHA-256 est stockée ; le lien `/carnet#<code>` garde le code dans le fragment, il ne part pas vers le serveur.
- Code d'invitation obligatoire en production, plafond de lancements par carnet et par jour (`MAX_RUNS_PER_DAY`) et par adresse IP (hachée).
- Rétention : lancements effacés après 30 jours, carnets inactifs après `RETENTION_DAYS` (purge nocturne). Bouton « Supprimer mon carnet » (cascade complète) et « Arrêter ma veille ».
- Page de confidentialité (`/confidentialite`), aucune police chargée depuis un service tiers, en-têtes de sécurité.
- Refus des profils personnels (`linkedin.com/in/…`) dans le formulaire.
- Lecture Jina limitée aux pages qui ne sont pas déjà écartées (économie d'appels).
- Consigne anti-injection aussi sur l'étape de suggestion de profil (le nœud `1b5` n'en avait pas).
- Correction d'un défaut du nœud `3b` : une espace avant « : » dans un angle déclenchait à tort la note « promesse retirée » ; « évitez les sanctions » est maintenant filtré comme « éviter les sanctions ».
- Une seule nouvelle tentative sur erreur réseau ou 5xx, jamais sur un quota (429).
- Publication LinkedIn : une version ne se publie qu'une fois (clé primaire `publications`), jeton chiffré AES-256-GCM, connexion OAuth par carnet (plus d'identifiant d'auteur écrit en dur).

## Non repris

- Le format « Gated content » et la page de téléchargement `/webhook/fpa-landing` (dont l'identifiant était prévisible).
- La planification d'une heure de publication (le nœud `6c` fixait déjà `scheduleAt = null`).
- Le crédential Outlook (jamais connecté).
- Les formats secondaires présents dans le prompt mais jamais proposés au fondateur (X thread, FAQ, etc.) : `SPECS` les contient toujours, il suffit de les ajouter à `FORMATS` dans `src/lib/settings.ts`.

## Installation

```bash
npm install
cp .env.example .env.local      # renseigner les variables (jamais dans git)
```

1. Supabase : exécuter `supabase/migrations/001_init.sql` dans l'éditeur SQL.
2. Variables Vercel : voir `.env.example`. Obligatoires : `INVITE_CODE`, `CRON_SECRET`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GROQ_API_KEY`, `TAVILY_API_KEY`. Facultatives : `JINA_API_KEY`, Cloudflare (images), LinkedIn (`LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, `TOKEN_KEY`, `APP_URL`).
3. LinkedIn : créer une application, ajouter les produits « Share on LinkedIn » et « Sign In with LinkedIn using OpenID Connect », déclarer l'URL de rappel `APP_URL/api/linkedin/callback`. Le champ `LINKEDIN_VERSION` suit le calendrier des versions de l'API (les versions sont retirées environ un an après leur sortie).
4. Déployer sur Vercel. `vercel.json` programme la veille (toutes les heures de 7 h à 19 h UTC) et la purge (3 h 30). Les fonctions longues déclarent `maxDuration = 60`.
5. Compléter la page `/confidentialite` : responsable du traitement, base légale, garanties de transfert. Le code ne peut pas les deviner.

## Tests et vérifications

```bash
npm test                    # 33 tests unitaires des contrôles (aucun appel réseau)
npm run typecheck
npm run build && FPA_MEMORY_DB=1 ... npm start   # voir ci-dessous
node scripts/dev/mock-providers.mjs &            # faux Tavily, Jina, Groq, Cloudflare (port 3998)
node scripts/dev/e2e.mjs                         # parcours complet contre le serveur local
node scripts/dev/shot.mjs                        # captures bureau et téléphone dans /tmp/shots
sh scripts/dev/serve-test.sh                     # lance faux fournisseurs + serveur de test en une commande
```

Pour lancer le serveur de test sans compte Supabase ni crédits :

```bash
FPA_MEMORY_DB=1 INVITE_CODE=test-invite MAX_RUNS_PER_DAY=20 CRON_SECRET=cron-secret \
TOKEN_KEY=$(printf 'ab%.0s' {1..32}) TAVILY_API_KEY=t GROQ_API_KEY=g CLOUDFLARE_ACCOUNT_ID=a CLOUDFLARE_API_TOKEN=c \
TAVILY_URL=http://localhost:3998 JINA_URL=http://localhost:3998 GROQ_URL=http://localhost:3998 CLOUDFLARE_URL=http://localhost:3998 \
APP_URL=http://localhost:3123 npx next start -p 3123
```

La base en mémoire (`FPA_MEMORY_DB=1`) est ignorée sur Vercel.


## Design, accessibilité et confiance (branche `design/sf-rgpd-ux`)

- **Police** : pile système. Sur Mac, iPhone et iPad, `-apple-system` affiche SF Pro. Ailleurs, Inter (licence OFL, via `@fontsource-variable/inter`). Les fichiers SF d'Apple ne sont **pas** embarqués : leur licence les réserve aux maquettes d'interfaces pour les plateformes Apple et n'autorise pas la diffusion sur un site web.
- **Style** : grammaire Apple (surfaces blanche, parchemin et sombre en alternance, un seul accent violet `#6b3fd4`, boutons pilule, pas de dégradé décoratif, une seule ombre réservée aux aperçus d'images). Aucune police manuscrite, aucun serif, aucun mot coloré dans les titres.
- **RGPD** : notice en couches avant l'envoi (pourquoi, qui reçoit, hors UE, durée, droits), sans case de consentement pour le service demandé (voir la note ci-dessous), responsable du traitement lu dans `CONTROLLER_*`, export JSON des données (`/api/carnet/export`, art. 20), suppression en cascade, aucun cookie de mesure, avis et sondages sans identifiant, purge à 12 mois.
- **Erreurs de l'IA** : encadré « L'IA peut se tromper », 4 coches de relecture et une coche par affirmation sourcée, **exigées aussi côté serveur** (`/api/runs/:id/approve`), mention « rédigé avec l'aide d'une IA » en option, liste « l'outil contrôle / vous vérifiez » sur l'accueil.
- **Messages d'erreur** : chaque message dit ce qui s'est passé et ce qu'on peut faire ; erreurs de formulaire à côté du champ, résumé annoncé aux lecteurs d'écran avec liens vers les champs, ton sans reproche, page d'erreur et page introuvable.
- **Apprendre des utilisateurs** : bouton « Donner un avis » sur tous les écrans, micro-sondages d'une question au bon moment (« Ce contenu vous fait-il gagner du temps ? », « Vous vous attendiez à trouver quelque chose ? »), compteurs d'entonnoir anonymes (`run_started`, `angles_ready`, `draft_ready`, `approved`, `published`…). Lecture par l'équipe : `GET /api/admin/insights?days=14` avec `Authorization: Bearer $CRON_SECRET`. Migration : `supabase/migrations/002_feedback_events.sql`.
- **Démo** : `public/demo/demo.mp4`, `.webm`, `poster.jpg` et `demo.gif`, enregistrés avec Playwright sur les faux fournisseurs puis montés avec un zoom (`node scripts/dev/record-demo.mjs`). Les étapes sont aussi écrites sous la vidéo.

**Rituel d'itération proposé** : chaque lundi, 20 minutes. Lire `insights`, repérer l'étape où l'entonnoir chute le plus (par exemple `angles_ready` vers `draft_ready`), lire les avis de cette étape, décider d'un seul changement, le noter, le mesurer la semaine suivante.

**À valider par un juriste ou le DPO de l'école** : l'absence de case de consentement (le traitement est nécessaire au service demandé, art. 6.1.b ; une case de consentement y serait trompeuse), les garanties de transfert vers les États-Unis, la qualification fournisseur ou utilisateur au sens de l'article 50 du règlement sur l'IA.

## Personnaliser le front

- Couleurs, rayons, police : variables en tête de `src/app/globals.css`.
- Textes de l'accueil : `src/app/page.tsx` ; formulaire : `src/components/Onboarding.tsx` ; étapes du lancement : `src/app/run/[id]/page.tsx` ; carnet : `src/app/carnet/page.tsx`.
- Gabarit des diapositives du carrousel : `src/lib/carousel.ts` (SVG 1080 x 1080 et PDF).

## Limites connues

- Les fonctions Vercel durent au plus 60 s ; une veille complète prend 20 à 45 s. Les routes répondent tout de suite et le navigateur suit l'avancement.
- Le PDF utilise Helvetica : alphabet latin seulement. Un texte en arabe ou en chinois est refusé avec un message ; les diapositives restent téléchargeables en image.
- Les prompts sont en anglais, comme dans le workflow d'origine ; les contenus sont écrits dans la langue choisie.
- Je n'ai pas testé les appels réels (Tavily, Groq, Cloudflare, LinkedIn) : seuls les faux fournisseurs ont tourné. Un premier essai réel avec un compte de test est nécessaire.
