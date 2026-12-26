// uszkodzenia.js – model zużycia zawieszenia (etap 2): sprężyny (zmęczenie) i amortyzatory (praca + przegrzanie).
// Logika bez DOM-u. Dane wejściowe to wielkości z obciazenia.js (zebrane z 24 podkroków jednej klatki), więc model
// niczego nie czyta z fizyki na własną rękę, a jedyny wpływ na grę to współczynniki skalujące parametry osi
// (main.js podmienia k.p na granicy klatki). Wszystko deterministyczne (bez losowości), stan da się zapisać i wczytać.
//
// ŻYWOTNOŚĆ ZMIENIASZ TUTAJ (albo przekazując obiekt z nadpisaniami do nowyStanUszkodzen):
//   zywotnoscSprezynyMin  – po ilu minutach TYPOWEJ jazdy sprężyna jest zużyta w 100% (na terenach 2/3/5 z logów 0.33)
//   zywotnoscTlumikaMin   – to samo dla amortyzatora
//   zywotnoscSprzeglaMin  – sprzęgło (okładzina + przegrzanie)
//   zywotnoscSkrzyniMin   – skrzynia (zębatki + synchronizatory; udary napędu dochodzą ekstra)
//   zywotnoscSilnikaMin   – silnik (obciążenie, ogranicznik, przegrzanie, jazda na zbyt niskich obrotach)
//   zywotnoscKlockowHamowan – klocki/szczęki: ile PEŁNYCH hamowań z 50 km/h do zera wytrzymują (hamulce; płyn: chwilowe przegrzanie)
// Sprężyna zużywa się dwojako: zmęczeniowo (wiele zwykłych cykli) i udarowo (mocne dobicie odbojnika, osobny składnik).
// zywotnoscSprezynyMin dotyczy zmęczenia; udary skracają czas na ostrych terenach (odbojnikSkala = 0 wyłącza udary).
export const PARAMETRY_DOMYSLNE = Object.freeze({
    zywotnoscSprezynyMin: 25,
    zywotnoscTlumikaMin: 30,
    // --- sprężyna: zmęczenie metodą Minera; N(a) = nRef · (a / aRef)^-m cykli do zniszczenia przy amplitudzie a ---
    // a = siła w sprężynie / obciążenie statyczne koła (a = 1 stoi); liczone z energii sprężyny: a = sqrt(2·E·k)/Fstat
    amplitudaMin: 1.4,            // cykle o mniejszej amplitudzie nie zużywają (granica zmęczenia)
    amplitudaRef: 3,
    cyklePrzyRef: 1000,
    wykladnikSN: 5,
    amplitudaMax: 12,             // ucięcie amplitudy (zabezpieczenie przed pikami)
    lukaCyklu: 3,                 // klatki: tyle czasu bez przekroczenia amplitudaMin zamyka cykl
    zywotnoscRefSprezynyMin: 27.9,   // czas do 100% przy skali 1 i bez udarów (średnia z logów 0.33: 3 tereny × 2 osie); zmęczenie typowej jazdy = zywotnoscSprezynyMin
    odbojnikProg: 1.0,            // energia odbojnika w cyklu, poniżej której uderzenie nie liczy się jako udar
    odbojnikSkala: 0.002,         // zużycie sprężyny za każdą jednostkę energii odbojnika ponad próg (udar)
    ochronaStartuKlatki: 300,     // 5 s po starcie próby nic nie zużywa (lądowanie ze startowej wysokości to nie jazda)
    // --- amortyzator ---
    filtrTlumika: 6,              // energia tłumika w klatce ucięta do filtr·(E_sprężyny + E_odbojnika + 0,5): odsiewa piki z krawędzi ścian
    pracaRefNaMin: 430,           // średnia przefiltrowana energia tłumika na minutę (z logów 0.33)
    cieploTau: 600,               // klatki: stała czasowa stygnięcia (10 s)
    cieploProg: 100,              // powyżej tej "temperatury" tłumik zużywa się dodatkowo
    ciepleZuzycieNaMin: 0.1,      // dodatkowe zużycie na minutę przy temperaturze 2 × cieploProg
    // --- skutki ---
    spadekSztywnosci: 0.30,       // sztywność sprężyny przy zużyciu 1 = (1 − 0,30) · bazowa
    spadekTlumienia: 0.70,        // tłumienie amortyzatora przy zużyciu 1 = (1 − parametr) · bazowe
    progOstrzezenia: 0.5,         // poziom 1 (żółty)
    progKrytyczny: 0.8,           // poziom 2 (czerwony)
    komunikatKlatki: 120,         // jak długo trzymać komunikat (2 s)
    // --- sprzęgło (0.36) ---
    zywotnoscSprzeglaMin: 40,
    poslizgRefNaMin: 354,         // średnia energia poślizgu sprzęgła ponad próg na minutę (kalibracja: logi 0.33, tereny 2/3/5; nie zmieniaj przy zmianie żywotności)
    sprzegloTau: 480,             // klatki: stygnięcie sprzęgła (8 s)
    sprzegloCieploProg: 100,      // powyżej tej "temperatury" okładzina zużywa się dodatkowo i chwilowo ślizga się mocniej
    sprzegloCieploNaMin: 0.1,     // dodatkowe zużycie na minutę przy temperaturze 2 × próg
    sprzegloSpadekMomentu: 0.50,  // przy zużyciu 1 sprzęgło przenosi (1 − parametr) momentu; spadek zaczyna się od zużycia 50%
    sprzegloSpadekCieplo: 0.25,   // chwilowy spadek przy temperaturze 2 × próg
    // --- skrzynia (0.36) ---
    zywotnoscSkrzyniMin: 90,
    zebRefNaMin: 28250,           // średnia Σ (L/Lref)^m·dt na minutę (kalibracja); L = moment silnika × przełożenie względne
    zebLref: 1,
    zebWykladnik: 3,
    zebUdzial: 0.6,               // jaka część "typowego" zużycia skrzyni to zębatki, a jaka synchronizatory
    synRefNaMin: 2.94,            // średnia suma różnic obrotów przy zmianach biegu na minutę (kalibracja)
    udarProg: 3,                  // tarcie napędzanych kół / obciążenie statyczne powyżej tego = szarpnięcie napędu (lądowanie z kręcącymi się kołami)
    udarSkala: 0.01,              // zużycie skrzyni za każdą jednostkę ponad próg w klatce
    skrzyniaStratyMocy: 0.10,     // przy zużyciu 1 skrzynia oddaje o 10% mniej siły
    skrzyniaDluzszaZmiana: 1.0,   // przy zużyciu 1 przerwa przy zmianie biegu jest 2 × dłuższa
    // --- silnik (0.37) ---
    zywotnoscSilnikaMin: 60,
    silnikPracaRefNaMin: 1630,    // średnia Σ moment·obroty² na minutę (kalibracja: logi 0.33, tereny 2/3/5)
    silnikLimiterRefNaMin: 95,    // średnia liczba klatek na ogranicznik obrotów (>97%) na minutę
    silnikUdzialBazy: 0.7,        // typowe zużycie: 70% obciążenie, 15% ogranicznik, reszta przegrzanie / niskie obroty (dochodzą ekstra)
    silnikUdzialLimitera: 0.15,
    silnikChlodzenieMin: 0.5,     // chłodzenie powietrzem w postoju względem jazdy z prędkością silnikChlodzenieKmh
    silnikChlodzenieKmh: 30,
    silnikTau: 1200,              // klatki: bezwładność cieplna (20 s)
    silnikCieploProg: 0.95,       // "temperatura" (1 = moc cieplna 1 przy pełnym chłodzeniu); typowa jazda ok. 0,6, dociskanie gazu w miejscu ok. 1,2
    silnikCieploSzerokosc: 0.4,
    silnikCieploZuzycieNaMin: 0.15, // dodatkowe zużycie na minutę przy temperaturze próg + szerokość
    silnikNiskieObrotyKlatek: 0.3,  // ułamek żywotności, w jakim ciągła jazda na zbyt niskich obrotach zniszczyłaby silnik
    silnikSpadekMocy: 0.30,       // przy zużyciu 1 silnik daje (1 − 0,30) mocy
    silnikSpadekCieplo: 0.20,     // chwilowy spadek mocy przy temperaturze próg + szerokość
    // --- hamulce (0.37) ---
    zywotnoscKlockowHamowan: 60,
    hamowanieRefOs: 90,           // energia (E_hamulec) jednej osi przy pełnym hamowaniu z 50 km/h (kalibracja: tył ok. 77, przód ok. 105)
    hamowanieRefRazem: 180,       // obu osi razem
    klockiSpadek: 0.40,           // przy zużyciu klocków 1 hamulec daje (1 − 0,40) siły; spadek zaczyna się od zużycia 50%
    plynTau: 5400,                // klatki: stygnięcie płynu (90 s)
    plynProg: 2.5,                // "temperatura" płynu w pełnych hamowaniach z 50 km/h bez ostygania (ok. 3 hamowania z rzędu); powyżej hamulec słabnie
    plynSzerokosc: 2.0,           // przy progu + szerokość spadek jest pełny
    plynSpadek: 0.50,             // chwilowy spadek siły hamowania przy pełnym przegrzaniu (mija po ostygnięciu)
    // --- opony (0.39) ---
    zywotnoscOponMin: 30,         // bieżnik: minuty typowej jazdy (tylna oś napędzana, replay logów 0.33: E_poslizg ok. 190–280 na minutę)
    oponaPoslizgRefNaMin: 240,    // typowa praca tarcia w poślizgu (E_poslizg) tylnej opony na minutę
    oponaGripSpadek: 0.35,        // przy startym bieżniku (1) przyczepność = (1 − 0,35); spadek zaczyna się od zużycia 50%
    oponaUderzeniaProg: 6,        // uderzenie w felgę (nFelgaMax: siła felgi / obciążenie statyczne) poniżej progu nie szkodzi
    oponaUderzeniaZyw: 150,       // suma (nFelgaMax − próg) po klatkach, przy której opona zostaje przebita (log teren 5: ok. 70 na 70 s, teren 2: ok. 24 na 77 s, teren 3: ok. 1)
    oponaWyciekKlatki: 600,       // po przebiciu ciśnienie spada do minimum w 10 s
    oponaWyciekCisnienie: 0.65,   // przebita opona ma (1 − 0,65) ciśnienia (miękka, dobija do felgi)
    oponaWyciekGrip: 0.25,        // ...i o tyle gorszą przyczepność
    oponaWyciekOpor: 2,           // ...i tyle razy większy opór toczenia ponad bazowy (×(1 + 2))
    // --- kierowca (0.40) ---
    kierowcaFiltrKlatki: 4,       // stała czasu filtra przeciążenia (ok. 65 ms): pojedyncze piki z podkroków nie liczą się, bo kierowcę obciąża czas trwania
    kierowcaProg: 1.5,            // przeciążenie [g] (pionowe: dobicie ponad 1 g, wzdłużne: hamowanie/przyspieszanie), poniżej którego kierowcy nic nie jest
    kierowcaGMax: 6,              // przeciążenie powyżej tej wartości liczy się jak ta wartość (pojedyncze rozbicia nie zabijają od razu)
    kierowcaRefNaMin: 300,        // typowa dawka Σ(g − próg)² na minutę jazdy po trudnym terenie (logi jazdy: teren 3 ok. 260, teren 5 ok. 265, teren 2 ok. 600, teren 1 ok. 2)
    zywotnoscKierowcyMin: 10,     // minuty takiej jazdy do utraty sił (kierowca się regeneruje po przejeździe, więc to wytrzymałość na jeden przejazd)
    kierowcaRegeneracja: 1,       // ułamek zdrowia odzyskany po przejeździe (1 = pełne, 0 = nic)
    // --- łańcuchy na koła (1.4c); wartości startowe do balansu ---
    zywotnoscLancuchaMin: 25,     // minuty jazdy z prędkością odniesienia po nawierzchni o mnożniku zużycia 1 do pełnego zużycia (wytrzymałość łańcucha mnoży)
    lancuchPredkoscRef: 9.26,     // prędkość obwodowa koła odniesienia [px/klatkę] = ok. 40 km/h
    lancuchWykladnikPredkosci: 1.5, // zużycie rośnie z prędkością obrotową koła: (v / vRef)^wykładnik
    lancuchObciazenieProg: 5,     // obciążenie (mnożnik nawierzchni · (v / vRef)² · nacisk) powyżej tego progu × wytrzymałość zaczyna ciąć łańcuch
    lancuchSlabniecie: 0.6,       // zużyty łańcuch (zużycie 1) ma (1 − 0,6) wytrzymałości
    lancuchNaciskWsp: 0.15,       // wpływ przeciążenia koła (n = siła / obciążenie statyczne ponad 1) na obciążenie łańcucha
    lancuchNaciskMax: 6,          // ucięcie n
    lancuchZerwanieZyw: 3600      // suma (obciążenie − próg) po klatkach, przy której łańcuch pęka (nadwyżka 1 przez 60 s, nadwyżka 3 przez 20 s)
});

