// Kódy chýb: server posiela okrem textu aj kód, appka ho preloží do jazyka hosťa.
// Pridáva sa automaticky v middleware podľa textu chyby, takže stačí jedno miesto.

type Rule = [RegExp, string, ((m: RegExpMatchArray) => Record<string, string | number>)?];

const RULES: Rule[] = [
  [/^Chýba ID zariadenia/, 'no_device'],
  [/^Neznámy (partnerský )?podnik/, 'unknown_venue'],
  [/^Položka (neexistuje|už nie je v menu)/, 'item_missing'],
  [/^Objednávka neexistuje/, 'order_missing'],
  [/^Neplatný QR kód stola/, 'table_invalid'],
  [/^Maximálne (\d+) návštevy za 24 hodín/, 'daily_limit', (m) => ({ n: Number(m[1]) })],
  [/^Zadajte čas od–do/, 'hh_time'],
  [/^Zadajte platný 4-miestny osobný PIN/, 'pin_format'],
  [/^Zadajte 1 až 200 stolov/, 'tables_count'],
  [/^V tomto podniku ste dnes cashback už získali/, 'already_today'],
  [/^Tento pokladničný doklad už bol použitý/, 'receipt_used'],
  [/^Tento krok už nie je možný/, 'step_invalid'],
  [/^Obsluha už objednávku prijala/, 'cancel_late'],
  [/^Násobok musí byť/, 'multiplier_range'],
  [/^Neplatný prístupový kód podniku/, 'venue_code_invalid'],
  [/^Neplatný e-mail/, 'email_invalid'],
  [/^Neplatný dátum/, 'date_invalid'],
  [/^Neplatný PIN pre tento podnik/, 'pin_invalid'],
  [/^Neplatná suma/, 'amount_invalid'],
  [/^Neautorizované/, 'unauthorized'],
  [/^Máte už rozpracované objednávky/, 'too_many_open'],
  [/^Chýba poloha\.$/, 'location_missing'],
  [/^Chýba poloha telefónu/, 'gps_missing'],
  [/^Poloha je príliš nepresná \(±(\d+) m\)/, 'gps_inaccurate', (m) => ({ m: Number(m[1]) })],
  [/^GPS mimo dosahu \((\d+) m\)\. Musíte byť priamo v podniku \(< (\d+) m\)/, 'gps_far', (m) => ({ m: Number(m[1]), r: Number(m[2]) })],
  [/^Chýba názov podniku/, 'tip_missing'],
  [/^Chýba fotka jedla/, 'photo_missing'],
  [/^Chýba QR kód z pokladničného bločku/, 'qr_missing'],
  [/^Chyba servera/, 'server_error'],
  [/^Neznámy endpoint/, 'not_found'],
  [/^QR kód nie je pokladničný doklad/, 'receipt_not_fiscal'],
  [/^Bloček má nulovú sumu/, 'receipt_zero'],
  [/^Bloček nie je z (pokladnice )?tohto podniku/, 'receipt_other_venue'],
  [/^Dátum na bločku je v budúcnosti/, 'receipt_future'],
  [/^Bloček je starší ako (\d+) h/, 'receipt_old', (m) => ({ h: Number(m[1]) })],
  [/^Košík je prázdny/, 'cart_empty'],
  [/^Príliš veľa položiek/, 'too_many_items'],
  [/^Neplatné množstvo/, 'bad_qty'],
  [/^„(.+)“ je momentálne nedostupné/, 'item_unavailable', (m) => ({ name: m[1] })],
  [/^Chýba názov\.$/, 'name_missing'],
  [/^Neplatná cena/, 'price_invalid'],
  [/^Kód kamaráta ste už zadali/, 'ref_used'],
  [/^Kód sa dá zadať len pred prvou návštevou/, 'ref_after_visit'],
  [/^Neplatný kód\.$/, 'ref_invalid'],
  [/^Vlastný kód sa použiť nedá/, 'ref_own'],
  [/^Príliš veľa pokusov/, 'too_many_attempts'],
  [/^Načítanie menu zo súboru nie je zapnuté/, 'import_off'],
  [/^Nepodporovaný súbor/, 'file_type'],
  [/^Súbor je príliš veľký/, 'file_big'],
  [/^V súbore sme nenašli položky/, 'import_empty'],
  [/^Súbor sa nepodarilo prečítať/, 'import_failed'],
  [/^Asistent je dočasne nedostupný/, 'ai_unavailable'],
  [/^Príkazy pre menu nie sú zapnuté/, 'ai_off'],
  [/^Neznáma požiadavka/, 'call_kind'],
  [/^Čas prípravy musí byť/, 'prep_range'],
  [/^Obsluhu ste už volali viackrát/, 'call_limit'],
  [/^Obsluha má práve veľa požiadaviek/, 'call_busy'],
  [/^Požiadavka už neexistuje/, 'call_missing'],
  [/^Chýba text/, 'text_missing'],
  [/^Prihlásenie vypršalo/, 'auth_expired'],
  [/^Truhlicu ste dnes už otvorili/, 'chest_opened'],
  [/^Odmenu za túto úlohu ste už dostali/, 'quest_claimed'],
  [/^Úloha ešte nie je splnená/, 'quest_open'],
  [/^Neznáma úloha/, 'quest_unknown'],
  [/^Menu sa medzitým zmenilo/, 'menu_changed']
];

export function errorCode(message: string): { code: string; params?: Record<string, string | number> } | null {
  for (const [re, code, params] of RULES) {
    const m = message.match(re);
    if (m) return { code, ...(params ? { params: params(m) } : {}) };
  }
  return null;
}
