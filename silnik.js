// silnik.js – silnik jako wymienna część (1.3a): walidacja danych silnika z pliku części, sekcji "komoraSilnika" i "rozkladMasy" pliku pojazdu
// oraz sprawdzenie, czy silnik mieści się w komorze pojazdu. Czysty moduł logiki (bez DOM).
//
// Część w slocie "silnik" może mieć (wszystko razem albo nic – stare silniki bez tych pól działają jak dotąd, tylko mnożą wytrzymałość i moc):
//   "masa": kg,  "wymiary": {dlugoscMm, szerokoscMm, wysokoscMm},  "srodekMasy": {xMm} (+ = w stronę przodu, względem punktu mocowania),
//   "mocowanie": "samochodowe" | "ciagnikowe",  "rodzajPaliwa": "benzyna" | "diesel",
//   "silnik": { obrotyMaxRpm, obrotyJaloweRpm, momentSilnika: [[obr/min, Nm], ...], hamowanieSilnikiem, czasNarastaniaGazu, czasOpadaniaGazu, jalowyLNaH }
// Pojazd (pojazd.json):
//   "komoraSilnika": { maxDlugoscMm, maxSzerokoscMm, maxWysokoscMm, mocowanie: [...], polozenieXMm }   (brak sekcji = tylko silnik fabryczny)
//   "rozkladMasy": { tylProc, wlaczone }   (udział masy pojazdu w stanie seryjnym na tylnej osi; środek ciężkości poza środkiem rozstawu osi działa dopiero przy "wlaczone": true; 1.3c)

import { przygotujMoment } from './skrzynia.js';
import { RODZAJE_PALIW } from './paliwo.js';

export const PROMIEN_BEZWL_WZGL_ROZSTAWU = 0.3;   // promień bezwładności nadwozia / rozstaw osi, tylko do wyznaczenia stosunku momentów przy wymianie silnika
export const MOCOWANIA = Object.freeze(['samochodowe', 'ciagnikowe']);
const liczba = (x) => typeof x === 'number' && Number.isFinite(x);
const POLA_SILNIKA = ['obrotyMaxRpm', 'obrotyJaloweRpm', 'momentSilnika', 'hamowanieSilnikiem', 'czasNarastaniaGazu', 'czasOpadaniaGazu', 'jalowyLNaH'];

