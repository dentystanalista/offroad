/*
 * TEREN 3: BŁOTNISTY LAS
 *
 * Dlugosc: 7000 m = 350 000 px
 * Skala: 50 px = 1 m
 *
 * Charakter:
 * - mokre lesne drogi,
 * - bloto i glebokie koleiny,
 * - dlugie sliskie podjazdy,
 * - korzenie i twarde przeszkody,
 * - coraz trudniejsze bezdroza,
 * - wymagajacy final.
 *
 * Eksporty:
 * opisTerenu
 * wysokoscTerenu(x)
 * rodzajPodloza(x)
 *
 * Materialy fizyczne sa zdefiniowane w rdzeniu gry.
 */

export const opisTerenu = {
    nazwa: 'Błotnisty las',
    opis: 'Mokre leśne bezdroża, błotniste koleiny, korzenie i wymagające podjazdy.',
    motyw: 'blotko',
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

function interpoluj(a, b, t) {
    return a + (b - a) * t;
}

function gladkiePrzejscie(a, b, x) {
    const t = ogranicz((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
}

// Deterministyczny hash.
function hash(x) {
    let n = Math.imul(x ^ 0x45d9f3b, 0x45d9f3b);
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
    n ^= n >>> 16;

    return (n >>> 0) / 4294967295 * 2 - 1;
}

// Gładki szum wartościowy.
function szumWartosciowy(x) {
    const i = Math.floor(x);
    const t = x - i;
    const gladkieT = t * t * (3 - 2 * t);

    return interpoluj(hash(i), hash(i + 1), gladkieT);
}

// --------------------------------------------------
// STOPNIOWANIE TRUDNOŚCI
// --------------------------------------------------

function poziomTrudnosci(d) {
    if (d < 50000) {
        return interpoluj(0.15, 0.30, d / 50000);
    }

    if (d < 100000) {
        return interpoluj(0.30, 0.48, (d - 50000) / 50000);
    }

    if (d < 175000) {
        return interpoluj(0.48, 0.68, (d - 100000) / 75000);
    }

    if (d < 250000) {
        return interpoluj(0.68, 0.84, (d - 175000) / 75000);
    }

    return interpoluj(0.84, 1.0, (d - 250000) / 100000);
}

// --------------------------------------------------
// PROFIL GŁÓWNY - SZEROKIE WZNIESIENIA I DOLINY
// --------------------------------------------------
//
// Format:
// [srodek X, polowa dlugosci, wysokosc]
//
// Dodatnia wysokosc = wzniesienie.
// Ujemna wysokosc = zaglebienie.
//
// Wszystkie przejscia sa gladkie.

const PROFIL_GLOWNY = [

    // 0-1000 m: lagodne falowanie lesnej drogi
    [18000, 4500, 24],
    [34000, 3800, -18],
    [45000, 5000, 32],

    // 1000-2000 m: rozjezdzona droga
    [65000, 6000, 45],
    [82000, 4500, -32],
    [96000, 6500, 55],

    // 2000-3500 m: dluzsze podjazdy i doliny
    [115000, 7000, 70],
    [135000, 5500, -45],
    [151000, 7500, 80],
    [170000, 5500, -48],

    // 3500-5000 m: trudniejsze bezdroza
    [190000, 7000, 85],
    [210000, 6000, -55],
    [230000, 7500, 100],
    [246000, 5500, -60],

    // 5000-7000 m: trudny final
    [270000, 8000, 115],
    [290000, 6500, -75],
    [310000, 8000, 125],
    [335000, 6500, -65]
];

function profilGlowny(x) {
    let wynik = 0;

    for (let i = 0; i < PROFIL_GLOWNY.length; i++) {
        const w = PROFIL_GLOWNY[i];
        const t = (x - w[0]) / w[1];

        if (Math.abs(t) < 1) {
            wynik += w[2] * 0.5 * (1 + Math.cos(Math.PI * t));
        }
    }

    return wynik;
}

// --------------------------------------------------
// DŁUGIE PODJAZDY I ZJAZDY
// --------------------------------------------------
//
// Format:
// [poczatek, koniec podjazdu, koniec szczytu,
//  koniec zjazdu, wysokosc]
//
// Tworzy szerokie wzniesienie o lagodnych przejsciach.

const PODJAZDY = [

    // Pierwsze wyrazniejsze wzniesienie
    [72000, 83000, 88000, 99000, 320],

    // Sekwencja dluzszych wzniesien
    [116000, 128000, 132000, 145000, 420],

    // Trudniejszy podjazd w srodkowej czesci
    [180000, 193000, 198000, 213000, 500],

    // Podjazd w trudniejszym terenie
    [258000, 273000, 278000, 295000, 620],

    // Finałowy dlugi podjazd
    [305000, 320000, 325000, 342000, 850]
];

function profilPodjazdow(x) {
    let wynik = 0;

    for (let i = 0; i < PODJAZDY.length; i++) {
        const p = PODJAZDY[i];

        const podejscie = gladkiePrzejscie(p[0], p[1], x);
        const zejscie = gladkiePrzejscie(p[2], p[3], x);

        wynik += p[4] * (podejscie - zejscie);
    }

    return wynik;
}

// --------------------------------------------------
// KOLEINY I ZAGŁĘBIENIA
// --------------------------------------------------
//
// Format:
// [srodek X, polowa dlugosci, glebokosc]
//
// Ujemna wartosc oznacza zaglebienie.

const KOLEINY = [

    // Pierwsze koleiny
    [52000, 900, -14],
    [60000, 1200, -20],
    [90000, 1400, -24],
    [103000, 1000, -18],

    // Błotniste przejazdy
    [120000, 1500, -25],
    [143000, 1800, -30],
    [162000, 1300, -22],

    // Głębsze koleiny
    [185000, 1600, -32],
    [204000, 1800, -36],
    [223000, 1400, -27],
    [240000, 1900, -38],

    // Najtrudniejsze odcinki
    [265000, 1800, -38],
    [285000, 1500, -42],
    [303000, 1700, -34],
    [329000, 2000, -45]
];

function profilKolein(x) {
    let wynik = 0;

    for (let i = 0; i < KOLEINY.length; i++) {
        const k = KOLEINY[i];
        const t = (x - k[0]) / k[1];

        if (Math.abs(t) < 1) {
            wynik += k[2] * 0.5 * (1 + Math.cos(Math.PI * t));
        }
    }

    return wynik;
}

// --------------------------------------------------
// KORZENIE I TWARDE PRZESZKODY
// --------------------------------------------------
//
// Format:
// [srodek X, polowa dlugosci, wysokosc]
//
// Krotkie, gladkie przeszkody.
// Nie sa pionowymi scianami.

const PRZESZKODY = [

    // Pierwsze korzenie
    [43000, 220, 12],
    [47000, 180, -10],
    [56000, 260, 16],

    // Początek trudniejszych fragmentow
    [105000, 240, 18],
    [110000, 190, -13],
    [132000, 280, 20],

    // Środkowa część
    [155000, 220, 18],
    [174000, 260, -16],
    [187000, 240, 24],
    [198000, 180, -18],
    [218000, 300, 22],
    [232000, 220, 25],

    // Trudne bezdroza
    [255000, 250, 24],
    [269000, 180, -20],
    [280000, 260, 28],
    [294000, 220, -22],
    [312000, 260, 30],
    [323000, 180, -20],
    [337000, 300, 28]
];
const HOPKI = [
    // [srodek X, polowa dlugosci, wysokosc]

    [85000, 650, 30],
    [155000, 700, 35],
    [270000, 750, 40]
];

function profilHopek(x) {
    let wynik = 0;

    for (let i = 0; i < HOPKI.length; i++) {
        const h = HOPKI[i];
        const t = (x - h[0]) / h[1];

        if (Math.abs(t) < 1) {
            wynik += h[2] * 0.5 * (1 + Math.cos(Math.PI * t));
        }
    }

    return wynik;
}
function profilPrzeszkod(x) {
    let wynik = 0;

    for (let i = 0; i < PRZESZKODY.length; i++) {
        const p = PRZESZKODY[i];
        const t = (x - p[0]) / p[1];

        if (Math.abs(t) < 1) {
            wynik += p[2] * 0.5 * (1 + Math.cos(Math.PI * t));
        }
    }

    return wynik;
}

// --------------------------------------------------
// DELIKATNE FALOWANIE LEŚNE
// --------------------------------------------------

function falowanieLesne(d, trudnosc) {
    const amplituda = interpoluj(5, 13, trudnosc);

    // Ograniczenie drobnego falowania
    // w okolicy 2,5-3 km.
    const spokojniejszyFragment =
        1 - 0.75 * (
            gladkiePrzejscie(120000, 125000, d) *
            (1 - gladkiePrzejscie(145000, 150000, d))
        );

    return spokojniejszyFragment * (
        Math.sin(d / 2100) * amplituda +
        Math.sin(d / 1250) * amplituda * 0.35 +
        Math.sin(d / 680) * amplituda * 0.18
    );
}

// --------------------------------------------------
// NIEREGULARNOŚCI NATURALNE
// --------------------------------------------------

function nieregularnosciLesne(d, trudnosc) {
    const amplituda = interpoluj(2, 6, trudnosc);

    return (
        szumWartosciowy(d / 1100) * amplituda +
        szumWartosciowy(d / 380) * amplituda * 0.25
    );
}

// --------------------------------------------------
// STREFY MATERIAŁÓW
// --------------------------------------------------
//
// Format:
// [poczatek X, koniec X, material]
//
// Około 70% trasy stanowi blotko.
// Materialy sa przypisywane strefami.

const STREFY_PODLOZA = [

    [0,      15000,  'gleba'],
    [15000,  55000,  'blotko'],
    [55000,  70000,  'gleba'],

    [70000,  115000, 'blotko'],
    [115000, 130000, 'zwir'],

    [130000, 175000, 'blotko'],
    [175000, 190000, 'gleba'],

    [190000, 200000, 'skala'],
    [200000, 245000, 'blotko'],

    [245000, 260000, 'gleba'],
    [260000, 295000, 'blotko'],

    [295000, 310000, 'zwir'],
    [310000, 350000, 'blotko']
];
const PROGI_SKALNE = [
    // [srodek X, polowa dlugosci, wysokosc]
    [191500, 300, 30],
    [194000, 400, -24],
    [196200, 320, 38],
    [198300, 350, -30]
];

function profilSkalny(x) {
    let wynik = 0;

    for (let i = 0; i < PROGI_SKALNE.length; i++) {
        const p = PROGI_SKALNE[i];
        const t = (x - p[0]) / p[1];

        if (Math.abs(t) < 1) {
            wynik += p[2] * 0.5 * (1 + Math.cos(Math.PI * t));
        }
    }

    // Mocna, ale ograniczona do skalnego odcinka tarka.
    const wlaczenie =
        gladkiePrzejscie(190000, 190800, x) *
        (1 - gladkiePrzejscie(199200, 200000, x));

    const tarka =
        Math.sin(x / 430 * Math.PI * 2) * 11 +
        Math.sin(x / 260 * Math.PI * 2) * 7;

    return wynik + wlaczenie * tarka;
}
// --------------------------------------------------
// URÓŻNICOWANIE TRASY: HOPKI-RAMPY, DOŁY I WYBOJE
// --------------------------------------------------
//
// Wszystkie dane podane w METRACH od startu (1 m = 50 px),
// wysokosci / glebokosci w pikselach (50 px = 1 m).
// Wolny przejazd = bezpiecznie. Duza predkosc = skok,
// twarde ladowanie, mocne obciazenie zawieszenia.

const M = 50;

// Rampa i uskok: [metr startu, dlugosc wjazdu m, wysokosc px, dlugosc zjazdu m]
const RAMPY = [
    [520,  7,  22, 2.5],
    [980,  7,  26, 2.5],
    [1650, 8,  30, 2.5],
    [2050, 8,  32, 3],
    [2750, 8,  34, 3],
    [3150, 9,  36, 3],
    [3450, 9,  38, 3],
    [4350, 9,  40, 3],
    [4750, 8,  42, 3],
    [5150, 9,  44, 3],
    [5550, 9,  46, 3],
    [5900, 10, 48, 3.5],
    [6250, 10, 50, 3.5],
    [6650, 10, 52, 3.5]
];

// Doly: [srodek m, polowa dlugosci m, glebokosc px]
const DOLY = [
    [790,  3.5, 24],
    [1320, 4,   28],
    [1800, 3.5, 28],
    [2420, 4,   30],
    [2900, 4,   32],
    [3300, 4,   34],
    [4500, 4.5, 36],
    [4900, 4,   36],
    [5300, 4.5, 40],
    [5700, 4,   40],
    [6100, 4.5, 44],
    [6450, 4,   44],
    [6850, 4.5, 46]
];

// Wyboje: [poczatek m, koniec m, amplituda px, dlugosc fali m]
const WYBOJE = [
    [1100, 1250, 5,  9],
    [2620, 2720, 6,  8],
    [3500, 3700, 6,  9],
    [4100, 4300, 7,  8],
    [4950, 5100, 8,  8],
    [5600, 5850, 9,  8],
    [6280, 6400, 10, 7.5],
    [6700, 6820, 10, 7]
];

function profilRamp(x) {
    let wynik = 0;

    for (let i = 0; i < RAMPY.length; i++) {
        const r = RAMPY[i];
        const a = r[0] * M;
        const b = a + r[1] * M;
        const c = b + r[3] * M;

        wynik += r[2] * (gladkiePrzejscie(a, b, x) - gladkiePrzejscie(b, c, x));
    }

    return wynik;
}

function profilDolow(x) {
    let wynik = 0;

    for (let i = 0; i < DOLY.length; i++) {
        const d = DOLY[i];
        const t = (x - d[0] * M) / (d[1] * M);

        if (Math.abs(t) < 1) {
            wynik -= d[2] * 0.5 * (1 + Math.cos(Math.PI * t));
        }
    }

    return wynik;
}

function profilWybojow(x) {
    let wynik = 0;

    for (let i = 0; i < WYBOJE.length; i++) {
        const w = WYBOJE[i];
        const a = w[0] * M;
        const b = w[1] * M;

        if (x <= a || x >= b) {
            continue;
        }

        const fala = w[3] * M;
        const okres = Math.floor((x - a) / fala);
        const obwiednia = gladkiePrzejscie(a, a + 15 * M, x) *
            (1 - gladkiePrzejscie(b - 15 * M, b, x));
        // Kazdy wyboj ma lekko inna wysokosc (deterministycznie).
        const jitter = 0.7 + 0.3 * (hash(okres + i * 101) * 0.5 + 0.5);

        wynik += obwiednia * jitter * w[2] * Math.sin((x - a) / fala * Math.PI * 2);
    }

    return wynik;
}

// --------------------------------------------------
// GŁÓWNA GEOMETRIA TERENU
// --------------------------------------------------

export function wysokoscTerenu(x) {

    // Płaski obszar startowy.
    if (x <= 400) {
        return Y_BAZOWE;
    }

    // Po końcu trasy zachowujemy ostatnią wysokość.
    const d = ogranicz(x - 400, 0, KONIEC_TRASY - 400);

    const trudnosc = poziomTrudnosci(d);

    // Stopniowe wlaczanie nierownosci.
    const rozwojTerenu = gladkiePrzejscie(0, 8000, d);

    // Główne wzniesienia i doliny.
    const makroprofil = profilGlowny(d + 400);

    // Długie podjazdy i zjazdy.
    const podjazdy = profilPodjazdow(d + 400);

    // Koleiny i zagłębienia.
    const koleiny = profilKolein(d + 400);

    // Korzenie i krótkie przeszkody.
    const przeszkody = profilPrzeszkod(d + 400);

    // Delikatne falowanie.
    const falowanie = falowanieLesne(d, trudnosc);

    // Naturalne nieregularności.
    const szum = nieregularnosciLesne(d, trudnosc);
	const hopki = profilHopek(d + 400);
	const skalnyFragment = profilSkalny(d + 400);

    const wzniesienie =
        makroprofil +
        podjazdy +
        koleiny +
        przeszkody +
		hopki +
		skalnyFragment +
        profilRamp(d + 400) +
        profilDolow(d + 400) +
        profilWybojow(d + 400) +
        falowanie +
        szum;

    return Y_BAZOWE - rozwojTerenu * wzniesienie;
}

// --------------------------------------------------
// RODZAJ PODŁOŻA
// --------------------------------------------------

export function rodzajPodloza(x) {

    for (let i = 0; i < STREFY_PODLOZA.length; i++) {
        const strefa = STREFY_PODLOZA[i];

        if (x >= strefa[0] && x < strefa[1]) {
            return strefa[2];
        }
    }

    return 'blotko';
}

