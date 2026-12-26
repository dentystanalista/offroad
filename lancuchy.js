// lancuchy.js – łańcuchy na koła jako część pojazdu (1.4a): sprawdzanie danych części i dopasowanie rozmiaru do opony. Logika bez DOM-u.
// Plik części (slot "lancuch" = na dowolną oś, jak opona): pole "lancuch":
//   rozmiar: { srednicaMm?: { min, max }, felgaCale?: [14, 15, 16], szerokoscMm?: { min, max }, profilProc?: { min, max } }   – zakres opon, na które pasuje.
//     Wymagane: srednicaMm (średnica zewnętrzna opony, 1.4e; zakresy łańcuchów mogą na siebie zachodzić) i/lub para felgaCale + szerokoscMm.
//     Podane warunki działają razem; brak profilProc = dowolny profil. Średnica opony = felga·25,4 + 2·szerokość·profil/100 (nominalna, z parametrów opony).
//   masaKg?, wytrzymalosc? (domyślnie 1)
//   przyczepnosc?, oporToczenia?, drgania?, zuzycie?, obciazenie?: { <nawierzchnia>: liczba }   – tabele wpływu na nawierzchniach (brak wpisu = neutralnie);
//   w kroku 1.4a są tylko sprawdzane i zapamiętywane, fizyka ich jeszcze nie używa.
import { IDENTYFIKATORY_NAWIERZCHNI } from './nawierzchnie.js';

export const TABELE_LANCUCHA = Object.freeze({
    przyczepnosc: { min: 0.1, max: 5, opis: 'mnożnik przyczepności opony (1 = bez zmian)' },
    oporToczenia: { min: 0.1, max: 5, opis: 'mnożnik oporu toczenia opony (1 = bez zmian; > 1 = łańcuch hamuje)' },
    drgania: { min: 0, max: 5, opis: 'amplituda drgań koła w px przy prędkości odniesienia ≈ 40 km/h (1.4f; brak wpisu = brak drgań)' },
    zuzycie: { min: 0.01, max: 10, opis: 'mnożnik tempa zużycia' },
    obciazenie: { min: 0.01, max: 10, opis: 'mnożnik obciążenia mechanicznego (ryzyko zerwania)' }
});
const liczba = (x) => typeof x === 'number' && Number.isFinite(x);
const obiekt = (x) => x && typeof x === 'object' && !Array.isArray(x);

function zakres(w, nazwa, lo, hi, bledy) {
    if (!obiekt(w)) { bledy.push(`${nazwa}: obiekt {"min": liczba, "max": liczba}`); return null; }
    for (const k of Object.keys(w)) if (k !== 'min' && k !== 'max') bledy.push(`${nazwa}.${k}: nieznane pole (dozwolone: min, max)`);
    if (!liczba(w.min) || !liczba(w.max) || w.min < lo || w.max > hi || w.min > w.max) { bledy.push(`${nazwa}: min i max to liczby z zakresu ${lo}–${hi}, min <= max`); return null; }
    return { min: w.min, max: w.max };
}

