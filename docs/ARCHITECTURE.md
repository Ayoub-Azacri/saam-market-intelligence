# Architecture technique · Newsjacking

Ce document présente la chaîne complète de Newsjacking, de la collecte des sources jusqu'à la validation humaine et la remise des contenus.

## Schéma global (Sources -> Agent -> Modèles -> Validation humaine -> Sorties)

```mermaid
flowchart LR
    subgraph S["1. Sources"]
        S1["Profil entreprise<br/>Site web, secteur, mots-clés"]
        S2["Tavily Search<br/>Actualités 30 jours"]
        S3["Jina Reader<br/>Lecture propre des articles"]
        S4["Filtre déterministe<br/>Tri dates, anti-pub, anti-doublon"]
        S1 --> S2 --> S3 --> S4
    end

    subgraph A["2. Agent & Orchestration"]
        A1["Next.js 15 (Vercel)<br/>API sécurisée + CSP/HSTS"]
        A2["Planificateur 5 min<br/>cron-job.org -> /api/cron/tick"]
        A3["Supabase EU (Francfort)<br/>PostgreSQL + RLS + Médaillon"]
        A4["Gmail SMTP<br/>Alerte contenu prêt, relances, no_news"]
        A2 --> A1
        A1 <--> A3
        A1 --> A4
    end

    subgraph M["3. Modèles IA"]
        M1["Groq Llama 3.3 70B / Mistral EU<br/>Sélection d'angles & rédaction"]
        M2["Groq Whisper Large v3 Turbo<br/>Dictée vocale (STT)"]
        M3["Cloudflare Workers AI<br/>Visuel d'illustration"]
    end

    subgraph H["4. Validation humaine (obligatoire)"]
        H1["Contrôles post-IA<br/>Citations, dates, liens autorisés"]
        H2["Studio Angle & Format<br/>Choix angle, format, point de vue"]
        H3["Relecture & Validation<br/>Vérification sources sur /run/[id]"]
        H1 --> H2 --> H3
    end

    subgraph O["5. Sorties (Outputs)"]
        O1["Post LinkedIn (texte / image)<br/>Publication uniquement sur clic"]
        O2["Carrousel PDF 3 pages<br/>Export SVG / PNG / PDF"]
        O3["Newsletter Bento 600 px<br/>HTML compatible Gmail / Outlook"]
        O4["Article de blog & Fiche PDF"]
    end

    S4 --> A1
    A1 <--> M1
    A1 <--> M2
    A1 <--> M3
    M1 --> H1
    M3 --> H1
    H3 --> O1
    H3 --> O2
    H3 --> O3
    H3 --> O4
```

## Principes clés de l'architecture

- **Zéro publication automatique :** l'agent prépare les angles et le brouillon, envoie un e-mail avec lien sécurisé vers `/run/[id]`, mais aucune publication LinkedIn ne part sans clic explicite de l'utilisateur après relecture.
- **Séparation données / consignes :** les articles web lus par Tavily et Jina Reader sont traités comme données brutes et contrôlés par des règles déterministes (`checkLinks`, `validateApproval`) avant affichage.
- **Données en Union européenne et maîtrise des coûts :** base PostgreSQL hébergée à Francfort (`eu-central-1`) avec RLS actif sur toutes les tables, limitation de débit par compte/IP, et purge automatique des lancements après 30 jours.