const KLATEK_NA_MIN = 3600;

function nowyNaped() {
    return { Dsp: 0, Tsp: 0, Dzeb: 0, Dsyn: 0, Dud: 0, poziomSp: 0, poziomSk: 0, poprzBieg: -1, poprzObroty: 0,
        // statystyka (do kalibracji i późniejszego podglądu): sumy od startu próby
        sumaPoslizg: 0, sumaZeb: 0, sumaSyn: 0, sumaUdar: 0, zmian: 0,
        // silnik (0.37)
        Dsil: 0, Tsil: 0, poziomSil: 0, sumaPraca: 0, sumaLim: 0, sumaMoc: 0 };
}
function nowyKierowca() { return { D: 0, gz: 0, gx: 0, g: 0, gMax: 0, poziom: 0, dawka: 0 }; }
function noweOpony() { return { Db: [0, 0], Pu: [0, 0], wyciek: [0, 0], poziomB: [0, 0], poziomP: [0, 0], sumaE: [0, 0] }; }
function noweHamulce() { return { Dh: [0, 0], poziomH: [0, 0], Tplyn: 0, poziomPlyn: 0, sumaE: [0, 0] }; }
function nowyLancuch() { return { aktywny: [false, false], wytrz: [1, 1], Dz: [0, 0], Pz: [0, 0], zerwany: [false, false], poziom: [0, 0] }; }
function nowaOs() {
    return { Ds: 0, Dt: 0, T: 0, wCyklu: false, szczyt: 0, eOdb: 0, luka: 0, poziomS: 0, poziomT: 0 };
}

