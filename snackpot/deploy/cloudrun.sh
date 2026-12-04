#!/usr/bin/env bash
# Nasadenie novej verzie Snackpotu na snackpot.eu (Google Cloud Run).
#
# Spustenie (na počítači s gcloud, prihlásený účet s prístupom k projektu):
#   PROJECT=<id-projektu> REGION=<región> SERVICE=<názov-služby> ./deploy/cloudrun.sh
# PROJECT, REGION a SERVICE zistíš v kroku 0 (skript ich vypíše, ak chýbajú).
#
# Postup je bezpečný:
#   1. nová verzia sa nasadí BEZ návštevníkov na testovaciu adresu (tag "beta")
#   2. skript ju otestuje, ty si ju pozrieš
#   3. až po tvojom "y" sa snackpot.eu prepne na novú verziu
#   4. stará verzia ostáva v Cloud Run – návrat: ./deploy/rollback.sh
set -euo pipefail
cd "$(dirname "$0")/.."   # priečinok snackpot/ (obsahuje Dockerfile)

REGION="${REGION:-europe-west1}"
BUCKET="${BUCKET:-${PROJECT:-x}-snackpot-data}"
VERSION="$(git rev-parse --short HEAD 2>/dev/null || date +%Y%m%d%H%M)"
confirm() { read -r -p "$1 [y/N] " a; [[ "$a" == y* || "$a" == Y* ]]; }
step() { printf '\n\033[1;33m== %s ==\033[0m\n' "$*"; }

step "0/7 Projekt a služba"
if [[ -z "${PROJECT:-}" ]]; then
  echo "Chýba PROJECT. Tvoje projekty:"; gcloud projects list --format='table(projectId,name)'; exit 1
fi
gcloud config set project "$PROJECT" >/dev/null
if [[ -z "${SERVICE:-}" ]]; then
  echo "Chýba SERVICE. Služby Cloud Run a mapovanie domény snackpot.eu:"
  gcloud run services list --format='table(metadata.name,region,status.url)'
  gcloud run domain-mappings list --region "$REGION" 2>/dev/null || true
  echo "Spusť znova so SERVICE=<názov služby, na ktorú ukazuje snackpot.eu> a správnym REGION."
  exit 1
fi
OLD_REV="$(gcloud run services describe "$SERVICE" --region "$REGION" --format='value(status.traffic[0].revisionName)')"
SA="$(gcloud run services describe "$SERVICE" --region "$REGION" --format='value(spec.template.spec.serviceAccountName)')"
if [[ -z "$SA" ]]; then
  SA="$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')-compute@developer.gserviceaccount.com"
fi
echo "Projekt:        $PROJECT"
echo "Služba:         $SERVICE ($REGION)"
echo "Aktuálna verzia (pre návrat): $OLD_REV"
echo "Účet služby:    $SA"
echo "Nová verzia:    $VERSION"
mkdir -p deploy && echo "$OLD_REV" > deploy/.last-revision
confirm "Pokračovať?" || exit 1

step "1/7 Zapnutie potrebných služieb Google Cloud"
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com \
  secretmanager.googleapis.com cloudscheduler.googleapis.com storage.googleapis.com

step "2/7 Úložisko dát (Cloud Storage – peňaženky, bločky, podniky prežijú reštart)"
if ! gcloud storage buckets describe "gs://$BUCKET" >/dev/null 2>&1; then
  gcloud storage buckets create "gs://$BUCKET" --location="$REGION" --uniform-bucket-level-access
  # verzovanie = každá zmena db.json sa dá obnoviť
  gcloud storage buckets update "gs://$BUCKET" --versioning
fi
gcloud storage buckets add-iam-policy-binding "gs://$BUCKET" \
  --member="serviceAccount:$SA" --role=roles/storage.objectUser >/dev/null
echo "Bucket: gs://$BUCKET (verzovaný)"

