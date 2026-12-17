// Podjazd pod Stare Wierchy
// Profil wysokości pochodzi z pliku GPX użytkownika.
// Skala świata: 50 px = 1 m. Początek trasy: Y = 360 px.

export const opisTerenu = {
    nazwa: 'Podjazd pod Stare Wierchy',
    opis: 'Rzeczywisty podjazd górski odtworzony na podstawie śladu GPX, z asfaltem, żwirem, błotem i piaskiem.',
    motyw: 'gleba',
	dlugoscM: 1615
};

const PX_NA_METR = 50;
const Y_BAZOWE = 360;
const KONIEC_TRASY = 80750;

// [odległość od startu w metrach, wysokość względem startu w metrach]
// Odległości obliczone z kolejnych współrzędnych GPS w pliku GPX.
const PUNKTY_GPX = [
    [0.0, 0.00],
    [9.2, 1.26],
    [12.5, 1.17],
    [26.8, 1.09],
    [30.2, 0.97],
    [37.9, 0.71],
    [58.7, 1.48],
    [94.5, 2.81],
    [117.7, 3.66],
    [174.7, 8.09],
    [202.5, 12.60],
    [212.3, 14.18],
    [237.9, 18.33],
    [268.9, 23.88],
    [291.0, 27.37],
    [308.3, 31.00],
    [321.9, 33.87],
    [362.2, 42.32],
    [395.1, 49.25],
    [409.2, 52.24],
    [508.8, 73.17],
    [554.1, 82.69],
    [578.8, 87.89],
    [631.1, 98.89],
    [682.9, 109.79],
    [713.8, 116.28],
    [759.6, 125.91],
    [787.8, 131.96],
    [821.8, 140.70],
    [964.6, 182.58],
    [981.0, 184.08],
    [1000.5, 185.85],
    [1063.8, 191.61],
    [1097.5, 194.69],
    [1114.2, 196.21],
    [1137.7, 196.66],
    [1153.7, 196.96],
    [1213.4, 198.09],
    [1242.3, 198.63],
    [1277.8, 199.31],
    [1309.8, 198.09],
    [1353.7, 196.43],
    [1397.8, 194.75],
    [1409.8, 194.30],
    [1421.8, 193.84],
    [1497.7, 190.96],
    [1512.9, 190.39],
    [1564.5, 189.54],
    [1592.2, 189.09],
    [1612.1, 188.76],
    [1614.7, 188.75]
];

const DLUGOSC_TRASY_M = PUNKTY_GPX[PUNKTY_GPX.length - 1][0];
const DLUGOSC_TRASY_PX = DLUGOSC_TRASY_M * PX_NA_METR;

// Nachylenia stycznych do interpolacji PCHIP.
// Metoda zachowuje kształt danych i ogranicza niepożądane oscylacje.
function obliczStycznePCHIP(punkty) {
    const n = punkty.length;
    const h = new Array(n - 1);
    const d = new Array(n - 1);
    const m = new Array(n);

    for (let i = 0; i < n - 1; i++) {
        h[i] = punkty[i + 1][0] - punkty[i][0];
        d[i] = (punkty[i + 1][1] - punkty[i][1]) / h[i];
    }

    m[0] = d[0];
    m[n - 1] = d[n - 2];

    for (let i = 1; i < n - 1; i++) {
        if (d[i - 1] === 0 || d[i] === 0 || d[i - 1] * d[i] < 0) {
            m[i] = 0;
        } else {
            const w1 = 2 * h[i] + h[i - 1];
            const w2 = h[i] + 2 * h[i - 1];
            m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
        }
    }

    return m;
}

const STYCZNE_GPX = obliczStycznePCHIP(PUNKTY_GPX);

function ogranicz(x, min, max) {
    return Math.max(min, Math.min(max, x));
}

function wysokoscProfiluGPX(metr) {
    const x = ogranicz(metr, 0, DLUGOSC_TRASY_M);
    const n = PUNKTY_GPX.length;

    // Wyszukiwanie binarne przedziału GPX.
    let lewy = 0;
    let prawy = n - 1;

    while (prawy - lewy > 1) {
        const srodek = (lewy + prawy) >> 1;
        if (PUNKTY_GPX[srodek][0] <= x) lewy = srodek;
        else prawy = srodek;
    }

    const a = PUNKTY_GPX[lewy];
    const b = PUNKTY_GPX[lewy + 1];
    const h = b[0] - a[0];
    const t = (x - a[0]) / h;
    const t2 = t * t;
    const t3 = t2 * t;

    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;

    return h00 * a[1] +
        h10 * h * STYCZNE_GPX[lewy] +
        h01 * b[1] +
        h11 * h * STYCZNE_GPX[lewy + 1];
}

// Drobne, deterministyczne nierówności. Parametry powstają tylko raz.
// Amplituda ok. 1.5–4 px, czyli 3–8 cm w skali świata.
const KROK_NIEROWNOSCI_M = 5.5;
const NIEROWNOSCI = [];

function pseudolosowaWartosc(n, przesuniecie = 0) {
    const v = Math.sin(n * 127.1 + przesuniecie * 311.7) * 43758.5453;
    return v - Math.floor(v);
}

const LICZBA_NIEROWNOSCI = Math.ceil(DLUGOSC_TRASY_M / KROK_NIEROWNOSCI_M) + 2;

for (let i = -1; i <= LICZBA_NIEROWNOSCI; i++) {
    const srodek = i * KROK_NIEROWNOSCI_M +
        (pseudolosowaWartosc(i, 1) - 0.5) * 2.0;
    const polSzerokosc = 1.4 + pseudolosowaWartosc(i, 2) * 0.8;
    const znak = pseudolosowaWartosc(i, 3) < 0.5 ? -1 : 1;
    const amplituda = znak * (1.5 + pseudolosowaWartosc(i, 4) * 2.5);

    NIEROWNOSCI.push({ srodek, polSzerokosc, amplituda });
}

function drobneNierownosci(metr) {
    const indeks = Math.floor(metr / KROK_NIEROWNOSCI_M);
    let wynik = 0;

    for (let i = indeks - 2; i <= indeks + 2; i++) {
        const n = NIEROWNOSCI[i + 1];
        if (!n) continue;

        const t = (metr - n.srodek) / n.polSzerokosc;
        if (t <= -1 || t >= 1) continue;

        // Gładka, krótka nierówność o zerowej wartości na końcach.
        wynik += n.amplituda * 0.5 * (1 + Math.cos(Math.PI * t));
    }

    return wynik;
}

export function wysokoscTerenu(x) {
    const d = ogranicz(x, 0, DLUGOSC_TRASY_PX);
    const metr = d / PX_NA_METR;

    const wysokoscMetry = wysokoscProfiluGPX(metr);
    const nierownosci = drobneNierownosci(metr);

    return Y_BAZOWE - wysokoscMetry * PX_NA_METR + nierownosci;
}

export function rodzajPodloza(x) {
    const metr = ogranicz(x, 0, DLUGOSC_TRASY_PX) / PX_NA_METR;

    if (metr < 100) return 'asfalt';
    if (metr < 200) return 'zwir';
    if (metr < 1000) return 'blotko';
    if (metr < 1100) return 'piasek';
    if (metr < 1200) return 'zwir';
    return 'piasek';
}