// Wytrzymałość części: mnożniki żywotności (1 = bazowo). Źródła: wytrzymałość pojazdu (JSON, sekcja "wytrzymalosc") razy ulepszenia.
export const CZESCI_WYTRZYMALOSCI = ['sprezyna', 'tlumik', 'sprzeglo', 'skrzynia', 'silnik', 'klocki', 'opona', 'oponaUderzenia', 'kierowca'];
// Wytrzymałość konkretnych slotów (13 slotów garażu, z zamontowanych części). Mnoży się z wytrzymałością pojazdu i ulepszeń.
export const SLOTY_WYTRZYMALOSCI = ['silnik', 'skrzynia', 'sprzeglo', 'sprezynaPrzod', 'sprezynaTyl', 'amortyzatorPrzod', 'amortyzatorTyl', 'oponaPrzod', 'oponaTyl', 'hamulecPrzod', 'hamulecTyl', 'kierowca'];
function nowaWytrzymaloscSlotow() { const w = {}; for (const c of SLOTY_WYTRZYMALOSCI) w[c] = 1; return w; }
function nowaWytrzymalosc() { const w = {}; for (const c of CZESCI_WYTRZYMALOSCI) w[c] = 1; return w; }

// Stałe przeliczone z parametrów i wytrzymałości (żywotność efektywna = żywotność bazowa × mnożnik). Przy mnożnikach 1 wyniki są identyczne jak w 0.37.
function przeliczStale(s) {
    const p = s.p, w = s.wytrz;
    const sl = s.wytrzSloty, NAZWY = ['Tyl', 'Przod'];
    const os = (cz, slotPrefiks) => NAZWY.map((n) => w[cz] * sl[slotPrefiks + n]);   // mnożnik części × mnożnik slotu danej osi
    const wSpr = os('sprezyna', 'sprezyna'), wTlu = os('tlumik', 'amortyzator'), wKlo = os('klocki', 'hamulec'), wOpo = os('opona', 'opona'), wUde = os('oponaUderzenia', 'opona');
    s.skalaSprezyny = wSpr.map((m) => p.zywotnoscRefSprezynyMin / (p.zywotnoscSprezynyMin * m));
    s.kPraca = wTlu.map((m) => 1 / (p.pracaRefNaMin * (p.zywotnoscTlumikaMin * m)));
    s.kPoslizg = 1 / (p.poslizgRefNaMin * (p.zywotnoscSprzeglaMin * (w.sprzeglo * sl.sprzeglo)));
    s.kZeb = p.zebUdzial / (p.zebRefNaMin * (p.zywotnoscSkrzyniMin * (w.skrzynia * sl.skrzynia)));
    s.kSyn = (1 - p.zebUdzial) / (p.synRefNaMin * (p.zywotnoscSkrzyniMin * (w.skrzynia * sl.skrzynia)));
    s.kSprzCieplo = p.sprzegloCieploNaMin / (p.sprzegloCieploProg * KLATEK_NA_MIN) / (w.sprzeglo * sl.sprzeglo);
    const zs = p.zywotnoscSilnikaMin * (w.silnik * sl.silnik);
    s.kSilPraca = p.silnikUdzialBazy / (p.silnikPracaRefNaMin * zs);
    s.kSilLim = p.silnikUdzialLimitera / (p.silnikLimiterRefNaMin * zs);
    s.kSilCieplo = p.silnikCieploZuzycieNaMin / (p.silnikCieploSzerokosc * KLATEK_NA_MIN * (zs / 60));
    s.kSilNiskie = 1 / (p.silnikNiskieObrotyKlatek * zs * KLATEK_NA_MIN);
    s.kKlocki = wKlo.map((m) => 1 / (p.hamowanieRefOs * (p.zywotnoscKlockowHamowan * m)));
    s.kCieplo = p.ciepleZuzycieNaMin / (p.cieploProg * KLATEK_NA_MIN);
    s.kOpona = wOpo.map((m) => 1 / (p.oponaPoslizgRefNaMin * (p.zywotnoscOponMin * m)));
    s.kUderzenia = wUde.map((m) => 1 / (p.oponaUderzeniaZyw * m));
    s.kKierowca = 1 / (p.kierowcaRefNaMin * (p.zywotnoscKierowcyMin * (w.kierowca * sl.kierowca)));
}

export function nowyStanUszkodzen(liczbaOsi = 2, nadpisania = {}) {
    const p = { ...PARAMETRY_DOMYSLNE, ...nadpisania };
    const s = {
        p,
        osie: Array.from({ length: liczbaOsi }, nowaOs), naped: nowyNaped(), ham: noweHamulce(), opony: noweOpony(), kierowca: nowyKierowca(), lancuchy: nowyLancuch(),
        mod: { trwaloscKlockow: 1, odpornoscPlynu: 1 },   // modyfikatory od ulepszeń (nie są zużyciem: reset ani zapis ich nie ruszają)
        wytrzPojazdu: nowaWytrzymalosc(), wytrzUlepszen: nowaWytrzymalosc(), wytrz: nowaWytrzymalosc(), wytrzSloty: nowaWytrzymaloscSlotow(),
        czas: 0, komunikat: '', komunikatCzas: 0
    };
    przeliczStale(s);
    return s;
}