// Zwraca { bledy, dane }; dane = null przy błędach.
export function sprawdzLancuch(l) {
    const bledy = [];
    if (!obiekt(l)) return { bledy: ['lancuch: wymagany obiekt { "rozmiar": {...}, ... }'], dane: null };
    const dozwolone = ['rozmiar', 'masaKg', 'wytrzymalosc', ...Object.keys(TABELE_LANCUCHA)];
    for (const k of Object.keys(l)) if (!dozwolone.includes(k)) bledy.push(`lancuch.${k}: nieznane pole (dozwolone: ${dozwolone.join(', ')})`);
    let rozmiar = null;
    const r = l.rozmiar;
    if (!obiekt(r)) bledy.push('lancuch.rozmiar: wymagany obiekt { "srednicaMm": {min, max} } i/lub { "felgaCale": [...], "szerokoscMm": {min, max}, "profilProc": {min, max} }');
    else {
        const blKiedy = bledy.length;
        for (const k of Object.keys(r)) if (!['srednicaMm', 'felgaCale', 'szerokoscMm', 'profilProc'].includes(k)) bledy.push(`lancuch.rozmiar.${k}: nieznane pole (dozwolone: srednicaMm, felgaCale, szerokoscMm, profilProc)`);
        const maFelge = r.felgaCale !== undefined, maSzer = r.szerokoscMm !== undefined, maSr = r.srednicaMm !== undefined;
        if (!maSr && !(maFelge && maSzer)) bledy.push('lancuch.rozmiar: podaj srednicaMm albo komplet felgaCale + szerokoscMm');
        if (maFelge !== maSzer && !maSr) { /* komunikat wyżej */ }
        else if (maFelge !== maSzer) bledy.push('lancuch.rozmiar: felgaCale i szerokoscMm podaje się razem (albo żadne z nich, gdy jest srednicaMm)');
        let fel = null, szer = null, sr = null;
        if (maFelge) {
            if (!Array.isArray(r.felgaCale) || r.felgaCale.length === 0 || !r.felgaCale.every((c) => liczba(c) && c >= 8 && c <= 50)) bledy.push('lancuch.rozmiar.felgaCale: niepusta lista średnic felg w calach (8–50), np. [14, 15, 16]');
            else fel = [...new Set(r.felgaCale)].sort((a, b) => a - b);
        }
        if (maSzer) szer = zakres(r.szerokoscMm, 'lancuch.rozmiar.szerokoscMm', 50, 800, bledy);
        if (maSr) sr = zakres(r.srednicaMm, 'lancuch.rozmiar.srednicaMm', 200, 1500, bledy);
        const prof = r.profilProc === undefined ? { min: 0, max: 100 } : zakres(r.profilProc, 'lancuch.rozmiar.profilProc', 10, 100, bledy);
        if (bledy.length === blKiedy && prof) rozmiar = { srednicaMm: sr, felgaCale: fel, szerokoscMm: szer, profilProc: prof, profilDowolny: r.profilProc === undefined };
    }
    let masaKg = null;
    if (l.masaKg !== undefined) { if (!liczba(l.masaKg) || l.masaKg <= 0) bledy.push('lancuch.masaKg: liczba > 0 (kg, jedna sztuka)'); else masaKg = l.masaKg; }
    let wytrzymalosc = 1;
    if (l.wytrzymalosc !== undefined) { if (!liczba(l.wytrzymalosc) || l.wytrzymalosc <= 0) bledy.push('lancuch.wytrzymalosc: liczba > 0 (1 = bazowo)'); else wytrzymalosc = l.wytrzymalosc; }
    const tabele = {};
    for (const [nazwa, lim] of Object.entries(TABELE_LANCUCHA)) {
        tabele[nazwa] = {};
        const t = l[nazwa];
        if (t === undefined) continue;
        if (!obiekt(t)) { bledy.push(`lancuch.${nazwa}: obiekt { nawierzchnia: liczba } (${lim.opis})`); continue; }
        for (const [id, v] of Object.entries(t)) {
            if (!IDENTYFIKATORY_NAWIERZCHNI.includes(id)) bledy.push(`lancuch.${nazwa}.${id}: nieznana nawierzchnia (dozwolone: ${IDENTYFIKATORY_NAWIERZCHNI.join(', ')})`);
            else if (!liczba(v) || v < lim.min || v > lim.max) bledy.push(`lancuch.${nazwa}.${id}: liczba ${lim.min}–${lim.max} (${lim.opis})`);
            else tabele[nazwa][id] = v;
        }
    }
    if (bledy.length) return { bledy, dane: null };
    return { bledy, dane: { rozmiar, masaKg, wytrzymalosc, ...tabele } };
}

// Średnica zewnętrzna opony [mm] z jej rozmiaru (felga w calach + 2 · wysokość profilu); nominalna, z parametrów opony.
export function srednicaOponyMm(o) { return o.felgaCale * 25.4 + 2 * o.szerokoscMm * o.profilProc / 100; }

