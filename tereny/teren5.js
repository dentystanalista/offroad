// teren5.js – Proceduralny teren testowy dla zawieszenia i modelu uszkodzeń (skala: 50 px = 1 m).
// Bez dzielenia przez małe sumy wag, bez ostrych załamań i bez pionowych ścian.

const POZIOM_BAZOWY = 360;

// Gładka funkcja wagowa [0..1] bez ostrych rogów (smoothstep wokół progu)
function smooth01(t) {
    const c = t < 0 ? 0 : (t > 1 ? 1 : t);
    return c * c * (3 - 2 * c);
}

function wagaOkresowa(x, okres, przesuniecie, szerokoscPasma) {
    // faza w [0..1)
    const faza = (((x + przesuniecie) / okres) % 1 + 1) % 1;
    // Dzwoń / pasmo wokół środka 0.5
    const dist = Math.abs(faza - 0.5) * 2; // 0 na środku, 1 na krawędziach
    if (dist >= szerokoscPasma) return 0;
    return 1 - smooth01(dist / szerokoscPasma);
}

export function wysokoscTerenu(x) {
    const px = x < 0 ? 0 : x;

    // 1. Makro-ukształtowanie: długie, łagodne podjazdy i zjazdy (bez pionowych ścian)
    // Nachylenie ograniczone przez duże dzielniki x
    const makro =
        Math.sin(px / 2400) * 115 +
        Math.cos(px / 5300 + 0.7) * 75 +
        Math.sin(px / 950) * 38;

    // 2. Strefy/odcinki o różnym charakterze (płynne przejścia bez dzielenia przez małe sumy)
    const strefaTarka = wagaOkresowa(px, 6500, 1200, 0.78);
    const strefaGorki = wagaOkresowa(px, 8200, 4200, 0.82);
    const strefaFaleSrednie = wagaOkresowa(px, 5400, 2600, 0.85);

    // 3. Tarka (drobne i średnie wyboje do pracy sprężyn i amortyzatorów)
    // Używamy gładkich sinusoid o umiarkowanej amplitudzie, żeby maluch nie zakleszczył się na pionie
    const tarkaDrobna =
        Math.sin(px / 26) * 7.5 +
        Math.sin(px / 15 + 1.1) * 4.5;

    const tarkaSrednia =
        Math.sin(px / 68 + 0.4) * 14 +
        Math.cos(px / 115) * 10;

    // Modulacja intensywności tarki wzdłuż trasy (żeby raz była gęsta, a raz lżejsza)
    const rytmTarki = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(px / 1700));
    const tarka = (tarkaDrobna + tarkaSrednia * strefaTarka) * rytmTarki;

    // 4. Górki i podjazdy (wyraźne, ale przejezdne dla malucha)
    const gorki =
        (Math.sin(px / 420) * 42 + Math.cos(px / 780 + 0.5) * 28) * (0.35 + 0.65 * strefaGorki);

    // 5. Średnie falowanie terenowe (dobicia zawieszenia i obciążenie nadwozia)
    const faleSrednie =
        Math.sin(px / 190 + 0.8) * 18 * (0.3 + 0.7 * strefaFaleSrednie);

    // Łagodny rozbieg na pierwszych ~150 m (7500 px), żeby od razu poczuć rytm, ale nie wpaść w skrajność na 1. metrze
    const rozbieg = 0.35 + 0.65 * smooth01(px / 7500);

    return POZIOM_BAZOWY + makro + (tarka + gorki + faleSrednie) * rozbieg;
}