function przyjmijWytrzymalosc(cel, m) {
    for (const c of CZESCI_WYTRZYMALOSCI) cel[c] = 1;
    if (m && typeof m === 'object') for (const c of CZESCI_WYTRZYMALOSCI) {
        const v = Number(m[c]);
        if (m[c] !== undefined && Number.isFinite(v) && v > 0) cel[c] = Math.min(10, Math.max(0.1, v));
    }
}
// Wytrzymałość slotów z zamontowanych części (brakujące sloty = 1). Zakres 0,1..10. Zwraca kopię.
export function ustawWytrzymaloscSlotow(s, m) {
    for (const c of SLOTY_WYTRZYMALOSCI) {
        const v = Number(m && m[c]);
        s.wytrzSloty[c] = (m && m[c] !== undefined && Number.isFinite(v) && v > 0) ? Math.min(10, Math.max(0.1, v)) : 1;
    }
    przeliczStale(s); return { ...s.wytrzSloty };
}
function zlozWytrzymalosc(s) { for (const c of CZESCI_WYTRZYMALOSCI) s.wytrz[c] = s.wytrzPojazdu[c] * s.wytrzUlepszen[c]; przeliczStale(s); }
// Wytrzymałość bazowa pojazdu (z JSON-a; null/brak = wszystko 1). Mnożnik 2 = część wytrzymuje dwa razy dłużej, 0,5 = pół. Zakres 0,1..10.
export function ustawWytrzymaloscPojazdu(s, m) { przyjmijWytrzymalosc(s.wytrzPojazdu, m); zlozWytrzymalosc(s); return { ...s.wytrz }; }
// Wytrzymałość z ulepszeń (mnoży się z wytrzymałością pojazdu). Podane części zastępują poprzednie ulepszenia, brakujące zostają.
export function ustawWytrzymaloscUlepszen(s, m) {
    if (m && typeof m === 'object') for (const c of CZESCI_WYTRZYMALOSCI) {
        const v = Number(m[c]);
        if (m[c] !== undefined && Number.isFinite(v) && v > 0) s.wytrzUlepszen[c] = Math.min(10, Math.max(0.1, v));
    }
    zlozWytrzymalosc(s); return { ...s.wytrz };
}

export function resetujUszkodzenia(s) {
    for (let i = 0; i < s.osie.length; i++) s.osie[i] = nowaOs();
    s.naped = nowyNaped(); s.ham = noweHamulce(); s.opony = noweOpony(); s.kierowca = nowyKierowca();
    { const l = s.lancuchy; s.lancuchy = nowyLancuch(); s.lancuchy.aktywny = l.aktywny; s.lancuchy.wytrz = l.wytrz; }   // wyposażenie (które osie mają łańcuch i jaki) zostaje, zużycie od zera
    s.czas = 0; s.komunikat = ''; s.komunikatCzas = 0;
}

function poziom(s, D) { return D >= s.p.progKrytyczny ? 2 : (D >= s.p.progOstrzezenia ? 1 : 0); }
const NAZWY_OSI = ['z tyłu', 'z przodu'];
function ustawKomunikat(s, tekst) { s.komunikat = tekst; s.komunikatCzas = s.p.komunikatKlatki; }

function zamknijCykl(s, o, i) {
    const p = s.p;
    const a = Math.min(o.szczyt, p.amplitudaMax);
    const zmeczenie = Math.pow(a / p.amplitudaRef, p.wykladnikSN) / p.cyklePrzyRef * s.skalaSprezyny[i];
    const udar = Math.max(0, o.eOdb - p.odbojnikProg) * p.odbojnikSkala;
    o.Ds = Math.min(1, o.Ds + zmeczenie + udar);
    o.wCyklu = false; o.szczyt = 0; o.eOdb = 0; o.luka = 0;
}

// Jedna klatka jednej osi. dt w klatkach; Esp = szczyt energii sprężyny w klatce, Eodb / Etl = energie odbojnika i tłumika
// zsumowane w klatce, kSpr = aktualna (efektywna) sztywność sprężyny, Fstat = obciążenie statyczne koła.
function przetworzOs(s, i, dt, Esp, Eodb, Etl, kSpr, Fstat) {
    const p = s.p, o = s.osie[i];
    // --- sprężyna ---
    const a = (Fstat > 0 && kSpr > 0) ? Math.sqrt(2 * Esp * kSpr) / Fstat : 0;
    if (a > p.amplitudaMin) {
        if (!o.wCyklu) { o.wCyklu = true; o.szczyt = 0; o.eOdb = 0; }
        if (a > o.szczyt) o.szczyt = a;
        o.eOdb += Eodb; o.luka = 0;
    } else if (o.wCyklu) {
        o.eOdb += Eodb; o.luka += dt;
        if (o.luka > p.lukaCyklu) zamknijCykl(s, o, i);
    }
    // --- amortyzator ---
    const limit = p.filtrTlumika * (Esp + Eodb + 0.5);
    const Ef = Etl < limit ? Etl : limit;
    o.T = o.T * Math.exp(-dt / p.cieploTau) + Ef;
    let dD = Ef * s.kPraca[i];
    if (o.T > p.cieploProg) dD += (o.T - p.cieploProg) * s.kCieplo * dt;
    o.Dt = Math.min(1, o.Dt + dD);
    // --- poziomy i komunikaty ---
    const pS = poziom(s, o.Ds), pT = poziom(s, o.Dt);
    if (pS > o.poziomS) ustawKomunikat(s, 'Sprężyna ' + NAZWY_OSI[i] + (pS === 2 ? ': krytyczne zużycie' : ': osłabiona'));
    if (pT > o.poziomT) ustawKomunikat(s, 'Amortyzator ' + NAZWY_OSI[i] + (pT === 2 ? ': krytyczne zużycie' : ': traci tłumienie'));
    o.poziomS = pS; o.poziomT = pT;
}

// Wołane raz na klatkę, PRZED wyzerowaniem akumulatorów obciazenia.js. kolaObc = ak.kola (tył, przód), Fstat = ak.Fstat.
export function przetworzKlatke(s, dt, kolaObc, Fstat, kSpr0, kSpr1) {
    if (!(dt > 0)) return;
    s.czas += dt;
    if (s.czas < s.p.ochronaStartuKlatki) return;
    if (s.komunikatCzas > 0) { s.komunikatCzas -= dt; if (s.komunikatCzas <= 0) { s.komunikatCzas = 0; s.komunikat = ''; } }
    const n = Math.min(s.osie.length, kolaObc.length);
    for (let i = 0; i < n; i++) {
        const a = kolaObc[i];
        przetworzOs(s, i, dt, a.E_sprezynaMax, a.E_odbojnik, a.E_tlumik, i === 0 ? kSpr0 : kSpr1, Fstat[i]);
    }
}

