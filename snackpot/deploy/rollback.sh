#!/usr/bin/env bash
# Okamžitý návrat snackpot.eu na predchádzajúcu verziu (bez nového buildu, trvá pár sekúnd).
#   PROJECT=... REGION=... SERVICE=... ./deploy/rollback.sh [názov-revízie]
set -euo pipefail
cd "$(dirname "$0")"
: "${PROJECT:?Nastav PROJECT}" "${SERVICE:?Nastav SERVICE}"
REGION="${REGION:-europe-west1}"
REV="${1:-$(cat .last-revision 2>/dev/null || true)}"
if [[ -z "$REV" ]]; then
  echo "Neviem, na ktorú verziu sa vrátiť. Dostupné revízie:"
  gcloud run revisions list --service "$SERVICE" --region "$REGION" --project "$PROJECT"
  exit 1
fi
read -r -p "Prepnúť snackpot.eu späť na $REV? [y/N] " a
[[ "$a" == y* || "$a" == Y* ]] || exit 1
gcloud run services update-traffic "$SERVICE" --region "$REGION" --project "$PROJECT" --to-revisions "$REV=100"
echo "✓ snackpot.eu beží na $REV"
