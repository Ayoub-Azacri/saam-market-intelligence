# Newsjacking (SAAM Market Intelligence) · v2.0

Source-verified B2B market watch and multi-channel content studio (LinkedIn text post, LinkedIn post + image, 3-slide PDF carousel, blog article, Bento newsletter, one-pager PDF), built during the HETIC MD5 x CMO5 sprint.

- Live production app (0 EUR stack): `https://saam-market-intelligence.vercel.app`
- 90-day seeded demo account: `https://saam-market-intelligence.vercel.app/carnet#d3e0a1b2c3d4e5f60718293a4b5c6d7e`
- Core rule: **nothing is ever published without explicit human validation**.

---

## Backend pipeline technical documentation

This section explains everything that happens in the background between a user action and final publication.

### Architecture and data flow

```mermaid
flowchart LR
  U["User (Web / Mobile)"] --> AUTH["Supabase Auth (Google) + LinkedIn OAuth"]
  AUTH --> DB["Supabase PostgreSQL EU (carnets, runs, assets, email_logs)"]
  CRON["cron-job.org (5 min)"] --> TICK["GET /api/cron/tick"]
  U --> RUN["POST /api/runs"]
  TICK --> PIPE["Watch Pipeline (src/lib/pipeline.ts)"]
  RUN --> PIPE
  PIPE --> TAV["1. Tavily Search (up to 12 articles)"]
  TAV --> FLT["2. Deterministic filter (sources.ts: dates, dedup, anti-ad)"]
  FLT --> JINA["3. Jina Reader (clean article text)"]
  JINA --> LLM1["4. Groq / Mistral EU (1-3 sourced angles)"]
  LLM1 --> PAUSE1["Human checkpoint #1 (awaiting_angle) + Resend email"]
  PAUSE1 --> LLM2["5. Grounded drafting (S1-P1) + optional Whisper STT"]
  LLM2 --> GUARD["6. Code guardrails (draft.ts: quotes, dates, URLs, 3-5 #hashtags)"]
  GUARD --> VIS["7. Assets (Cloudflare Flux / SVG-PDF carousel / Bento HTML)"]
  VIS --> PAUSE2["Human checkpoint #2 (awaiting_approval)"]
  PAUSE2 --> LI["Official LinkedIn API (/rest/posts) + Analytics"]
```

### Step-by-step state machine

1. **Authentication, per-account isolation, and profile storage (`src/app/api/carnet/route.ts`, `src/lib/client.ts`)**
   - Users sign in with Google OAuth (Supabase Auth) and can connect LinkedIn right at `/inscription` via an encrypted `httpOnly` cookie (`nj_li_pending`, AES-256-GCM in `src/lib/linkedin-pending.ts`).
   - Browser storage scopes each carnet to the authenticated Supabase user ID (`store.syncOwner`), and `GET /api/carnet` blocks cross-account reads server-side by matching `notify_email`.
   - Founder profiles (customer industry, keywords, topics, tone, language, watch frequency) are stored in `public.carnets`, with LinkedIn OAuth tokens encrypted at rest (`src/lib/crypto.ts`).

2. **Watch trigger: manual or scheduled (`POST /api/runs`, `GET /api/cron/tick`)**
   - Manual runs start directly from `/generer` or `/carnet`.
   - Scheduled runs are driven by `cron-job.org` calling `/api/cron/tick` every 5 minutes with `Authorization: Bearer $CRON_SECRET`.
   - `src/lib/schedule.ts` evaluates due slots in `Europe/Paris` time across weekly, twice-weekly, monthly (days 1-31 with short-month clamping), custom selected weekdays, and one-off `onceDate` schedules, creating a row in `public.runs` (`status = running`).

3. **News collection and deterministic filtering (`src/lib/providers.ts`, `src/lib/sources.ts`)**
   - The backend queries **Tavily** (`POST /search`, `search_depth: advanced`, `max_results: 12`, 30-day window, social media domains excluded).
   - Before any LLM call, `checkArticle` deterministically discards vendor pitches, FAQ pages, job listings, out-of-window items, and previously processed URLs (`public.seen_urls`).
   - Eligible articles (3 to 6 on average) are extracted in batches of 4 via **Jina Reader** (`r.jina.ai`), with automatic fallback to Tavily text if a page fails.
   - If no usable news remains, the run stops cleanly as `no_news` (never forces fabricated content).

