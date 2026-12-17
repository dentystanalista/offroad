
/*
 * TEREN 4: KAMIENISTE GÓRY
 *
 * Dlugosc: 7000 m = 350 000 px
 * Skala: 50 px = 1 m
 *
 * Charakter:
 * - nieustanna wspinaczka gorska,
 * - coraz wieksze nachylenie w kazdym kolejnym kilometrze,
 * - dlugie i strome podjazdy,
 * - kamieniste polki,
 * - krotkie progi skalne,
 * - techniczne fragmenty wymagajace wolnej jazdy,
 * - wymagajacy final na duzej wysokosci.
 *
 * Materialy:
 * - zwir
 * - skala
 *
 * Eksporty:
 * - opisTerenu
 * - wysokoscTerenu(x)
 * - rodzajPodloza(x)
 *
 * Brak zmian w fizyce pojazdow.
 */

export const opisTerenu = {
    nazwa: 'Kamieniste góry',
    opis: 'Wysokogórska wspinaczka po stromych żwirowych drogach i skalnych półkach.',
    motyw: 'skala',
	dlugoscM: 7000
};

const Y_BAZOWE = 360;
const KONIEC_TRASY = 350000;

// --------------------------------------------------
// FUNKCJE POMOCNICZE
// --------------------------------------------------

function ogranicz(v, min, max) {
    return Math.max(min, Math.min(max, v));
}

