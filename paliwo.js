// paliwo.js – model zużycia paliwa (autko 0.42).
//
// Zasada: silnik pali paliwo proporcjonalnie do mocy mechanicznej, którą oddaje, plus stały przepływ na biegu jałowym:
//     przepływ [l/h] = ( jalowyLNaH + bsfc · P[kW] / (1000 · gęstość) ) · skala · mnożnik części
//     P = moment[Nm] · ω[rad/s]       (moment z krzywej momentSilnika × gaz × mnożnik mocy części, obroty z przekładni)
// bsfc = jednostkowe zużycie paliwa [g/kWh] (benzyna ≈ 300, diesel ≈ 240), gęstość [kg/l] (benzyna 0,745, diesel 0,835).
// Dane pojazdu są realistyczne (litry, l/h), a tempo „gry” reguluje JEDNA stała skali (SKALA_PALIWA w main.js).
//
// Gaz w grze jest prawie cyfrowy, więc na jedynce pod górę silnik pali tyle samo na sekundę co na płaskim; różnica bierze się z dystansu
// (pod górę jedziesz wolno, więc na kilometr schodzi dużo więcej). Zjazd z puszczonym gazem pali tylko jałowy.
//
// Moduł jest obserwacyjny: nie zmienia fizyki, dopóki jest paliwo. Po wyczerpaniu paliwa daje współczynnik mocy `mocFaktor` (1 → 0 w czasie „oparów”).
// Jednostka dt: klatki (1 klatka = 1/60 s), tak jak w pozostałych modułach.

const KLATEK_NA_S = 60;

export const RODZAJE_PALIW = ['benzyna', 'diesel'];
// Domyślne dane paliw (nadpisywane plikiem paliwa.json; ceny to na razie wartości robocze do projektu ekonomii).
export const PALIWA_DOMYSLNE = {
    benzyna: { nazwa: 'Benzyna', cenaZaLitr: 8, gestosc: 0.745, bsfc: 300 },
    diesel: { nazwa: 'Diesel', cenaZaLitr: 7, gestosc: 0.835, bsfc: 240 }
};
const POLA_PALIWA_POJAZDU = ['pojemnoscBakuL', 'rezerwaL', 'rodzaj', 'jalowyLNaH', 'bsfcGNaKWh', 'mocBezKrzywejKW'];

const liczba = (x) => typeof x === 'number' && Number.isFinite(x);
function bladP(id, tekst) { return new Error(`Pojazd "${id}", sekcja "paliwo": ${tekst}`); }

// Sprawdza i normalizuje sekcję "paliwo" z JSON-a pojazdu. Brak sekcji (undefined/null) = pojazd bez modelu paliwa (null).
export function przygotujPaliwo(dane, id = '?') {
    if (dane === undefined || dane === null) return null;
    if (typeof dane !== 'object' || Array.isArray(dane)) throw bladP(id, 'powinna być obiektem');
    for (const k of Object.keys(dane)) if (!POLA_PALIWA_POJAZDU.includes(k)) throw bladP(id, `nieznane pole "${k}" (dozwolone: ${POLA_PALIWA_POJAZDU.join(', ')})`);
    const { pojemnoscBakuL, rezerwaL = 0, rodzaj, jalowyLNaH, bsfcGNaKWh, mocBezKrzywejKW } = dane;
    if (!liczba(pojemnoscBakuL) || pojemnoscBakuL <= 0) throw bladP(id, 'pojemnoscBakuL musi być liczbą większą od 0 (litry)');
    if (!liczba(rezerwaL) || rezerwaL < 0 || rezerwaL >= pojemnoscBakuL) throw bladP(id, 'rezerwaL musi być liczbą od 0 do mniejszej niż pojemność baku');
    if (!RODZAJE_PALIW.includes(rodzaj)) throw bladP(id, `rodzaj musi być jednym z: ${RODZAJE_PALIW.join(', ')}`);
    if (!liczba(jalowyLNaH) || jalowyLNaH < 0) throw bladP(id, 'jalowyLNaH musi być liczbą >= 0 (litry na godzinę na biegu jałowym)');
    if (bsfcGNaKWh !== undefined && (!liczba(bsfcGNaKWh) || bsfcGNaKWh <= 0)) throw bladP(id, 'bsfcGNaKWh musi być liczbą większą od 0 (g/kWh)');
    if (mocBezKrzywejKW !== undefined && (!liczba(mocBezKrzywejKW) || mocBezKrzywejKW <= 0)) throw bladP(id, 'mocBezKrzywejKW musi być liczbą większą od 0 (kW; tylko dla pojazdu bez krzywej momentSilnika)');
    return { pojemnoscL: pojemnoscBakuL, rezerwaL, rodzaj, jalowyLNaH, bsfc: bsfcGNaKWh === undefined ? null : bsfcGNaKWh, mocBezKrzywejKW: mocBezKrzywejKW === undefined ? 10 : mocBezKrzywejKW };
}

