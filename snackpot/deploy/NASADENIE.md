# Nasadenie novej verzie na snackpot.eu

## Čo beží dnes
- **snackpot.eu** beží na **Google Cloud Run**. DNS ukazuje na `ghs.googlehosted.com` / 216.239.3x.21, čo je doménové mapovanie Cloud Run. Je to verzia 1.1.0 nasadená z AI Studia.
- Staré skripty `update.sh` (PM2, nginx) sa na Cloud Run nepoužívajú.

## Čo nasadíme
Jeden kontajner (`Dockerfile`) so všetkým:

| Adresa | Obsah |
|---|---|
| `snackpot.eu/` | marketingový web (SK/DE), zatiaľ `noindex` |
| `snackpot.eu/app/` | aplikácia (PWA), funguje bez inštalácie |
| `snackpot.eu/api/…` | server: overovanie bločkov, peňaženka, podniky, reporty |
| `snackpot.eu/?venue=…` | staré odkazy z QR stojanov sa presmerujú do `/app/` |

- Dáta sú v súbore `db.json` v **Cloud Storage** (bucket `<projekt>-snackpot-data`). Bucket má verzovanie, takže každá zmena sa dá obnoviť.
- **Max. 1 inštancia** naraz, lebo dáta sú v jednom súbore. Na pilot so stovkami používateľov to stačí. Pri väčšej prevádzke treba prejsť na databázu (Firestore alebo Cloud SQL).
- Heslá (admin, SMTP, Gemini) sú v **Secret Manageri**, nie v kóde.
- Report pre podniky na konci skúšobnej doby spúšťa **Cloud Scheduler** každých 6 hodín.

## Overené
- Obraz sa postaví a počas buildu prejde 29 testov. Ak by niektorý test zlyhal, nasadenie sa zastaví.
- Kontajner som spustil lokálne: web, `/app/`, API, presmerovanie starých QR odkazov a uchovanie dát po reštarte fungujú.
- Do tvojho Google Cloud projektu som **nič nenasadzoval**, na to treba tvoje prihlásenie.

## Postup (na tvojom počítači, ~15 minút)

1. Nainštaluj [Google Cloud CLI](https://cloud.google.com/sdk/docs/install) a prihlás sa: `gcloud auth login`
2. Stiahni repozitár a choď do priečinka `snackpot/`
3. Zisti projekt a službu (skript ti ich vypíše):
   ```bash
   ./deploy/cloudrun.sh                       # vypíše projekty
   PROJECT=<id> ./deploy/cloudrun.sh          # vypíše služby a mapovanie domény
   ```
4. Spusti nasadenie:
   ```bash
   PROJECT=<id> REGION=<región> SERVICE=<služba> ./deploy/cloudrun.sh
   ```
   Voliteľne pridaj na začiatok príkazu:
   - `GEMINI_API_KEY=…` – AI kontrola fotky jedla, načítanie menu z PDF/fotky a príkazy pre menu v portáli podniku
   - `FEEDBACK_EMAIL=…` – kam prídu otázky a nápady od podnikov (inak na `LEGAL_EMAIL`; potrebné aj `SMTP_URL`). Prehľad všetkých: `GET /api/admin/feedback`
   - **Prihlásenie hostí („Ulož si body“)** – vo Firebase konzole vytvor projekt, zapni Authentication → Anonymous, Google a Email link; do Authorized domains pridaj `www.snackpot.eu`. Potom pridaj k príkazu:
     `FIREBASE_PROJECT_ID=… FIREBASE_API_KEY=… FIREBASE_APP_ID=…` (Apple až s Apple Developer účtom: `FIREBASE_APPLE=1`).
     Bez týchto údajov appka funguje ako doteraz a karta „Ulož si body“ sa nezobrazí. `REQUIRE_AUTH=true` zapni až neskôr, keď všetci hostia majú novú verziu.
   - `SMTP_URL=smtps://partner%40snackpot.eu:HESLO@smtp.websupport.sk:465` – e-maily podnikom
   - `AUTO_SEND_TRIAL_REPORTS=true` – reporty odídu samy
   - **Údaje do Impressum** (zobrazia sa na snackpot.eu/impressum; v repozitári nie sú). Pridaj ich k príkazu, napr.:
     `LEGAL_NAME="…" LEGAL_FORM="Einzelunternehmen" LEGAL_ADDRESS="…, 4820 Bad Ischl" LEGAL_EMAIL="office@snackpot.eu" LEGAL_AUTHORITY="BH Gmunden" HOSTING_REGION="EU (europe-west1, Belgicko)" MAIL_PROVIDER="Websupport"`
     Kým chýbajú meno, adresa a e-mail, stránka zobrazí upozornenie „Angaben werden ergänzt“.
5. Skript nasadí novú verziu **bez návštevníkov** a otestuje ju. Potom ti ukáže testovaciu adresu `https://beta---<služba>-….run.app`. Pozri si ju v mobile.
6. Až keď napíšeš `y`, prepne snackpot.eu na novú verziu.

**Návrat na starú verziu** trvá pár sekúnd: `PROJECT=… REGION=… SERVICE=… ./deploy/rollback.sh`

## ⚠️ Pred prepnutím zváž
1. **Dáta zo starej verzie:** potvrdené majiteľom (december 2026) – v starej verzii nikto nemá skutočné zostatky, prenos dát netreba.
2. **Prepnutím zmiznú zo snackpot.eu riskantné sľuby starej verzie**: výplata na IBAN cez SEPA, „kryptografická“ kontrola bločkov a „bis zu 15 %“. Nová verzia ich nemá.
3. **Náklady:** Cloud Run sa pri nečinnosti vypne na nulu, takže pri pilote je to v rámci bezplatného limitu alebo pár eur mesačne. Cloud Storage a Scheduler stoja centy.
4. **Natívne aplikácie** (Android/iOS) sa zostavujú s `API_BASE=https://www.snackpot.eu`, takže po prepnutí budú hneď fungovať.
