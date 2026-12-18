# Newsjacking (SAAM Market Intelligence) · v2.13

Plateforme web de veille marché et de génération de contenus B2B sourcés (Post LinkedIn texte, Post LinkedIn + image, Carrousel PDF 3 diapositives, Article de blog, Newsletter Bento, Fiche PDF 1 page), réalisée pour le hackathon HETIC MD5 x CMO5.

- Application en production : `https://saam-market-intelligence.vercel.app`
- Compte démo 90 jours : `https://saam-market-intelligence.vercel.app/carnet#d3e0a1b2c3d4e5f60718293a4b5c6d7e`
- Principe clé : **rien n'est jamais publié sans validation humaine explicite**.

---

## Documentation technique de la pipeline backend

Cette section décrit exactement ce qui se passe en arrière-plan entre l'action de l'utilisateur et la publication finale.

### Schéma de flux backend

```mermaid
flowchart LR
  U["Utilisateur (Web / Mobile)"] --> AUTH["Supabase Auth (Google) + LinkedIn OAuth"]
  AUTH --> DB["Supabase PostgreSQL EU (carnets, runs, assets, email_logs)"]
  CRON["cron-job.org (5 min)"] --> TICK["GET /api/cron/tick"]
  U --> RUN["POST /api/runs"]
  TICK --> PIPE["Pipeline Veille (src/lib/pipeline.ts)"]
  RUN --> PIPE
  PIPE --> TAV["1. Tavily Search (12 articles max)"]
  TAV --> FLT["2. Filtrage déterministe (sources.ts : dates, doublons, anti-pub)"]
  FLT --> JINA["3. Jina Reader (texte propre)"]
  JINA --> LLM1["4. Groq / Mistral EU (1 à 3 angles sourcés)"]
  LLM1 --> PAUSE1["Pause humaine #1 (awaiting_angle) + Email Resend"]
  PAUSE1 --> LLM2["5. Rédaction bornée (S1-P1) + Whisper STT optionnel"]
  LLM2 --> GUARD["6. Contrôles en code (draft.ts : citations, dates, liens, 3-5 #hashtags)"]
  GUARD --> VIS["7. Visuels (Cloudflare Flux / Carrousel SVG-PDF / Bento HTML)"]
  VIS --> PAUSE2["Pause humaine #2 (awaiting_approval)"]
  PAUSE2 --> LI["Publication officielle LinkedIn (/rest/posts) + Analytics"]
```

### Déroulé étape par étape (machine à états)

1. **Authentification, isolation des comptes et profil (`src/app/api/carnet/route.ts`, `src/lib/client.ts`)**
   - L'utilisateur se connecte via Google OAuth (Supabase Auth) et peut connecter son compte LinkedIn dès `/inscription` grâce à un cookie temporaire chiffré `httpOnly` (`nj_li_pending`, AES-256-GCM dans `src/lib/linkedin-pending.ts`).
   - Chaque navigateur isole les carnets par identifiant Supabase (`store.syncOwner`) et `GET /api/carnet` bloque côté serveur tout accès au carnet d'un autre email.
   - Le profil (secteur client, mots-clés, sujets, ton, langue parmi 5, fréquence de veille) est stocké dans `public.carnets` avec le jeton LinkedIn chiffré (`src/lib/crypto.ts`).

2. **Déclenchement d'une veille (`POST /api/runs` ou `GET /api/cron/tick`)**
   - En mode manuel, l'utilisateur lance une veille depuis `/generer` ou `/carnet`.
   - En mode planifié, `cron-job.org` appelle `/api/cron/tick` toutes les 5 minutes avec `Authorization: Bearer $CRON_SECRET`.
   - `src/lib/schedule.ts` vérifie à l'heure de Paris (`Europe/Paris`) si un profil actif a un créneau dû (hebdomadaire, 2x/semaine, mensuel jours 1 à 31 avec ajustement des mois courts, personnalisé par jours choisis, ou date unique `onceDate`).
   - Un enregistrement est créé dans `public.runs` avec `status = running`.

3. **Collecte et filtrage déterministe des sources (`src/lib/providers.ts`, `src/lib/sources.ts`)**
   - Le serveur interroge **Tavily** (`POST /search`, `search_depth: advanced`, `max_results: 12`, fenêtre 30 jours, réseaux sociaux exclus).
   - Avant tout appel LLM, `checkArticle` filtre par code pur les pages vendeur, FAQ, offres d'emploi, articles hors fenêtre et URLs déjà traitées (`public.seen_urls`).
   - Les articles retenus (3 à 6 en moyenne) sont extraits par lots de 4 via **Jina Reader** (`r.jina.ai`) avec repli automatique sur le texte Tavily en cas d'échec.
   - S'il n'y a aucune actualité exploitable, le run passe en `no_news` (zéro contenu forcé).

