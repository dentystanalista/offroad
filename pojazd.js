// pojazd.js – definicja pojazdu: schemat parametrów, wczytywanie z JSON i sprawdzanie poprawności.
// Fizyka (main.js) niczego tu nie liczy: dostaje gotowe, sprawdzone obiekty.
//
// Plik pojazdu (pojazdy/<Folder>/pojazd.json; w tym samym folderze leżą jego grafiki) ma układ:
//   id, nazwa, opis
//   grafika { nadwozie, kolo, szerokosc, wysokosc, przesuniecieY, podglad? }  – nazwy plików względem folderu pojazdu;
//     szerokosc/wysokosc = rozmiar rysunku nadwozia w px, przesuniecieY = o ile px w dół od środka masy leży jego dolna krawędź
//   sekcje z parametrami (pojazd, silnik, naped, hamulce, swiat, kola, opony, przyczepnosc, zawieszenie)
//   osie { tyl: {...}, przod: {...} }  – nadpisania wartości domyślnych TYLKO dla parametrów osiowych
//   paliwo { pojemnoscBakuL, rezerwaL, rodzaj: 'benzyna'|'diesel', jalowyLNaH, bsfcGNaKWh?, mocBezKrzywejKW? }  – opcjonalna sekcja (patrz paliwo.js)
// Nazwy sekcji służą człowiekowi (porządek w pliku), program je spłaszcza: klucze parametrów są unikalne
// i mają dokładnie te nazwy, co w kodzie fizyki, panelu F3 i ściągawce – bez tłumaczenia nazw.
//
// SCHEMAT jest jedynym miejscem, które wie, jakie parametry istnieją:
//   os: true  = parametr osiowy (można go nadpisać osobno dla tyłu i przodu w "osie")
//   os: false = parametr wspólny dla całego pojazdu
// Dodanie nowego parametru = jeden wpis tutaj + wartość w pliku pojazdu (brak wartości lub literówka w nazwie
// to błąd wczytywania z czytelnym komunikatem, a nie cicha zmiana fizyki).
import { przygotujPaliwo } from './paliwo.js';
import { znormalizujCzynnikiOpony } from './nawierzchnie.js';
import { sprawdzNadwozie } from './nadwozie.js';
import { sprawdzKomoreSilnika, sprawdzRozkladMasy } from './silnik.js';
import { sprawdzZabudoweKol, STYLE_BIEZNIKA } from './kola.js';
import { sprawdzHolowanie } from './przyczepy.js';

