// skrzynia.js – skrzynia biegów, reduktor i obroty silnika (logika układu przeniesienia napędu).
// Nie zawiera fizyki jazdy: main.js pyta tylko o EFEKTYWNE PRZEŁOŻENIE g (gPrzod / gWsteczny) i mnoży/dzieli nim
// siłę napędową i limity prędkości. g = 1 oznacza dokładnie dotychczasowe zachowanie pojazdu.
//
// Model: przełożenie względne. W pliku pojazdu podaje się RZECZYWISTE przełożenia biegów (np. 3.8, 2.2, 1.4, 1.0),
// a bieg odniesienia (biegOdniesienia) to ten, na którym obowiązują liczby z reszty pliku (mocSilnika,
// maxPredkoscObwoduKola, maxPredkoscWPrzod/Tyl). Dla biegu i: g = przelozenie_i / przelozenie_odniesienia.
// Reduktor mnoży g wszystkich biegów przez stałą (więcej momentu, mniejsza prędkość), jak zakres terenowy w 4x4.
//
// Sekcja "skrzynia" w pojazd.json (cała opcjonalna; brak = jeden bieg g = 1, bez reduktora i przerwy):
//   przelozeniaBiegow   lista liczb > 0 (1..10 biegów), np. [3.8, 2.2, 1.4, 1.0]
//   biegOdniesienia     numer biegu od 1 (domyślnie ostatni)
//   przelozenieWsteczne liczba > 0 (domyślnie jak bieg odniesienia, czyli g = 1)
//   czasZmianyBiegu     s, przerwa w napędzie przy zmianie (domyślnie 0)
//   biegStartowy        numer biegu po starcie próby (domyślnie 1)
//   reduktor            { przelozenie > 0, maxPredkoscZmianyKmh >= 0 } albo brak / null = pojazd bez reduktora
//   automat             { obrotyWGore, obrotyWDol } progi obrotów 0..1 (domyślnie 0.75 i 0.35)
//   obrotyJalowe        0..0.5 (domyślnie 0.15)

export const DOMYSLNIE_AUTOMAT = true;              // skrzynia automatyczna po starcie (klawisz T przełącza)
const MIN_CZAS_MIEDZY_ZMIANAMI_AUTOMATU = 30;       // klatki (0,5 s): zapobiega "polowaniu" biegów
const OBROTY_SPRZEGLA = 0.35;                        // jak wysoko gaz podnosi obroty przy ruszaniu (poniżej obrotów kół)
const TAU_OBROTOW_GORA = 0.10, TAU_OBROTOW_DOL = 0.25;   // s: bezwładność obrotów silnika
const DOZWOLONE = ['przelozeniaBiegow', 'biegOdniesienia', 'przelozenieWsteczne', 'czasZmianyBiegu', 'biegStartowy', 'reduktor', 'automat', 'obrotyJalowe'];

function blad(id, tekst) { return new Error(`Pojazd "${id}": skrzynia: ${tekst}`); }
const liczba = (x) => typeof x === 'number' && Number.isFinite(x);