// Nowa próba. trwale = false: wszystko od zera (obecne zachowanie). trwale = true (przyszłe trwałe zużycie): zużycie części zostaje,
// zerują się tylko wielkości chwilowe (temperatury, cykle w toku, ochrona startu, komunikat).
export function rozpocznijPrzejazd(s, trwale = false) {
    if (!trwale) { resetujUszkodzenia(s); return; }
    for (const o of s.osie) { o.T = 0; o.wCyklu = false; o.szczyt = 0; o.eOdb = 0; o.luka = 0; }
    const n = s.naped; n.Tsp = 0; n.Tsil = 0; n.poprzBieg = -1; n.poprzObroty = 0;
    s.ham.Tplyn = 0; s.ham.poziomPlyn = 0;
    { const k = s.kierowca; k.D *= (1 - s.p.kierowcaRegeneracja); k.gz = 0; k.gx = 0; k.g = 0; k.gMax = 0; k.poziom = poziom(s, k.D); }   // kierowca odpoczywa między przejazdami
    s.czas = 0; s.komunikat = ''; s.komunikatCzas = 0;
}

export function zuzycieSkrzyni(s) { const n = s.naped; return Math.min(1, n.Dzeb + n.Dsyn + n.Dud); }

// Napęd w jednej klatce (po przetworzKlatke). n = ak.naped z obciazenia.js, kolaObc[i].tarcieMax, os napędzana = udzialNapedu > 0.
// bieg / obrotyKolPot / obroty: stan przekładni (obrotyKolPot = obroty kół przeliczone na aktualny bieg także w czasie przerwy).
export function przetworzNaped(s, dt, n, kolaObc, napedzana0, napedzana1, bieg, obroty, obrotyKolPot, vKmh = 0) {
    if (!(dt > 0)) return;
    const p = s.p, a = s.naped;
    const poprzBieg = a.poprzBieg, poprzObroty = a.poprzObroty;
    a.poprzBieg = bieg; a.poprzObroty = obroty;
    if (s.czas < p.ochronaStartuKlatki) return;
    // --- sprzęgło ---
    const E = n.E_poslizgSprz;
    a.sumaPoslizg += E;
    a.Tsp = a.Tsp * Math.exp(-dt / p.sprzegloTau) + E;
    let dD = E * s.kPoslizg;
    if (a.Tsp > p.sprzegloCieploProg) dD += (a.Tsp - p.sprzegloCieploProg) * s.kSprzCieplo * dt;
    a.Dsp = Math.min(1, a.Dsp + dD);
    // --- skrzynia: zębatki ---
    const L = n.L_sum / dt;
    if (L > 0) { const z = Math.pow(L / p.zebLref, p.zebWykladnik) * dt; a.sumaZeb += z; a.Dzeb = Math.min(1, a.Dzeb + z * s.kZeb); }
    // --- skrzynia: synchronizatory (zmiana na bieg ≥ 1: różnica obrotów silnika sprzed zmiany i kół na nowym biegu) ---
    if (poprzBieg !== -1 && bieg !== poprzBieg && bieg >= 1) {
        const delta = Math.abs(poprzObroty - obrotyKolPot);
        a.sumaSyn += delta; a.zmian++; a.Dsyn = Math.min(1, a.Dsyn + delta * s.kSyn);
    }
    // --- skrzynia: szarpnięcie napędu ---
    let nT = 0;
    if (napedzana0 && kolaObc[0].tarcieMax > nT) nT = kolaObc[0].tarcieMax;
    if (napedzana1 && kolaObc[1].tarcieMax > nT) nT = kolaObc[1].tarcieMax;
    if (nT > p.udarProg) { const u = nT - p.udarProg; a.sumaUdar += u; a.Dud = Math.min(1, a.Dud + u * p.udarSkala); }
    // --- silnik: obciążenie (moment · obroty²), ogranicznik, jazda na zbyt niskich obrotach, przegrzanie ---
    const praca = n.M_obr2_sum; a.sumaPraca += praca; a.sumaLim += n.czasLimiter;
    const P = n.M_obr_sum / dt, ch = p.silnikChlodzenieMin + (1 - p.silnikChlodzenieMin) * Math.min(1, vKmh / p.silnikChlodzenieKmh);
    a.Tsil += (P / ch - a.Tsil) * (1 - Math.exp(-dt / p.silnikTau));
    let dS = praca * s.kSilPraca + n.czasLimiter * s.kSilLim + n.czasNiskie * s.kSilNiskie;
    if (a.Tsil > p.silnikCieploProg) dS += (a.Tsil - p.silnikCieploProg) * s.kSilCieplo * dt;
    const dsilPrzed = a.Dsil;
    a.Dsil = Math.min(1, a.Dsil + dS);
    // --- poziomy i komunikaty ---
    const pSp = poziom(s, a.Dsp), pSk = poziom(s, zuzycieSkrzyni(s)), pSi = poziom(s, a.Dsil);
    if (pSi > a.poziomSil) ustawKomunikat(s, pSi === 2 ? 'Silnik: krytyczne zużycie' : 'Silnik: traci moc');
    a.poziomSil = pSi;
    if (pSp > a.poziomSp) ustawKomunikat(s, pSp === 2 ? 'Sprzęgło: krytyczne zużycie' : 'Sprzęgło: ślizga się');
    if (pSk > a.poziomSk) ustawKomunikat(s, pSk === 2 ? 'Skrzynia: krytyczne zużycie' : 'Skrzynia: zużyta');
    a.poziomSp = pSp; a.poziomSk = pSk;
    if (a.Dsil >= 1 && dsilPrzed < 1) ustawKomunikat(s, 'Silnik się zatarł');   // zatarcie (0.46): main.js kończy próbę
}
// Zatarcie silnika (0.46): silnik zużyty w 100% zaciera się i próba się kończy. Nie wpływa na fizykę, tylko na przebieg gry.
export function silnikZatarty(s) { return s.naped.Dsil >= 1; }
// Blok "dane" zużycia silnika dla zadanej wartości zdrowia (0..1); używa go druciarska naprawa w garażu (stanGracza.js), żeby nie znać pól modelu.
export function daneZuzyciaSilnika(zdrowie) { return { Dsil: kl(1 - zdrowie) }; }

// Modyfikatory od ulepszeń hamulców (1 = pojazd bazowy). trwaloscKlockow: ile razy wolniej zużywają się klocki (2 = dwa razy dłużej);
// odpornoscPlynu: ile razy mniej grzeje się płyn od tego samego hamowania (2 = potrzeba dwa razy więcej hamowania do przegrzania).
// Nieznane lub nieprawidłowe wartości są pomijane; zakres 0,1..10. Zwraca aktualne modyfikatory.
export function ustawModyfikatory(s, m) {
    if (m && typeof m === 'object' && m.wytrzymalosc) ustawWytrzymaloscUlepszen(s, m.wytrzymalosc);
    if (m && typeof m === 'object') for (const k of Object.keys(s.mod)) {
        const v = Number(m[k]);
        if (m[k] !== undefined && Number.isFinite(v) && v > 0) s.mod[k] = Math.min(10, Math.max(0.1, v));
    }
    return { ...s.mod };
}

