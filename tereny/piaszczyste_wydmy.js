/*
 * TEREN 2: PIASZCZYSTE BEZDROZA
 *
 * Dlugosc: 6000 m = 300 000 px
 * Skala: 50 px = 1 m
 *
 * Charakter:
 * - piaszczyste drogi i niewielkie wydmy,
 * - dlugie, lagodne podjazdy i zjazdy,
 * - stopniowo wieksze falowanie,
 * - trudniejsze sekwencje wydm,
 * - finalowa, charakterystyczna wydma.
 *
 * Eksporty:
 * opisTerenu
 * wysokoscTerenu(x)
 * rodzajPodloza(x)
 *
 * Material: piasek na calej trasie.
 */

export const opisTerenu = {
    nazwa: 'Piaszczyste bezdroża',
    opis: 'Piaszczyste drogi, łagodne wydmy i coraz trudniejsze podjazdy wymagające utrzymania rozpędu.',
    motyw: 'piasek',
	dlugoscM: 6000
};

const Y_BAZOWE = 360;
const KONIEC_TRASY = 300000;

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

// Deterministyczny szum wartosciowy.
// Bez Math.random i bez stanu.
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
// STOPNIOWANIE TRUDNOSCI
// --------------------------------------------------

function poziomTrudnosci(d) {
    if (d < 50000) {
        return interpoluj(0.15, 0.25, d / 50000);
    }

    if (d < 100000) {
        return interpoluj(0.25, 0.40, (d - 50000) / 50000);
    }

    if (d < 150000) {
        return interpoluj(0.40, 0.60, (d - 100000) / 50000);
    }

    if (d < 225000) {
        return interpoluj(0.60, 0.80, (d - 150000) / 75000);
    }

    return interpoluj(0.80, 1.0, (d - 225000) / 75000);
}

// --------------------------------------------------
// LOKALNE WYDMY I ZAGLEBIENIA
// --------------------------------------------------
//
// Format:
// [srodek X, polowa dlugosci, wysokosc]
//
// Dodatnia wysokosc = wzniesienie.
// Ujemna wysokosc = zaglebienie.

const WYDMY = [

    // 0-1000 m: lagodne poczatkowe nierownosci
    [18000, 1800, 12],
    [33000, 1500, -9],
    [44000, 2200, 16],

    // 1000-2000 m: pierwsze wydmy
    [62000, 2600, 25],
    [76000, 2200, -17],
    [91000, 3000, 32],

    // 2000-3000 m: dluzsze podjazdy i doliny
    [108000, 3200, 35],
    [125000, 2600, -24],
    [140000, 3500, 42],

    // 3000-4500 m: trudniejszy teren wydmowy
    [158000, 3500, 48],
    [174000, 2800, -30],
    [190000, 4200, 60],
    [207000, 3000, -35],
    [220000, 3500, 52],

    // 4500-6000 m: trudniejszy final
    [236000, 4000, 65],
    [282000, 3500, -35],
    [293000, 2500, 42]
];

// --------------------------------------------------
// LOKALNE WYDMY
// --------------------------------------------------

function wzniesieniaLokalne(x) {
    let wynik = 0;

    for (let i = 0; i < WYDMY.length; i++) {
        const w = WYDMY[i];
        const t = (x - w[0]) / w[1];

        if (Math.abs(t) < 1) {
            wynik += w[2] * 0.5 * (1 + Math.cos(Math.PI * t));
        }
    }

    return wynik;
}

// --------------------------------------------------
// GLOWNA WYDMA FINALOWA
// --------------------------------------------------

function wydmaFinalowa(x) {
    const wysokosc = 900;

    const podejscie = gladkiePrzejscie(
        238000,
        249000,
        x
    );

    const zejscie = gladkiePrzejscie(
        260000,
        276000,
        x
    );

    return wysokosc * (podejscie - zejscie);
}

// --------------------------------------------------
// GEOMETRIA TERENU
// --------------------------------------------------