export const SCHEMAT = {
    // --- pojazd ---
    masa: { os: false, opis: '' },
    momentBezwladnosci: { os: false, opis: 'większy = auto mniej chętnie się obraca (bardziej "ciężkie")' },
    rozstawKol: { os: false, opis: 'odległość koła od środka masy (wzdłuż osi auta)' },
    opory: { os: false, opis: 'opór toczenia/powietrza (proporcjonalny do prędkości)' },
    wplywStoku: { os: false, opis: 'jak mocno stok ściąga/hamuje auto (1 = fizycznie)' },
    momentWPowietrzu: { os: false, opis: 'jak mocno gaz/hamulec obraca auto w locie' },
    dachWysokosc: { os: false, opis: 'jak wysoko nad środkiem masy leży dach (px); dopasuj do grafiki auta' },
    dachPolDlugosc: { os: false, opis: 'połowa długości dachu (px): punkty kolizji z przodu i z tyłu dachu' },
    tolerancjaDachu: { os: false, opis: 'ile klatek dach może dotykać ziemi, zanim gra się skończy (0 = od razu)' },
    // --- silnik ---
    mocSilnika: { os: false, opis: 'siła napędowa na starcie (maleje do 0 przy maxPredkosc)' },
    maxPredkoscWPrzod: { os: false, opis: '' },
    maxPredkoscWTyl: { os: false, opis: '' },
    maxPredkoscObwoduKola: { os: false, opis: 'ogranicznik obrotów: moment silnika na kole spada do zera, gdy obwód koła osiąga tę prędkość (px/klatkę). Infinity = wyłączony; ok. 12-15 zapobiega rozkręcaniu kół do absurdalnych obrotów' },
    czasNarastaniaGazu: { os: false, opis: 'jak szybko silnik wchodzi na obroty' },
	czasOpadaniaGazu: { os: false, opis: 'jak szybko spadają obroty' },
	// --- naped ---
    rozdzialNapeduTyl: { os: false, opis: 'ile % siły napędowej idzie na tylną oś (tył + przód = 100). 50/50 = jak dotychczas; 100/0 = napęd tylko na tył; 0/100 = tylko na przód' },
    rozdzialNapeduPrzod: { os: false, opis: 'ile % siły napędowej idzie na przednią oś (tył + przód = 100)' },
    // --- hamulce ---
    silaHamowania: { os: false, opis: 'siła hamulca na obu kołach razem (spacja / strzałka w dół); realnie ogranicza ją przyczepność' },
    rozdzialHamowaniaTyl: { os: false, opis: 'ile % siły hamowania przypada na tylną oś (tył + przód = 100). Np. hamulce tylko na tylne koła = 100/0' },
    rozdzialHamowaniaPrzod: { os: false, opis: 'ile % siły hamowania przypada na przednią oś (tył + przód = 100)' },
    // --- swiat ---
    grawitacja: { os: false, opis: '' },
    // --- kola ---
    promienKola: { os: true, opis: '' },
    momentBezwladnosciKola: { os: true, opis: 'większy = koło wolniej się rozkręca i wyhamowuje' },
    // --- opony ---
    cisnienieOpony: { os: true, opis: 'bar; wyższe = twardsza opona, mniejsze ugięcie' },
    szerokoscOpony: { os: true, opis: 'px; szersza = sztywniejsza opona (docelowo parametr ze sklepu)' },
    grubloscOpony: { os: true, opis: 'px; maksymalne ugięcie opony (wysokość boku). Poniżej tej granicy felga siada na terenie' },
    wspSztywnosciOpony: { os: true, opis: 'sztywność opony [siła/px] = cisnienieOpony * szerokoscOpony * ten współczynnik' },
    sztywnoscFelgi: { os: true, opis: 'dodatkowa sztywność po dobiciu opony do felgi (siła/px ponad grubloscOpony)' },
    tlumienieOpony: { os: true, opis: 'tłumienie samej opony: strata energii przy odkształcaniu (histereza); większe = opona mniej "sprężynuje"' },
    dlugoscStykuOdniesienia: { os: true, opis: 'px; przy takiej długości styku opony z terenem przyczepnosc i sztywnoscPoslizgu działają dokładnie tak, jak je ustawiłeś' },
    wplywStykuNaPrzyczepnosc: { os: true, opis: 'wykładnik: o ile mocniej trzyma dłuższy styk (0 = wyłączone, 1 = proporcjonalnie do długości styku)' },
    wplywStykuNaSztywnoscPoslizgu: { os: true, opis: 'wykładnik: o ile szybciej buduje się tarcie przy dłuższym styku' },
    oporToczeniaOpony: { os: true, opis: 'opór toczenia: moment hamujący koło = nacisk * ugięcie opony * ta wartość * promień (miękka opona = większy opór)' },
    // --- przyczepnosc ---
    przyczepnosc: { os: true, opis: 'μ: maksymalna siła tarcia = przyczepnosc * nacisk koła na teren (mniejsze = łatwiej o poślizg)' },
    przyczepnoscSlizgowa: { os: true, opis: 'μ w poślizgu: gdy koło już buksuje lub jest zablokowane, trzyma słabiej niż przed zerwaniem przyczepności (ustaw = przyczepnosc, żeby wyłączyć)' },
    sztywnoscPoslizgu: { os: true, opis: 'siła tarcia na 1 px/klatkę poślizgu (zanim zadziała limit przyczepności)' },
    sztywnoscPoslizguHamulca: { os: true, opis: 'jak sztywno zablokowane koło trzyma się terenu; większe = auto mniej pełza na wzniesieniu (kod i tak ogranicza to do 3 × masa, żeby fizyka się nie rozjechała)' },
    // --- zawieszenie ---
    dlugoscSprezyny: { os: true, opis: 'długość całkowicie rozłożona' },
    skokSprezyny: { os: true, opis: 'ile można ścisnąć, zanim zadziała odbojnik' },
    sztywnoscSprezyny: { os: true, opis: 'k: siła na piksel ugięcia' },
    tlumienieAmortyzatora: { os: true, opis: 'c: siła na (piksel/klatkę) prędkości ugięcia' },
    sztywnoscOdbojnika: { os: true, opis: 'bardzo sztywna "gumka" na końcu skoku' },
    tlumienieOdbojnika: { os: true, opis: '' },
    predkoscRozprezania: { os: true, opis: 'jak szybko koło może wyjechać w dół (px/klatkę) - "odbicie" amortyzatora' },
};