// Hamulce w jednej klatce: klocki zużywają się proporcjonalnie do energii hamowania osi (E_hamulec), płyn nagrzewa się od energii obu osi
// i stygnie z czasem (spadek siły hamowania mija po ostygnięciu). Bez hamowania nic się nie dzieje.
export function przetworzHamulce(s, dt, kolaObc) {
    if (!(dt > 0) || s.czas < s.p.ochronaStartuKlatki) return;
    const p = s.p, h = s.ham;
    h.Tplyn *= Math.exp(-dt / p.plynTau);
    let razem = 0;
    const n = Math.min(2, kolaObc.length);
    for (let i = 0; i < n; i++) {
        const E = kolaObc[i].E_hamulec;
        if (E > 0) { razem += E; h.sumaE[i] += E; h.Dh[i] = Math.min(1, h.Dh[i] + E * s.kKlocki[i] / s.mod.trwaloscKlockow); }
        const pz = poziom(s, h.Dh[i]);
        if (pz > h.poziomH[i]) ustawKomunikat(s, 'Hamulec ' + NAZWY_OSI[i] + (pz === 2 ? ': klocki prawie zużyte' : ': klocki się zużywają'));
        h.poziomH[i] = pz;
    }
    h.Tplyn += razem / p.hamowanieRefRazem / s.mod.odpornoscPlynu;
    const pp = h.Tplyn >= p.plynProg + 0.75 * p.plynSzerokosc ? 2 : (h.Tplyn >= p.plynProg ? 1 : 0);
    if (pp > h.poziomPlyn) ustawKomunikat(s, pp === 2 ? 'Płyn hamulcowy: mocno przegrzany' : 'Płyn hamulcowy: przegrzewa się');
    h.poziomPlyn = pp;
}
// Opony w jednej klatce: bieżnik zużywa się od pracy tarcia w poślizgu (buksowanie, hamowanie, ślizg), a uderzenia w felgę
// (opona dobita do końca) kumulują uszkodzenie; po przekroczeniu progu opona jest przebita i powoli traci ciśnienie.
export function przetworzOpony(s, dt, kolaObc) {
    if (!(dt > 0) || s.czas < s.p.ochronaStartuKlatki) return;
    const p = s.p, o = s.opony;
    const n = Math.min(2, kolaObc.length);
    for (let i = 0; i < n; i++) {
        const a = kolaObc[i];
        if (a.E_poslizg > 0) { o.sumaE[i] += a.E_poslizg; o.Db[i] = Math.min(1, o.Db[i] + a.E_poslizg * s.kOpona[i]); }
        if (a.nFelgaMax > p.oponaUderzeniaProg) o.Pu[i] = Math.min(1, o.Pu[i] + (a.nFelgaMax - p.oponaUderzeniaProg) * s.kUderzenia[i] * dt);
        if (o.Pu[i] >= 1 && o.wyciek[i] < 1) o.wyciek[i] = Math.min(1, o.wyciek[i] + dt / p.oponaWyciekKlatki);
        const pb = poziom(s, o.Db[i]), pp = o.Pu[i] >= 1 ? 2 : 0;
        if (pp > o.poziomP[i]) ustawKomunikat(s, 'Opona ' + NAZWY_OSI[i] + ': przebita');
        else if (pb > o.poziomB[i]) ustawKomunikat(s, 'Opona ' + NAZWY_OSI[i] + (pb === 2 ? ': bieżnik prawie zużyty' : ': bieżnik się zużywa'));
        o.poziomB[i] = pb; o.poziomP[i] = pp;
    }
}
// Łańcuchy w jednej klatce (1.4c). Zużycie rośnie z drogą obwodową koła po nawierzchni (mnożnik zużycia nawierzchni · (v/vRef)^w); zużyty łańcuch traci wytrzymałość.
// Zerwanie: obciążenie = mnożnik nawierzchni · (v/vRef)² · (1 + wsp · (n − 1)) ponad próg × wytrzymałość daje przeciążenie, które się kumuluje; po przekroczeniu
// łańcuch pęka. Bez losowości. kolaObc[i].lan_zuz / lan_obcMax / lan_dt zbiera main.js w pętli styku (obserwujLancuch).
export function przetworzLancuchy(s, dt, kolaObc) {
    if (!(dt > 0) || s.czas < s.p.ochronaStartuKlatki) return;
    const p = s.p, l = s.lancuchy;
    const n = Math.min(2, kolaObc.length);
    for (let i = 0; i < n; i++) {
        if (!l.aktywny[i] || l.zerwany[i]) continue;
        const a = kolaObc[i];
        if (!(a.lan_dt > 0)) continue;
        const r = a.obwodMax / p.lancuchPredkoscRef;
        const w = Math.max(0.2, l.wytrz[i]);
        l.Dz[i] = Math.min(1, l.Dz[i] + a.lan_zuz * Math.pow(r, p.lancuchWykladnikPredkosci) / (KLATEK_NA_MIN * p.zywotnoscLancuchaMin * w));
        const nacisk = 1 + p.lancuchNaciskWsp * Math.max(0, Math.min(p.lancuchNaciskMax, a.nMax) - 1);
        const obciazenie = a.lan_obcMax * r * r * nacisk, wytrzymalosc = w * (1 - p.lancuchSlabniecie * l.Dz[i]) * p.lancuchObciazenieProg;
        if (obciazenie > wytrzymalosc) l.Pz[i] = Math.min(1, l.Pz[i] + (obciazenie - wytrzymalosc) * a.lan_dt / p.lancuchZerwanieZyw);
        const nazwa = 'Łańcuch ' + (i === 0 ? 'tył' : 'przód');
        if (l.Pz[i] >= 1) { l.zerwany[i] = true; ustawKomunikat(s, nazwa + ': zerwany!'); l.poziom[i] = 2; continue; }
        const pz = poziom(s, l.Dz[i]);
        if (pz > l.poziom[i]) ustawKomunikat(s, nazwa + (pz === 2 ? ': prawie zużyty' : ': zużywa się'));
        l.poziom[i] = pz;
    }
}
// Sprawność łańcucha na osi 0..1 (1 = nowy, 0 = zużyty lub zerwany): rozmywa jego wpływ na przyczepność do 1.
export function wspolczynnikLancucha(s, i) { const l = s.lancuchy; return l.aktywny[i] && !l.zerwany[i] ? 1 - l.Dz[i] : 0; }
// Które osie mają łańcuch i jak wytrzymały (wytrzymalosc z pliku części). dane = [tył, przód], każdy { wytrzymalosc } albo null.
export function ustawLancuchy(s, dane) {
    const l = s.lancuchy;
    for (let i = 0; i < 2; i++) { const d = dane && dane[i]; l.aktywny[i] = !!d; l.wytrz[i] = d ? d.wytrzymalosc : 1; if (!d) { l.Dz[i] = 0; l.Pz[i] = 0; l.zerwany[i] = false; l.poziom[i] = 0; } }
}
// Kierowca w jednej klatce: obciąża go przeciążenie nadwozia (średnia z klatki, wygładzona filtrem ~65 ms): pionowe ponad 1 g
// (lądowania, dobicia) i wzdłużne. Dawka = (g − próg)² · czas, więc miękkie zawieszenie, które rozkłada uderzenie w czasie, jest łagodniejsze.
// nadw = ak.nadwozie z obciazenia.js (nzSuma, nxSuma = całki po czasie klatki), dt = czas klatki.
export function przetworzKierowce(s, dt, nadw) {
    if (!(dt > 0) || s.czas < s.p.ochronaStartuKlatki) return;
    const p = s.p, k = s.kierowca;
    const gz = Math.max(0, nadw.nzSuma / dt - 1), gx = Math.abs(nadw.nxSuma / dt);
    const f = 1 - Math.exp(-dt / p.kierowcaFiltrKlatki);
    k.gz += (gz - k.gz) * f; k.gx += (gx - k.gx) * f;
    const g = Math.hypot(k.gz, k.gx); k.g = g; if (g > k.gMax) k.gMax = g;
    const gc = g < p.kierowcaGMax ? g : p.kierowcaGMax;
    if (gc > p.kierowcaProg) { const e = gc - p.kierowcaProg; k.dawka += e * e * dt; k.D = Math.min(1, k.D + e * e * dt * s.kKierowca); }
    const pz = poziom(s, k.D);
    if (pz > k.poziom) ustawKomunikat(s, pz === 2 ? 'Kierowca: bliski utraty sił' : 'Kierowca: obite żebra');
    k.poziom = pz;
}
export function kierowcaWytrzymal(s) { return s.kierowca.D < 1; }

