// Texty hry (truhlica, úlohy, ligy, rebríček) v 5 jazykoch. Hra dáva len XP – nikdy peniaze.
import type { Language } from './data';

const sk = {
  title: 'Tento týždeň',
  league: { bronze: 'Bronzová liga', silver: 'Strieborná liga', gold: 'Zlatá liga', diamond: 'Diamantová liga' },
  toNext: (n: number) => `Ešte ${n} XP do ďalšej ligy`,
  topLeague: 'Najvyššia liga!',
  chest: 'Otvoriť dennú truhlicu',
  chestGot: (xp: number, s: number) => `+${xp} XP · séria ${s} ${s === 1 ? 'deň' : s < 5 ? 'dni' : 'dní'}`,
  chestTomorrow: (s: number) => `Ďalšia truhlica zajtra · séria ${s} ${s === 1 ? 'deň' : s < 5 ? 'dni' : 'dní'}`,
  quests: 'Týždenné úlohy',
  quest: { order: 'Objednaj cez QR kód pri stole', venues: 'Navštív 2 rôzne podniky (bloček)', chest: 'Otvor truhlicu 3 dni' },
  claim: 'Vyzdvihnúť',
  claimed: 'Hotovo',
  board: 'Rebríček týždňa',
  boardEmpty: 'Tento týždeň ešte nikto nezískal XP. Buď prvý!',
  you: 'ty',
  showMe: 'Zobrazovať ma v rebríčku (len prezývka)',
  xpInfo: 'XP sú body za aktivitu – určujú ligu a poradie. Nie sú to peniaze.',
  social: (xp: number) => `Stôl spolu! Objednali ste viacerí – každý +${xp} XP.`,
  titles: ['Kapitán', 'Šéf', 'Majster', 'Profesor', 'Barón', 'Doktor', 'Generál', 'Kráľ', 'Pirát', 'Ninja', 'Agent', 'Lord', 'Hrdina', 'Strážca', 'Kuchár', 'Tulák'],
  foods: ['Knedlík', 'Štrúdľa', 'Halušky', 'Pretzel', 'Gulášik', 'Lievanček', 'Šnicel', 'Rezeň', 'Langoš', 'Bryndza', 'Palacinka', 'Kapučíno', 'Toast', 'Burger', 'Hranolky', 'Koláčik']
};

type GameStrings = typeof sk;

const plural = (s: number, one: string, few: string, many: string) => (s === 1 ? one : s < 5 ? few : many);

const de: GameStrings = {
  title: 'Diese Woche',
  league: { bronze: 'Bronze-Liga', silver: 'Silber-Liga', gold: 'Gold-Liga', diamond: 'Diamant-Liga' },
  toNext: (n) => `Noch ${n} XP bis zur nächsten Liga`,
  topLeague: 'Höchste Liga!',
  chest: 'Tägliche Truhe öffnen',
  chestGot: (xp, s) => `+${xp} XP · ${s} ${s === 1 ? 'Tag' : 'Tage'} in Folge`,
  chestTomorrow: (s) => `Nächste Truhe morgen · ${s} ${s === 1 ? 'Tag' : 'Tage'} in Folge`,
  quests: 'Wochenaufgaben',
  quest: { order: 'Per QR-Code am Tisch bestellen', venues: '2 verschiedene Lokale besuchen (Beleg)', chest: 'Truhe an 3 Tagen öffnen' },
  claim: 'Abholen',
  claimed: 'Erledigt',
  board: 'Wochenrangliste',
  boardEmpty: 'Diese Woche hat noch niemand XP gesammelt. Sei die/der Erste!',
  you: 'du',
  showMe: 'Mich in der Rangliste zeigen (nur Spitzname)',
  xpInfo: 'XP sind Aktivitätspunkte – sie bestimmen Liga und Rang. Kein Geld.',
  social: (xp) => `Gemeinsamer Tisch! Mehrere haben bestellt – jede:r +${xp} XP.`,
  titles: ['Kapitän', 'Chef', 'Meister', 'Professor', 'Baron', 'Doktor', 'General', 'König', 'Pirat', 'Ninja', 'Agent', 'Lord', 'Held', 'Wächter', 'Koch', 'Wanderer'],
  foods: ['Knödel', 'Strudel', 'Nockerl', 'Brezel', 'Gulasch', 'Palatschinke', 'Schnitzel', 'Krapfen', 'Langosch', 'Topfen', 'Kaiserschmarrn', 'Melange', 'Toast', 'Burger', 'Pommes', 'Kipferl']
};