// Normalizacja tabeli paliw (z paliwa.json albo domyślnej). Błędne wpisy są pomijane i zgłaszane w `bledy`; brakujące bierzemy z wartości domyślnych.
export function utworzTabelePaliw(json) {
    const paliwa = {}, bledy = [];
    const zrodlo = json && typeof json === 'object' && json.paliwa && typeof json.paliwa === 'object' ? json.paliwa : {};
    if (json !== undefined && json !== null && (typeof json !== 'object' || !json.paliwa)) bledy.push('paliwa.json: oczekiwano obiektu { "paliwa": { "benzyna": {...}, "diesel": {...} } }');
    for (const r of RODZAJE_PALIW) {
        const d = PALIWA_DOMYSLNE[r], z = zrodlo[r] && typeof zrodlo[r] === 'object' ? zrodlo[r] : {};
        const p = { ...d };
        if (z.nazwa !== undefined) { if (typeof z.nazwa === 'string' && z.nazwa) p.nazwa = z.nazwa; else bledy.push(`paliwa.${r}.nazwa: tekst`); }
        for (const k of ['cenaZaLitr', 'gestosc', 'bsfc']) {
            if (z[k] === undefined) continue;
            if (liczba(z[k]) && z[k] >= 0 && (k === 'cenaZaLitr' || z[k] > 0)) p[k] = z[k]; else bledy.push(`paliwa.${r}.${k}: liczba ${k === 'cenaZaLitr' ? '>= 0' : '> 0'}`);
        }
        paliwa[r] = p;
    }
    return { paliwa, bledy };
}

// ------------------------------------------------------------------ stan w czasie jazdy

export function nowyStanPaliwa() {
    return {
        konf: null,            // wynik przygotujPaliwo (null = pojazd bez modelu paliwa: paliwo się nie kończy)
        tabela: PALIWA_DOMYSLNE,
        rodzaj: null,          // rodzaj paliwa, na którym pracuje zamontowany silnik (może różnić się od rodzaju z pojazdu po wymianie silnika)
        litry: 0,
        mnoznik: 1,            // mnożnik zużycia od zamontowanego silnika
        skala: 1,              // stała skali gry (SKALA_PALIWA)
        oparyS: 4,             // ile sekund silnik pracuje „na oparach” po wyczerpaniu paliwa
        skutki: true,          // false = paliwo się liczy, ale jego brak nie ogranicza mocy ani nie kończy gry (tryb testowy, Shift+F8)
        przeplywLNaH: 0,       // chwilowy przepływ (po skali) – do HUD
        mocKW: 0,              // chwilowa moc mechaniczna
        sumaL: 0,              // zużyte w tej próbie
        poziom: 0,             // 0 = jest paliwo, 1 = rezerwa, 2 = pusto
        opary: 0,              // klatki od wyczerpania paliwa
        mocFaktor: 1,          // 1 = pełna moc, 0 = silnik zgasł
        koniec: false          // true, gdy minął czas oparów (rdzeń kończy grę, jeśli skutki włączone)
    };
}