// Czy łańcuch (dane z sprawdzLancuch) pasuje na oponę o rozmiarze { szerokoscMm, profilProc, felgaCale }? → { ok, powody: [tekst] }
export function czyPasujeLancuch(dane, rozmiarOpony) {
    if (!dane) return { ok: true, powody: [] };
    if (!rozmiarOpony || rozmiarOpony.szerokoscMm === undefined) return { ok: false, powody: ['nieznany rozmiar opony na tej osi'] };
    const r = dane.rozmiar, o = rozmiarOpony, powody = [];
    if (r.srednicaMm) { const d = srednicaOponyMm(o); if (d < r.srednicaMm.min || d > r.srednicaMm.max) powody.push(`średnica opony ${Math.round(d)} mm (łańcuch: ${r.srednicaMm.min}–${r.srednicaMm.max} mm)`); }
    if (r.felgaCale && !r.felgaCale.includes(o.felgaCale)) powody.push(`średnica felgi ${o.felgaCale}″ (łańcuch: ${opisFelg(r.felgaCale)})`);
    if (r.szerokoscMm && (o.szerokoscMm < r.szerokoscMm.min || o.szerokoscMm > r.szerokoscMm.max)) powody.push(`szerokość opony ${o.szerokoscMm} mm (łańcuch: ${r.szerokoscMm.min}–${r.szerokoscMm.max} mm)`);
    if (!r.profilDowolny && (o.profilProc < r.profilProc.min || o.profilProc > r.profilProc.max)) powody.push(`profil opony ${o.profilProc}% (łańcuch: ${r.profilProc.min}–${r.profilProc.max}%)`);
    return { ok: powody.length === 0, powody };
}
function opisFelg(l) { return l.length === 1 ? `${l[0]}″` : (l.every((c, i) => i === 0 || c === l[i - 1] + 1) ? `${l[0]}–${l[l.length - 1]}″` : l.map((c) => c + '″').join(', ')); }
export function opisRozmiaruLancucha(dane) {
    const r = dane.rozmiar, cz = [];
    if (r.srednicaMm) cz.push(`śr. ${r.srednicaMm.min}–${r.srednicaMm.max} mm`);
    if (r.felgaCale) cz.push(opisFelg(r.felgaCale));
    if (r.szerokoscMm) cz.push(`${r.szerokoscMm.min}–${r.szerokoscMm.max} mm`);
    if (!r.profilDowolny) cz.push(`profil ${r.profilProc.min}–${r.profilProc.max}%`);
    return cz.join(' · ');
}

// ===== Drgania łańcucha ("bicie koła", 1.4d) =====
// Okresowe zaburzenie wysokości terenu widzianej przez koło z łańcuchem: δ = A · sin(garby · obrót koła).
// A [px] = wpis tabeli "drgania" (amplituda w px przy prędkości odniesienia) · mnożnik prędkości, z twardym limitem amplitudaMax.
// Faza zależy od kąta obrotu koła (nie od czasu), więc drgania rosną i przyspieszają razem z prędkością.
// Nie zmienia promienia koła ani geometrii kolizji: zawieszenie reaguje istniejącą fizyką. Wartości startowe do wyważenia.
export const DRGANIA_LANCUCHA = Object.freeze({
    amplitudaBazowa: 1.0,    // mnożnik globalny do wyważenia; 1 = wpis tabeli to amplituda w px (1 px = 2 cm) przy prędkości odniesienia
    amplitudaMax: 1.5,        // px: twardy limit (ochrona przed odbijaniem koła od terenu)
    garbyNaObrot: 3,          // tyle uderzeń na jeden obrót koła
    predkoscMin: 2.31,        // px/klatkę (≈10 km/h): poniżej tego drgań prawie nie ma
    predkoscRef: 9.26,        // px/klatkę (≈40 km/h): tu mnożnik prędkości = 1
    mnoznikPredkosciMax: 2    // powyżej prędkości odniesienia drgania rosną liniowo, ale nie bardziej niż tyle razy
});

// Amplituda [px] dla prędkości auta (px/klatkę) i wpisu tabeli "drgania" na danej nawierzchni.
// UWAGA: inaczej niż w pozostałych tabelach, brak wpisu = BRAK drgań (0), nie 1 – łańcuch bez tabeli drgań jeździ jak przed 1.4d.
export function amplitudaDrgan(predkosc, wpisTabeli) {
    const P = DRGANIA_LANCUCHA, v = Math.abs(predkosc);
    const tab = wpisTabeli === undefined ? 0 : wpisTabeli;
    if (!(tab > 0) || !(v > P.predkoscMin)) return 0;
    const f = Math.min(P.mnoznikPredkosciMax, (v - P.predkoscMin) / (P.predkoscRef - P.predkoscMin));
    return Math.min(P.amplitudaMax, P.amplitudaBazowa * tab * f);
}

// Przesunięcie terenu pod kołem [px, dodatnie = teren wyżej]; obrot = skumulowany kąt koła [rad].
export function drganiaLancucha(obrot, predkosc, wpisTabeli) {
    const A = amplitudaDrgan(predkosc, wpisTabeli);
    return A === 0 ? 0 : A * Math.sin(DRGANIA_LANCUCHA.garbyNaObrot * obrot);
}