// Współczynniki opony osi i (zaokrąglone do 0,01): przyczepność (bieżnik od 50% zużycia, przebicie), ciśnienie i opór toczenia (przebicie).
export function wspolczynnikPrzyczepnosciOpony(s, i) {
    const p = s.p, o = s.opony;
    const bieznik = 1 - p.oponaGripSpadek * Math.max(0, (o.Db[i] - p.progOstrzezenia) / (1 - p.progOstrzezenia));
    const przebicie = 1 - p.oponaWyciekGrip * o.wyciek[i];
    return Math.round(bieznik * przebicie * 100) / 100;
}
export function wspolczynnikCisnieniaOpony(s, i) { return Math.round((1 - s.p.oponaWyciekCisnienie * s.opony.wyciek[i]) * 100) / 100; }
export function wspolczynnikOporuToczenia(s, i) { return Math.round((1 + s.p.oponaWyciekOpor * s.opony.wyciek[i]) * 100) / 100; }

// Współczynnik siły hamowania osi i (zaokrąglony do 0,01): zużyte klocki (od 50%) razy chwilowy spadek od przegrzanego płynu.
export function wspolczynnikHamulca(s, i) {
    const p = s.p, h = s.ham;
    const klocki = 1 - p.klockiSpadek * Math.max(0, (h.Dh[i] - p.progOstrzezenia) / (1 - p.progOstrzezenia));
    const plyn = 1 - p.plynSpadek * Math.min(1, Math.max(0, (h.Tplyn - p.plynProg) / p.plynSzerokosc));
    return Math.round(klocki * plyn * 100) / 100;
}

// Współczynnik siły napędowej: silnik (zużycie + chwilowe przegrzanie), sprzęgło (spadek momentu od zużycia 50% + chwilowy spadek od przegrzania) razy straty skrzyni; zaokrąglony do 0,01.
export function wspolczynnikNapedu(s) {
    const p = s.p, a = s.naped;
    const zuzycie = p.sprzegloSpadekMomentu * Math.max(0, (a.Dsp - p.progOstrzezenia) / (1 - p.progOstrzezenia));
    const cieplo = p.sprzegloSpadekCieplo * Math.min(1, Math.max(0, (a.Tsp - p.sprzegloCieploProg) / p.sprzegloCieploProg));
    const silnik = (1 - p.silnikSpadekMocy * a.Dsil) * (1 - p.silnikSpadekCieplo * Math.min(1, Math.max(0, (a.Tsil - p.silnikCieploProg) / p.silnikCieploSzerokosc)));
    return Math.round((1 - zuzycie) * (1 - cieplo) * (1 - p.skrzyniaStratyMocy * zuzycieSkrzyni(s)) * silnik * 100) / 100;
}
// Mnożnik przerwy przy zmianie biegu (zużyte synchronizatory); zaokrąglony do 0,01.
export function mnoznikPrzerwy(s) { return Math.round((1 + s.p.skrzyniaDluzszaZmiana * zuzycieSkrzyni(s)) * 100) / 100; }

// Współczynniki do podmiany parametrów osi; zaokrąglone do 0,01, więc obiekt parametrów zmienia się rzadko (nie co klatkę).
export function wspolczynnikSprezyny(s, i) { return Math.round((1 - s.p.spadekSztywnosci * s.osie[i].Ds) * 100) / 100; }
export function wspolczynnikTlumika(s, i) { return Math.round((1 - s.p.spadekTlumienia * s.osie[i].Dt) * 100) / 100; }

// Wypełnia (w miejscu, bez alokacji) obiekt daneUszkodzen dla interfejsu: zużycie 0..1 i poziom 0/1/2.
export function uzupelnijDaneUszkodzen(s, d) {
    d.dostepne = true;
    d.komunikat = s.komunikat;
    const t = s.osie[0], pr = s.osie[1];
    d.sprezynaTyl = t.Ds; d.sprezynaTylPoziom = t.poziomS;
    d.sprezynaPrzod = pr.Ds; d.sprezynaPrzodPoziom = pr.poziomS;
    d.amortyzatorTyl = t.Dt; d.amortyzatorTylPoziom = t.poziomT;
    d.amortyzatorPrzod = pr.Dt; d.amortyzatorPrzodPoziom = pr.poziomT;
    const n = s.naped;
    d.sprzeglo = n.Dsp; d.sprzegloPoziom = n.poziomSp;
    d.skrzynia = zuzycieSkrzyni(s); d.skrzyniaPoziom = n.poziomSk;
    d.silnik = n.Dsil; d.silnikPoziom = n.poziomSil;
    const h = s.ham;
    d.hamulecTyl = h.Dh[0]; d.hamulecTylPoziom = h.poziomH[0];
    d.hamulecPrzod = h.Dh[1]; d.hamulecPrzodPoziom = h.poziomH[1];
    d.kierowca = s.kierowca.D; d.kierowcaPoziom = s.kierowca.poziom; d.kierowcaPrzeciazenie = s.kierowca.g;   // przeciążenie chwilowe [g]
    const op = s.opony;
    d.oponaTyl = op.Db[0]; d.oponaTylPoziom = Math.max(op.poziomB[0], op.poziomP[0]); d.oponaTylPrzebita = op.Pu[0] >= 1;
    d.oponaPrzod = op.Db[1]; d.oponaPrzodPoziom = Math.max(op.poziomB[1], op.poziomP[1]); d.oponaPrzodPrzebita = op.Pu[1] >= 1;
    d.hamulecPlyn = Math.min(1, h.Tplyn / (s.p.plynProg + s.p.plynSzerokosc)); d.hamulecPlynPoziom = h.poziomPlyn;   // chwilowe przegrzanie 0..1
}

