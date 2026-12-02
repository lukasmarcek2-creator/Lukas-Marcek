// 14 hlavných alergénov (EÚ nariadenie 1169/2011) s rakúskymi písmenovými kódmi A–R.
import type { Language } from './data';

export const ALLERGEN_CODES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'L', 'M', 'N', 'O', 'P', 'R'] as const;
export type AllergenCode = (typeof ALLERGEN_CODES)[number];

const NAMES: Record<Language, Record<AllergenCode, string>> = {
  sk: { A: 'Obilniny s lepkom', B: 'Kôrovce', C: 'Vajcia', D: 'Ryby', E: 'Arašidy', F: 'Sója', G: 'Mlieko a laktóza', H: 'Orechy', L: 'Zeler', M: 'Horčica', N: 'Sezam', O: 'Oxid siričitý a siričitany', P: 'Vlčí bôb', R: 'Mäkkýše' },
  cs: { A: 'Obiloviny s lepkem', B: 'Korýši', C: 'Vejce', D: 'Ryby', E: 'Arašídy', F: 'Sója', G: 'Mléko a laktóza', H: 'Ořechy', L: 'Celer', M: 'Hořčice', N: 'Sezam', O: 'Oxid siřičitý a siřičitany', P: 'Vlčí bob', R: 'Měkkýši' },
  de: { A: 'Glutenhaltiges Getreide', B: 'Krebstiere', C: 'Eier', D: 'Fisch', E: 'Erdnüsse', F: 'Soja', G: 'Milch/Laktose', H: 'Schalenfrüchte', L: 'Sellerie', M: 'Senf', N: 'Sesam', O: 'Sulfite', P: 'Lupinen', R: 'Weichtiere' },
  en: { A: 'Cereals containing gluten', B: 'Crustaceans', C: 'Eggs', D: 'Fish', E: 'Peanuts', F: 'Soy', G: 'Milk/lactose', H: 'Tree nuts', L: 'Celery', M: 'Mustard', N: 'Sesame', O: 'Sulphites', P: 'Lupin', R: 'Molluscs' },
  hu: { A: 'Glutént tartalmazó gabona', B: 'Rákfélék', C: 'Tojás', D: 'Hal', E: 'Földimogyoró', F: 'Szója', G: 'Tej/laktóz', H: 'Diófélék', L: 'Zeller', M: 'Mustár', N: 'Szezám', O: 'Szulfitok', P: 'Csillagfürt', R: 'Puhatestűek' }
};

export const allergenName = (lang: Language, c: string) => NAMES[lang][c as AllergenCode] ?? c;
export const allergenList = (lang: Language) => ALLERGEN_CODES.map((c) => [c, NAMES[lang][c]] as const);
