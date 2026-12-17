
/*
 * TEREN 5: DZIKA PRZEŁĘCZ
 *
 * Dlugosc: 2500 m = 125000 px
 * Skala: 50 px = 1 m
 *
 * Charakter:
 * - gorska trasa o falujacym profilu,
 * - strome, krotkie podjazdy,
 * - dolinki i zjazdy pomiedzy podejsciami,
 * - techniczne skalne progi,
 * - bardzo strome podjazdy blotne,
 * - dluzsze odcinki rozpedowe na zwirze i piasku.
 *
 * Materialy:
 * - skala
 * - zwir
 * - blotko
 * - piasek
 *
 * Eksporty:
 * - opisTerenu
 * - wysokoscTerenu(x)
 * - rodzajPodloza(x)
 *
 * Brak zmian w fizyce pojazdow.
 */


export const opisTerenu = {
    nazwa: 'Techniczny przejazd',
    opis: 'Ekstremalna trasa przez błotne ściany, nierówne skalne rumowiska i długie proste pomiędzy nimi',
    motyw: 'skala',
	dlugoscM: 2500
};

const Y_BAZOWE = 360;
const KONIEC_TRASY = 125000;

// Skala świata: 50 px = 1 metr.
// Początkowe 400 px pozostaje idealnie płaskie.

function ogranicz(v, min, max) {
    return Math.max(min, Math.min(max, v));
}