// Parametry opcjonalne (brak w pliku = wartość domyślna; nie wchodzą do wymaganych kluczy SCHEMATU).
export const SCHEMAT_OPCJONALNE = {
    hamowanieSilnikiem: { os: false, opis: 'hamowanie silnikiem przy puszczonym gazie: ułamek momentu szczytowego (0 = wyłączone, typowo 0,1-0,3). Rośnie z obrotami i przez przełożenie: na niskim biegu hamuje mocno, na wysokim słabo' },
    promienOdniesienia: { os: true, opis: 'px; promień koła, dla którego podane są mocSilnika, maxPredkoscObwoduKola i silaHamowania (promień odniesienia napędu i hamulców). Brak = promienKola tej osi. Koło większe od odniesienia: mniejsza siła napędowa i hamowania na gruncie, wyższa prędkość maksymalna i niższe obroty silnika przy tej samej prędkości; mniejsze: odwrotnie' }
};
export const PARAMETRY_OSI = [...Object.keys(SCHEMAT), ...Object.keys(SCHEMAT_OPCJONALNE)].filter(k => (SCHEMAT[k] || SCHEMAT_OPCJONALNE[k]).os);

const POLA_OPISU = ['id', 'nazwa', 'opis', 'grafika', 'osie', 'skrzynia', 'momentSilnika', 'wytrzymalosc', 'paliwo', 'nawierzchnieOpon', 'nadwozie', 'zabudowaKol', 'komoraSilnika', 'rozkladMasy', 'holowanie'];

function blad(id, tekst) {
    return new Error(`Pojazd "${id}": ${tekst}`);
}