export function zapiszUszkodzenia(s) {
    return JSON.parse(JSON.stringify({ wersja: 5, osie: s.osie, naped: s.naped, ham: s.ham, opony: s.opony, kierowca: s.kierowca, lancuchy: s.lancuchy, czas: s.czas, komunikat: s.komunikat, komunikatCzas: s.komunikatCzas }));
}
export function wczytajUszkodzenia(s, dane) {
    if (!dane || (dane.wersja !== 1 && dane.wersja !== 2 && dane.wersja !== 3 && dane.wersja !== 4 && dane.wersja !== 5) || !Array.isArray(dane.osie) || dane.osie.length !== s.osie.length) return false;
    for (let i = 0; i < s.osie.length; i++) s.osie[i] = { ...nowaOs(), ...dane.osie[i] };
    s.naped = { ...nowyNaped(), ...(dane.naped || {}) };
    s.ham = { ...noweHamulce(), ...(dane.ham || {}) };
    s.opony = { ...noweOpony(), ...(dane.opony || {}) };
    s.kierowca = { ...nowyKierowca(), ...(dane.kierowca || {}) };
    { const l = nowyLancuch(); const d = dane.lancuchy || {}; for (const k of ['Dz', 'Pz', 'zerwany', 'poziom']) if (Array.isArray(d[k])) l[k] = [d[k][0], d[k][1]]; l.aktywny = s.lancuchy.aktywny; l.wytrz = s.lancuchy.wytrz; s.lancuchy = l; }
    s.czas = Number(dane.czas) || 0; s.komunikat = String(dane.komunikat || ''); s.komunikatCzas = Number(dane.komunikatCzas) || 0;
    return true;
}

// ---- Zużycie per slot (stan gracza, 0.41) ----------------------------------------------------------------------
// Każdy slot garażu ma własne zużycie: {zdrowie: 0..1, dane: {...}} albo null (część nowa). Indeks osi: 0 = tył, 1 = przód.
// Kierowca i płyn hamulcowy nie są częściami zużywanymi trwale (kierowca się regeneruje, płyn stygnie) – zawsze null.
const kl = (x) => Math.min(1, Math.max(0, Number(x) || 0));
export function eksportujZuzycie(s) {
    const n = s.naped, h = s.ham, o = s.opony, wynik = {};
    wynik.silnik = { zdrowie: 1 - n.Dsil, dane: { Dsil: n.Dsil } };
    wynik.sprzeglo = { zdrowie: 1 - n.Dsp, dane: { Dsp: n.Dsp } };
    wynik.skrzynia = { zdrowie: 1 - zuzycieSkrzyni(s), dane: { Dzeb: n.Dzeb, Dsyn: n.Dsyn, Dud: n.Dud } };
    const os = [['Tyl', 0], ['Przod', 1]];
    for (const [nz, i] of os) {
        wynik['sprezyna' + nz] = { zdrowie: 1 - s.osie[i].Ds, dane: { Ds: s.osie[i].Ds } };
        wynik['amortyzator' + nz] = { zdrowie: 1 - s.osie[i].Dt, dane: { Dt: s.osie[i].Dt } };
        wynik['opona' + nz] = { zdrowie: Math.min(1 - o.Db[i], 1 - o.Pu[i]), dane: { Db: o.Db[i], Pu: o.Pu[i], wyciek: o.wyciek[i] } };
        wynik['hamulec' + nz] = { zdrowie: 1 - h.Dh[i], dane: { Dh: h.Dh[i] } };
    }
    const lan = s.lancuchy;   // łańcuch zamontowany na osi: zużycie i przeciążenie; bez łańcucha (albo zerwany: część już utracona) null
    for (const [nz, i] of os) wynik['lancuch' + nz] = lan.aktywny[i] && !lan.zerwany[i] ? { zdrowie: 1 - lan.Dz[i], dane: { Dz: lan.Dz[i], Pz: lan.Pz[i] } } : null;
    wynik.hamulecPlyn = null; wynik.kierowca = null;
    for (const k of Object.keys(wynik)) if (wynik[k] && wynik[k].zdrowie < 0) wynik[k].zdrowie = 0;
    return wynik;
}
// Wczytanie zużycia slotów (brak/null = część nowa). Zeruje wielkości chwilowe zużywanych części i ustawia poziomy bez komunikatów.
export function importujZuzycie(s, mapa) {
    const m = mapa || {}, d = (k) => (m[k] && m[k].dane) || {};
    const n = s.naped, h = s.ham, o = s.opony;
    n.Dsil = kl(d('silnik').Dsil); n.Dsp = kl(d('sprzeglo').Dsp);
    const sk = d('skrzynia'); n.Dzeb = kl(sk.Dzeb); n.Dsyn = kl(sk.Dsyn); n.Dud = kl(sk.Dud);
    n.poziomSil = poziom(s, n.Dsil); n.poziomSp = poziom(s, n.Dsp); n.poziomSk = poziom(s, zuzycieSkrzyni(s));
    [['Tyl', 0], ['Przod', 1]].forEach(([nz, i]) => {
        s.osie[i].Ds = kl(d('sprezyna' + nz).Ds); s.osie[i].Dt = kl(d('amortyzator' + nz).Dt);
        s.osie[i].poziomS = poziom(s, s.osie[i].Ds); s.osie[i].poziomT = poziom(s, s.osie[i].Dt);
        const op = d('opona' + nz); o.Db[i] = kl(op.Db); o.Pu[i] = kl(op.Pu); o.wyciek[i] = kl(op.wyciek);
        o.poziomB[i] = poziom(s, o.Db[i]); o.poziomP[i] = o.Pu[i] >= 1 ? 2 : 0;
        h.Dh[i] = kl(d('hamulec' + nz).Dh); h.poziomH[i] = poziom(s, h.Dh[i]);
        const ln = d('lancuch' + nz), L = s.lancuchy; L.Dz[i] = kl(ln.Dz); L.Pz[i] = kl(ln.Pz); L.zerwany[i] = false; L.poziom[i] = poziom(s, L.Dz[i]);
    });
}
