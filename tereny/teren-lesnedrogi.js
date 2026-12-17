/*
 * TEREN: POLNE I LESNE DROGI
 * Dlugosc: 5000 m (250 000 px)
 * Skala: 50 px = 1 m
 *
 * Charakter:
 * - poczatek latwy i spokojny,
 * - stopniowo wieksze falowanie,
 * - krotkie progi i wyboje,
 * - trudniejszy odcinek od okolo 3 km,
 * - wymagajacy, ale przejezdny final.
 *
 * Eksporty zgodne z architektura gry:
 * opisTerenu
 * wysokoscTerenu(x)
 * rodzajPodloza(x)
 */

export const opisTerenu = {
    nazwa: 'Polne i leśne drogi',
    opis: 'Wiejskie drogi gruntowe, łagodne pagórki i coraz trudniejsze leśne odcinki.',
    motyw: 'gleba',
	dlugoscM: 5000
};

const Y_BAZOWE = 360;
const KONIEC_TRASY = 250000;

// --------------------------------------------------
// POMOCNICZE FUNKCJE MATEMATYCZNE
// --------------------------------------------------

function ogranicz(v, min, max) {
    return Math.max(min, Math.min(max, v));
}

function gladkiePrzejscie(a, b, x) {
    const t = ogranicz((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
}

function interpoluj(a, b, t) {
    return a + (b - a) * t;
}

// Deterministyczny szum wartosciowy.
// Nie korzysta z Math.random ani ze stanu gry.
function hash(x) {
    let n = Math.imul(x ^ 0x45d9f3b, 0x45d9f3b);
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
    n ^= n >>> 16;

    return (n >>> 0) / 4294967295 * 2 - 1;
}

function szumWartosciowy(x) {
    const i = Math.floor(x);
    const t = x - i;
    const gladkieT = t * t * (3 - 2 * t);

    return interpoluj(hash(i), hash(i + 1), gladkieT);
}

// --------------------------------------------------
// PROFIL TRUDNOSCI
// --------------------------------------------------

function poziomTrudnosci(d) {
    if (d < 50000) {
        return interpoluj(0.15, 0.25, d / 50000);
    }

    if (d < 100000) {
        return interpoluj(0.25, 0.40, (d - 50000) / 50000);
    }

    if (d < 150000) {
        return interpoluj(0.40, 0.65, (d - 100000) / 50000);
    }

    if (d < 200000) {
        return interpoluj(0.65, 0.82, (d - 150000) / 50000);
    }

    return interpoluj(0.82, 1.0, (d - 200000) / 50000);
}

// --------------------------------------------------
// LOKALNE PRZESZKODY
// --------------------------------------------------
//
// Format:
// [srodek X, polowa dlugosci, wysokosc]
// Dodatnia wysokosc = wzniesienie.
// Ujemna wysokosc = zaglebienie.
//
// Ksztalt jest gladki i ciagly.
// Tablica tworzona tylko raz przy imporcie modulu.

const PRZESZKODY = [

    // 0-1000 m: male, sporadyczne nierownosci
    [18000, 55, 7],
    [32500, 75, 9],
    [46500, 65, -7],

    // 1000-2000 m: pierwsze wyrazniejsze progi
    [62500, 65, 11],
    [75500, 90, -10],
    [89500, 75, 13],

    // 2000-3000 m: coraz bardziej nierowna droga
    [108000, 95, 14],
    [119000, 80, -13],
    [132000, 110, 17],
    [144000, 90, 12],

    // 3000-4000 m: trudniejszy odcinek lesny
    [153000, 150, 23],
    [158000, 100, -16],
    [169000, 180, 28],
    [177000, 110, -18],
    [188000, 160, 25],

    // 4000-5000 m: wymagajacy final
    [203000, 180, 28],
    [211000, 130, -20],
    [220000, 200, 32],
    [230000, 150, -22],
    [239000, 190, 30],
    [246000, 140, 20]
];

// --------------------------------------------------
// OBLICZANIE WPLYWU LOKALNYCH PRZESZKOD
// --------------------------------------------------

function wplywPrzeszkod(x) {
    let wynik = 0;

    for (let i = 0; i < PRZESZKODY.length; i++) {
        const p = PRZESZKODY[i];

        const t = (x - p[0]) / p[1];

        if (Math.abs(t) < 1) {
            // Polcosinus: lagodne wejscie i zejscie.
            wynik += p[2] * 0.5 * (1 + Math.cos(Math.PI * t));
        }
    }

    return wynik;
}

// --------------------------------------------------
// GEOMETRIA TERENU
// --------------------------------------------------

export function wysokoscTerenu(x) {

    // Obszar startowy musi byc idealnie plaski.
    if (x <= 400) {
        return Y_BAZOWE;
    }

    // Poza koncem trasy teren pozostaje stabilny.
    const d = Math.min(x - 400, KONIEC_TRASY - 400);

    const trudnosc = poziomTrudnosci(d);

    // Stopniowe wlaczanie nierownosci.
    const rozwojTerenu = gladkiePrzejscie(0, 6000, d);

    // --------------------------------------------------
    // 1. MAKROPROFIL - LAGODNE PAGORKI
    // --------------------------------------------------

    const pagorki =
        Math.sin(d / 19000 * Math.PI * 2) * 42 +
        Math.sin(d / 10500 * Math.PI * 2) * 14;

    // --------------------------------------------------
    // 2. DROBNE FALOWANIE DROGI
    // --------------------------------------------------

    const amplitudaFal = interpoluj(2.5, 9, trudnosc);

    const fale =
        Math.sin(d / 1300) * amplitudaFal +
        Math.sin(d / 620) * amplitudaFal * 0.42;

    // --------------------------------------------------
    // 3. NIEREGULARNOSCI NATURALNE
    // --------------------------------------------------

    const amplitudaSzum = interpoluj(1.0, 3.5, trudnosc);

    const nieregularnosci =
        szumWartosciowy(d / 450) * amplitudaSzum;

    // --------------------------------------------------
    // 4. DODATKOWE ZROZNICOWANIE POD KONIEC
    // --------------------------------------------------

    const lesneFalowanie =
        Math.sin(d / 390) *
        interpoluj(0.5, 4.0, trudnosc);

    // --------------------------------------------------
    // 5. LOKALNE WYBOJE I PROGI
    // --------------------------------------------------

    const przeszkody = wplywPrzeszkod(d + 400);

    // --------------------------------------------------
    // 6. DLUGI LAGODNY PODJAZD I ZJAZD
    // --------------------------------------------------
    //
    // Podjazd zaczyna sie okolo 1.6 km.
    // Zjazd konczy sie okolo 2.2 km.
    // Maksymalne nachylenie okolo 3 stopni.

    const poczatekPodjazdu = 80000;
    const koniecPodjazdu = 95000;

    const poczatekZjazdu = 105000;
    const koniecZjazdu = 120000;

    const nachylenie = Math.tan(3 * Math.PI / 180);

    const dlugiPodjazd =
        (gladkiePrzejscie(poczatekPodjazdu, poczatekPodjazdu + 2500, d) -
         gladkiePrzejscie(koniecPodjazdu - 2500, koniecPodjazdu, d)) *
        (d - poczatekPodjazdu) * nachylenie;

    const dlugiZjazd =
        (gladkiePrzejscie(poczatekZjazdu, poczatekZjazdu + 2500, d) -
         gladkiePrzejscie(koniecZjazdu - 2500, koniecZjazdu, d)) *
        (d - poczatekZjazdu) * nachylenie;

    // --------------------------------------------------
    // SUMA WSZYSTKICH WARSTW
    // --------------------------------------------------

    const wysokosc =
        Y_BAZOWE
        - rozwojTerenu * (
            pagorki +
            fale +
            nieregularnosci +
            lesneFalowanie +
            przeszkody
        )
        - dlugiPodjazd
        + dlugiZjazd;

    return wysokosc;
}

// --------------------------------------------------
// RODZAJ PODLOZA
// --------------------------------------------------

export function rodzajPodloza(x) {
    return 'gleba';
}