4. **Sélection d'angles et pause humaine #1 (`status = awaiting_angle`)**
   - Un premier appel LLM (**Groq** `openai/gpt-oss-120b`, `temperature: 0.2`, ou **Mistral EU** `mistral-small-latest` si `LLM_PROVIDER=mistral_eu`) propose 1 à 3 angles sourcés et un format recommandé.
   - `parseShortlist` rejette tout `articleId` inventé et supprime les promesses de conformité légale ou fiscale (1 retry automatique si le JSON ou les garde-fous échouent).
   - Le run est mis en pause en base (`awaiting_angle`) et un email signé (`/run/<id>?t=<review_token>`) est envoyé via **Resend** (`src/lib/notifications.ts`).
   - Sans ouverture du lien, `/api/cron/tick` déclenche une relance à `+1h`, une deuxième à `+3h`, puis clôture le run (`expired`). Dès que l'utilisateur ouvre la page, `opened_at` stoppe les relances.

5. **Rédaction bornée, voix et vérifications anti-hallucination (`src/lib/prompts-core.ts`, `src/lib/draft.ts`)**
   - Dans le studio 3 étapes (`RunAngles.tsx`), l'utilisateur choisit son angle, son format (aperçu instantané 0 ms dans `PostPreviewCard.tsx`) et peut ajouter ou dicter son point de vue (dictée vocale via **Groq Whisper** `whisper-large-v3-turbo` sur `POST /api/transcribe`).
   - Un second appel LLM (`temperature: 0.6`) rédige le brouillon en s'appuyant uniquement sur les passages numérotés (`[S1-P1]`, `[S1-P2]`, etc.).
   - Post-traitement déterministe en code (`parseDraft` + `checkLinks`) :
     - suppression des citations absentes de la source et des attributions inventées à des experts,
     - correction si la date de publication de l'article est présentée comme la date de l'événement,
     - détection de mélange de langues (`src/lib/language.ts`),
     - blocage des URLs non autorisées,
     - garantie de 3 à 5 `#Hashtags` LinkedIn ciblés (via la section `hashtags` ou un repli déterministe basé sur le profil).

6. **Génération des livrables et pause humaine #2 (`status = awaiting_approval`)**
   - `LinkedIn post + image` : génération d'illustration via **Cloudflare Workers AI** (`@cf/black-forest-labs/flux-1-schnell`, 4 steps), stockée dans `public.assets`.
   - `LinkedIn carousel` : génération de 3 diapositives SVG + compilation PDF 3 pages (`src/lib/carousel.ts`, `src/lib/pdf.ts`).
   - `Newsletter` : assemblage d'un gabarit HTML Bento 600 px avec échappement XSS (`src/lib/newsletter.ts`).
   - `One-pager PDF` : export PDF mono-page via `pdf-lib`.

7. **Validation humaine, publication LinkedIn et statistiques (`status = published`)**
   - L'utilisateur relit le texte modifiable, vérifie les affirmations face aux extraits sources et coche la case de validation avant de cliquer sur **Publier**.
   - `POST /api/runs/[id]/publish` déchiffre le jeton LinkedIn, échappe les caractères réservés tout en gardant `#` actif pour les hashtags (`src/lib/linkedin.ts`), publie via l'API officielle LinkedIn `/rest/posts` (texte, image ou document PDF), envoie l'email de confirmation Resend et alimente le tableau de bord `/analytics` (`src/lib/analytics.ts`).

### Traduction 5 langues (`FR`, `EN`, `ES`, `IT`, `DE`)

- L'interface statique (navigation, accueil, `/inscription`, `/generer`, studio, `/carnet`, `/analytics`) bascule en **0 ms** via les dictionnaires découpés sous 400 lignes (`src/lib/i18n.ts`, `src/lib/i18n-eu.ts`, `src/lib/i18n-de.ts`).
- Les textes dynamiques restants sont traduits par **DeepL API Free** (`POST /api/translate`, protégé par rate-limit IP et blocage cross-site `403`) avec double cache (LRU mémoire serveur + `localStorage`).

---

## Stack technique (coût 0 €, région UE)

