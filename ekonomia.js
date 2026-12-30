// ekonomia.js – parametry ekonomii gry z pliku ekonomia.json (autko 0.47). Logika bez DOM-u, bez losowości.
// Na razie: premie za przejechany dystans i (opcjonalnie) za zdobytą wysokość, naliczane na końcu próby, oraz druciarska naprawa zatartego silnika.
// Brak pliku albo błędna wartość = wartość domyślna z tego pliku (z ostrzeżeniem w konsoli), gra się nie zatrzymuje.

export const EKONOMIA_DOMYSLNA = Object.freeze({
    premiaDystansu: Object.freeze({
        coMetrow: 100,            // premia małego stopnia za każde pełne coMetrow metrów przejechanych do przodu
        kwota: 10,                // ...w tej kwocie
        coWiekszyDystans: 1000,   // dodatkowa premia za każdy pełny wiekszyDystans metrów
        kwotaWiekszego: 50
    }),
    premiaWysokosci: Object.freeze({
        coMetrow: 10,             // za każde pełne coMetrow metrów wysokości zdobytej względem startu (najwyższy punkt, nie suma)
        kwota: 5                  // naliczana tylko na terenach z opisTerenu.premiaWysokosci = true
    }),
    naprawaSilnika: Object.freeze({
        cena: 100,                // koszt druciarskiej naprawy zatartego silnika; gracz z mniejszą kwotą płaci tyle, ile ma (nawet 0)
        zdrowie: 0.2              // do ilu (0..1) podnosi się zdrowie silnika po naprawie: 0,2 = ok. 12 minut typowej jazdy
    }),
    ukonczenieTrasy: Object.freeze({
        bonus: 200,               // jednorazowy bonus za pierwsze ukończenie trasy (dojechanie do mety)...
        bonusZaKm: 200            // ...plus tyle za każdy kilometr długości trasy (bonus = bonus + bonusZaKm * km)
    })
});

// Ceny pojazdów w salonie (menu „Wybór pojazdu”): { folderPojazdu: cena }. Pojazd bez wpisu nie jest do kupienia (Fiat 126p jest pojazdem startowym).
export const CENY_POJAZDOW_DOMYSLNE = Object.freeze({ UrsusC330: 8000, samurai: 12000 });

// Ceny przyczep na giełdzie (1.5d): { idPrzyczepy: cena }. Przyczepa bez wpisu nie jest do kupienia.
export const CENY_PRZYCZEP_DOMYSLNE = Object.freeze({ przyczepa_lekka_400: 1200, przyczepa_lekka_750: 2200, przyczepa_transportowa_1500: 4500, przyczepa_rolnicza_napedzana_3500: 6500 });
// Udział ceny zakupu zwracany przy sprzedaży pojazdu lub przyczepy (0..1).
export const UDZIAL_SPRZEDAZY_DOMYSLNY = 0.5;

const POLA = {
    premiaDystansu: { coMetrow: 'dodatnia', kwota: 'nieujemna', coWiekszyDystans: 'dodatnia', kwotaWiekszego: 'nieujemna' },
    premiaWysokosci: { coMetrow: 'dodatnia', kwota: 'nieujemna' },
    naprawaSilnika: { cena: 'nieujemna', zdrowie: 'ulamek' },
    ukonczenieTrasy: { bonus: 'nieujemna', bonusZaKm: 'nieujemna' }
};
const dobra = (v, rodzaj) => typeof v === 'number' && Number.isFinite(v) && (rodzaj === 'ulamek' ? (v > 0 && v <= 1) : (rodzaj === 'dodatnia' ? v > 0 : v >= 0)) && v <= 1e7;