export function wysokoscTerenu(x) {

    // Idealnie plaski obszar startowy.
    if (x <= 400) {
        return Y_BAZOWE;
    }

    const d = ogranicz(x - 400, 0, KONIEC_TRASY - 400);

    const trudnosc = poziomTrudnosci(d);

    // Stopniowe wlaczanie nierownosci.
    const rozwojTerenu = gladkiePrzejscie(0, 8000, d);

    // --------------------------------------------------
    // 1. DLUGIE, LAGODNE WYDMY
    // --------------------------------------------------

    const amplitudaMakro = interpoluj(35, 75, trudnosc);

    const makroprofil =
        Math.sin(d / 18000 * Math.PI * 2) * amplitudaMakro +
        Math.sin(d / 10500 * Math.PI * 2) * amplitudaMakro * 0.32;

    // --------------------------------------------------
    // 2. MNIEJSZE FALE PIASKOWE
    // --------------------------------------------------

    const amplitudaFal = interpoluj(5, 17, trudnosc);

    const fale =
        Math.sin(d / 3200) * amplitudaFal +
        Math.sin(d / 1650) * amplitudaFal * 0.38 +
        Math.sin(d / 850) * amplitudaFal * 0.16;

    // --------------------------------------------------
    // 3. DELIKATNE FALOWANIE SPOKOJNIEJSZYCH ODCINKOW
    // --------------------------------------------------
    //
    // Dodatkowe, lagodne nierownosci.
    // Okresy okolo 34-52 m.
    // Mala amplituda, zeby nie zmieniac charakteru
    // glownego profilu wydm i podjazdow.

    const amplitudaSpokojnychFal = interpoluj(3, 6, trudnosc);

    const spokojneFalowanie =
        Math.sin(d / 420) * amplitudaSpokojnychFal +
        Math.sin(d / 270) * amplitudaSpokojnychFal * 0.35;

    // --------------------------------------------------
    // 4. NIEREGULARNOSCI NATURALNE
    // --------------------------------------------------

    const amplitudaSzum = interpoluj(1.5, 5, trudnosc);

    const nieregularnosci =
        szumWartosciowy(d / 900) * amplitudaSzum;

    // --------------------------------------------------
    // 5. FALOWANIE W OBSZARZE WYDMOWYM
    // --------------------------------------------------

    const falowanieWydm =
        Math.sin(d / 520) *
        interpoluj(0.5, 5, trudnosc);

    // --------------------------------------------------
    // 6. LOKALNE WYDMY I ZAGLEBIENIA
    // --------------------------------------------------

    const lokalneWzniesienia = wzniesieniaLokalne(d + 400);

    // --------------------------------------------------
    // 7. DLUGIE PODJAZDY I ZJAZDY
    // --------------------------------------------------

    const nachylenie = Math.tan(5 * Math.PI / 180);

    const podejscie1 =
        gladkiePrzejscie(65000, 70000, d) -
        gladkiePrzejscie(85000, 90000, d);

    const podejscie2 =
        gladkiePrzejscie(115000, 120000, d) -
        gladkiePrzejscie(135000, 140000, d);

    const podejscie3 =
        gladkiePrzejscie(175000, 180000, d) -
        gladkiePrzejscie(195000, 200000, d);

    const dlugiePodjazdy =
        podejscie1 * (d - 65000) * nachylenie +
        podejscie2 * (d - 115000) * nachylenie +
        podejscie3 * (d - 175000) * nachylenie;

    // --------------------------------------------------
    // 8. WYDMA FINALOWA
    // --------------------------------------------------

    const finalowa = wydmaFinalowa(d + 400);

    // --------------------------------------------------
    // SUMA WSZYSTKICH WARSTW
    // --------------------------------------------------

    const wzniesienie =
        makroprofil +
        fale +
        spokojneFalowanie +
        nieregularnosci +
        falowanieWydm +
        lokalneWzniesienia;

    const wysokosc =
        Y_BAZOWE
        - rozwojTerenu * wzniesienie
        - dlugiePodjazdy
        - finalowa;

    return wysokosc;
}

// --------------------------------------------------
// RODZAJ PODLOZA
// --------------------------------------------------

export function rodzajPodloza(x) {
    return 'piasek';
}