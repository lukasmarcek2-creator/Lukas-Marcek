#!/usr/bin/env bash
# Nasadenie tímu agentov Snackpot do Anthropic Managed Agents.
# Spúšťa MAJITEĽ na svojom počítači (potrebuje `ant` CLI ≥ 1.40 a prihlásenie `ant auth login`).
# Každý krok najprv ukáže plán a pýta sa (y/n). Deployment sa po vytvorení hneď pozastaví.
set -euo pipefail
cd "$(dirname "$0")"

echo "== 1/4 Plán (nič sa nemení) =="
ant apply --dry-run -v agents/snackpot-riaditel/agent.md agents/snackpot-riaditel/environment.yaml agents/snackpot-riaditel/memory_store-snackpot.yaml

echo "== 2/4 Vytvorenie agentov, prostredia a pamäte (potvrďte y) =="
ant apply agents/snackpot-riaditel/agent.md agents/snackpot-riaditel/environment.yaml agents/snackpot-riaditel/memory_store-snackpot.yaml

echo "== 3/4 Naplnenie pamäte východiskovými dokumentmi =="
STORE_ID=$(jq -r '.resources["./agents/snackpot-riaditel/memory_store-snackpot.yaml"].id' claude-lock.json)
# východiskové dokumenty + prvý balík marketingových konceptov
{ find seed -type f -name '*.md' | sed 's|^seed/|seed/ |'; find ../marketing/koncepty -type f -name '*.md' | sed 's|^../marketing/koncepty/|../marketing/koncepty/ marketing/koncepty/|'; } |
while read -r src rel; do
  if [ "$src" = "seed/" ]; then f="seed/$rel"; path="/$rel"; else f="$src${rel##*/}"; path="/$rel"; fi
  printf 'path: "%s"\ncontent: "@./%s"\n' "$path" "$f" \
    | ant beta:memory-stores:memories create --memory-store-id "$STORE_ID" >/dev/null \
    && echo "  + $path" || echo "  = $path (už existuje, preskočené)"
done

echo "== 4/4 Deployment 3× denne – vytvorí sa a HNEĎ sa pozastaví =="
ant apply agents/snackpot-riaditel/deployment-3x-denne.yaml &&
  DEPLOYMENT_ID=$(jq -r '.resources["./agents/snackpot-riaditel/deployment-3x-denne.yaml"].id' claude-lock.json) &&
  ant beta:deployments pause --deployment-id "$DEPLOYMENT_ID"

cat <<MSG

Hotovo. Deployment je POZASTAVENÝ.
  Skúšobný beh:   ant beta:deployments run --deployment-id $DEPLOYMENT_ID
  Sledovať beh:   ant beta:deployment-runs list --deployment-id $DEPLOYMENT_ID --max-items 1
                  ant beta:sessions connect <session-id>
  Zapnúť 3× denne: ant beta:deployments unpause --deployment-id $DEPLOYMENT_ID
  Vypnúť:          ant beta:deployments pause --deployment-id $DEPLOYMENT_ID
MSG