4. **Angle shortlisting and human checkpoint #1 (`status = awaiting_angle`)**
   - First LLM call (**Groq** `openai/gpt-oss-120b`, `temperature: 0.2`, or **Mistral EU** `mistral-small-latest` when `LLM_PROVIDER=mistral_eu`) proposes 1 to 3 sourced angles and a recommended format.
   - `parseShortlist` rejects invented article IDs and strips compliance or tax-benefit promises (up to 1 automatic retry if JSON or rules fail).
   - The run pauses in the database (`awaiting_angle`) and sends a signed link (`/run/<id>?t=<review_token>`) via **Resend** (`src/lib/notifications.ts`).
   - If unopened, `/api/cron/tick` sends a reminder at `+1h`, a second reminder at `+3h`, and closes the run (`expired`). Opening the link records `opened_at` and stops all reminders.

5. **Grounded drafting, voice input, and anti-hallucination guardrails (`src/lib/prompts-core.ts`, `src/lib/draft.ts`)**
   - In the 3-step studio (`RunAngles.tsx`), the user picks an angle, switches formats with instant 0ms preview (`PostPreviewCard.tsx`), and optionally types or dictates a founder viewpoint (**Groq Whisper** `whisper-large-v3-turbo` via `POST /api/transcribe`).
   - Second LLM call (`temperature: 0.6`) drafts the deliverable using only numbered source passages (`[S1-P1]`, `[S1-P2]`, etc.).
   - Deterministic post-processing (`parseDraft` + `checkLinks`) enforces:
     - removal of quotes absent from source passages and fabricated expert attributions,
     - correction when an article publication date is presented as the event date,
     - single-language mismatch detection (`src/lib/language.ts`),
     - blocking of unauthorized external URLs,
     - guaranteed 3 to 5 targeted LinkedIn `#Hashtags` (from the `hashtags` section or a deterministic profile fallback).

6. **Asset generation and human checkpoint #2 (`status = awaiting_approval`)**
   - `LinkedIn post + image`: editorial illustration via **Cloudflare Workers AI** (`@cf/black-forest-labs/flux-1-schnell`, 4 steps), stored in `public.assets`.
   - `LinkedIn carousel`: 3 SVG slides compiled into a 3-page PDF (`src/lib/carousel.ts`, `src/lib/pdf.ts`).
   - `Newsletter`: 600px XSS-escaped Bento HTML template (`src/lib/newsletter.ts`).
   - `One-pager PDF`: single-page PDF export via `pdf-lib`.

7. **Human sign-off, LinkedIn publishing, and analytics (`status = published`)**
   - The user reviews the editable draft alongside source excerpts and checks the explicit confirmation box before clicking **Publish**.
   - `POST /api/runs/[id]/publish` decrypts the LinkedIn token, escapes reserved characters while keeping `#` active for hashtags (`src/lib/linkedin.ts`), publishes via LinkedIn `/rest/posts`, sends a Resend confirmation email, and feeds `/analytics` (`src/lib/analytics.ts`).

### 5-language UI (`FR`, `EN`, `ES`, `IT`, `DE`)

- Core UI strings switch in **0ms** via split static dictionaries under 400 lines (`src/lib/i18n.ts`, `src/lib/i18n-eu.ts`, `src/lib/i18n-de.ts`), tested for 100% key parity (`tests/i18n.test.ts`).
- Remaining dynamic content is translated via **DeepL API Free** (`POST /api/translate`, IP rate-limited and cross-site blocked with `403`) backed by a server LRU cache and browser `localStorage`.

---

## Tech stack (0 EUR tier, EU region)

