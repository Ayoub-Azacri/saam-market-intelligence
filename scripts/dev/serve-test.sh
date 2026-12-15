#!/bin/sh
# Lance les faux fournisseurs et le serveur de test (base en mémoire). Usage : sh scripts/dev/serve-test.sh
pkill -f mock-providers 2>/dev/null; pkill -f "next-serve[r]" 2>/dev/null; sleep 1
node scripts/dev/mock-providers.mjs > /tmp/mock.log 2>&1 &
sleep 1
FPA_MEMORY_DB=1 INVITE_CODE=test-invite MAX_RUNS_PER_DAY=30 TOKEN_KEY=$(printf 'ab%.0s' $(seq 32)) CRON_SECRET=cron-secret \
CONTROLLER_NAME="Assem (projet HETIC Newsjacking)" CONTROLLER_EMAIL=contact@example.org \
TAVILY_API_KEY=t GROQ_API_KEY=g CLOUDFLARE_ACCOUNT_ID=acc CLOUDFLARE_API_TOKEN=c \
TAVILY_URL=http://localhost:3998 JINA_URL=http://localhost:3998 GROQ_URL=http://localhost:3998 CLOUDFLARE_URL=http://localhost:3998 \
APP_URL=http://localhost:3123 npx next start -p 3123 > /tmp/next.log 2>&1 &
sleep 5
echo "prêt sur http://localhost:3123"