step "3/7 Tajné údaje (Secret Manager)"
ensure_secret() { # názov, hodnota
  if ! gcloud secrets describe "$1" >/dev/null 2>&1; then
    printf '%s' "$2" | gcloud secrets create "$1" --data-file=- --replication-policy=automatic >/dev/null
    echo "  + vytvorený $1"
  else
    echo "  = $1 už existuje"
  fi
  gcloud secrets add-iam-policy-binding "$1" --member="serviceAccount:$SA" \
    --role=roles/secretmanager.secretAccessor >/dev/null
}
ensure_secret snackpot-admin-token "$(openssl rand -base64 32 | tr -d '\n')"
SECRETS="ADMIN_TOKEN=snackpot-admin-token:latest"
if [[ -n "${SMTP_URL:-}" ]]; then
  ensure_secret snackpot-smtp-url "$SMTP_URL"
  SECRETS="$SECRETS,SMTP_URL=snackpot-smtp-url:latest"
fi
if [[ -n "${GEMINI_API_KEY:-}" ]]; then
  ensure_secret snackpot-gemini-key "$GEMINI_API_KEY"
  SECRETS="$SECRETS,GEMINI_API_KEY=snackpot-gemini-key:latest"
fi
echo "Admin heslo zobrazíš: gcloud secrets versions access latest --secret=snackpot-admin-token"

step "4/7 Zostavenie a nasadenie BEZ návštevníkov (tag beta)"
# Prihlásenie hostí (Firebase Auth) – webová konfigurácia nie je tajná, zapíše sa len pre tento build
# Potrebné: FIREBASE_API_KEY, FIREBASE_PROJECT_ID (+ voliteľne FIREBASE_AUTH_DOMAIN, FIREBASE_APP_ID, FIREBASE_APPLE=1)
rm -f app/.env.production.local
if [[ -n "${FIREBASE_PROJECT_ID:-}" && -n "${FIREBASE_API_KEY:-}" ]]; then
  {
    echo "VITE_FIREBASE_API_KEY=$FIREBASE_API_KEY"
    echo "VITE_FIREBASE_PROJECT_ID=$FIREBASE_PROJECT_ID"
    echo "VITE_FIREBASE_AUTH_DOMAIN=${FIREBASE_AUTH_DOMAIN:-$FIREBASE_PROJECT_ID.firebaseapp.com}"
    echo "VITE_FIREBASE_APP_ID=${FIREBASE_APP_ID:-}"
    echo "VITE_FIREBASE_APPLE=${FIREBASE_APPLE:-0}"
  } > app/.env.production.local
  echo "Prihlásenie cez Firebase: zapnuté (projekt $FIREBASE_PROJECT_ID)"
else
  echo "Prihlásenie cez Firebase: vypnuté (appka funguje s ID zariadenia)"
fi
# Údaje do Impressum/Datenschutz (LEGAL_*) – zadávajú sa pri spustení skriptu, v repozitári nie sú
# Všetky premenné v jednom príznaku; oddeľovač "|" (adresy a e-maily obsahujú čiarky a @)
ENV_VARS="^|^APP_VERSION=$VERSION|NODE_ENV=production|DATA_FILE=/data/db.json|MAIL_FROM=Snackpot <partner@snackpot.eu>|AUTO_SEND_TRIAL_REPORTS=${AUTO_SEND_TRIAL_REPORTS:-false}"
for k in LEGAL_NAME LEGAL_FORM LEGAL_ADDRESS LEGAL_EMAIL LEGAL_PHONE LEGAL_UID LEGAL_REGISTER LEGAL_AUTHORITY LEGAL_CHAMBER HOSTING_REGION MAIL_PROVIDER FEEDBACK_EMAIL FIREBASE_PROJECT_ID REQUIRE_AUTH; do
  if [[ -n "${!k:-}" ]]; then ENV_VARS="$ENV_VARS|$k=${!k}"; fi