// Wiąże stan z pojazdem: konfiguracja baku, rodzaj paliwa silnika i ilość paliwa (litry === null → pełny bak).
export function ustawPaliwo(s, konf, rodzaj, litry) {
    s.konf = konf || null;
    s.rodzaj = s.konf ? (RODZAJE_PALIW.includes(rodzaj) ? rodzaj : s.konf.rodzaj) : null;
    s.litry = !s.konf ? 0 : (litry === null || litry === undefined || !liczba(litry) ? s.konf.pojemnoscL : Math.min(s.konf.pojemnoscL, Math.max(0, litry)));
    s.sumaL = 0; s.przeplywLNaH = 0; s.mocKW = 0; s.opary = 0; s.mocFaktor = 1; s.koniec = false;
    aktualizujPoziom(s);
}
export function ustawMnoznikPaliwa(s, m) { s.mnoznik = liczba(m) && m > 0 ? m : 1; }
export function ustawTabelePaliw(s, tabela) { s.tabela = tabela || PALIWA_DOMYSLNE; }

function aktualizujPoziom(s) {
    s.poziom = !s.konf ? 0 : (s.litry <= 0 ? 2 : (s.litry <= s.konf.rezerwaL ? 1 : 0));
}

// Początek próby: zeruje liczniki próby i fazę oparów, ale zostawia ilość paliwa w baku.
export function rozpocznijPrzejazdPaliwo(s) {
    s.sumaL = 0; s.przeplywLNaH = 0; s.mocKW = 0; s.opary = 0; s.mocFaktor = 1; s.koniec = false;
    aktualizujPoziom(s);
}

// Jeden krok. mocKW – chwilowa moc mechaniczna silnika [kW] (>= 0). Zwraca współczynnik mocy silnika (1 normalnie).
export function przetworzPaliwo(s, dt, mocKW) {
    const k = s.konf;
    if (!k || dt <= 0) { s.mocFaktor = 1; return 1; }
    const P = mocKW > 0 ? mocKW : 0;
    const tab = s.tabela[s.rodzaj] || PALIWA_DOMYSLNE[s.rodzaj] || PALIWA_DOMYSLNE.benzyna;
    const bsfc = k.bsfc !== null && s.rodzaj === k.rodzaj ? k.bsfc : tab.bsfc;   // bsfc z pojazdu dotyczy jego własnego rodzaju paliwa
    const lNaH = (k.jalowyLNaH + bsfc * P / (1000 * tab.gestosc)) * s.mnoznik * s.skala;
    s.przeplywLNaH = lNaH; s.mocKW = P;
    if (s.litry > 0) {
        const dL = lNaH * (dt / KLATEK_NA_S) / 3600;
        s.litry = Math.max(0, s.litry - dL); s.sumaL += dL;
        aktualizujPoziom(s);
    }
    if (s.litry <= 0) {
        s.opary += dt;
        const okno = s.oparyS * KLATEK_NA_S;
        s.mocFaktor = s.skutki ? Math.max(0, 1 - s.opary / okno) : 1;
        if (s.skutki && s.opary >= okno) s.koniec = true;
    } else { s.mocFaktor = 1; }
    return s.mocFaktor;
}

// Dane dla HUD-u i diagnostyki (czysty JSON).
export function danePaliwa(s) {
    if (!s.konf) return { dostepne: false };
    const pojemnosc = s.konf.pojemnoscL;
    return { dostepne: true, rodzaj: s.rodzaj, nazwaRodzaju: (s.tabela[s.rodzaj] || {}).nazwa || s.rodzaj, litry: s.litry, pojemnoscL: pojemnosc, procent: s.litry / pojemnosc,
        rezerwaL: s.konf.rezerwaL, rezerwa: s.poziom === 1, pusty: s.poziom === 2, oparyProcent: s.poziom === 2 ? Math.min(1, s.opary / (s.oparyS * KLATEK_NA_S)) : 0,
        przeplywLNaH: s.przeplywLNaH, mocKW: s.mocKW, zuzytoWProbieL: s.sumaL };
}

// Awaryjne lub zwykłe dolanie paliwa w trakcie gry (np. darmowa rezerwa na starcie, gdy gracza nie stać na paliwo).
export function dolejPaliwo(s, litry) {
    if (!s.konf || !(litry > 0)) return;
    s.litry = Math.min(s.konf.pojemnoscL, s.litry + litry);
    s.opary = 0; s.mocFaktor = 1; s.koniec = false; aktualizujPoziom(s);
}