| Couche | Technologies | Détails |
| :--- | :--- | :--- |
| Frontend & API | Next.js 15 (App Router, React 19, TypeScript) | 28 routes compilées, hébergement Vercel Hobby |
| Base de données & Auth | Supabase PostgreSQL EU (`eu-central-1`) | Architecture SQL Médaillon (Bronze, Silver, Gold, Notifications), Google OAuth |
| Veille & IA | Tavily, Jina Reader, Groq (`openai/gpt-oss-120b`, `llama-3.3-70b-versatile`, `whisper-large-v3-turbo`) | Bascule Mistral EU prête (`LLM_PROVIDER=mistral_eu`) |
| Visuels & Exports | Cloudflare Workers AI (`flux-1-schnell`), SVG, `pdf-lib` | Carrousel 3 slides, fiche PDF 1 page, newsletter Bento HTML |
| Traduction | Dictionnaires statiques 5 langues + DeepL API Free | Double cache serveur + navigateur, 100 % parité testée |
| Notifications & Cron | Resend + `cron-job.org` (toutes les 5 min) | 7 types d'emails tracés dans `public.email_logs` |
| Publication | LinkedIn REST API (`/rest/posts`) | OAuth 2.0 `openid profile w_member_social`, jetons chiffrés AES-256-GCM |

---

## Structure du dépôt

```text
.
├── docs/                      # ARCHITECTURE.md, SECURITY.md
├── public/
│   ├── brand/                 # Logos Newsjacking
│   ├── demo/                  # Vidéo démo 1 min (demo.mp4, demo.webm, poster.jpg)
│   └── showcase/              # Aperçus générés sur la page d'accueil
├── scripts/
│   ├── db/                    # Couches SQL Médaillon (init, bronze, silver, notifications, gold, migrate.py)
│   ├── dev/                   # Serveur mock fournisseurs et scripts de dev
│   └── seed-demo.mjs          # Générateur du compte démo 90 jours
├── src/
│   ├── app/                   # Pages App Router + routes API serverless
│   ├── components/            # Studio 3 étapes, PostPreviewCard, Onboarding, HeroShowcase, LanguageSwitcher
│   └── lib/                   # pipeline, prompts-core, draft, sources, schedule, notifications, deepl, i18n, analytics, linkedin
└── tests/                     # 61 tests unitaires (node --import tsx --test)
```

---

## Démarrage rapide (Quickstart)

### 1. Installer les dépendances et configurer l'environnement

```bash
npm install
cp .env.example .env.local
```

Variables d'environnement principales à renseigner dans `.env.local` (jamais committé dans Git) :
- Supabase : `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`
- Veille & IA : `GROQ_API_KEY`, `TAVILY_API_KEY`, `JINA_API_KEY` (optionnel : `LLM_PROVIDER=mistral_eu`, `MISTRAL_API_KEY`)
- Visuels, Traduction & LinkedIn : `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `DEEPL_API_KEY`, `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, `TOKEN_KEY`
- Emails & Cron : `RESEND_API_KEY`, `EMAIL_FROM`, `CRON_SECRET`, `APP_URL`

### 2. Appliquer le schéma SQL Médaillon sur Supabase

```bash
uv run --with "psycopg[binary]" --with python-dotenv scripts/db/migrate.py
```

### 3. Lancer en local et exécuter les vérifications

```bash
npm run dev
npm run typecheck   # 0 erreur TypeScript
npm test            # 61/61 tests unitaires PASS (sans appel réseau externe)
npm run build       # 28/28 routes Next.js compilées
```

---

## Équipe MD5 et gouvernance Git

- **Ayoub Azacri** (`@Ayoub-Azacri`) : chef d'équipe, pipeline IA (Groq / Mistral EU), garde-fous anti-hallucination, dictée vocale Whisper, 5 langues + DeepL API, hashtags LinkedIn déterministes.
- **Youssef El Hajji** (`@Youssefelhajji49`) : socle SQL Médaillon (`scripts/db/`), planification avancée (`schedule.ts`, `settings.ts`), crons `/api/cron/tick`, notifications Resend et moteur `/api/analytics`.
- **Youssef Dekhail** (`@Narodk1`) : authentification Google et LinkedIn dès l'inscription (`linkedin-pending.ts`), isolation des comptes, sécurité (`SECURITY.md`, CSP, middleware) et pages RGPD.
- **Omar Hakik** (`@OmarHAKIK`) : identité visuelle Newsjacking, Studio 3 étapes (`RunAngles.tsx`, `PostPreviewCard.tsx`), carrousel, page `/analytics`, `/carnet` et vidéo démo 1 min.

Workflow Git strict : branches `feat/...` -> Pull Request vers `dev` avec commits atomiques liés aux issues `(#N)` et review collégiale -> Pull Request de release `dev -> main` avec tags (`release-v1.0`, `release-v2.13`).