function gladkiePrzejscie(a, b, x) {
    const t = ogranicz((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
}

// =====================================================
// ZMIANY WYSOKOŚCI
//
// Wartość dodatnia oznacza podniesienie terenu.
// Wartość ujemna oznacza obniżenie terenu.
//
// Podjazdy błotne mają narastające nachylenie:
// początek jest łagodny, a końcówka stroma.
// =====================================================

const ZMIANY_WYSOKOSCI = [
    // PIERWSZA PRZESZKODA
    [9250, 10750, 80, 'lagodny'],
    [10750, 11500, 300, 'stromy'],
    [14000, 20000, -550, 'lagodny'],

    // DRUGA PRZESZKODA
    [32000, 33500, 90, 'lagodny'],
    [33500, 34500, 325, 'stromy'],
    [37000, 42500, -550, 'lagodny'],

    // TRZECIA PRZESZKODA
    [54375, 55875, 90, 'lagodny'],
    [55875, 56750, 325, 'stromy'],
    [59750, 66000, -600, 'lagodny'],

    // CZWARTA PRZESZKODA
    [77000, 78500, 100, 'lagodny'],
    [78500, 79500, 350, 'stromy'],
    [82500, 89000, -600, 'lagodny'],

    // OSTATNIA PRZESZKODA
    [102000, 103500, 110, 'lagodny'],
    [103500, 104500, 425, 'stromy'],
    [109000, 115000, -600, 'lagodny']
];

function profilWzniesienia(x) {
    let wynik = 0;

    for (let i = 0; i < ZMIANY_WYSOKOSCI.length; i++) {
        const z = ZMIANY_WYSOKOSCI[i];

        if (x <= z[0]) continue;

        const t = ogranicz((x - z[0]) / (z[1] - z[0]), 0, 1);

        let profil;

        if (z[3] === 'stromy') {
            // Nachylenie narasta w kierunku końca podjazdu.
            // Końcówka przechodzi bezpośrednio w skały.
            profil = t * t;
        } else {
            // Łagodne, płynne zejście.
            profil = t * t * (3 - 2 * t);
        }

        wynik += z[2] * profil;
    }

    return wynik;
}

// =====================================================
// SKALNE RUMOWISKA
//
// Nieregularne garby i zagłębienia.
// Amplituda około 55–70 px (1,1–1,4 m).
// Długość fali około 4–6 m.
//
// Każdy odcinek ma inną fazę, długość fali
// i charakter nierówności.
// =====================================================

const ODCINKI_SKALNE = [
    // start, koniec, amplituda, długość fali, faza
    [11500, 14000, 20, 270, 0.4],
    [34500, 37000, 22, 245, 1.7],
    [56750, 59750, 18, 290, 2.4],
    [79500, 82500, 24, 260, 0.9],

    // Finał jest dłuższy i bardziej wymagający.
    [104500, 109000, 70, 275, 2.1]
];

function profilSkalny(x) {
    let wynik = 0;

    for (let i = 0; i < ODCINKI_SKALNE.length; i++) {
        const s = ODCINKI_SKALNE[i];

        if (x < s[0] || x > s[1]) continue;

        const lokalneX = x - s[0];
        const dlugosc = s[1] - s[0];

        // Płynne wejście i wyjście z rumowiska.
        const wejscie = gladkiePrzejscie(s[0], s[0] + 220, x);
        const wyjscie = 1 - gladkiePrzejscie(s[1] - 220, s[1], x);
        const obwiednia = wejscie * wyjscie;

        // Powolna zmiana fazy sprawia, że garby
        // nie są regularnymi, identycznymi falami.
        const faza =
            lokalneX / s[3] * Math.PI * 2 +
            0.24 * Math.sin(lokalneX / 680 + s[4]);

        // Główne, duże garby i zagłębienia.
        const glowna =
            Math.sin(faza) * s[2];

        // Dodatkowe nierówności o mniejszej skali.
        // Nie tworzą równej tarki — deformują główny profil.
        const dodatkowa =
            Math.sin(faza * 1.83 + s[4]) * s[2] * 0.22 +
            Math.sin(faza * 0.57 + 1.3) * s[2] * 0.16;

        // Niektóre fragmenty są wyraźnie bardziej poszarpane.
        const nieregularnosc =
            Math.sin(lokalneX / 91 + s[4]) *
            Math.sin(lokalneX / 430 + 0.8) *
            s[2] * 0.12;

        wynik += obwiednia * (
            glowna + dodatkowa + nieregularnosc
        );
    }

    return wynik;
}

// =====================================================
// ŁAGODNIEJSZE ODCINKI
//
// Nie są idealnie płaskie. Pozwalają odzyskać prędkość,
// ale cały czas trzeba kontrolować samochód.
// =====================================================

function falowanieTrasy(x) {
    return (
        Math.sin(x / 2500 * Math.PI*2) * 9 +
        Math.sin(x / 790) * 6 +
        Math.sin(x / 390) * 2.5
    );
}

// =====================================================
// MATERIAŁY PODŁOŻA
//
// Proporcje orientacyjne:
// skała 45%, żwir 25%, błoto 20%, piasek 10%.
// Materiał jest przypisany do całych odcinków.
// =====================================================

const STREFY_PODLOZA = [
    [0,      10750,  'zwir'],
    [10750,  11500,  'blotko'],
    [11500,  14000,  'skala'],
    [14000,  20000,  'blotko'],

    [20000,  33500,  'piasek'],
    [33500,  34500,  'blotko'],
    [34500,  37000,  'skala'],
    [37000,  42500,  'blotko'],

    [42500,  55875,  'zwir'],
    [55875,  56750,  'blotko'],
    [56750,  59750,  'skala'],
    [59750,  66000,  'blotko'],

    [66000,  78500,  'piasek'],
    [78500,  79500,  'blotko'],
    [79500,  82500,  'skala'],
    [82500,  89000,  'blotko'],

    [89000,  103500, 'zwir'],
    [103500, 104500, 'blotko'],
    [104500, 109000, 'skala'],
    [109000, 115000, 'blotko'],

    [115000, 125000, 'zwir']
];

// =====================================================
// WYSOKOŚĆ TERENU
// =====================================================

export function wysokoscTerenu(x) {
    if (x <= 400) {
        return Y_BAZOWE;
    }

    const pozycja = ogranicz(x, 0, KONIEC_TRASY);

    const wzniesienie = profilWzniesienia(pozycja);
    const skalneGarby = profilSkalny(pozycja);

    // Początek trasy pozostaje spokojny.
    const falowanie = falowanieTrasy(pozycja) *
        gladkiePrzejscie(400, 1800, pozycja);

    return Y_BAZOWE - wzniesienie - skalneGarby - falowanie;
}

// =====================================================
// RODZAJ PODŁOŻA
// =====================================================

export function rodzajPodloza(x) {
    const pozycja = ogranicz(x, 0, KONIEC_TRASY);

    for (let i = 0; i < STREFY_PODLOZA.length; i++) {
        const strefa = STREFY_PODLOZA[i];

        if (pozycja >= strefa[0] && pozycja < strefa[1]) {
            return strefa[2];
        }
    }

    return 'zwir';
}