// Sprawdza i normalizuje sekcję "skrzynia" (null / undefined = ustawienia domyślne). Zwraca NOWY obiekt (bez wspólnych referencji).
export function przygotujSkrzynie(dane, id = '?', moment = null) {
    if (dane === undefined || dane === null) dane = {};
    if (typeof dane !== 'object' || Array.isArray(dane)) throw blad(id, 'sekcja powinna być obiektem');
    for (const k of Object.keys(dane)) if (!DOZWOLONE.includes(k)) throw blad(id, `nieznane pole "${k}" (literówka?)`);

    let przelozenia = [1];
    if (dane.przelozeniaBiegow !== undefined) {
        const l = dane.przelozeniaBiegow;
        if (!Array.isArray(l) || l.length < 1 || l.length > 10) throw blad(id, 'przelozeniaBiegow musi być listą 1..10 liczb');
        if (!l.every(x => liczba(x) && x > 0)) throw blad(id, 'przelozeniaBiegow: każde przełożenie musi być liczbą większą od 0');
        przelozenia = l.slice();
    }
    const n = przelozenia.length;
    let ref = n;
    if (dane.biegOdniesienia !== undefined) {
        if (!Number.isInteger(dane.biegOdniesienia) || dane.biegOdniesienia < 1 || dane.biegOdniesienia > n) throw blad(id, `biegOdniesienia musi być liczbą całkowitą od 1 do ${n}`);
        ref = dane.biegOdniesienia;
    }
    let wsteczne = przelozenia[ref - 1];
    if (dane.przelozenieWsteczne !== undefined) {
        if (!liczba(dane.przelozenieWsteczne) || dane.przelozenieWsteczne <= 0) throw blad(id, 'przelozenieWsteczne musi być liczbą większą od 0');
        wsteczne = dane.przelozenieWsteczne;
    }
    let czas = 0;
    if (dane.czasZmianyBiegu !== undefined) {
        if (!liczba(dane.czasZmianyBiegu) || dane.czasZmianyBiegu < 0 || dane.czasZmianyBiegu > 3) throw blad(id, 'czasZmianyBiegu musi być liczbą od 0 do 3 (sekundy)');
        czas = dane.czasZmianyBiegu;
    }
    let start = 1;
    if (dane.biegStartowy !== undefined) {
        if (!Number.isInteger(dane.biegStartowy) || dane.biegStartowy < 1 || dane.biegStartowy > n) throw blad(id, `biegStartowy musi być liczbą całkowitą od 1 do ${n}`);
        start = dane.biegStartowy;
    }
    let reduktor = null;
    if (dane.reduktor !== undefined && dane.reduktor !== null) {
        const r = dane.reduktor;
        if (typeof r !== 'object' || Array.isArray(r)) throw blad(id, 'reduktor powinien być obiektem albo null');
        for (const k of Object.keys(r)) if (!['przelozenie', 'maxPredkoscZmianyKmh'].includes(k)) throw blad(id, `reduktor: nieznane pole "${k}"`);
        if (!liczba(r.przelozenie) || r.przelozenie <= 0) throw blad(id, 'reduktor.przelozenie musi być liczbą większą od 0');
        const mp = r.maxPredkoscZmianyKmh === undefined ? 3 : r.maxPredkoscZmianyKmh;
        if (!liczba(mp) || mp < 0) throw blad(id, 'reduktor.maxPredkoscZmianyKmh musi być liczbą >= 0');
        reduktor = { przelozenie: r.przelozenie, maxPredkoscZmianyKmh: mp };
    }
    let automat = { obrotyWGore: 0.75, obrotyWDol: 0.35 };
    if (dane.automat !== undefined) {
        const a = dane.automat;
        if (!a || typeof a !== 'object' || Array.isArray(a)) throw blad(id, 'automat powinien być obiektem');
        for (const k of Object.keys(a)) if (!['obrotyWGore', 'obrotyWDol'].includes(k)) throw blad(id, `automat: nieznane pole "${k}"`);
        const g = a.obrotyWGore === undefined ? automat.obrotyWGore : a.obrotyWGore;
        const d = a.obrotyWDol === undefined ? automat.obrotyWDol : a.obrotyWDol;
        if (!liczba(g) || !liczba(d) || !(d > 0 && d < g && g <= 1)) throw blad(id, 'automat: wymagane 0 < obrotyWDol < obrotyWGore <= 1');
        automat = { obrotyWGore: g, obrotyWDol: d };
    }
    let jalowe = moment ? moment.obrotyJalowe : 0.15;     // z krzywą momentu obroty jałowe pochodzą z "momentSilnika.obrotyJaloweRpm"
    if (dane.obrotyJalowe !== undefined) {
        if (moment) throw blad(id, 'obrotyJalowe nie łącz z sekcją momentSilnika: podaj obrotyJaloweRpm w momentSilnika');
        if (!liczba(dane.obrotyJalowe) || dane.obrotyJalowe < 0 || dane.obrotyJalowe > 0.5) throw blad(id, 'obrotyJalowe musi być liczbą od 0 do 0.5');
        jalowe = dane.obrotyJalowe;
    }
    return { przelozenia, biegOdniesienia: ref, przelozenieWsteczne: wsteczne, czasZmianyBiegu: czas, biegStartowy: start, reduktor, automat, obrotyJalowe: jalowe };
}

