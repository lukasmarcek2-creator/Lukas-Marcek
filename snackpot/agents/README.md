# Snackpot – tím AI agentov

Šesť agentov na platforme **Anthropic Managed Agents**. Bežia v cloude Anthropicu, nie na tvojom počítači.

| Agent | Model | Úloha | Výstup v pamäti |
|---|---|---|---|
| **snackpot-riaditel** | Claude Opus 5.5 | Spúšťa sa 3× denne, rozdeľuje prácu, kontroluje výsledky, píše report | `riadenie/stav.md`, `reporty/RRRR-MM-DD.md` |
| snackpot-podniky | Claude Sonnet 5.5 | Hľadá reštaurácie/kaviarne/bary (OpenStreetMap + web), vedie CRM, píše koncepty oslovení | `crm/podniky.csv`, `crm/koncepty/` |
| snackpot-zakaznici | Claude Sonnet 5.5 | Hľadá cesty k používateľom: stravné karty, banky, operátori, študenti, turizmus | `zakaznici/partneri.md`, `zakaznici/koncepty/` |
| snackpot-marketing | Claude Sonnet 5.5 | Koncepty pre X, Facebook, Instagram, TikTok, LinkedIn – každý príspevok v DE, SK a EN, plán publikovania | `marketing/koncepty/`, `marketing/kalendar.md` |
| snackpot-uctovnik | Claude Sonnet 5.5 | Triedi doklady, vedie knihu príjmov/výdavkov, mesačný prehľad pre daňového poradcu | `uctovnictvo/kniha.csv`, `uctovnictvo/prehlad-*.md` |
| snackpot-trh | Claude Sonnet 5.5 | Sleduje konkurenciu a trh, každé tvrdenie so zdrojom | `trh/poznatky.md`, `trh/konkurencia.md`, `trh/upozornenia.md` |

**Rozvrh riaditeľa** (viedenský čas): 07:15 plán dňa (podniky, trh) · 13:15 obsah a rast (marketing, zákazníci) · 19:15 kontrola, účtovníctvo, denný report.

## Bezpečnosť – prečo nič nezverejnia

- Agenti **nemajú žiadne prihlasovacie údaje** (sociálne siete, e-mail, banka, FinanzOnline). Aj keby chceli, nemajú ako niečo zverejniť alebo odoslať.
- Všetky výstupy sú **koncepty v spoločnej pamäti**. Schvaľuješ a zverejňuješ ich ty.
- Pravidlá v `riadenie/pravidla.md` si agenti čítajú pri každom behu. Ak ich zmeníš, správanie sa zmení od ďalšieho behu.
- Až budeš chcieť, aby niečo zverejňovali, pridáme to po jednom kroku a s tvojím schválením každej akcie.

## Náklady

- Každý beh má **strop 4 USD** (budget v `deployment-3x-denne.yaml`). Pri 3 behoch denne je to max. ~12 USD za deň, ~360 USD za mesiac. Reálne to bude menej.
- Riaditeľ smie spustiť **workflow** (veľa agentov paralelne) len pri viac ako 20 položkách naraz. Workflow míňa viac tokenov; strop na beh platí aj preň. Vypnutie: v `snackpot-riaditel/agent.md` nastav `workflows: {type: disabled}`.
- Lacnejšia varianta: rozvrh `"15 13 * * *"` (1× denne) alebo strop 2 USD.

## Spustenie (na tvojom počítači, ~10 minút)

1. Účet na [platform.claude.com](https://platform.claude.com) s nabitým kreditom.
2. Nainštaluj `ant` CLI (≥ 1.40) a prihlás sa: `ant auth login`.
3. `cd snackpot/agents && ./setup.sh` – pri každom kroku ukáže plán a pýta sa na potvrdenie. Deployment sa po vytvorení **hneď pozastaví**.
4. Skúšobný beh: `ant beta:deployments run --deployment-id <ID>` → sleduj ho cez `ant beta:sessions connect <session-id>` alebo v Console.
5. Keď je výsledok v poriadku: `ant beta:deployments unpause --deployment-id <ID>` → odvtedy beží 3× denne.

## Ako s nimi pracovať

- **Výsledky čítaš** v Console → Memory stores → `snackpot`, alebo `ant beta:memory-stores:memories list --memory-store-id <ID>`.
- **Doklady pre účtovníka** vložíš ako memory do `uctovnictvo/doklady/nove/` (prepis faktúry alebo jej údaje).
- **Zmena smeru** = uprav `riadenie/pravidla.md` (napr. „tento týždeň len Gmunden“).
- **Zmena agenta** = uprav jeho `agent.md` a spusti `ant apply` znova (vznikne nová verzia, staré behy nie sú ovplyvnené).
- Po spustení `setup.sh` vznikne `claude-lock.json` s ID zdrojov. Ulož ho, ale **nedávaj do verejného repozitára**.

Stav: súbory sú pripravené a overené po syntaktickej stránke. Naživo nasadené ani vyskúšané neboli, lebo v tomto prostredí nie je prístup k API.
