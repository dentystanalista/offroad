
export const opisTerenu = {
    nazwa: 'Dzika Przełęcz',
    opis: 'Wymagająca górska trasa z długim podjazdem, skalistą koroną przełęczy i technicznym zjazdem.',
    motyw: 'skala',
	dlugoscM: 1500
};

const Y_BAZOWE = 360;
const KONIEC_TRASY = 60000;
const DLUGOSC_TRASY = 80000;
const SKALA_X = 0.75;

// Punkty profilu: [pozycja X, wysokość ponad poziomem startu].
// Wysokości podane w pikselach. 50 px = 1 m.
const PROFIL = [
    [0, 0],
    [400, 0],
    [2500, 180],
    [5000, 700],
    [7500, 1500],
    [10000, 2500],
    [12500, 3400],
    [15000, 4500],
    [17500, 5300],
    [20000, 6500],
    [22500, 7300],
    [25000, 8200],
    [27500, 9000],
    [30000, 9500],
    [32500, 9900],
    [35000, 10100],

    // Druga strona góry – techniczny zjazd.
    [37500, 10300],
    [40000, 9400],
    [42500, 8300],
    [45000, 7300],
    [47500, 6100],
    [50000, 4900],
    [52500, 3700],
    [55000, 2400],
    [57500, 1000],
    [60000, 0]
];

// Strefy materiałów: [początek, koniec, materiał].
const STREFY_PODLOZA = [
    [0, 6000, 'gleba'],
    [6000, 22500, 'zwir'],
    [22500, 41000, 'skala'],
    [41000, 55000, 'zwir'],
    [55000, 60000, 'gleba']
];

// Większe, zaokrąglone przeszkody.
// [środek X, połowa szerokości, wysokość]
// Wartości dodatnie tworzą garby, ujemne zagłębienia.
const PRZESZKODY = [
    // Początek podjazdu – gleba.
    [1700, 500, 35],
    [3400, 650, -30],
    [4700, 450, 45],

    // Żwirowe podejście.
    [7200, 500, 55],
    [9000, 450, -45],
    [11200, 550, 70],
    [13200, 450, -55],
    [15500, 500, 65],
    [18000, 550, -60],
    [20500, 500, 75],

    // Skalny podjazd.
    [23500, 500, 90],
    [24800, 400, -65],
    [26000, 550, 110],
    [27500, 450, -80],
    [29000, 500, 100],
    [30700, 450, -70],
    [32000, 500, 85],
    [33700, 400, -50],

    // Korona przełęczy.
    [35000, 550, 55],
    [36300, 450, -45],

    // Skalny zjazd – przeszkody wymagające kontroli prędkości.
    [37800, 450, 95],
    [39000, 400, -75],
    [40300, 500, 115],
    [41800, 450, -85],
    [43300, 500, 100],
    [44800, 400, -65],

    // Żwirowy zjazd.
    [46500, 500, 75],
    [48000, 450, -55],
    [49500, 500, 85],
    [51200, 450, -60],
    [53000, 500, 65],
    [54800, 450, -45],

    // Końcowe zejście.
    [56500, 500, 40],
    [58300, 450, -30]
];

function ogranicz(x, min, max) {
    return Math.max(min, Math.min(max, x));
}