// --- STAN PRZEKŁADNI (jeden obiekt, tworzony raz, potem tylko modyfikowany) ---
export function nowyStanPrzekladni(skrz) {
    const st = { bieg: 1, reduktor: false, automat: DOMYSLNIE_AUTOMAT, przerwa: 0, czasOdZmiany: 1e9,
        obroty: 0, obrotyKol: 0, obrotyKolPot: 0, moment: 0, gPrzod: 1, gWsteczny: 1, komunikat: '', komunikatCzas: 0, mnoznikPrzerwy: 1 };
    resetujPrzekladnie(st, skrz);
    st.automat = DOMYSLNIE_AUTOMAT;
    return st;
}
// Nowa próba / nowy pojazd: bieg startowy, reduktor wyłączony, silnik na obrotach jałowych. Tryb automat/ręczna zostaje wybór gracza.
export function resetujPrzekladnie(st, skrz) {
    st.bieg = skrz.biegStartowy; st.reduktor = false; st.przerwa = 0; st.czasOdZmiany = 1e9;
    st.obroty = skrz.obrotyJalowe; st.obrotyKol = 0; st.moment = 0; st.komunikat = ''; st.komunikatCzas = 0;
    przeliczPrzelozenia(st, skrz);
}
export function przelozenieBiegu(skrz, bieg, reduktorWl) {
    return (skrz.przelozenia[bieg - 1] / skrz.przelozenia[skrz.biegOdniesienia - 1]) * (reduktorWl && skrz.reduktor ? skrz.reduktor.przelozenie : 1);
}
function przeliczPrzelozenia(st, skrz) {
    const red = st.reduktor && skrz.reduktor ? skrz.reduktor.przelozenie : 1;
    st.gPrzod = st.bieg >= 1 ? przelozenieBiegu(skrz, st.bieg, st.reduktor) : red;   // w luzie g nie ma znaczenia (napęd odcięty)
    st.gWsteczny = (skrz.przelozenieWsteczne / skrz.przelozenia[skrz.biegOdniesienia - 1]) * red;
}
function komunikat(st, tekst) { st.komunikat = tekst; st.komunikatCzas = 120; }   // ok. 2 s
function zacznijPrzerwe(st, skrz) { st.przerwa = skrz.czasZmianyBiegu * 60 * st.mnoznikPrzerwy; st.czasOdZmiany = 0; }   // mnoznikPrzerwy > 1: zużyte synchronizatory (uszkodzenia.js)

// Napęd przekazywany na koła? (nie w luzie i nie w trakcie zmiany biegu)
export function napedAktywny(st) { return st.bieg !== 0 && st.przerwa <= 0; }

// Ręczna zmiana biegu: kierunek +1 (w górę) / -1 (w dół). Z luzu +1 daje bieg 1, z biegu 1 kierunek -1 daje luz.
// Przy automacie ręcznie można tylko wejść z luzu na bieg 1 i wrócić do luzu.
export function zmienBieg(st, skrz, kierunek) {
    const n = skrz.przelozenia.length;
    let nowy = st.bieg + kierunek;
    if (nowy < 0 || nowy > n) return false;
    if (st.automat && !(st.bieg === 0 || nowy === 0)) return false;
    st.bieg = nowy; zacznijPrzerwe(st, skrz); przeliczPrzelozenia(st, skrz);
    return true;
}
export function przelaczLuz(st, skrz) {
    st.bieg = st.bieg === 0 ? skrz.biegStartowy : 0;
    zacznijPrzerwe(st, skrz); przeliczPrzelozenia(st, skrz);
    return true;
}
export function przelaczAutomat(st) { st.automat = !st.automat; komunikat(st, st.automat ? 'Skrzynia: automat' : 'Skrzynia: ręczna'); return st.automat; }
// Reduktor: tylko w pojazdach, które go mają, i tylko przy małej prędkości (jak w prawdziwym aucie: na postoju).
export function przelaczReduktor(st, skrz, predkoscKmh) {
    if (!skrz.reduktor) { komunikat(st, 'Ten pojazd nie ma reduktora'); return false; }
    if (predkoscKmh > skrz.reduktor.maxPredkoscZmianyKmh) { komunikat(st, `Reduktor: zatrzymaj się (poniżej ${skrz.reduktor.maxPredkoscZmianyKmh} km/h)`); return false; }
    st.reduktor = !st.reduktor; zacznijPrzerwe(st, skrz); przeliczPrzelozenia(st, skrz);
    komunikat(st, st.reduktor ? 'Reduktor: WŁĄCZONY' : 'Reduktor: wyłączony');
    return true;
}

