// Texty karty Odmeny (peňaženka, pozvánky, tipy) v 5 jazykoch.
export const L = {
  sk: {
    invite: 'Pozvi kamaráta', inviteDesc: (b: number) => `Keď kamarát prvýkrát overí návštevu, obaja dostanete ${b} €.`,
    yourCode: 'Tvoj kód', share: 'Zdieľať pozvánku', haveCode: 'Máš kód od kamaráta?', apply: 'Použiť', applied: 'Kód kamaráta je uložený. Bonus príde po tvojej prvej overenej návšteve.',
    streak: 'Séria', streakDesc: (n: number, b: number) => `Aspoň 1 návšteva každý týždeň. Každé ${n} týždne +${b} €.`, weeks: (n: number) => (n === 1 ? 'týždeň' : n >= 2 && n <= 4 ? 'týždne' : 'týždňov'),
    streakSafe: 'Tento týždeň máš splnené ✓', streakRisk: (n: number) => `Navštív podnik do nedele, inak sa séria ${n} ${n === 1 ? 'týždňa' : 'týždňov'} preruší.`, streakStart: 'Prvou návštevou tento týždeň začneš sériu.',
    freezeOk: 'Ochrana série pripravená 🛡️', freezeUsed: 'Ochrana série sa obnoví o pár týždňov', freezeInfo: 'Jeden vynechaný týždeň za mesiac ti séria odpustí.', streakCovered: 'Minulý týždeň ťa kryla ochrana série. Navštív podnik do nedele.', milestone: (n: number) => `${n} týždňov v sérii!`, freezeSaved: 'Ochrana série ti zachránila sériu 🛡️',
    discover: 'Gastro bingo', discoverDesc: 'Objavuj nové podniky:', venues: 'podnikov',
    month: 'Môj mesiac', monthShare: 'Zdieľať kartu', monthDesc: 'Pochváľ sa, koľko ti jedlo vrátilo.',
    tip: 'Nenašiel si svoj podnik?', tipDesc: 'Navrhni ho. Keď sa stane partnerom, získaš 10 € kredit.', tipBtn: 'Odoslať tip', tipPh: 'Názov podniku a mesto…', tipOk: 'Ďakujeme, tip sme prijali!',
    inviteText: (c: string) => `Jem vonku a dostávam peniaze späť cez Snackpot. Zadaj môj kód ${c} a po prvej návšteve dostaneme obaja bonus!`
  },
  de: {
    invite: 'Freund:in einladen', inviteDesc: (b: number) => `Wenn dein:e Freund:in den ersten Besuch bestätigt, bekommt ihr beide ${b} €.`,
    yourCode: 'Dein Code', share: 'Einladung teilen', haveCode: 'Code von Freund:in?', apply: 'Einlösen', applied: 'Code gespeichert. Der Bonus kommt nach deinem ersten bestätigten Besuch.',
    streak: 'Serie', streakDesc: (n: number, b: number) => `Mindestens 1 Besuch pro Woche. Alle ${n} Wochen +${b} €.`, weeks: (n: number) => (n === 1 ? 'Woche' : 'Wochen'),
    streakSafe: 'Diese Woche erledigt ✓', streakRisk: (n: number) => `Besuche bis Sonntag ein Lokal, sonst endet deine Serie von ${n} ${n === 1 ? 'Woche' : 'Wochen'}.`, streakStart: 'Mit deinem ersten Besuch diese Woche startest du eine Serie.',
    freezeOk: 'Serienschutz bereit 🛡️', freezeUsed: 'Serienschutz ist in ein paar Wochen wieder bereit', freezeInfo: 'Eine verpasste Woche pro Monat verzeiht dir die Serie.', streakCovered: 'Letzte Woche hat dich der Serienschutz gedeckt. Besuche bis Sonntag ein Lokal.', milestone: (n: number) => `${n} Wochen in Serie!`, freezeSaved: 'Der Serienschutz hat deine Serie gerettet 🛡️',
    discover: 'Gastro-Bingo', discoverDesc: 'Entdecke neue Lokale:', venues: 'Lokale',
    month: 'Mein Monat', monthShare: 'Karte teilen', monthDesc: 'Zeig, wie viel dir dein Essen zurückgebracht hat.',
    tip: 'Dein Lokal fehlt?', tipDesc: 'Schlag es vor. Wird es Partner, bekommst du 10 € Guthaben.', tipBtn: 'Tipp senden', tipPh: 'Name des Lokals und Ort…', tipOk: 'Danke, Tipp erhalten!',
    inviteText: (c: string) => `Ich esse auswärts und bekomme mit Snackpot Geld zurück. Gib meinen Code ${c} ein – nach dem ersten Besuch gibt's für uns beide einen Bonus!`
  },
  en: {
    invite: 'Invite a friend', inviteDesc: (b: number) => `When your friend verifies their first visit, you both get €${b}.`,
    yourCode: 'Your code', share: 'Share invite', haveCode: 'Got a friend’s code?', apply: 'Apply', applied: 'Code saved. The bonus arrives after your first verified visit.',
    streak: 'Streak', streakDesc: (n: number, b: number) => `At least 1 visit every week. Every ${n} weeks +€${b}.`, weeks: (n: number) => (n === 1 ? 'week' : 'weeks'),
    streakSafe: 'Done for this week ✓', streakRisk: (n: number) => `Visit a venue by Sunday or your ${n}-week streak ends.`, streakStart: 'Your first visit this week starts a streak.',
    freezeOk: 'Streak shield ready 🛡️', freezeUsed: 'Streak shield is back in a few weeks', freezeInfo: 'One missed week per month won\'t break your streak.', streakCovered: 'Your streak shield covered last week. Visit a venue by Sunday.', milestone: (n: number) => `${n}-week streak!`, freezeSaved: 'Your streak shield saved your streak 🛡️',
    discover: 'Food bingo', discoverDesc: 'Discover new places:', venues: 'places',
    month: 'My month', monthShare: 'Share card', monthDesc: 'Show off how much your food paid you back.',
    tip: 'Missing your favourite place?', tipDesc: 'Suggest it. Once it becomes a partner you get €10 credit.', tipBtn: 'Send tip', tipPh: 'Venue name and city…', tipOk: 'Thanks, tip received!',
    inviteText: (c: string) => `I eat out and get money back with Snackpot. Enter my code ${c} – after the first visit we both get a bonus!`
  },
  cs: {
    invite: 'Pozvi kamaráda', inviteDesc: (b: number) => `Až kamarád poprvé ověří návštěvu, oba dostanete ${b} €.`,
    yourCode: 'Tvůj kód', share: 'Sdílet pozvánku', haveCode: 'Máš kód od kamaráda?', apply: 'Použít', applied: 'Kód kamaráda je uložen. Bonus přijde po tvé první ověřené návštěvě.',
    streak: 'Série', streakDesc: (n: number, b: number) => `Aspoň 1 návštěva každý týden. Každé ${n} týdny +${b} €.`, weeks: (n: number) => (n === 1 ? 'týden' : n >= 2 && n <= 4 ? 'týdny' : 'týdnů'),
    streakSafe: 'Tento týden máš splněno ✓', streakRisk: (n: number) => `Navštiv podnik do neděle, jinak se série ${n} ${n === 1 ? 'týdne' : 'týdnů'} přeruší.`, streakStart: 'První návštěvou tento týden začneš sérii.',
    freezeOk: 'Ochrana série připravena 🛡️', freezeUsed: 'Ochrana série se obnoví za pár týdnů', freezeInfo: 'Jeden vynechaný týden za měsíc ti série odpustí.', streakCovered: 'Minulý týden tě kryla ochrana série. Navštiv podnik do neděle.', milestone: (n: number) => `${n} týdnů v sérii!`, freezeSaved: 'Ochrana série ti zachránila sérii 🛡️',
    discover: 'Gastro bingo', discoverDesc: 'Objevuj nové podniky:', venues: 'podniků',
    month: 'Můj měsíc', monthShare: 'Sdílet kartu', monthDesc: 'Pochlub se, kolik ti jídlo vrátilo.',
    tip: 'Nenašel jsi svůj podnik?', tipDesc: 'Navrhni ho. Až se stane partnerem, získáš kredit 10 €.', tipBtn: 'Odeslat tip', tipPh: 'Název podniku a město…', tipOk: 'Děkujeme, tip jsme přijali!',
    inviteText: (c: string) => `Jím venku a dostávám peníze zpět přes Snackpot. Zadej můj kód ${c} a po první návštěvě dostaneme oba bonus!`
  },
  hu: {
    invite: 'Hívd meg a barátodat', inviteDesc: (b: number) => `Amikor a barátod először igazol egy látogatást, mindketten kaptok ${b} €-t.`,
    yourCode: 'A kódod', share: 'Meghívó megosztása', haveCode: 'Van kódod egy baráttól?', apply: 'Beváltás', applied: 'A kódot elmentettük. A bónusz az első igazolt látogatásod után érkezik.',
    streak: 'Sorozat', streakDesc: (n: number, b: number) => `Hetente legalább 1 látogatás. Minden ${n}. héten +${b} €.`, weeks: () => 'hét',
    streakSafe: 'Ezen a héten megvan ✓', streakRisk: (n: number) => `Látogass el egy helyre vasárnapig, különben megszakad a(z) ${n} hetes sorozatod.`, streakStart: 'Az e heti első látogatásoddal sorozatot indítasz.',
    freezeOk: 'Sorozatvédelem kész 🛡️', freezeUsed: 'A sorozatvédelem néhány hét múlva újra elérhető', freezeInfo: 'Havonta egy kihagyott hetet megbocsát a sorozat.', streakCovered: 'A múlt hetet a sorozatvédelem fedezte. Látogass el egy helyre vasárnapig.', milestone: (n: number) => `${n} hetes sorozat!`, freezeSaved: 'A sorozatvédelem megmentette a sorozatodat 🛡️',
    discover: 'Gasztro bingó', discoverDesc: 'Fedezz fel új helyeket:', venues: 'hely',
    month: 'Az én hónapom', monthShare: 'Kártya megosztása', monthDesc: 'Mutasd meg, mennyit hozott vissza az evés.',
    tip: 'Nem találod a helyedet?', tipDesc: 'Ajánld! Ha partner lesz, 10 € jóváírást kapsz.', tipBtn: 'Tipp küldése', tipPh: 'A hely neve és városa…', tipOk: 'Köszönjük, megkaptuk a tippet!',
    inviteText: (c: string) => `Étteremben eszem és pénzt kapok vissza a Snackpottal. Add meg a kódomat: ${c} – az első látogatás után mindketten bónuszt kapunk!`
  }
};
