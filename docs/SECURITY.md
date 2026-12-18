# Sécurité et vérifications (Newsjacking V1)

Ce document résume les contrôles de sécurité vérifiés avant le rendu du 18/12, la méthode de test utilisée, le résultat constaté et les risques résiduels assumés pour la suite.

## 1. Accès aux données (Supabase RLS et isolation entre comptes)

- **Ce qui est en place :** toutes les tables applicatives (`welcome_profiles`, `carnets`, `runs`, `assets`, `approved`, `seen_urls`, `publications`, `email_logs`, `usage`, `feedback`) disposent de règles Row Level Security (RLS) activées sur Supabase (`eu-central-1`, Francfort). Les routes `/api/carnet`, `/api/runs` et `/api/runs/[id]` exigent soit le code secret de 32 caractères du profil (stocké uniquement sous forme de hachage SHA-256 en base), soit un jeton signé `review_token` propre au lancement.
- **Test effectué :** vérification des politiques SQL (`scripts/db/silver/*.sql`) et test croisé sur `/api/runs/[id]` avec un code de profil différent de celui du propriétaire.
- **Résultat :** le compte B reçoit `404` / `401` sur les lancements et données du compte A. Aucune donnée d'un autre profil n'est renvoyée.

## 2. Protection des clés et secrets

- **Ce qui est en place :** toutes les clés API (`GROQ_API_KEY`, `TAVILY_API_KEY`, `CLOUDFLARE_API_TOKEN`, `SUPABASE_SERVICE_ROLE_KEY`, `LINKEDIN_CLIENT_SECRET`, `SMTP_PASS`, `CRON_SECRET`, `TOKEN_ENCRYPTION_KEY`) sont lues uniquement côté serveur (`process.env`). Aucune clé secrète n'est préfixée par `NEXT_PUBLIC_`. Les fichiers `.env*` sont exclus par `.gitignore`.
- **Test effectué :** balayage du dépôt Git (`git grep`) sur les préfixes de clés (`gsk_`, `tvly-`, `sk-`, `sb_secret_`, clés privées PEM) et inspection du bundle client.
- **Résultat :** 0 secret exposé dans le code source ou le navigateur (`SECRET_SCAN_CLEAN=0_MATCHES`).

## 3. Maîtrise des coûts et limitation des abus

- **Ce qui est en place :**
  - Limitation par IP (empreinte hachée non réversible) et par compte (`limitUsage` / `limitIp` dans `src/lib/access.ts` et table `usage` avec purge automatique à 7 jours) sur les routes qui déclenchent Groq, OpenAI / Vercel AI Gateway, Tavily, Jina Reader et Cloudflare Workers AI.
  - Plafond sur le cron planifié (`/api/cron/tick` protégé par `Authorization: Bearer $CRON_SECRET` avec comparaison en temps constant `safeEqual`, maximum 3 lancements démarrés par tick, 1 seul lancement par créneau garanti par contrainte unique `slot_key`).
  - Plafonds de dépense activés côté fournisseurs (comptes gratuits / quotas plafonnés sur Groq, Tavily, Cloudflare Workers AI, Gmail SMTP et Vercel Hobby).
- **Test effectué :** appel non authentifié sur `/api/cron/tick` (retourne `401`) et tests unitaires d'idempotence (`tests/notifications.test.ts` et `tests/schedule.test.ts`).
- **Résultat :** les requêtes non autorisées sont bloquées et aucun doublon de lancement ou d'e-mail n'est généré.

## 4. En-têtes de sécurité HTTP

- **Ce qui est en place :** configurés dans `next.config.mjs` sur toutes les routes (`/(.*)`), avec `poweredByHeader: false` :
  - `Content-Security-Policy` (incluant `default-src 'self'`, `frame-ancestors 'none'`, `base-uri 'self'`)
  - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: no-referrer`
  - `Permissions-Policy: camera=(), microphone=(self), geolocation=()`
- **Test effectué :** inspection de `next.config.mjs` et vérification `curl -I https://saam-market-intelligence.vercel.app/` après déploiement.
- **Résultat :** tous les en-têtes sont présents sur les réponses de production.