// Wywoływane w każdym kroku fizyki.
// we = { gaz, wsteczny, predkoscObwodowa (px/klatkę, średnia ważona kół napędzanych), predkoscAuta (|vx|, opcjonalnie; dla automatu), maxObwod (maxPredkoscObwoduKola) }
export function aktualizujPrzekladnie(st, skrz, dt, we) {
    if (st.przerwa > 0) st.przerwa = Math.max(0, st.przerwa - dt);
    if (st.komunikatCzas > 0) { st.komunikatCzas -= dt; if (st.komunikatCzas <= 0) st.komunikat = ''; }
    st.czasOdZmiany += dt;

    const jazdaWstecz = !(we.gaz > 0) && we.wsteczny > 0;
    const gAkt = jazdaWstecz ? st.gWsteczny : st.gPrzod;
    const napedzaSilnik = napedAktywny(st);
    // obroty wynikające z prędkości kół (1 = limit prędkości obwodowej na tym przełożeniu)
    st.obrotyKolPot = Math.min(1.5, we.predkoscObwodowa * gAkt / we.maxObwod);   // także gdy napęd odcięty (luz / przerwa): do oceny zmiany biegu
    st.obrotyKol = napedzaSilnik ? st.obrotyKolPot : 0;

    // automat (tylko jazda do przodu na biegach 1..n)
    const n = skrz.przelozenia.length;
    if (st.automat && st.bieg >= 1 && n > 1 && st.przerwa <= 0 && !jazdaWstecz && st.czasOdZmiany > MIN_CZAS_MIEDZY_ZMIANAMI_AUTOMATU) {
        const g = st.gPrzod, a = skrz.automat;
        // przy włączonym ograniczniku obrotów (we.limitObrotow, 0 = brak) automat zmienia bieg w górę przed limitem, inaczej auto utknęłoby na ograniczniku
        const gora = we.limitObrotow > 0 ? Math.min(a.obrotyWGore, Math.max(a.obrotyWDol + 0.05, we.limitObrotow - 0.04)) : a.obrotyWGore;
        // decyzje automatu oparte na prędkości auta względem podłoża (nie na obracających się w powietrzu / buksujących kołach)
        const obr = Math.min(1.5, (we.predkoscAuta === undefined ? we.predkoscObwodowa : we.predkoscAuta) * g / we.maxObwod);
        if (st.bieg < n && obr > gora) {
            const po = obr * przelozenieBiegu(skrz, st.bieg + 1, st.reduktor) / g;
            if (po > a.obrotyWDol) { st.bieg++; zacznijPrzerwe(st, skrz); przeliczPrzelozenia(st, skrz); }
        } else if (st.bieg > 1 && obr < a.obrotyWDol * (we.gaz > 0.5 ? 0.6 : 1)) {   // pod gazem redukcja później (kick-down dopiero przy dużym spadku obrotów)
            const po = obr * przelozenieBiegu(skrz, st.bieg - 1, st.reduktor) / g;
            if (po < gora * 0.95) { st.bieg--; zacznijPrzerwe(st, skrz); przeliczPrzelozenia(st, skrz); }
        }
    }

    // obroty silnika: za kołami, ale gaz podnosi je ponad obroty kół (ruszanie ze sprzęgłem); w luzie / przy zmianie biegu silnik kręci się swobodnie
    const swobodny = !napedAktywny(st);
    let wolne = skrz.obrotyJalowe + Math.max(we.gaz, we.wsteczny) * (1 - skrz.obrotyJalowe) * (swobodny ? 1 : OBROTY_SPRZEGLA);
    if (we.limitObrotow > 0) wolne = Math.min(wolne, Math.max(skrz.obrotyJalowe, we.limitObrotow));   // ogranicznik działa także na silnik kręcony na luzie / podczas zmiany biegu
    const cel = Math.min(1, Math.max(st.obrotyKol, wolne));
    const tau = cel > st.obroty ? TAU_OBROTOW_GORA : TAU_OBROTOW_DOL;
    st.obroty += (cel - st.obroty) * (1 - Math.exp(-dt / (60 * tau)));
}

// Komunikat dla gracza (ok. 2 s), np. z main.js, gdy klawisz nic nie zrobił.
export function pokazKomunikat(st, tekst) { komunikat(st, tekst); }