function gladkiePrzejscie(a, b, x) {
    const t = ogranicz((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
}

// Interpolacja profilu wysokości między kolejnymi punktami.
function profilBazowy(x) {
    for (let i = 0; i < PROFIL.length - 1; i++) {
        const a = PROFIL[i];
        const b = PROFIL[i + 1];

        if (x >= a[0] && x <= b[0]) {
            const t = gladkiePrzejscie(a[0], b[0], x);
            return a[1] + (b[1] - a[1]) * t;
        }
    }

    return x < 0 ? 0 : PROFIL[PROFIL.length - 1][1];
}

// Zaokrąglone garby i zagłębienia.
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

// Delikatne nierówności na glebie i żwirze.
function falowanieLekkie(x, amplituda, okres) {
    return (
        Math.sin(x / okres * Math.PI * 2) * amplituda +
        Math.sin(x / (okres * 0.63) * Math.PI * 2 + 1.1) * amplituda * 0.3
    );
}

// Skalna nawierzchnia – krótkie, wyraźne fale.
// Wygaszanie na początku i końcu odcinka zapobiega uskokom.
const NIEROWNOSCI_SKALNE = [
    // [środek, połowa szerokości, wysokość]
    [23100, 180,  18],
    [23550, 260, -13],
    [24000, 170,  29],
    [24500, 230, -20],
    [24900, 140,  15],
    [25350, 280, -27],
    [25900, 190,  35],
    [26350, 160, -16],
    [26800, 250,  22],
    [27350, 180, -30],
    [27800, 220,  17],
    [28300, 160, -12],
    [28750, 270,  38],
    [29300, 180, -23],
    [29750, 210,  19],
    [30250, 150, -17],
    [30700, 260,  27],
    [31250, 190, -25],
    [31700, 230,  16],
    [32200, 170, -13],
    [32650, 250,  31],
    [33200, 180, -21],
    [33700, 220,  14],
    [34200, 170, -16],
    [34700, 240,  25],
    [35250, 180, -19],
    [35700, 250,  34],
    [36250, 170, -14],
    [36700, 230,  20],
    [37200, 180, -25],
    [37700, 250,  30],
    [38250, 180, -16],
    [38700, 220,  18],
    [39200, 170, -12],
    [39700, 230,  24]
];
const KROK_KAMIENI = 145;

// Parametry kamieni generujemy tylko raz przy ładowaniu modułu.
const KAMIENIE_SKALNE = [];

function losujKamien(n, przesuniecie = 0) {
    const v = Math.sin(n * 127.1 + przesuniecie * 311.7) * 43758.5453;
    return v - Math.floor(v);
}

const LICZBA_KAMIENI = Math.ceil(41000 / KROK_KAMIENI) + 4;

for (let i = -2; i <= LICZBA_KAMIENI; i++) {
    const srodek =
        i * KROK_KAMIENI + (losujKamien(i, 1) - 0.5) * 35;

    const polSzerokosc =
        55 + losujKamien(i, 2) * 25;

    const wysokosc =
        3 + losujKamien(i, 3) * 8;

    const proporcja =
        0.30 + losujKamien(i, 4) * 0.40;

    const zaglebienie = losujKamien(i, 5) < 0.22;

    const amplituda = zaglebienie
        ? -(20 + losujKamien(i, 6) * 12)
        : wysokosc;

    KAMIENIE_SKALNE.push({
        srodek,
        polSzerokosc,
        proporcja,
        amplituda
    });
}

function profilNieregularnySkalny(x) {
    const wlaczenie =
        gladkiePrzejscie(22200, 23000, x) *
        (1 - gladkiePrzejscie(40200, 41000, x));

    if (wlaczenie <= 0) return 0;

    const indeks = Math.floor(x / KROK_KAMIENI);

    let wynik = 0;

    // Sprawdzamy tylko kilka kamieni w pobliżu aktualnego x.
    for (let i = indeks - 2; i <= indeks + 2; i++) {
        const kamien = KAMIENIE_SKALNE[i + 2];

        if (!kamien) continue;

        const poczatek = kamien.srodek - kamien.polSzerokosc;
        const koniec = kamien.srodek + kamien.polSzerokosc;

        if (x < poczatek || x > koniec) continue;

        const szczyt =
            kamien.srodek +
            kamien.polSzerokosc * (2 * kamien.proporcja - 1);

        let profil;

        if (x <= szczyt) {
            const t = (x - poczatek) / (szczyt - poczatek);
            profil = t * t * (3 - 2 * t);
        } else {
            const t = (x - szczyt) / (koniec - szczyt);
            profil = 1 - t * t * (3 - 2 * t);
        }

        wynik += profil * kamien.amplituda;
    }

    // Drobne nierówności bez generowania dodatkowych danych.
    const drobneNierownosci =
        Math.sin(x * 0.19) * 5 +
        Math.sin(x * 0.31 + 1.7) * 3;

    return wlaczenie * (wynik + drobneNierownosci);
}

// Całkowita wysokość terenu.
export function wysokoscTerenu(x) {
    const d = ogranicz(x, 0, DLUGOSC_TRASY);
    const staryX = d * SKALA_X;

    const wysokoscBazowa = profilBazowy(staryX);
    const przeszkody = profilPrzeszkod(staryX);

    const falowaniePodjazdu =
        falowanieLekkie(staryX, 18, 1800) *
        (1 - gladkiePrzejscie(21000, 23000, staryX));

    const falowanieZjazdu =
        falowanieLekkie(staryX, 20, 1650) *
        gladkiePrzejscie(40500, 42500, staryX);

    const faleSkalne = profilNieregularnySkalny(staryX);

    const wysokosc =
        wysokoscBazowa +
        przeszkody +
        falowaniePodjazdu +
        falowanieZjazdu +
        faleSkalne;

    return Y_BAZOWE - wysokosc;
}

// Materiał podłoża w danym miejscu.
export function rodzajPodloza(x) {
    const d = ogranicz(x, 0, DLUGOSC_TRASY);
    const staryX = d * SKALA_X;

    for (let i = 0; i < STREFY_PODLOZA.length; i++) {
        const strefa = STREFY_PODLOZA[i];

        if (staryX >= strefa[0] && staryX < strefa[1]) {
            return strefa[2];
        }
    }

    return 'gleba';
}

