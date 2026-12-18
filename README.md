# Newsjacking (SAAM Market Intelligence) · v1.0

Plateforme web de veille marché et de génération de contenus multi-canaux sourcés (LinkedIn texte, LinkedIn image, carrousel PDF 3 diapositives, article de blog, newsletter, fiche PDF d'une page), construite pour le sprint HETIC MD5 x CMO5.

Production en ligne (0 €) : `https://saam-market-intelligence.vercel.app`

Principe produit : l'utilisateur décrit son activité, l'agent repère des actualités récentes (30 derniers jours), propose 1 à 3 angles liés à des sources vérifiées, rédige un brouillon strictement borné à ces sources, puis l'utilisateur relit, coche sa validation et publie sur son clic. **Rien n'est publié sans validation humaine.**

---

## Architecture technique (stack 0 € strict, région UE)

| Couche | Choix retenu | Détails |
| :--- | :--- | :--- |
| Application web & API | Next.js 15 (App Router, React 19, TypeScript) | 25 routes API + interface responsive desktop/mobile, hébergée sur Vercel Hobby |
| Base de données & Auth | Supabase PostgreSQL (`eu-central-1` Francfort) | Architecture SQL Medallion (`init_database`, `bronze`, `silver`, `notifications`, `gold`), 19 objets vérifiés, Email + Google OAuth |
| Veille & IA | Tavily Search, Jina Reader, Groq (`openai/gpt-oss-120b` + `llama-3.3-70b-versatile`) | Switch optionnel vers Mistral EU (`LLM_PROVIDER=mistral_eu`), garde-fou langue FR/EN strict (`src/lib/language.ts`) |
| Visuels & PDF | Cloudflare Workers AI (`flux-1-schnell`) + SVG / `pdf-lib` | Carrousel 3 slides et fiche PDF avec normalisation WinAnsi et régénération auto si actif manquant |
| Dictée vocale (STT) | Groq `whisper-large-v3-turbo` (`POST /api/transcribe`) | Bouton micro discret dans les champs texte longs, compatible tous navigateurs |
| Automatisation & E-mails | `GET /api/cron/tick` (toutes les 5 min) + SMTP (`nodemailer`) | Démarrage auto aux jours/heures choisis (heure de Paris), e-mail « Vos angles sont prêts », relances `+1h` puis `+3h`, clôture `+1h` si non ouvert, e-mail final de publication |
| Publication sociale | LinkedIn OAuth (`Share on LinkedIn` + `OpenID Connect`) | Jetons chiffrés AES-256-GCM, publication texte, image et carrousel PDF validée en conditions réelles |

---

## Structure du dépôt

```text
.
├── public/
│   ├── brand/                 # Logos officiels Newsjacking
│   ├── demo/                  # Vidéo démo zoomée (mp4, webm, poster.jpg)
│   └── showcase/              # 3 vrais contenus générés affichés dans la Hero
├── scripts/
│   ├── db/                    # Couches SQL Medallion + runner Python (uv)
│   │   ├── init_database.sql
│   │   ├── bronze/ddl_bronze.sql
│   │   ├── silver/ddl_silver.sql
│   │   ├── silver/ddl_notifications.sql
│   │   ├── gold/views_gold.sql
│   │   └── migrate.py
│   └── dev/                   # Serveur mock fournisseurs + tests E2E
├── src/
│   ├── app/                   # Pages App Router + 25 routes API (/api/cron/tick, /api/transcribe, etc.)
│   ├── components/            # HeroShowcase, NavLinks, WelcomeWizard (9 étapes), Onboarding, VoiceInputButton
│   └── lib/                   # Pipeline IA, langue FR/EN, notifications, planning, PDF/carrousel, LinkedIn
└── tests/                     # 46 tests unitaires (node --test + tsx)
```

---

## Démarrage rapide (Quickstart)

### 1. Installer les dépendances et préparer l'environnement

```bash
npm install
cp .env.example .env.local
```

Variables principales à renseigner dans `.env.local` (jamais committé dans Git) :
- Supabase EU : `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`
- IA & Veille : `GROQ_API_KEY`, `TAVILY_API_KEY`, `JINA_API_KEY` (optionnel : `LLM_PROVIDER=mistral_eu`, `MISTRAL_API_KEY`)
- Images & LinkedIn : `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, `TOKEN_KEY`
- Scheduler & E-mails : `CRON_SECRET`, `APP_URL`, `SMTP_USER`, `SMTP_PASS`

### 2. Appliquer le schéma SQL Medallion sur Supabase EU

```bash
uv run --with "psycopg[binary]" --with python-dotenv scripts/db/migrate.py
```

Le script applique les 5 couches dans l'ordre (`init_database`, `bronze`, `silver`, `ddl_notifications`, `gold`) et vérifie les 19 objets dans le schéma `public`.

### 3. Lancer en local et exécuter les vérifications

```bash
npm run dev
npm run typecheck
npm test            # 46/46 tests unitaires sans appel réseau
npm run build       # 25/25 routes compilées
```

---

## Automatisation et cycle de notifications

1. L'utilisateur choisit dans **Mon profil -> Modifier mon profil de veille** deux jours par semaine avec une heure distincte par jour (fuseau `Europe/Paris`).
2. Un cron externe gratuit (`cron-job.org`) appelle `GET /api/cron/tick` toutes les 5 minutes avec `Authorization: Bearer $CRON_SECRET`.
3. Dès que les angles sont prêts (`status = awaiting_angle`), l'utilisateur reçoit un e-mail avec un lien signé (`/run/<id>?t=<review_token>`).
4. **Chemin vert :** dès que l'utilisateur ouvre le lien, `opened_at` est enregistré et toutes les relances s'arrêtent (`notify_stage = done`).
5. **Chemin rouge :** si le lien n'est pas ouvert, un premier rappel part à `+1h`, un dernier rappel à `+3h`, puis le lancement passe en `expired` `+1h` plus tard.
6. Après publication sur LinkedIn, un e-mail final confirme la mise en ligne avec le lien vers le post (ou signale l'erreur avec le texte validé conservé).

---

## Équipe MD5 & gouvernance Git

- **Ayoub Azacri** (`@Ayoub-Azacri`) : chef de groupe, pipeline IA, garde-fou FR/EN, switch Mistral EU, dictée vocale Groq Whisper, benchmark qualité.
- **Omar Hakik** (`@OmarHAKIK`) : socle SQL Medallion (`scripts/db/`), Supabase EU, Vercel Hobby, scheduler 5 min (`GET /api/cron/tick`) et notifications.
- **Youssef Dekhail** (`@Narodk1`) : authentification (Google OAuth, reset mot de passe, CGU/RGPD), liaison profil/LinkedIn, suivi `opened_at` et sécurité.
- **Youssef El Hajji** (`@Youssefelhajji49`) : identité visuelle Newsjacking, nouvelle Hero 3 formats, parcours démo 9 étapes, vidéo démo et accessibilité UI.

Flux Git : branches `feature/<sujet>` -> PR vers `dev` avec review collégiale -> Release PR `dev -> main` avec tags annotés (`release-v0.1`, `release-v1.0`, `release-v2.0`).