## 5. Contenu web lu par l'IA (protection contre l'injection de prompt et XSS)

- **Ce qui est en place :**
  - Les articles récupérés via Tavily et Jina Reader sont nettoyés (`src/lib/text.ts`), tronqués et encapsulés comme données brutes séparées des consignes système (`SYSTEM_SHORTLIST`, `SYSTEM_DRAFT` dans `src/lib/prompts-core.ts`).
  - Un contrôle déterministe post-génération (`checkLinks` et `validateApproval` dans `src/lib/draft.ts` et `src/lib/approval-core.ts`) vérifie que chaque lien cité appartient strictement aux URL autorisées du lancement.
  - Tout texte affiché dans React est échappé par défaut (aucun `dangerouslySetInnerHTML` sur du contenu généré) et les e-mails HTML échappent systématiquement les variables (`esc()` dans `src/lib/notifications.ts`).
- **Test effectué :** revue du code source et exécution des tests unitaires de validation (`npm test`).
- **Résultat :** aucune injection HTML possible dans l'interface ou les e-mails, et aucun lien non sourcé n'est validé.

## 6. Suppression du profil et des jetons LinkedIn

- **Ce qui est en place :** le bouton « Supprimer mon profil et mes données » appelle `DELETE /api/carnet`, qui supprime la ligne dans `carnets` ainsi que l'ensemble des données liées (`runs`, `assets`, `approved`, `seen_urls`, `publications`, `email_logs`) par suppression en cascade (`ON DELETE CASCADE`), incluant le jeton LinkedIn chiffré AES-256-GCM stocké sur le profil, puis vide le stockage local du navigateur.
- **Test effectué :** vérification de `src/app/api/carnet/route.ts` et du schéma SQL en cascade.
- **Résultat :** la suppression efface l'intégralité du profil, des lancements, des fichiers et du jeton LinkedIn stocké côté serveur.

## Inventaire cookies et stockage (référence bandeau §4)

- **Cookies :** uniquement les cookies techniques de session Supabase Auth (`sb-*-auth-token`). Zéro cookie publicitaire, zéro outil d'analytics (ni Google Analytics, ni Vercel Analytics).
- **localStorage :** identifiant technique du profil (`saam_carnet`) et état de fermeture du bandeau d'information (`nj_cookie_notice_v1`).
- **sessionStorage :** non utilisé.
- **Polices tierces :** aucune requête externe (Inter est embarquée localement via `@fontsource-variable/inter`).

## Non traité / risque accepté (plan post-rendu)

- **Protection SSRF avancée sur les URL saisies manuellement :** les URL de site web et de réseaux sociaux sont validées par schéma HTTPS (`src/lib/validate.ts`), mais un filtrage DNS anti-IP privées côté serveur n'est pas encore implémenté avant l'appel à Tavily/Jina. À ajouter en V2.
- **Révocation distante du jeton OAuth auprès de l'API LinkedIn :** le jeton chiffré est immédiatement détruit en base lors de la déconnexion ou suppression du profil, mais l'utilisateur doit révoquer l'accès applicatif dans ses paramètres LinkedIn s'il souhaite invalider le jeton avant son expiration naturelle. À automatiser en V2 si l'API de révocation est activée sur l'app LinkedIn.
- **Audit automatisé continu des dépendances (`npm audit` / Dependabot) et scan `gitleaks` en CI :** à activer dans GitHub Actions sur la branche `dev` après le hackathon.
- **Suppression du compte Auth Supabase depuis l'interface :** la suppression du profil de veille et du profil éditorial est autonome, tandis que la suppression définitive du compte d'authentification Supabase reste traitée par contact e-mail (`CONTROLLER_EMAIL`). À automatiser via route admin dédiée en V2.