// --- KRZYWA MOMENTU SILNIKA (sekcja "momentSilnika" w pojazd.json; opcjonalna) ---
// { obrotyMaxRpm, obrotyJaloweRpm, punkty: [[obr/min, Nm], ...] }  (obroty rosnąco). Gra normalizuje krzywą do maksimum (=1):
// siła napędowa = mocSilnika * g * momentWzgledny(...), więc mocSilnika to siła w szczycie momentu. Poniżej pierwszego punktu
// moment = wartość pierwszego punktu, powyżej ostatniego = wartość ostatniego (ostatni punkt: 0 przy obrotyMaxRpm = ogranicznik obrotów).
const POLA_MOMENTU = ['obrotyMaxRpm', 'obrotyJaloweRpm', 'punkty'];
const ROZMIAR_TABELI = 1000;
function bladM(id, tekst) { return new Error(`Pojazd "${id}": momentSilnika: ${tekst}`); }
export function przygotujMoment(dane, id = '?') {
    if (dane === undefined || dane === null) return null;
    if (typeof dane !== 'object' || Array.isArray(dane)) throw bladM(id, 'sekcja powinna być obiektem');
    for (const k of Object.keys(dane)) if (!POLA_MOMENTU.includes(k)) throw bladM(id, `nieznane pole "${k}" (literówka?)`);
    const maxRpm = dane.obrotyMaxRpm, jaloweRpm = dane.obrotyJaloweRpm, pkt = dane.punkty;
    if (!liczba(maxRpm) || maxRpm <= 0) throw bladM(id, 'obrotyMaxRpm musi być liczbą większą od 0');
    if (!liczba(jaloweRpm) || jaloweRpm <= 0 || jaloweRpm >= maxRpm) throw bladM(id, 'obrotyJaloweRpm musi być liczbą większą od 0 i mniejszą od obrotyMaxRpm');
    if (!Array.isArray(pkt) || pkt.length < 2) throw bladM(id, 'punkty: potrzebne co najmniej 2 punkty [obr/min, Nm]');
    let szczyt = 0;
    for (let i = 0; i < pkt.length; i++) {
        const q = pkt[i];
        if (!Array.isArray(q) || q.length !== 2 || !liczba(q[0]) || !liczba(q[1])) throw bladM(id, `punkt ${i + 1} powinien mieć postać [obr/min, Nm] (dwie liczby)`);
        if (q[0] < 0 || q[1] < 0) throw bladM(id, `punkt ${i + 1}: obroty i moment nie mogą być ujemne`);
        if (i > 0 && !(q[0] > pkt[i - 1][0])) throw bladM(id, `punkt ${i + 1}: obroty muszą rosnąć (poprzedni punkt ma ${pkt[i - 1][0]})`);
        if (q[1] > szczyt) szczyt = q[1];
    }
    if (!(szczyt > 0)) throw bladM(id, 'przynajmniej jeden punkt musi mieć moment większy od 0');
    if (pkt[pkt.length - 1][0] > maxRpm) throw bladM(id, 'ostatni punkt ma więcej obrotów niż obrotyMaxRpm');
    // tabela: moment względny (0..1) dla obrotów znormalizowanych 0..1 (= obr/min / obrotyMaxRpm); interpolacja liniowa
    const tabela = new Float64Array(ROZMIAR_TABELI + 1);
    let j = 0;
    for (let i = 0; i <= ROZMIAR_TABELI; i++) {
        const rpm = (i / ROZMIAR_TABELI) * maxRpm;
        while (j < pkt.length - 2 && rpm > pkt[j + 1][0]) j++;
        let nm;
        if (rpm <= pkt[0][0]) nm = pkt[0][1];
        else if (rpm >= pkt[pkt.length - 1][0]) nm = pkt[pkt.length - 1][1];
        else { const a = pkt[j], b = pkt[j + 1]; nm = a[1] + (b[1] - a[1]) * (rpm - a[0]) / (b[0] - a[0]); }
        tabela[i] = nm / szczyt;
    }
    return { obrotyMaxRpm: maxRpm, obrotyJaloweRpm: jaloweRpm, obrotyJalowe: jaloweRpm / maxRpm, szczytNm: szczyt, tabela };
}
// Moment względny 0..1 dla obrotów znormalizowanych (0..1; poza zakresem obcinane do brzegów tabeli).
export function momentWzgledny(moment, obroty) {
    const x = Math.min(1, Math.max(0, obroty)) * ROZMIAR_TABELI;
    const i = Math.floor(x), f = x - i;
    return i >= ROZMIAR_TABELI ? moment.tabela[ROZMIAR_TABELI] : moment.tabela[i] + (moment.tabela[i + 1] - moment.tabela[i]) * f;
}
