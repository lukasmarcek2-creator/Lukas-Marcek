// Texty objednávania zo stola (hosť + obsluha) v 5 jazykoch.
import type { Language } from './data';

const guest = {
  sk: {
    payPlain: 'Platíte ako vždy pri stole.',
    beta: 'Beta', betaInfo: 'Testovacia verzia Snackpotu', prices: 'Ceny vrátane DPH. Žiadne poplatky navyše.', allergens: 'Alergény', allergensInfo: 'Informácie o alergénoch vám rád poskytne aj personál.', imprint: 'Impressum', privacy: 'Ochrana údajov',
    menu: 'Menu', table: (t: string) => `Stôl ${t}`, browseOnly: 'Objednať môžete po naskenovaní QR kódu na stole.',
    add: 'Pridať', cart: 'Košík', items: (n: number) => `${n} ${n === 1 ? 'položka' : n >= 2 && n <= 4 ? 'položky' : 'položiek'}`,
    order: 'Objednať', note: 'Poznámka pre kuchyňu (nepovinné)', notePh: 'napr. bez cibule, alergia na orechy',
    total: 'Spolu', payInfo: 'Platíte ako vždy pri stole. Potom naskenujte bloček a získate cashback.',
    sending: 'Odosielam…', sent: 'Objednávka odoslaná', orderNo: (n: number) => `Objednávka č. ${n}`,
    status: { new: 'Odoslaná – čaká na obsluhu', accepted: 'Prijatá', preparing: 'Pripravuje sa', served: 'Podané – dobrú chuť!', cancelled: 'Zrušená' },
    cancel: 'Zrušiť objednávku', orderMore: 'Objednať ešte niečo', close: 'Zavrieť', scanAfter: 'Zaplatené? Naskenuj bloček',
    empty: 'Podnik zatiaľ nemá menu.', unavailable: 'Momentálne nedostupné', invalidTable: 'QR kód stola je neplatný. Naskenujte kód priamo na stole.',
    callBtn: 'Obsluha', callTitle: 'Privolať obsluhu', callHelp: 'Zavolať obsluhu', callHelpSub: 'Otázka, prianie alebo pomoc s objednávkou', callBill: 'Chcem platiť', callBillSub: 'Obsluha príde k stolu s účtom', callWaiting: { help: 'Obsluha je privolaná', bill: 'Účet je vyžiadaný' }, callDone: 'Obsluha požiadavku prevzala', callInfo: (t: string) => `Personál dostane upozornenie pre stôl ${t}.`,
    prepInfo: (n: number) => `Podnik uvádza bežný čas prípravy ~${n} min.`,
  },
  de: {
    payPlain: 'Bezahlt wird wie immer am Tisch.',
    beta: 'Beta', betaInfo: 'Testversion von Snackpot', prices: 'Preise inkl. MwSt. Keine zusätzlichen Gebühren.', allergens: 'Allergene', allergensInfo: 'Unser Personal informiert Sie gerne über Allergene.', imprint: 'Impressum', privacy: 'Datenschutz',
    menu: 'Speisekarte', table: (t: string) => `Tisch ${t}`, browseOnly: 'Bestellen können Sie nach dem Scannen des QR-Codes am Tisch.',
    add: 'Hinzufügen', cart: 'Warenkorb', items: (n: number) => `${n} ${n === 1 ? 'Artikel' : 'Artikel'}`,
    order: 'Bestellen', note: 'Anmerkung für die Küche (optional)', notePh: 'z. B. ohne Zwiebel, Nussallergie',
    total: 'Summe', payInfo: 'Bezahlt wird wie immer am Tisch. Danach Beleg scannen und Cashback holen.',
    sending: 'Wird gesendet…', sent: 'Bestellung gesendet', orderNo: (n: number) => `Bestellung Nr. ${n}`,
    status: { new: 'Gesendet – wartet auf das Service', accepted: 'Angenommen', preparing: 'Wird zubereitet', served: 'Serviert – Mahlzeit!', cancelled: 'Storniert' },
    cancel: 'Bestellung stornieren', orderMore: 'Noch etwas bestellen', close: 'Schließen', scanAfter: 'Bezahlt? Beleg scannen',
    empty: 'Das Lokal hat noch keine Speisekarte.', unavailable: 'Derzeit nicht verfügbar', invalidTable: 'Ungültiger Tisch-QR-Code. Bitte den Code direkt am Tisch scannen.',
    callBtn: 'Service', callTitle: 'Service rufen', callHelp: 'Service rufen', callHelpSub: 'Frage, Wunsch oder Hilfe beim Bestellen', callBill: 'Zahlen, bitte', callBillSub: 'Das Service kommt mit der Rechnung an den Tisch', callWaiting: { help: 'Das Service ist gerufen', bill: 'Rechnung ist angefragt' }, callDone: 'Das Service hat die Anfrage übernommen', callInfo: (t: string) => `Das Personal bekommt einen Hinweis für Tisch ${t}.`,
    prepInfo: (n: number) => `Laut Lokal dauert die Zubereitung üblicherweise ~${n} Min.`,
  },
  en: {
    payPlain: 'Pay at the table as usual.',
    beta: 'Beta', betaInfo: 'Test version of Snackpot', prices: 'Prices include VAT. No extra fees.', allergens: 'Allergens', allergensInfo: 'Our staff will gladly tell you more about allergens.', imprint: 'Legal notice', privacy: 'Privacy',
    menu: 'Menu', table: (t: string) => `Table ${t}`, browseOnly: 'You can order after scanning the QR code on your table.',
    add: 'Add', cart: 'Cart', items: (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`,
    order: 'Order', note: 'Note for the kitchen (optional)', notePh: 'e.g. no onion, nut allergy',
    total: 'Total', payInfo: 'Pay at the table as usual. Then scan your receipt to get cashback.',
    sending: 'Sending…', sent: 'Order sent', orderNo: (n: number) => `Order #${n}`,
    status: { new: 'Sent – waiting for staff', accepted: 'Accepted', preparing: 'Being prepared', served: 'Served – enjoy!', cancelled: 'Cancelled' },
    cancel: 'Cancel order', orderMore: 'Order something else', close: 'Close', scanAfter: 'Paid? Scan your receipt',
    empty: 'This venue has no menu yet.', unavailable: 'Currently unavailable', invalidTable: 'Invalid table QR code. Please scan the code on your table.',
    callBtn: 'Staff', callTitle: 'Call the staff', callHelp: 'Call a waiter', callHelpSub: 'A question, a request or help with ordering', callBill: 'Request the bill', callBillSub: 'Staff will bring the bill to your table', callWaiting: { help: 'A waiter has been called', bill: 'Bill requested' }, callDone: 'Staff have picked up your request', callInfo: (t: string) => `Staff get a notification for table ${t}.`,
    prepInfo: (n: number) => `The venue states a usual preparation time of ~${n} min.`,
  },
  cs: {
    payPlain: 'Platíte jako vždy u stolu.',
    beta: 'Beta', betaInfo: 'Testovací verze Snackpotu', prices: 'Ceny včetně DPH. Žádné poplatky navíc.', allergens: 'Alergeny', allergensInfo: 'Informace o alergenech vám rád poskytne i personál.', imprint: 'Impressum', privacy: 'Ochrana údajů',
    menu: 'Menu', table: (t: string) => `Stůl ${t}`, browseOnly: 'Objednat můžete po naskenování QR kódu na stole.',
    add: 'Přidat', cart: 'Košík', items: (n: number) => `${n} ${n === 1 ? 'položka' : n >= 2 && n <= 4 ? 'položky' : 'položek'}`,
    order: 'Objednat', note: 'Poznámka pro kuchyni (nepovinné)', notePh: 'např. bez cibule, alergie na ořechy',
    total: 'Celkem', payInfo: 'Platíte jako vždy u stolu. Pak naskenujte účtenku a získáte cashback.',
    sending: 'Odesílám…', sent: 'Objednávka odeslána', orderNo: (n: number) => `Objednávka č. ${n}`,
    status: { new: 'Odeslána – čeká na obsluhu', accepted: 'Přijata', preparing: 'Připravuje se', served: 'Podáno – dobrou chuť!', cancelled: 'Zrušena' },
    cancel: 'Zrušit objednávku', orderMore: 'Objednat ještě něco', close: 'Zavřít', scanAfter: 'Zaplaceno? Naskenuj účtenku',
    empty: 'Podnik zatím nemá menu.', unavailable: 'Momentálně nedostupné', invalidTable: 'Neplatný QR kód stolu. Naskenujte kód přímo na stole.',
    callBtn: 'Obsluha', callTitle: 'Přivolat obsluhu', callHelp: 'Zavolat obsluhu', callHelpSub: 'Dotaz, přání nebo pomoc s objednávkou', callBill: 'Chci platit', callBillSub: 'Obsluha přijde ke stolu s účtem', callWaiting: { help: 'Obsluha je přivolána', bill: 'Účet je vyžádán' }, callDone: 'Obsluha požadavek převzala', callInfo: (t: string) => `Personál dostane upozornění pro stůl ${t}.`,
    prepInfo: (n: number) => `Podnik uvádí běžnou dobu přípravy ~${n} min.`,
  },
  hu: {
    payPlain: 'Fizetés a szokásos módon az asztalnál.',
    beta: 'Béta', betaInfo: 'A Snackpot tesztverziója', prices: 'Az árak tartalmazzák az áfát. Nincs további díj.', allergens: 'Allergének', allergensInfo: 'Az allergénekről a személyzet is szívesen tájékoztat.', imprint: 'Impresszum', privacy: 'Adatvédelem',
    menu: 'Étlap', table: (t: string) => `${t}. asztal`, browseOnly: 'Rendelni az asztalon lévő QR-kód beolvasása után lehet.',
    add: 'Hozzáadás', cart: 'Kosár', items: (n: number) => `${n} tétel`,
    order: 'Rendelés', note: 'Megjegyzés a konyhának (nem kötelező)', notePh: 'pl. hagyma nélkül, diófélékre allergiás',
    total: 'Összesen', payInfo: 'Fizetés a szokásos módon az asztalnál. Utána szkenneld a blokkot a cashbackért.',
    sending: 'Küldés…', sent: 'Rendelés elküldve', orderNo: (n: number) => `${n}. számú rendelés`,
    status: { new: 'Elküldve – a felszolgálóra vár', accepted: 'Elfogadva', preparing: 'Készül', served: 'Felszolgálva – jó étvágyat!', cancelled: 'Törölve' },
    cancel: 'Rendelés törlése', orderMore: 'Még valamit rendelek', close: 'Bezárás', scanAfter: 'Fizettél? Szkenneld a blokkot',
    empty: 'A helynek még nincs étlapja.', unavailable: 'Jelenleg nem elérhető', invalidTable: 'Érvénytelen asztali QR-kód. Szkenneld a kódot az asztalon.',
    callBtn: 'Felszolgáló', callTitle: 'Felszolgáló hívása', callHelp: 'Felszolgáló hívása', callHelpSub: 'Kérdés, kérés vagy segítség a rendeléshez', callBill: 'Fizetni szeretnék', callBillSub: 'A felszolgáló kihozza a számlát az asztalhoz', callWaiting: { help: 'A felszolgálót hívtuk', bill: 'Számla kérve' }, callDone: 'A felszolgáló átvette a kérést', callInfo: (t: string) => `A személyzet értesítést kap a(z) ${t}. asztalhoz.`,
    prepInfo: (n: number) => `A hely szerint az elkészítés általában ~${n} perc.`,
  }
};

const venue = {
  sk: {
    allergensLabel: 'Alergény (ťuknite na všetky, ktoré jedlo obsahuje)',
    loginFirst: 'Prihláste sa prístupovým kódom podniku.', loginBtn: 'Prihlásiť', codePh: 'Prístupový kód podniku',
    orders: 'Objednávky', menuTab: 'Menu a stoly', noOrders: 'Zatiaľ žiadne objednávky. Nové sa objavia samé.', newOrder: 'Nová objednávka!',
    callHelp: 'Volá obsluhu', callBill: 'Chce platiť', callDoneBtn: 'Vybavené', callsTitle: 'Stoly volajú',
    prepTitle: 'Čas prípravy pre hostí', prepHint: 'Bežný čas od objednávky po podanie v minútach. Hosť ho uvidí pri objednávke. Nechajte prázdne, ak ho nechcete ukazovať.', prepSave: 'Uložiť čas', prepSaved: 'Čas prípravy uložený.',
    accept: 'Prijať', prepare: 'Pripravuje sa', serve: 'Podané', cancel: 'Zrušiť', done: 'Vybavené dnes',
    ago: (m: number) => (m < 1 ? 'práve teraz' : `pred ${m} min`), sound: 'Zvuk pri novej objednávke',
    menuTitle: 'Menu', addItem: 'Pridať položku', name: 'Názov', category: 'Kategória', price: 'Cena €', desc: 'Popis', emoji: 'Ikona',
    save: 'Uložiť', delete: 'Zmazať', keep: 'Nechať', confirmDelete: (n: string) => `Naozaj zmazať „${n}“?`, available: 'Dostupné', soldOut: 'Vypredané',
    tables: 'Stoly a QR kódy', tablesHint: 'Názvy stolov oddeľte čiarkou alebo zadajte počet (napr. 12). Existujúce QR kódy ostanú platné.',
    tablesPh: '1-12, Terasa 1, Terasa 2', saveTables: 'Uložiť stoly', printAll: 'Tlačiť QR pre všetky stoly', print: 'Tlačiť',
    standHeadline: 'Objednajte si priamo z mobilu', standSub: 'Naskenujte, vyberte z menu a my to prinesieme. Z bločku potom získate cashback.', standSubPlain: 'Naskenujte, vyberte z menu a my to prinesieme.', edit: 'Upraviť'
  },
  de: {
    allergensLabel: 'Allergene (alle antippen, die enthalten sind)',
    loginFirst: 'Bitte mit dem Zugangscode des Lokals anmelden.', loginBtn: 'Anmelden', codePh: 'Zugangscode des Lokals',
    orders: 'Bestellungen', menuTab: 'Karte & Tische', noOrders: 'Noch keine Bestellungen. Neue erscheinen automatisch.', newOrder: 'Neue Bestellung!',
    callHelp: 'Ruft das Service', callBill: 'Möchte zahlen', callDoneBtn: 'Erledigt', callsTitle: 'Tische rufen',
    prepTitle: 'Zubereitungszeit für Gäste', prepHint: 'Übliche Zeit von der Bestellung bis zum Servieren in Minuten. Gäste sehen sie bei der Bestellung. Leer lassen, um sie nicht anzuzeigen.', prepSave: 'Zeit speichern', prepSaved: 'Zubereitungszeit gespeichert.',
    accept: 'Annehmen', prepare: 'In Zubereitung', serve: 'Serviert', cancel: 'Stornieren', done: 'Heute erledigt',
    ago: (m: number) => (m < 1 ? 'gerade eben' : `vor ${m} Min.`), sound: 'Ton bei neuer Bestellung',
    menuTitle: 'Speisekarte', addItem: 'Artikel hinzufügen', name: 'Name', category: 'Kategorie', price: 'Preis €', desc: 'Beschreibung', emoji: 'Symbol',
    save: 'Speichern', delete: 'Löschen', keep: 'Behalten', confirmDelete: (n: string) => `„${n}“ wirklich löschen?`, available: 'Verfügbar', soldOut: 'Ausverkauft',
    tables: 'Tische & QR-Codes', tablesHint: 'Tischnamen mit Komma trennen oder Anzahl eingeben (z. B. 12). Bestehende QR-Codes bleiben gültig.',
    tablesPh: '1-12, Terrasse 1, Terrasse 2', saveTables: 'Tische speichern', printAll: 'QR für alle Tische drucken', print: 'Drucken',
    standHeadline: 'Direkt vom Handy bestellen', standSub: 'Scannen, aus der Karte wählen – wir bringen es. Mit dem Beleg gibt es danach Cashback.', standSubPlain: 'Scannen, aus der Karte wählen – wir bringen es.', edit: 'Bearbeiten'
  },
  en: {
    allergensLabel: 'Allergens (tap all that apply)',
    loginFirst: 'Sign in with the venue access code.', loginBtn: 'Sign in', codePh: 'Venue access code',
    orders: 'Orders', menuTab: 'Menu & tables', noOrders: 'No orders yet. New ones appear automatically.', newOrder: 'New order!',
    callHelp: 'Calling a waiter', callBill: 'Wants to pay', callDoneBtn: 'Done', callsTitle: 'Tables calling',
    prepTitle: 'Preparation time for guests', prepHint: 'Usual time from order to serving, in minutes. Guests see it when they order. Leave empty to hide it.', prepSave: 'Save time', prepSaved: 'Preparation time saved.',
    accept: 'Accept', prepare: 'Preparing', serve: 'Served', cancel: 'Cancel', done: 'Done today',
    ago: (m: number) => (m < 1 ? 'just now' : `${m} min ago`), sound: 'Sound for new orders',
    menuTitle: 'Menu', addItem: 'Add item', name: 'Name', category: 'Category', price: 'Price €', desc: 'Description', emoji: 'Icon',
    save: 'Save', delete: 'Delete', keep: 'Keep', confirmDelete: (n: string) => `Really delete “${n}”?`, available: 'Available', soldOut: 'Sold out',
    tables: 'Tables & QR codes', tablesHint: 'Separate table names with commas or enter a number (e.g. 12). Existing QR codes stay valid.',
    tablesPh: '1-12, Terrace 1, Terrace 2', saveTables: 'Save tables', printAll: 'Print QR for all tables', print: 'Print',
    standHeadline: 'Order right from your phone', standSub: 'Scan, pick from the menu and we bring it. Your receipt then earns cashback.', standSubPlain: 'Scan, pick from the menu and we bring it.', edit: 'Edit'
  },
  cs: {
    allergensLabel: 'Alergeny (ťukněte na všechny, které jídlo obsahuje)',
    loginFirst: 'Přihlaste se přístupovým kódem podniku.', loginBtn: 'Přihlásit', codePh: 'Přístupový kód podniku',
    orders: 'Objednávky', menuTab: 'Menu a stoly', noOrders: 'Zatím žádné objednávky. Nové se objeví samy.', newOrder: 'Nová objednávka!',
    callHelp: 'Volá obsluhu', callBill: 'Chce platit', callDoneBtn: 'Vyřízeno', callsTitle: 'Stoly volají',
    prepTitle: 'Doba přípravy pro hosty', prepHint: 'Běžná doba od objednávky po podání v minutách. Host ji uvidí při objednávce. Nechte prázdné, pokud ji nechcete ukazovat.', prepSave: 'Uložit dobu', prepSaved: 'Doba přípravy uložena.',
    accept: 'Přijmout', prepare: 'Připravuje se', serve: 'Podáno', cancel: 'Zrušit', done: 'Vyřízeno dnes',
    ago: (m: number) => (m < 1 ? 'právě teď' : `před ${m} min`), sound: 'Zvuk při nové objednávce',
    menuTitle: 'Menu', addItem: 'Přidat položku', name: 'Název', category: 'Kategorie', price: 'Cena €', desc: 'Popis', emoji: 'Ikona',
    save: 'Uložit', delete: 'Smazat', keep: 'Ponechat', confirmDelete: (n: string) => `Opravdu smazat „${n}“?`, available: 'Dostupné', soldOut: 'Vyprodáno',
    tables: 'Stoly a QR kódy', tablesHint: 'Názvy stolů oddělte čárkou nebo zadejte počet (např. 12). Stávající QR kódy zůstanou platné.',
    tablesPh: '1-12, Terasa 1, Terasa 2', saveTables: 'Uložit stoly', printAll: 'Tisknout QR pro všechny stoly', print: 'Tisknout',
    standHeadline: 'Objednejte si přímo z mobilu', standSub: 'Naskenujte, vyberte z menu a my to přineseme. Z účtenky pak získáte cashback.', standSubPlain: 'Naskenujte, vyberte z menu a my to přineseme.', edit: 'Upravit'
  },
  hu: {
    allergensLabel: 'Allergének (koppintson mindegyikre, amit tartalmaz)',
    loginFirst: 'Lépjen be a hely hozzáférési kódjával.', loginBtn: 'Belépés', codePh: 'A hely hozzáférési kódja',
    orders: 'Rendelések', menuTab: 'Étlap és asztalok', noOrders: 'Még nincs rendelés. Az újak automatikusan megjelennek.', newOrder: 'Új rendelés!',
    callHelp: 'Felszolgálót hív', callBill: 'Fizetni szeretne', callDoneBtn: 'Elintézve', callsTitle: 'Hívó asztalok',
    prepTitle: 'Elkészítési idő a vendégeknek', prepHint: 'A rendeléstől a felszolgálásig szokásos idő percben. A vendég rendeléskor látja. Hagyja üresen, ha nem szeretné mutatni.', prepSave: 'Idő mentése', prepSaved: 'Elkészítési idő mentve.',
    accept: 'Elfogad', prepare: 'Készül', serve: 'Felszolgálva', cancel: 'Törlés', done: 'Ma elintézve',
    ago: (m: number) => (m < 1 ? 'épp most' : `${m} perce`), sound: 'Hang új rendelésnél',
    menuTitle: 'Étlap', addItem: 'Tétel hozzáadása', name: 'Név', category: 'Kategória', price: 'Ár €', desc: 'Leírás', emoji: 'Ikon',
    save: 'Mentés', delete: 'Törlés', keep: 'Megtartom', confirmDelete: (n: string) => `Biztosan törlöd: „${n}”?`, available: 'Elérhető', soldOut: 'Elfogyott',
    tables: 'Asztalok és QR-kódok', tablesHint: 'Az asztalneveket vesszővel válassza el, vagy adja meg a számukat (pl. 12). A meglévő QR-kódok érvényesek maradnak.',
    tablesPh: '1-12, Terasz 1, Terasz 2', saveTables: 'Asztalok mentése', printAll: 'QR nyomtatása minden asztalhoz', print: 'Nyomtatás',
    standHeadline: 'Rendeljen közvetlenül a telefonjáról', standSub: 'Szkennelje be, válasszon az étlapról, és kivisszük. A blokkal utána cashback jár.', standSubPlain: 'Szkennelje be, válasszon az étlapról, és kivisszük.', edit: 'Szerkesztés'
  }
};

export const OG = (l: Language) => guest[l];
export const OV = (l: Language) => venue[l];

/** "1-12, Terasa 1" → ["1",…,"12","Terasa 1"]; samotné číslo "8" → "1".."8" */
export function parseTableLabels(input: string): string[] {
  const t = input.trim();
  if (/^\d{1,3}$/.test(t)) return Array.from({ length: Math.min(Number(t), 200) }, (_, i) => String(i + 1));
  const out: string[] = [];
  for (const part of t.split(',').map((p) => p.trim()).filter(Boolean)) {
    const range = part.match(/^(\d{1,3})\s*-\s*(\d{1,3})$/);
    if (range) {
      const [a, b] = [Number(range[1]), Number(range[2])].sort((x, y) => x - y);
      for (let i = a; i <= Math.min(b, a + 199); i++) out.push(String(i));
    } else out.push(part.slice(0, 30));
  }
  return [...new Set(out)].slice(0, 200);
}