// Sprawdza pola silnikowe części. Zwraca { bledy, dane } ; dane = null, gdy część nie ma żadnego pola silnikowego (stary silnik).
export function sprawdzSilnikCzesci(o) {
    const bledy = [];
    const pola = ['wymiary', 'srodekMasy', 'mocowanie', 'rodzajPaliwa', 'silnik'];
    const jest = pola.filter((p) => o[p] !== undefined);
    if (jest.length === 0) {
        if (o.masa !== undefined) bledy.push(`masa: silnik z masą wymaga też pól: ${pola.join(', ')}`);
        return { bledy, dane: null };
    }
    for (const p of pola) if (o[p] === undefined) bledy.push(`${p}: silnik z danymi wymaga też pól: ${pola.join(', ')} (oraz masa)`);
    if (!liczba(o.masa) || !(o.masa > 0)) bledy.push('masa: silnik z danymi wymaga masy w kg (liczba > 0)');
    if (bledy.length) return { bledy, dane: null };
    const w = o.wymiary;
    if (!w || typeof w !== 'object' || Array.isArray(w)) bledy.push('wymiary: obiekt {dlugoscMm, szerokoscMm, wysokoscMm}');
    else {
        for (const k of Object.keys(w)) if (!['dlugoscMm', 'szerokoscMm', 'wysokoscMm'].includes(k)) bledy.push(`wymiary.${k}: nieznane pole`);
        for (const k of ['dlugoscMm', 'szerokoscMm', 'wysokoscMm']) if (!liczba(w[k]) || !(w[k] > 0)) bledy.push(`wymiary.${k}: liczba > 0 (mm)`);
    }
    const sm = o.srodekMasy;
    if (!sm || typeof sm !== 'object' || Array.isArray(sm)) bledy.push('srodekMasy: obiekt {xMm}');
    else {
        for (const k of Object.keys(sm)) if (k !== 'xMm') bledy.push(`srodekMasy.${k}: nieznane pole (na razie tylko xMm)`);
        if (!liczba(sm.xMm)) bledy.push('srodekMasy.xMm: liczba (mm, + = w stronę przodu)');
    }
    if (!MOCOWANIA.includes(o.mocowanie)) bledy.push(`mocowanie: jedno z: ${MOCOWANIA.join(', ')}`);
    if (!RODZAJE_PALIW.includes(o.rodzajPaliwa)) bledy.push(`rodzajPaliwa: jedno z: ${RODZAJE_PALIW.join(', ')}`);
    const s = o.silnik; let moment = null;
    if (!s || typeof s !== 'object' || Array.isArray(s)) bledy.push('silnik: obiekt z parametrami silnika');
    else {
        for (const k of Object.keys(s)) if (!POLA_SILNIKA.includes(k)) bledy.push(`silnik.${k}: nieznane pole (dozwolone: ${POLA_SILNIKA.join(', ')})`);
        for (const k of ['hamowanieSilnikiem', 'czasNarastaniaGazu', 'czasOpadaniaGazu', 'jalowyLNaH'])
            if (!liczba(s[k]) || s[k] < 0) bledy.push(`silnik.${k}: liczba >= 0`);
        if (liczba(s.czasNarastaniaGazu) && s.czasNarastaniaGazu === 0) bledy.push('silnik.czasNarastaniaGazu: liczba > 0');
        if (liczba(s.czasOpadaniaGazu) && s.czasOpadaniaGazu === 0) bledy.push('silnik.czasOpadaniaGazu: liczba > 0');
        try { moment = przygotujMoment({ obrotyMaxRpm: s.obrotyMaxRpm, obrotyJaloweRpm: s.obrotyJaloweRpm, punkty: s.momentSilnika }, o.id || '?'); }
        catch (e) { bledy.push(e.message.replace(/^Pojazd "[^"]*": momentSilnika: /, 'silnik: ').replace('punkty', 'momentSilnika')); }
    }
    if (bledy.length) return { bledy, dane: null };
    return { bledy, dane: {
        masaKg: o.masa, wymiary: { ...w }, srodekMasyXMm: sm.xMm, mocowanie: o.mocowanie, rodzajPaliwa: o.rodzajPaliwa,
        obrotyMaxRpm: s.obrotyMaxRpm, obrotyJaloweRpm: s.obrotyJaloweRpm, punktyMomentu: s.momentSilnika.map((p) => [...p]), moment,
        hamowanieSilnikiem: s.hamowanieSilnikiem, czasNarastaniaGazu: s.czasNarastaniaGazu, czasOpadaniaGazu: s.czasOpadaniaGazu, jalowyLNaH: s.jalowyLNaH } };
}

// Sekcja "komoraSilnika" pliku pojazdu: zwraca znormalizowany obiekt albo null (brak sekcji); przy błędzie rzuca Error z opisem.
export function sprawdzKomoreSilnika(dane) {
    if (dane === undefined || dane === null) return null;
    if (typeof dane !== 'object' || Array.isArray(dane)) throw new Error('sekcja "komoraSilnika" powinna być obiektem');
    const dozwolone = ['maxDlugoscMm', 'maxSzerokoscMm', 'maxWysokoscMm', 'mocowanie', 'polozenieXMm'];
    for (const k of Object.keys(dane)) if (!dozwolone.includes(k)) throw new Error(`komoraSilnika.${k}: nieznane pole (dozwolone: ${dozwolone.join(', ')})`);
    for (const k of ['maxDlugoscMm', 'maxSzerokoscMm', 'maxWysokoscMm']) if (!liczba(dane[k]) || !(dane[k] > 0)) throw new Error(`komoraSilnika.${k}: liczba > 0 (mm)`);
    const m = dane.mocowanie;
    if (!Array.isArray(m) || m.length === 0 || !m.every((x) => MOCOWANIA.includes(x))) throw new Error(`komoraSilnika.mocowanie: niepusta lista, dozwolone: ${MOCOWANIA.join(', ')}`);
    if (dane.polozenieXMm !== undefined && !liczba(dane.polozenieXMm)) throw new Error('komoraSilnika.polozenieXMm: liczba (mm od środka geometrycznego pojazdu, + = w stronę przodu)');
    return { maxDlugoscMm: dane.maxDlugoscMm, maxSzerokoscMm: dane.maxSzerokoscMm, maxWysokoscMm: dane.maxWysokoscMm, mocowanie: [...m], polozenieXMm: dane.polozenieXMm || 0 };
}

// Sekcja "rozkladMasy": { tylProc, wlaczone } – zwraca { tylProc, wlaczone } albo null.
export function sprawdzRozkladMasy(dane) {
    if (dane === undefined || dane === null) return null;
    if (typeof dane !== 'object' || Array.isArray(dane)) throw new Error('sekcja "rozkladMasy" powinna być obiektem');
    for (const k of Object.keys(dane)) if (k !== 'tylProc' && k !== 'wlaczone') throw new Error(`rozkladMasy.${k}: nieznane pole (dozwolone: tylProc, wlaczone)`);
    if (!liczba(dane.tylProc) || dane.tylProc < 5 || dane.tylProc > 95) throw new Error('rozkladMasy.tylProc: liczba 5–95 (procent masy na tylnej osi)');
    if (dane.wlaczone !== undefined && typeof dane.wlaczone !== 'boolean') throw new Error('rozkladMasy.wlaczone: true albo false (domyślnie false = środek ciężkości w środku rozstawu osi)');
    return { tylProc: dane.tylProc, wlaczone: dane.wlaczone === true };
}

// Środek ciężkości i moment bezwładności pojazdu z rozkładu masy i silnika (1.3c). Wszystko w jednostkach gry: masa [jednostki masy], długości [px] (+ = ku przodowi),
// wejście: R = rozstawKol, M = masa seryjna, I = moment bezwładności seryjny, tylProc (0–100), fab = { masa, x } silnika fabrycznego (x względem środka geometrycznego),
// akt = { masa, x } silnika zamontowanego albo null (= fabryczny). Zwraca { xCM, I, masa, tylProc } dla tej konfiguracji.
export function policzSrodekCiezkosci({ R, M, I, tylProc, fab, akt }) {
    const xSer = R * (1 - 2 * tylProc / 100);
    if (!akt) return { xCM: xSer, I, masa: M, tylProc };
    const mb = M - fab.masa, xb = (M * xSer - fab.masa * fab.x) / mb;
    const masa = mb + akt.masa, xCM = (mb * xb + akt.masa * akt.x) / masa;
    // Moment bezwładności w grze jest dobrany pod grę (promień bezwładności ok. 12 px, ~0,25 m), znacznie mniejszy niż wynikałby z prawdziwych odległości silnika
    // (twierdzenie Steinera dałoby wkład silnika większy niż cały moment z pliku pojazdu). Dlatego liczymy moment WZGLĘDNIE: model fizyczny (nadwozie jako masa o promieniu
    // bezwładności PROMIEN_BEZWL_WZGL_ROZSTAWU · rozstaw osi + silnik w swoim miejscu) daje stosunek momentu nowej konfiguracji do seryjnej, a ten stosunek skaluje moment z pliku.
    const Ib = mb * (PROMIEN_BEZWL_WZGL_ROZSTAWU * 2 * R) ** 2;
    const seria = Ib + mb * (xb - xSer) ** 2 + fab.masa * (fab.x - xSer) ** 2;
    const nowa = Ib + mb * (xb - xCM) ** 2 + akt.masa * (akt.x - xCM) ** 2;
    return { xCM, I: I * nowa / seria, masa, tylProc: 100 * (R - xCM) / (2 * R) };
}

// Czy silnik (dane z sprawdzSilnikCzesci) mieści się w komorze? { ok, powody[] }. komora = null → pojazd przyjmuje tylko silnik fabryczny.
export function czyPasujeSilnik(silnik, komora) {
    if (!komora) return { ok: false, powody: ['ten pojazd przyjmuje tylko swój fabryczny silnik'] };
    const powody = [];
    for (const [pole, max, nazwa] of [['dlugoscMm', 'maxDlugoscMm', 'długość'], ['szerokoscMm', 'maxSzerokoscMm', 'szerokość'], ['wysokoscMm', 'maxWysokoscMm', 'wysokość']])
        if (silnik.wymiary[pole] > komora[max]) powody.push(`${nazwa} ${silnik.wymiary[pole]} mm > ${komora[max]} mm`);
    if (!komora.mocowanie.includes(silnik.mocowanie)) powody.push(`mocowanie ${silnik.mocowanie} (komora przyjmuje: ${komora.mocowanie.join(', ')})`);
    return { ok: powody.length === 0, powody };
}