const en: GameStrings = {
  title: 'This week',
  league: { bronze: 'Bronze league', silver: 'Silver league', gold: 'Gold league', diamond: 'Diamond league' },
  toNext: (n) => `${n} XP to the next league`,
  topLeague: 'Top league!',
  chest: 'Open daily chest',
  chestGot: (xp, s) => `+${xp} XP · ${s}-day streak`,
  chestTomorrow: (s) => `Next chest tomorrow · ${s}-day streak`,
  quests: 'Weekly quests',
  quest: { order: 'Order via the QR code at a table', venues: 'Visit 2 different venues (receipt)', chest: 'Open the chest on 3 days' },
  claim: 'Claim',
  claimed: 'Done',
  board: 'Weekly leaderboard',
  boardEmpty: 'Nobody has earned XP this week yet. Be the first!',
  you: 'you',
  showMe: 'Show me on the leaderboard (nickname only)',
  xpInfo: 'XP are activity points – they set your league and rank. They are not money.',
  social: (xp) => `Table together! Several of you ordered – +${xp} XP each.`,
  titles: ['Captain', 'Chef', 'Master', 'Professor', 'Baron', 'Doctor', 'General', 'King', 'Pirate', 'Ninja', 'Agent', 'Lord', 'Hero', 'Guardian', 'Cook', 'Rover'],
  foods: ['Dumpling', 'Strudel', 'Noodle', 'Pretzel', 'Goulash', 'Pancake', 'Schnitzel', 'Donut', 'Langos', 'Cheddar', 'Crepe', 'Cappuccino', 'Toast', 'Burger', 'Fries', 'Croissant']
};

const cs: GameStrings = {
  title: 'Tento týden',
  league: { bronze: 'Bronzová liga', silver: 'Stříbrná liga', gold: 'Zlatá liga', diamond: 'Diamantová liga' },
  toNext: (n) => `Ještě ${n} XP do další ligy`,
  topLeague: 'Nejvyšší liga!',
  chest: 'Otevřít denní truhlu',
  chestGot: (xp, s) => `+${xp} XP · série ${s} ${plural(s, 'den', 'dny', 'dní')}`,
  chestTomorrow: (s) => `Další truhla zítra · série ${s} ${plural(s, 'den', 'dny', 'dní')}`,
  quests: 'Týdenní úkoly',
  quest: { order: 'Objednej přes QR kód u stolu', venues: 'Navštiv 2 různé podniky (účtenka)', chest: 'Otevři truhlu 3 dny' },
  claim: 'Vyzvednout',
  claimed: 'Hotovo',
  board: 'Žebříček týdne',
  boardEmpty: 'Tento týden ještě nikdo nezískal XP. Buď první!',
  you: 'ty',
  showMe: 'Zobrazovat mě v žebříčku (jen přezdívka)',
  xpInfo: 'XP jsou body za aktivitu – určují ligu a pořadí. Nejsou to peníze.',
  social: (xp) => `Stůl spolu! Objednali jste víc – každý +${xp} XP.`,
  titles: ['Kapitán', 'Šéf', 'Mistr', 'Profesor', 'Baron', 'Doktor', 'Generál', 'Král', 'Pirát', 'Ninja', 'Agent', 'Lord', 'Hrdina', 'Strážce', 'Kuchař', 'Tulák'],
  foods: ['Knedlík', 'Štrúdl', 'Halušky', 'Preclík', 'Guláš', 'Lívanec', 'Řízek', 'Kobliha', 'Langoš', 'Tvarůžek', 'Palačinka', 'Kapučíno', 'Toast', 'Burger', 'Hranolky', 'Koláček']
};

const hu: GameStrings = {
  title: 'Ezen a héten',
  league: { bronze: 'Bronz liga', silver: 'Ezüst liga', gold: 'Arany liga', diamond: 'Gyémánt liga' },
  toNext: (n) => `Még ${n} XP a következő ligáig`,
  topLeague: 'Legfelső liga!',
  chest: 'Napi láda kinyitása',
  chestGot: (xp, s) => `+${xp} XP · ${s} napos sorozat`,
  chestTomorrow: (s) => `Következő láda holnap · ${s} napos sorozat`,
  quests: 'Heti feladatok',
  quest: { order: 'Rendelj QR-kóddal az asztalnál', venues: 'Látogass meg 2 különböző helyet (blokk)', chest: 'Nyisd ki a ládát 3 napon' },
  claim: 'Átvétel',
  claimed: 'Kész',
  board: 'Heti ranglista',
  boardEmpty: 'Ezen a héten még senki nem szerzett XP-t. Légy az első!',
  you: 'te',
  showMe: 'Mutass a ranglistán (csak becenév)',
  xpInfo: 'Az XP aktivitási pont – ez határozza meg a ligát és a helyezést. Nem pénz.',
  social: (xp) => `Közös asztal! Többen rendeltetek – mindenki +${xp} XP.`,
  titles: ['Kapitány', 'Séf', 'Mester', 'Professzor', 'Báró', 'Doktor', 'Tábornok', 'Király', 'Kalóz', 'Nindzsa', 'Ügynök', 'Lord', 'Hős', 'Őrző', 'Szakács', 'Vándor'],
  foods: ['Gombóc', 'Rétes', 'Galuska', 'Perec', 'Gulyás', 'Palacsinta', 'Pörkölt', 'Fánk', 'Lángos', 'Túró', 'Császármorzsa', 'Kapucsínó', 'Pirítós', 'Burger', 'Sültkrumpli', 'Kifli']
};

export const GS: Record<Language, GameStrings> = { sk, de, en, cs, hu };
export const nickName = (l: Language, [a, b, n]: [number, number, number]) => `${GS[l].titles[a]} ${GS[l].foods[b]} ${n}`;