function gladkiePrzejscie(a, b, x) {
    const t = ogranicz((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
}

// --------------------------------------------------
// NACHYLENIE BAZOWE
// --------------------------------------------------

/*
 * Nachylenie rosnie z kazdym kilometrem.
 *
 * Wartosc oznacza stosunek wzrostu wysokosci
 * do dlugosci poziomej.
 *
 * Przyklad:
 * 0.10 = 10% nachylenia.
 *
 * Na granicach kilometrow nachylenie przechodzi
 * gladko do kolejnego poziomu.
 */

const NACHYLENIA = [
    0.035,
    0.050,
    0.070,
    0.090,
    0.110,
    0.130,
    0.150,
    0.170
];

const DLUGOSC_KILOMETRA = 50000;

function profilBazowy(d) {
    let wynik = 0;

    for (let i = 0; i < 7; i++) {
        const poczatek = i * DLUGOSC_KILOMETRA;
        const dlugosc = DLUGOSC_KILOMETRA;

        const lokalneX = ogranicz(
            d - poczatek,
            0,
            dlugosc
        );

        const t = lokalneX / dlugosc;

        const nachyleniePocz = NACHYLENIA[i];
        const nachylenieKonc = NACHYLENIA[i + 1];

        /*
         * Calkowanie gladkiej zmiany nachylenia.
         * Dzieki temu wysokosc jest ciagla,
         * a nachylenie nie zmienia sie skokowo.
         */

        const calka =
            t * t * t -
            0.5 * t * t * t * t;

        wynik += dlugosc * (
            nachyleniePocz * t +
            (nachylenieKonc - nachyleniePocz) * calka
        );

        if (d <= poczatek + dlugosc) {
            break;
        }
    }

    return wynik;
}

// --------------------------------------------------
// DODATKOWE STROME PODEJSCIA
// --------------------------------------------------

/*
 * Format:
 * [poczatek, koniec, dodatkowa wysokosc]
 *
 * Sa to dluzsze fragmenty, na ktorych
 * nachylenie wyraznie wzrasta.
 *
 * Po zdobyciu danego fragmentu droga
 * nie opada z powrotem.
 */

const STROME_PODEJSCIA = [

    // 0-1000 m
    [18000, 26000, 180],

    // 1000-2000 m
    [65000, 73000, 300],

    // 2000-3000 m
    [108000, 117000, 380],

    // 3000-4000 m
    [155000, 164000, 500],

    // 4000-5000 m
    [205000, 214000, 620],

    // 5000-6000 m
    [258000, 267000, 750],

    // 6000-7000 m
    [312000, 322000, 900]
];

function profilStromychPodejsc(x) {
    let wynik = 0;

    for (let i = 0; i < STROME_PODEJSCIA.length; i++) {
        const p = STROME_PODEJSCIA[i];

        wynik += p[2] * gladkiePrzejscie(
            p[0],
            p[1],
            x
        );
    }

    return wynik;
}

// --------------------------------------------------
// KROTKIE PROGI SKALNE
// --------------------------------------------------

/*
 * Format:
 * [poczatek, koniec, wysokosc]
 *
 * Krotkie, zaokraglone stopnie skalne.
 *
 * Ich wysokosc pozostaje po przejechaniu progu,
 * dlatego nie tworza zjazdow.
 *
 * Wymuszaja ostrozna jazde i obciazaja
 * zawieszenie przy zbyt duzej predkosci.
 */

const PROGI_SKALNE = [

    // 0-1000 m: pojedyncze kamienie
    [9000, 9120, 8],
    [12500, 12700, 10],
    [31000, 31200, 12],
    [39000, 39200, 9],

    // 1000-2000 m
    [57000, 57200, 12],
    [61000, 61200, 15],
    [79000, 79250, 14],
    [92000, 92200, 12],

    // 2000-3000 m
    [103000, 103200, 16],
    [119000, 119250, 18],
    [130000, 130220, 14],
    [143000, 143250, 18],

    // 3000-4000 m
    [153000, 153220, 18],
    [169000, 169250, 20],
    [178000, 178250, 17],
    [191000, 191250, 22],

    // 4000-5000 m
    [203000, 203250, 20],
    [220000, 220250, 22],
    [231000, 231300, 24],
    [244000, 244250, 20],

    // 5000-6000 m
    [254000, 254250, 22],
    [271000, 271300, 24],
    [283000, 283250, 26],
    [296000, 296300, 24],

    // 6000-7000 m
    [308000, 308300, 25],
    [326000, 326300, 28],
    [334000, 334300, 26],
    [342000, 342350, 30]
];

function profilProgowSkalnych(x) {
    let wynik = 0;

    for (let i = 0; i < PROGI_SKALNE.length; i++) {
        const p = PROGI_SKALNE[i];

        wynik += p[2] * gladkiePrzejscie(
            p[0],
            p[1],
            x
        );
    }

    return wynik;
}

// --------------------------------------------------
// NIEROWNOSCI SKALNE
// --------------------------------------------------

/*
 * Drobniejsze nierownosci wystepujace
 * glownie na skalnych odcinkach.
 *
 * Kazda nierownosc jest niewielkim,
 * zaokraglonym progiem prowadzacym w gore.
 */

const NIEROWNOSCI = [

    [22000, 22200, 5],
    [27000, 27180, 7],
    [44000, 44200, 6],

    [54000, 54200, 7],
    [84000, 84200, 8],
    [97000, 97200, 7],

    [112000, 112200, 8],
    [135000, 135200, 9],
    [147000, 147200, 8],

    [160000, 160200, 9],
    [183000, 183200, 10],
    [196000, 196200, 9],

    [211000, 211200, 10],
    [236000, 236200, 11],
    [249000, 249200, 10],

    [263000, 263200, 11],
    [288000, 288200, 12],
    [301000, 301200, 11],

    [317000, 317200, 12],
    [330000, 330200, 13],
    [338000, 338200, 12]
];

function profilNierownosci(x) {
    let wynik = 0;

    for (let i = 0; i < NIEROWNOSCI.length; i++) {
        const p = NIEROWNOSCI[i];

        wynik += p[2] * gladkiePrzejscie(
            p[0],
            p[1],
            x
        );
    }

    return wynik;
}
function falowanieSkalne(x, d) {

    // Stopniowo mocniejsza tarka na kolejnych kilometrach.
    const postep = ogranicz(d / 350000, 0, 1);
    const amplituda = 5 + postep * 2;

    // Dwie fale o różnych długościach.
    const falaGlowna =
        Math.sin(x / 700 * Math.PI * 2) * amplituda;

    const falaDrobna =
        Math.sin(x / 380 * Math.PI * 2) * amplituda * 0.30;

    return falaGlowna + falaDrobna;
}
// --------------------------------------------------
// STREFY MATERIALOW
// --------------------------------------------------

/*
 * Format:
 * [poczatek X, koniec X, material]
 *
 * Wylacznie zwir i skala.
 *
 * Zwir wystepuje na szerszych drogach
 * i nieco spokojniejszych fragmentach.
 *
 * Skala dominuje na stromych podejsciach
 * i technicznych polkach.
 */

const STREFY_PODLOZA = [

    [0,      18000,  'zwir'],
    [18000,  45000,  'skala'],
    [45000,  65000,  'zwir'],
    [65000,  100000, 'skala'],

    [100000, 115000, 'zwir'],
    [115000, 150000, 'skala'],
    [150000, 170000, 'zwir'],
    [170000, 205000, 'skala'],

    [205000, 220000, 'zwir'],
    [220000, 255000, 'skala'],
    [255000, 270000, 'zwir'],
    [270000, 305000, 'skala'],

    [305000, 320000, 'zwir'],
    [320000, 350000, 'skala']
];

// --------------------------------------------------
// GLOWNA GEOMETRIA TERENU
// --------------------------------------------------

export function wysokoscTerenu(x) {

    // Plaski obszar startowy.
    if (x <= 400) {
        return Y_BAZOWE;
    }

    // Po koncu trasy zachowujemy ostatnia wysokosc.
    const d = ogranicz(
        x - 400,
        0,
        KONIEC_TRASY - 400
    );

    const pozycja = d + 400;

    // Podstawowa wspinaczka.
    const podstawa = profilBazowy(d);

    // Dlugie, coraz trudniejsze podjazdy.
    const stromePodejscia =
        profilStromychPodejsc(pozycja);

    // Krotkie progi skalne.
    const progi =
        profilProgowSkalnych(pozycja);

    // Drobniejsze nierownosci.
    const nierownosci =
        profilNierownosci(pozycja);
		
	const tarka = 
		falowanieSkalne (pozycja, d );

    const wysokosc =
        podstawa +
        stromePodejscia +
        progi +
        nierownosci + 
		tarka;
		

    return Y_BAZOWE - wysokosc;
}

// --------------------------------------------------
// RODZAJ PODLOZA
// --------------------------------------------------

export function rodzajPodloza(x) {

    for (let i = 0; i < STREFY_PODLOZA.length; i++) {
        const strefa = STREFY_PODLOZA[i];

        if (x >= strefa[0] && x < strefa[1]) {
            return strefa[2];
        }
    }

    return 'skala';
}

