# Snackpot – firma okolo aplikácie

> Interný, nezverejnený projekt. Doména: snackpot.eu (Websupport).

| Priečinok | Čo obsahuje |
|---|---|
| [`PLAN.md`](PLAN.md) | **Plán od 10. 12. 2026** – nasadenie, ďalšie funkcie, spustenie |
| [`app/`](app/) | Pôvodný zdrojový kód aplikácie (PWA: mapa, overenie návštevy, dochádzka, tipy na podniky) |
| [`web/`](web/) | Marketingová webstránka – hostia (waitlist) + reštaurácie (prihláška do pilotu) |
| [`growth/`](growth/) | Automatické hľadanie zákazníkov (reštaurácií) a príprava personalizovaných oslovení |
| [`deploy/`](deploy/NASADENIE.md) | Nasadenie na snackpot.eu (Google Cloud Run) + návrat na starú verziu |
| [`marketing/`](marketing/) | Koncepty príspevkov (X, FB, IG, TikTok, LinkedIn × DE/SK/EN) – nezverejnené |
| [`agents/`](agents/) | Tím 6 AI agentov (riaditeľ + 5 špecialistov), 3× denne, iba koncepty |
| [`BIZNIS-PLAN.md`](BIZNIS-PLAN.md) | Obchodný model, ceny, marketing, právne veci, týždenný plán |
| [`ANALYZA-TRHU.md`](ANALYZA-TRHU.md) | Trh AT/SK, konkurencia (WEXO), ekonomika návštevy, ciele |
| [`PARTNERI.md`](PARTNERI.md) | Firmy, ktoré môžu Snackpot predávať podnikom a ľuďom |
| [`STORE-PRIPRAVA.md`](STORE-PRIPRAVA.md) | Google Play / App Store: postup, texty, deklarácie, checklist |
| [`DIZAJN.md`](DIZAJN.md) | Dizajn appky podľa princípov top virálnych aplikácií |
| [`VYLEPSENIA.md`](VYLEPSENIA.md) | Návrhy na virálny rast pre ľudí aj podniky |

## Hľadanie zákazníkov (growth)

```bash
cd snackpot/growth
npm install
node find-leads.mjs "Bratislava"          # → leads/bratislava.csv (zoradené podľa skóre)
node draft-outreach.mjs leads/bratislava.json --top 20   # → leads/bratislava.drafts.md
```

- **find-leads** stiahne z OpenStreetMap všetky reštaurácie, kaviarne, bary a bistrá v meste,
  vynechá existujúcich partnerov (`existing-partners.txt`) a reťazce posunie dole.
- **draft-outreach** pripraví ku každému podniku text oslovenia. S `ANTHROPIC_API_KEY`
  ho napíše Claude na mieru podniku, bez kľúča použije šablónu.
- Úmyselne **nič neodosiela automaticky** – pozri „Právne“ v biznis pláne. CSV sa dá
  importovať do Google Sheets / CRM (HubSpot Free, Pipedrive) a stĺpec `status` sledovať.

## Webstránka

`web/index.html` je jeden statický súbor – dá sa nasadiť na GitHub Pages, Netlify alebo Vercel.
Pred spustením nastavte v ňom `CONTACT_EMAIL` (alebo formulár napojte na Formspree / vlastné API)
a doplňte stránky *Ochrana osobných údajov* a *Obchodné podmienky*.
