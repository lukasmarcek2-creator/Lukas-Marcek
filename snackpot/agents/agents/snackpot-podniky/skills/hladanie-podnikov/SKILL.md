---
name: hladanie-podnikov
description: Nájde gastro podniky v meste z OpenStreetMap a ohodnotí ich ako potenciálnych partnerov Snackpotu. Použi, keď treba nové podniky do CRM.
---

# Hľadanie podnikov (OpenStreetMap)

V tomto priečinku je skript `find-leads.mjs` (Node 20+, bez závislostí).

```bash
cd <priečinok tohto skillu>
node find-leads.mjs "Bad Ischl" --limit 100     # výsledok: leads/bad-ischl.csv a .json
```

- Názov mesta musí presne zodpovedať administratívnej oblasti v OSM („Bad Ischl“, „Gmunden“, „Wien“, „Bratislava“).
- Existujúcich partnerov vynecháš tak, že ich názvy (malými písmenami, jeden na riadok) zapíšeš do `existing-partners.txt` vedľa skriptu – napr. skopíruj názvy z CRM.
- Skóre 0–100: +web, +telefón, +e-mail, +otváracie hodiny, +reštaurácia/pub; −reťazec.
- Overpass API je bezplatné, ale má limity: max 1 dopyt naraz, pri chybe 429 počkaj 60 s.

## Formát CRM (`/mnt/memory/snackpot/crm/podniky.csv`)

```
osm_id,name,type,cuisine,address,city,country,website,phone,score,score_reasons,status,last_action,notes
```

`status`: `new` → `contacted` → `meeting` → `pilot` → `partner` / `rejected`. Agent mení len `new`; ostatné stavy mení majiteľ.

Dáta: © OpenStreetMap contributors (ODbL).