// Zamienia dane z JSON na gotowe obiekty. Czysta funkcja: nie czyta plików, niczego nie współdzieli z wejściem.
// adresBazowy (opcjonalny): adres pliku pojazdu; gdy podany, nazwy grafik są zamieniane na pełne adresy względem niego.
export function zbudujPojazd(dane, adresBazowy) {
    const id = dane && dane.id !== undefined ? String(dane.id) : '?';
    if (!dane || typeof dane !== 'object') throw blad(id, 'plik nie zawiera obiektu');
    for (const pole of ['id', 'nazwa']) if (typeof dane[pole] !== 'string' || !dane[pole]) throw blad(id, `brak pola "${pole}"`);
    const grafika = dane.grafika || {};
    for (const pole of ['nadwozie', 'kolo']) if (typeof grafika[pole] !== 'string' || !grafika[pole]) throw blad(id, `brak grafika.${pole} (nazwa pliku)`);
    for (const pole of ['szerokosc', 'wysokosc']) if (typeof grafika[pole] !== 'number' || !(grafika[pole] > 0)) throw blad(id, `grafika.${pole} musi być liczbą większą od 0 (rozmiar nadwozia w px)`);
    if (grafika.felga !== undefined && (typeof grafika.felga !== 'string' || !grafika.felga)) throw blad(id, 'grafika.felga: nazwa pliku obrazka felgi (opcjonalne)');
    if (grafika.bieznik !== undefined && !STYLE_BIEZNIKA.includes(grafika.bieznik)) throw blad(id, `grafika.bieznik: nieznany styl "${grafika.bieznik}" (dozwolone: ${STYLE_BIEZNIKA.join(', ')})`);
    if (typeof grafika.przesuniecieY !== 'number' || !Number.isFinite(grafika.przesuniecieY)) throw blad(id, 'grafika.przesuniecieY musi być liczbą (px)');
    const adres = (plik) => adresBazowy ? new URL(plik, adresBazowy).href : plik;

    const statystyki = {};
    for (const sekcja of Object.keys(dane)) {
        if (POLA_OPISU.includes(sekcja)) continue;
        const tresc = dane[sekcja];
        if (!tresc || typeof tresc !== 'object' || Array.isArray(tresc)) throw blad(id, `sekcja "${sekcja}" powinna być obiektem z parametrami`);
        for (const klucz of Object.keys(tresc)) {
            if (!(klucz in SCHEMAT) && !(klucz in SCHEMAT_OPCJONALNE)) throw blad(id, `nieznany parametr "${klucz}" w sekcji "${sekcja}" (literówka?)`);
            if (klucz in statystyki) throw blad(id, `parametr "${klucz}" występuje w pliku więcej niż raz`);
            if (typeof tresc[klucz] !== 'number' || !Number.isFinite(tresc[klucz])) throw blad(id, `parametr "${klucz}" musi być liczbą`);
            statystyki[klucz] = tresc[klucz];
        }
    }
    const brakujace = Object.keys(SCHEMAT).filter(k => !(k in statystyki));
    if (brakujace.length) throw blad(id, `brakuje parametrów: ${brakujace.join(', ')}`);
    if ('hamowanieSilnikiem' in statystyki && !(statystyki.hamowanieSilnikiem >= 0 && statystyki.hamowanieSilnikiem <= 1.5)) throw blad(id, 'hamowanieSilnikiem musi być liczbą od 0 do 1,5 (ułamek momentu szczytowego)');
    if (!('hamowanieSilnikiem' in statystyki)) statystyki.hamowanieSilnikiem = 0;
    if ('promienOdniesienia' in statystyki && !(statystyki.promienOdniesienia > 0)) throw blad(id, 'promienOdniesienia musi być liczbą większą od 0');

    // rozdziały siły między osie: procenty, suma = 100
    for (const [nazwa, tyl, przod] of [['napędu', 'rozdzialNapeduTyl', 'rozdzialNapeduPrzod'], ['hamowania', 'rozdzialHamowaniaTyl', 'rozdzialHamowaniaPrzod']]) {
        const a = statystyki[tyl], b = statystyki[przod];
        if (a < 0 || b < 0 || Math.abs(a + b - 100) > 1e-9) throw blad(id, `rozdział ${nazwa} (${tyl} + ${przod}) musi dawać 100, a daje ${a + b}`);
    }

    // wytrzymałość części (opcjonalna): mnożniki żywotności, 1 = bazowo; brakujące części = 1
    const CZESCI_WYTRZYMALOSCI = ['sprezyna', 'tlumik', 'sprzeglo', 'skrzynia', 'silnik', 'klocki', 'opona', 'oponaUderzenia', 'kierowca'];
    let zabudowaKol;
    try { zabudowaKol = sprawdzZabudoweKol(dane.zabudowaKol); } catch (e) { throw blad(id, e.message); }
    let komoraSilnika, rozkladMasy;
    try { komoraSilnika = sprawdzKomoreSilnika(dane.komoraSilnika); rozkladMasy = sprawdzRozkladMasy(dane.rozkladMasy); } catch (e) { throw blad(id, e.message); }
    let nadwozie;
    try { nadwozie = sprawdzNadwozie(dane.nadwozie); } catch (e) { throw blad(id, e.message); }
    const holowanieSprawdzone = sprawdzHolowanie(dane.holowanie);   // opcjonalna sekcja (1.5a): zaczep i limity holowania
    if (holowanieSprawdzone.bledy.length) throw blad(id, holowanieSprawdzone.bledy[0]);
    przygotujPaliwo(dane.paliwo, id);   // sprawdza sekcję "paliwo" (rzuca czytelny błąd); brak sekcji = pojazd bez modelu paliwa
    if (dane.wytrzymalosc !== undefined) {
        const w = dane.wytrzymalosc;
        if (!w || typeof w !== 'object' || Array.isArray(w)) throw blad(id, 'sekcja "wytrzymalosc" powinna być obiektem z mnożnikami');
        for (const klucz of Object.keys(w)) {
            if (!CZESCI_WYTRZYMALOSCI.includes(klucz)) throw blad(id, `wytrzymalosc.${klucz}: nieznana część (dozwolone: ${CZESCI_WYTRZYMALOSCI.join(', ')})`);
            if (typeof w[klucz] !== 'number' || !(w[klucz] > 0)) throw blad(id, `wytrzymalosc.${klucz} musi być liczbą większą od 0`);
        }
    }

    const osie = { tyl: {}, przod: {} };
    const osieDane = dane.osie || {};
    for (const os of Object.keys(osieDane)) {
        if (!(os in osie)) throw blad(id, `osie.${os}: dozwolone są tylko "tyl" i "przod"`);
        for (const klucz of Object.keys(osieDane[os] || {})) {
            if (klucz === 'nawierzchnie') continue;   // czynniki opon na nawierzchniach (0.48) – sprawdzane niżej
            if (!PARAMETRY_OSI.includes(klucz)) throw blad(id, `osie.${os}.${klucz}: to nie jest parametr osiowy`);
            if (typeof osieDane[os][klucz] !== 'number' || !Number.isFinite(osieDane[os][klucz])) throw blad(id, `osie.${os}.${klucz} musi być liczbą`);
            osie[os][klucz] = osieDane[os][klucz];
            if (klucz === 'promienOdniesienia' && !(osieDane[os][klucz] > 0)) throw blad(id, `osie.${os}.promienOdniesienia musi być liczbą większą od 0`);
        }
    }
    // opony a nawierzchnie (0.48): nawierzchnieOpon = obie osie, osie.<os>.nawierzchnie = nadpisanie danej nawierzchni dla osi
    const wspolne = znormalizujCzynnikiOpony(dane.nawierzchnieOpon, 'nawierzchnieOpon');
    if (wspolne.bledy.length) throw blad(id, wspolne.bledy[0]);
    const nawierzchnieOpon = {};
    for (const os of ['tyl', 'przod']) {
        const wlasne = znormalizujCzynnikiOpony(osieDane[os] && osieDane[os].nawierzchnie, `osie.${os}.nawierzchnie`);
        if (wlasne.bledy.length) throw blad(id, wlasne.bledy[0]);
        nawierzchnieOpon[os] = Object.freeze({ ...wspolne.czynniki, ...wlasne.czynniki });   // wpis osi zastępuje wpis wspólny dla tej nawierzchni
    }
    return {
        id: dane.id, nazwa: dane.nazwa, opis: dane.opis || '',
        grafika: {
            nadwozie: adres(grafika.nadwozie), kolo: adres(grafika.kolo), podglad: grafika.podglad ? adres(grafika.podglad) : null,
            szerokosc: grafika.szerokosc, wysokosc: grafika.wysokosc, przesuniecieY: grafika.przesuniecieY, przesuniecieX: grafika.przesuniecieX || 0,
            felga: grafika.felga ? adres(grafika.felga) : null, bieznik: grafika.bieznik || null   // opcjonalnie: felga fabryczna (obrazek) i styl opony fabrycznej – używane, gdy gracz wymieni samą oponę albo samą felgę
        },
        statystykiAuta: statystyki,
        osie,
        nawierzchnieOpon,
        zabudowaKol,   // { seryjne, felgaMinCale, nadkole, nadkoleZLiftem } – dane rozmiarów kół pojazdu (patrz kola.js); null = brak sekcji
        komoraSilnika,   // { maxDlugoscMm, maxSzerokoscMm, maxWysokoscMm, mocowanie[], polozenieXMm } albo null (= tylko silnik fabryczny); patrz silnik.js
        rozkladMasy,     // { tylProc } albo null; używane od 1.3c
        nadwozie,   // { przeswit, obrys } – opcjonalna bryła nadwozia (patrz nadwozie.js)
        holowanie: holowanieSprawdzone.dane,   // { zaczep, limity, dopuszczalneTypyZaczepu } albo null (pojazd nie holuje); patrz przyczepy.js (gra jeszcze tego nie używa)
        skrzynia: dane.skrzynia === undefined ? null : JSON.parse(JSON.stringify(dane.skrzynia)),
        momentSilnika: dane.momentSilnika === undefined ? null : JSON.parse(JSON.stringify(dane.momentSilnika)),
        wytrzymalosc: dane.wytrzymalosc === undefined ? null : JSON.parse(JSON.stringify(dane.wytrzymalosc)),
        paliwo: dane.paliwo === undefined ? null : JSON.parse(JSON.stringify(dane.paliwo))   // opcjonalna sekcja: bak i rodzaj paliwa (patrz paliwo.js)
    };
}

// Wczytuje plik pojazdu spod podanego, pełnego adresu (URL) i sprawdza go.
// Grafiki z pliku są zwracane jako pełne adresy liczone od folderu, w którym leży plik pojazdu.
export async function wczytajPojazd(adres) {
    adres = new URL(adres);
    let odpowiedz;
    try { odpowiedz = await fetch(adres); } catch (e) { throw new Error(`Nie można pobrać pliku pojazdu ${adres}: ${e.message}`); }
    if (!odpowiedz.ok) throw new Error(`Nie można pobrać pliku pojazdu ${adres} (HTTP ${odpowiedz.status})`);
    let dane;
    try { dane = await odpowiedz.json(); } catch (e) { throw new Error(`Plik pojazdu ${adres} nie jest poprawnym JSON-em: ${e.message}`); }
    return zbudujPojazd(dane, adres);
}