done
VOLUME_ARGS=()
if ! gcloud run services describe "$SERVICE" --region "$REGION" --format=json | grep -q '"mountPath": "/data"'; then
  VOLUME_ARGS=(--add-volume "name=data,type=cloud-storage,bucket=$BUCKET" --add-volume-mount "volume=data,mount-path=/data")
fi
gcloud run deploy "$SERVICE" --source . --region "$REGION" \
  --no-traffic --tag beta \
  --execution-environment gen2 \
  --max-instances 1 --min-instances 0 --memory 1Gi --cpu 1 \
  "${VOLUME_ARGS[@]}" \
  --update-env-vars "$ENV_VARS" \
  --update-secrets "$SECRETS"
# max-instances 1: dáta sú v jednom súbore, viac inštancií naraz by si ho prepisovalo
# memory 1Gi: záťažový test (e2e/load.ts) – pri 5000 hosťoch naraz mal server ~660 MB; 512 Mi by nestačilo

NEW_REV="$(gcloud run services describe "$SERVICE" --region "$REGION" --format='value(status.latestCreatedRevisionName)')"
BETA_URL="$(gcloud run services describe "$SERVICE" --region "$REGION" --format=json \
  | python3 -c 'import json,sys; print(next(t["url"] for t in json.load(sys.stdin)["status"]["traffic"] if t.get("tag")=="beta"))')"

step "5/7 Automatický test novej verzie na $BETA_URL"
fail=0
check() { # cesta, očakávaný kód
  code="$(curl -s -o /dev/null -w '%{http_code}' "$BETA_URL$1")"
  if [[ "$code" == "$2" ]]; then echo "  ✓ $1 → $code"; else echo "  ✗ $1 → $code (čakal som $2)"; fail=1; fi
}
check /api/health 200
check / 200
check /app/ 200
check /api/venues 200
check /api/admin/outbox 401
curl -s "$BETA_URL/api/health"; echo
if [[ $fail == 1 ]]; then
  echo "Test zlyhal – snackpot.eu ostáva na starej verzii ($OLD_REV)."; exit 1
fi

step "6/7 Kontrola tebou"
cat <<MSG
Otvor a vyskúšaj (snackpot.eu zatiaľ beží na starej verzii):
  Web:       $BETA_URL/
  Aplikácia: $BETA_URL/app/
MSG
if ! confirm "Prepnúť snackpot.eu na novú verziu $NEW_REV?"; then
  echo "Neprepnuté. Nová verzia ostáva len na $BETA_URL"; exit 0
fi
gcloud run services update-traffic "$SERVICE" --region "$REGION" --to-revisions "$NEW_REV=100"
echo "✓ snackpot.eu beží na $NEW_REV"

step "7/7 Plánovač reportov pre podniky (každých 6 hodín)"
TOKEN="$(gcloud secrets versions access latest --secret=snackpot-admin-token)"
JOB_ARGS=(--location "$REGION" --schedule "17 */6 * * *" --time-zone "Europe/Vienna"
  --uri "https://www.snackpot.eu/api/admin/run-trial-jobs" --http-method POST --message-body '{}')
HEADERS="Authorization=Bearer $TOKEN,Content-Type=application/json"
if gcloud scheduler jobs describe snackpot-trial-jobs --location "$REGION" >/dev/null 2>&1; then
  gcloud scheduler jobs update http snackpot-trial-jobs "${JOB_ARGS[@]}" --update-headers "$HEADERS" >/dev/null
else
  gcloud scheduler jobs create http snackpot-trial-jobs "${JOB_ARGS[@]}" --headers "$HEADERS" >/dev/null
fi
echo "✓ plánovač snackpot-trial-jobs"

cat <<MSG

HOTOVO.
  Návrat na starú verziu: ./deploy/rollback.sh   (vráti $OLD_REV)
  Logy:                   gcloud run services logs read $SERVICE --region $REGION --limit 50
MSG
