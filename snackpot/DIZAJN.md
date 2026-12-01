# Snackpot – dizajn aplikácie (december 2026)

Inšpirácia: princípy 10 najvirálnejších aplikácií súčasnosti. Preberáme **vzory správania**, nie vzhľad, logá ani značky.

| Aplikácia | Princíp | Ako je to v Snackpote |
|---|---|---|
| ChatGPT · Claude · Gemini | pokoj, veľké písmo, jedna hlavná akcia na obrazovku | veľké nadpisy („Kde dnes ješ?“), tmavý pokojný základ, jedno hlavné tlačidlo na obrazovku |
| TikTok · Instagram Reels · ReelShort | všetko v dosahu palca, hlavná akcia v strede dolnej lišty | dolná navigácia s veľkým tlačidlom **Skenuj** uprostred, ktoré jemne pulzuje |
| Instagram | „stories“ krúžky hore | pás **Teraz**: podniky s jackpotom a happy hour ako krúžky |
| CapCut | zložitú vec rozloží do pár krokov | skenovanie na celú obrazovku: **podnik → fotka → QR → odoslanie**, s pruhom postupu |
| Temu | progres a odmeny motivujú | ukazovatele postupu (séria, gastro bingo), odpočet do konca happy hour. Len **skutočné** časy, žiadne falošné „zostávajú 2 minúty!“ |
| Block Blast | uspokojivá odozva | konfety, vibrácia a suma „+3,20 €“, ktorá narastie pred očami; tlačidlá sa pri dotyku jemne zatlačia |
| Threads | prehľadný zoznam bez zbytočností | karty podnikov: emoji „obálka“, % pri prvej návšteve, jedno tlačidlo na skenovanie |

## Dizajnový systém
- **Farby:** takmer čierna `#0B0B0F`, karty `#15151C`, akcent zlato → korál (`#FFB627 → #FF6B4A`), zelená `#3FDC8F` **iba pre peniaze**.
- **Písmo:** Inter, nadpisy 32 px čierne (900).
- **Tvary:** zaoblenie 24–28 px, klikacie plochy min. 44 px, spodné panely (bottom sheet) pre detaily.
- **Pohyb:** krátke animácie (≤ 0,4 s); pri nastavení „obmedziť pohyb“ v telefóne sa vypnú.
- **Jazyky:** SK / DE / EN, predvolený podľa telefónu, zmena v Profile.

## Navigácia
`Objavuj` · `Odmeny` · **`Skenuj`** · `Podnik` · `Profil`

## Nové v aplikácii
- **Skutočné skenovanie QR kódu kamerou** (natívne v Chrome/Android, inak knižnica jsQR); ručné zadanie ostáva ako záloha.
- Pri skenovaní appka podľa polohy **sama ponúkne najbližší podnik**.
- QR stojan na stole otvorí skenovanie rovno v danom podniku.
- Po overení: oslava s konfetami a tlačidlo **Pochváliť sa**, ktoré zdieľa kartu „Môj mesiac“.