// Tworzy zamrożoną konfigurację ekonomii z surowego JSON-a. Zwraca { ekonomia, bledy }.
export function utworzEkonomie(surowe) {
    const bledy = [];
    const wynik = {};
    for (const sekcja of Object.keys(POLA)) {
        const baza = EKONOMIA_DOMYSLNA[sekcja];
        const zrodlo = surowe && typeof surowe === 'object' ? surowe[sekcja] : undefined;
        if (zrodlo !== undefined && (zrodlo === null || typeof zrodlo !== 'object')) bledy.push(`${sekcja}: oczekiwano obiektu, użyto wartości domyślnych`);
        const s = { ...baza };
        if (zrodlo && typeof zrodlo === 'object') {
            for (const pole of Object.keys(POLA[sekcja])) {
                if (zrodlo[pole] === undefined) continue;
                if (dobra(zrodlo[pole], POLA[sekcja][pole])) s[pole] = zrodlo[pole];
                else bledy.push(`${sekcja}.${pole}: ${JSON.stringify(zrodlo[pole])} nieprawidłowe (${({ dodatnia: 'liczba > 0', nieujemna: 'liczba >= 0', ulamek: 'liczba z przedziału (0, 1]' })[POLA[sekcja][pole]]}), użyto ${baza[pole]}`);
            }
        }
        wynik[sekcja] = Object.freeze(s);
    }
    // Ceny pojazdów: osobna sekcja (klucze = foldery pojazdów, wartości = ceny >= 0). Zły wpis = cena domyślna (jeśli jest), z ostrzeżeniem.
    const ceny = { ...CENY_POJAZDOW_DOMYSLNE };
    const zr = surowe && typeof surowe === 'object' ? surowe.cenyPojazdow : undefined;
    if (zr !== undefined && (zr === null || typeof zr !== 'object' || Array.isArray(zr))) bledy.push('cenyPojazdow: oczekiwano obiektu, użyto cen domyślnych');
    else if (zr) {
        for (const id of Object.keys(zr)) {
            if (id === 'uwaga') continue;   // komentarz w pliku JSON
            if (dobra(zr[id], 'nieujemna')) ceny[id] = zr[id];
            else bledy.push(`cenyPojazdow.${id}: ${JSON.stringify(zr[id])} nieprawidłowe (liczba >= 0)` + (id in ceny ? `, użyto ${ceny[id]}` : ', pojazd pominięty'));
        }
    }
    wynik.cenyPojazdow = Object.freeze(ceny);
    const cenyP = { ...CENY_PRZYCZEP_DOMYSLNE };
    const zp = surowe && typeof surowe === 'object' ? surowe.cenyPrzyczep : undefined;
    if (zp !== undefined && (zp === null || typeof zp !== 'object' || Array.isArray(zp))) bledy.push('cenyPrzyczep: oczekiwano obiektu, użyto cen domyślnych');
    else if (zp) {
        for (const id of Object.keys(zp)) {
            if (id === 'uwaga') continue;
            if (dobra(zp[id], 'nieujemna')) cenyP[id] = zp[id];
            else bledy.push(`cenyPrzyczep.${id}: ${JSON.stringify(zp[id])} nieprawidłowe (liczba >= 0)` + (id in cenyP ? `, użyto ${cenyP[id]}` : ', przyczepa pominięta'));
        }
    }
    wynik.cenyPrzyczep = Object.freeze(cenyP);
    const us = surowe && typeof surowe === 'object' && surowe.sprzedaz && typeof surowe.sprzedaz === 'object' ? surowe.sprzedaz.udzial : undefined;
    if (us !== undefined && !dobra(us, 'ulamek')) bledy.push(`sprzedaz.udzial: ${JSON.stringify(us)} nieprawidłowe (liczba z przedziału (0, 1]), użyto ${UDZIAL_SPRZEDAZY_DOMYSLNY}`);
    wynik.udzialSprzedazy = dobra(us, 'ulamek') ? us : UDZIAL_SPRZEDAZY_DOMYSLNY;
    return { ekonomia: Object.freeze(wynik), bledy };
}

const calkowite = (x) => Math.floor(x + 1e-9);   // odporność na 0.1*3 = 0.30000000000000004 itp.

// Premie za próbę. dystansM, wysokoscM: najlepsze wartości z próby w metrach; naliczWysokosc: czy teren ma premię za wysokość.
export function obliczPremie(ek, dystansM, wysokoscM, naliczWysokosc) {
    const d = Number.isFinite(dystansM) && dystansM > 0 ? dystansM : 0;
    const h = Number.isFinite(wysokoscM) && wysokoscM > 0 ? wysokoscM : 0;
    const pd = ek.premiaDystansu, pw = ek.premiaWysokosci;
    const stopnie = calkowite(d / pd.coMetrow);
    const kilometry = calkowite(d / pd.coWiekszyDystans);
    const premiaDystansu = stopnie * pd.kwota + kilometry * pd.kwotaWiekszego;
    const stopnieWysokosci = naliczWysokosc ? calkowite(h / pw.coMetrow) : 0;
    const premiaWysokosci = stopnieWysokosci * pw.kwota;
    return {
        dystansM: Math.floor(d), stopnieDystansu: stopnie, kilometry, premiaDystansu,
        wysokoscM: Math.floor(h), stopnieWysokosci, premiaWysokosci, naliczonoWysokosc: !!naliczWysokosc,
        suma: Math.round(premiaDystansu + premiaWysokosci)
    };
}

// Bonus za pierwsze ukończenie trasy o danej długości (m): bonus + bonusZaKm * km, zaokrąglony do całych monet.
export function obliczBonusTrasy(ek, dlugoscM) {
    const km = Number.isFinite(dlugoscM) && dlugoscM > 0 ? dlugoscM / 1000 : 0;
    const u = ek.ukonczenieTrasy;
    return Math.round(u.bonus + u.bonusZaKm * km);
}
