// teren.js

export function wysokoscTerenu(x) {
    // Zapobiegamy błędom, gdy auto jedzie w tył przed linię startu
    if (x < 0) x = 0;

    // Poziom bazowy (Twoje 360px)
    const poziomBazowy = 360;

    // =====================================================
    // 1. SYSTEM BIOMÓW (Zmienia się płynnie co 4000 pikseli)
    // =====================================================
    // Obliczamy wagę każdego biomu w danym punkcie trasy (wartości od 0 do 1)
    // Dzięki Math.sin i przesunięciom fazowym, biomy płynnie nakładają się na siebie!
    const czestotliwoscBiomu = x / 4000;
    
    // Biom 1: Łagodne wzgórza (dostępny głównie na starcie)
    const wagaWzgorz = Math.max(0, Math.sin(czestotliwoscBiomu + 1.5));
    
    // Biom 2: Rajdowa tarka i wyboje
    const wagaTarki = Math.max(0, Math.sin(czestotliwoscBiomu * 1.3));
    
    // Biom 3: Niebezpieczne kaniony i wyrwy
    const wagaKanionow = Math.max(0, Math.sin(czestotliwoscBiomu * 0.8 - 1.0));
    
    // Biom 4: Strome skarpy i góry (późniejszy etap gry)
    const wagaGor = Math.max(0, Math.cos(czestotliwoscBiomu * 0.6 - 2.0));

    // Suma wag do normalizacji (żeby teren nagle nie wystrzelił w kosmos)
    const sumaWag = (wagaWzgorz + wagaTarki + wagaKanionow + wagaGor) || 1;

    // =====================================================
    // 2. MATEMATYCZNE WARSTWY TERENU
    // =====================================================
    
    // Tło ogólne - bardzo długie fale, które tworzą ogólny zarys świata (góry/doliny)
    const makroUksztaltowanie = Math.sin(x / 1500) * 120 + Math.cos(x / 3200) * 80;

    // Warstwa A: Łagodne wzgórza
    const warstwaWzgorz = Math.sin(x / 500) * 60;

    // Warstwa B: Agresywna tarka (Zróżnicowana częstotliwość podwójnej sinusoidy)
    const warstwaTarki = (Math.sin(x / 30) * 12) + (Math.cos(x / 14) * 4);

    // Warstwa C: Kaniony (Ulepszony algorytm z głębokimi, płaskimi dolinami)
    const sinKanionu = Math.sin(x / 400);
    const warstwaKanionow = -Math.pow(Math.abs(sinKanionu), 1.5) * 150;

    // Warstwa D: Strome, płaskie skarpy (Podniesione do potęgi 5, z potężnym mnożnikiem)
    const warstwaGor = Math.pow(Math.sin(x / 250), 5) * 160;

    // =====================================================
    // 3. GENEROWANIE DYNAMICZNYCH USKOKÓW (Dropów)
    // =====================================================
    // Zamiast powtarzalnego sztucznego uskoku, generujemy losowo wyglądające, 
    // ale stałe geometrycznie progi, które pojawiają się tylko w strefie górskiej i kanionach!
    let dynamicznyUskok = 0;
    const fazaUskoku = x % 3000;
    if (fazaUskoku > 2100 && fazaUskoku < 2400) {
        // Im głębiej w grę (większy x), tym uskoki potrafią być głębsze!
        const mnoznikTrudnosci = Math.min(2.5, 1 + (x / 20000));
        dynamicznyUskok = ((wagaKanionow + wagaGor) / sumaWag) * 35 * mnoznikTrudnosci;
    }

    // =====================================================
    // 4. MIKSER KOŃCOWY
    // =====================================================
    // Mnożymy każdą warstwę przez aktualną wagę danego biomu na tym metrażu trasy
    const wynikTeren = (
        (warstwaWzgorz * wagaWzgorz) +
        (warstwaTarki * wagaTarki) +
        (warstwaKanionow * wagaKanionow) +
        (warstwaGor * wagaGor)
    ) / sumaWag;

    // Łączymy makro-ukształtowanie świata, zmienny mikser biomów, uskok oraz poziom bazowy
    return poziomBazowy + makroUksztaltowanie + wynikTeren + dynamicznyUskok;
}