| Layer | Technologies | Details |
| :--- | :--- | :--- |
| Frontend & API | Next.js 15 (App Router, React 19, TypeScript) | 28 compiled routes, hosted on Vercel Hobby |
| Database & Auth | Supabase PostgreSQL EU (`eu-central-1`) | Medallion SQL architecture (Bronze, Silver, Gold, Notifications), Google OAuth |
| Search & LLMs | Tavily, Jina Reader, Groq (`openai/gpt-oss-120b`, `llama-3.3-70b-versatile`, `whisper-large-v3-turbo`) | Optional Mistral EU switch (`LLM_PROVIDER=mistral_eu`) |
| Visuals & Exports | Cloudflare Workers AI (`flux-1-schnell`), SVG, `pdf-lib` | 3-slide carousel PDF, 1-page PDF brief, Bento HTML newsletter |
| Translation | Static 5-language dictionaries + DeepL API Free | Dual cache (server + browser), 100% key parity tested |
| Notifications & Cron | Resend + `cron-job.org` (every 5 minutes) | 7 email kinds logged in `public.email_logs` |
| Publishing | LinkedIn REST API (`/rest/posts`) | OAuth 2.0 `openid profile w_member_social`, AES-256-GCM encrypted tokens |

---

## Repository structure

```text
.
├── docs/                      # ARCHITECTURE.md, SECURITY.md
├── public/
│   ├── brand/                 # Official Newsjacking brand assets
│   ├── demo/                  # 1-minute walkthrough video (demo.mp4, demo.webm, poster.jpg)
│   └── showcase/              # Generated homepage showcase previews
├── scripts/
│   ├── db/                    # Medallion SQL layers (init, bronze, silver, notifications, gold, migrate.py)
│   ├── dev/                   # Provider mock server and dev scripts
│   └── seed-demo.mjs          # 90-day demo account generator
├── src/
│   ├── app/                   # Next.js App Router pages + serverless API routes
│   ├── components/            # 3-step studio, PostPreviewCard, Onboarding, HeroShowcase, LanguageSwitcher
│   └── lib/                   # pipeline, prompts-core, draft, sources, schedule, notifications, deepl, i18n, analytics, linkedin
└── tests/                     # 61 unit tests (node --import tsx --test)
```

---

## Quickstart

### 1. Install dependencies and configure environment

```bash
npm install
cp .env.example .env.local
```

Key environment variables to set in `.env.local` (never committed to Git):
- Supabase: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`
- Search & LLMs: `GROQ_API_KEY`, `TAVILY_API_KEY`, `JINA_API_KEY` (optional: `LLM_PROVIDER=mistral_eu`, `MISTRAL_API_KEY`)
- Visuals, Translation & LinkedIn: `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `DEEPL_API_KEY`, `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, `TOKEN_KEY`
- Emails & Cron: `RESEND_API_KEY`, `EMAIL_FROM`, `CRON_SECRET`, `APP_URL`

### 2. Apply Medallion SQL schemas on Supabase

```bash
uv run --with "psycopg[binary]" --with python-dotenv scripts/db/migrate.py
```

### 3. Run locally and execute quality gates

```bash
npm run dev
npm run typecheck   # 0 TypeScript errors
npm test            # 61/61 unit tests passing (offline, zero external calls)
npm run build       # 28/28 Next.js routes compiled
```

---

## MD5 team and Git governance

- **Ayoub Azacri** (`@Ayoub-Azacri`): Project Lead, AI pipeline (Groq / Mistral EU), anti-hallucination guardrails, Whisper voice input, 5-language i18n + DeepL API, deterministic LinkedIn hashtags.
- **Youssef El Hajji** (`@Youssefelhajji49`): Medallion SQL architecture (`scripts/db/`), advanced watch scheduler (`schedule.ts`, `settings.ts`), `/api/cron/tick`, Resend notifications, and `/api/analytics` engine.
- **Youssef Dekhail** (`@Narodk1`): Google and LinkedIn OAuth at signup (`linkedin-pending.ts`), per-account carnet isolation, security hardening (`SECURITY.md`, CSP, middleware), and GDPR pages.
- **Omar Hakik** (`@OmarHAKIK`): Newsjacking visual identity, 3-step studio (`RunAngles.tsx`, `PostPreviewCard.tsx`), carousel, `/analytics`, `/carnet`, and 1-minute walkthrough video.

Strict Git workflow: `feat/...` branches -> peer-reviewed Pull Requests into `dev` with atomic commits linked to issues `(#N)` -> collegiate release PRs `dev -> main` with GitHub releases (`release-v1.0`, `release-v2.0`).
