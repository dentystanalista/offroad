// autko 1.0 – main.js (fizyka, pętla gry, menu; dźwięk: dzwiek.js; skrzynia biegów: skrzynia.js)
import * as terenDomyslny from './teren.js';
import { przygotujTeren, rysujTeren as rysujTerenModulu } from './render/teren.js';
import { rysujAuto } from './render/auto.js';
import { EKRAN_SZEROKOSC, EKRAN_WYSOKOSC, AUTO_EKRAN_X, WIDOK_PRZED_AUTEM } from './ekran.js';
import { rysujInterfejs } from './interface.js';
import { wczytajPojazd, PARAMETRY_OSI } from './pojazd.js';
import { nowyRejestrObciazen, ustawObciazenieStatyczne, resetujObciazenia, obserwujKolo, obserwujKoloPowietrze, obserwujNadwozie, obserwujOmegeNadwozia, obserwujNaped, obserwujLancuch, zamknijKlatke, maksima1s, nzMax1s, obciazeniaCSV } from './obciazenia.js';
import { drganiaLancucha } from './lancuchy.js';
import { przygotujMoment, momentWzgledny, przygotujSkrzynie, nowyStanPrzekladni, resetujPrzekladnie, aktualizujPrzekladnie, napedAktywny, zmienBieg, przelaczLuz, przelaczAutomat, przelaczReduktor, pokazKomunikat } from './skrzynia.js';
import { nowyStanUszkodzen, rozpocznijPrzejazd, przetworzKlatke as przetworzUszkodzenia, przetworzNaped as przetworzUszkodzeniaNapedu, przetworzHamulce as przetworzUszkodzeniaHamulcow, ustawModyfikatory as ustawModyfikatoryUszkodzen, ustawWytrzymaloscPojazdu, ustawWytrzymaloscSlotow, eksportujZuzycie, importujZuzycie, przetworzOpony as przetworzUszkodzeniaOpon, przetworzKierowce as przetworzUszkodzeniaKierowcy, kierowcaWytrzymal, silnikZatarty, daneZuzyciaSilnika, wspolczynnikPrzyczepnosciOpony, wspolczynnikCisnieniaOpony, wspolczynnikOporuToczenia, wspolczynnikHamulca, wspolczynnikSprezyny, wspolczynnikTlumika, wspolczynnikNapedu, mnoznikPrzerwy, uzupelnijDaneUszkodzen, przetworzLancuchy as przetworzUszkodzeniaLancuchow, wspolczynnikLancucha, ustawLancuchy } from './uszkodzenia.js';
import * as SG from './stanGracza.js';
import { zbudujObrys } from './nadwozie.js';
import { PARAMETRY_OPONY, MM_NA_PX, geometria } from './kola.js';
import { sprawdzPrzyczepe, sprawdzHolowanie, czyMoznaHolowac, wzmocnieniaZaczepu, silaZaczepu, parametryKolaPrzyczepy, momentOgranicznikaZaczepu } from './przyczepy.js';
import { rysujKolo } from './render/kolo.js';
import { utworzEkonomie, obliczPremie, obliczBonusTrasy } from './ekonomia.js';
import { utworzTabeleNawierzchni, nawierzchniaPoprawna, NAWIERZCHNIA_REF, pomnozCzynnikiOpony } from './nawierzchnie.js';
import { policzSrodekCiezkosci } from './silnik.js';
import { przygotujPaliwo, utworzTabelePaliw, nowyStanPaliwa, ustawPaliwo, ustawMnoznikPaliwa, ustawTabelePaliw, rozpocznijPrzejazdPaliwo, przetworzPaliwo, dolejPaliwo, danePaliwa } from './paliwo.js';
import { uruchomDzwiek, aktualizujDzwiek, zatrzymajDzwiek, przelaczWyciszenie } from './dzwiek.js';

// POJAZD: parametry i grafiki wczytywane z folderu pojazdu: pojazdy/<Folder>/pojazd.json + grafiki obok niego
// (patrz pojazd.js). Inny pojazd = inny folder. Wybór auta z menu: zdarzenie 'gra:wybierz-pojazd' (niżej).
const POJAZD_DOMYSLNY = 'Fiat126p';      // folder pojazdu wczytywany na starcie
function adresPojazdu(folder) {
    if (!/^[\w-]+$/.test(folder)) throw new Error(`Niepoprawna nazwa folderu pojazdu: "${folder}"`);
    return new URL(`./pojazdy/${folder}/pojazd.json`, import.meta.url);
}
// Moduł czeka tu na plik, zanim ruszy reszta (menu i fizyka potrzebują parametrów od pierwszej linii).
// STAN GRACZA (stanGracza.js): monety, odblokowane pojazdy, części (magazyn, zamontowane, zużycie). Zapis w localStorage ('autko.stanGracza').
// Parametry adresu (do testów, zamiast nich stałe poniżej: MONETY_TESTOWE, ODBLOKUJ_WSZYSTKIE_POJAZDY): ?monety=N ustawia monety, ?odblokuj odblokowuje wszystkie pojazdy z listy, ?nowyzapis zaczyna od zera.
const ODBLOKUJ_WSZYSTKIE_POJAZDY = false;                     // true = wszystkie pojazdy z listy poniżej od początku (do testów)
const MONETY_TESTOWE = null;                                  // liczba (np. 20000) = przy każdym uruchomieniu ustawia tyle monet (do testów); null = wyłączone. Parametr adresu ?monety=N ma pierwszeństwo
const NADWOZIE_KOLIZJE = false;                               // true = nadwozie (obrys + prześwit z pliku pojazdu) zderza się z terenem; false = jak w 1.0 (bez kolizji spodu). Na żywo: Shift+F7
const POJAZDY_W_GRZE = ['Fiat126p', 'UrsusC330', 'samurai'];   // foldery pojazdów, które da się odblokować (domyślnie odblokowany jest tylko Fiat126p)
const parametryAdresu = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
let magazynLokalny = null;
try { magazynLokalny = window.localStorage; } catch (e) { magazynLokalny = null; }
let katalogCzesci;
try { katalogCzesci = await SG.wczytajKatalog((u) => fetch(u), new URL('./czesci/', import.meta.url).href); }
catch (err) { console.error('Nie udało się wczytać katalogu części:', err); katalogCzesci = SG.utworzKatalog([]); }
for (const b of katalogCzesci.bledy) console.warn('Katalog części:', b);
// PALIWO (paliwo.js): ceny i dane paliw z paliwa.json (brak pliku = wartości domyślne); skala zużycia i czas „oparów” to stałe do strojenia.
const SKALA_PALIWA = 10;      // 1 = realistyczne zużycie; ~10 = pełny bak starcza na ok. 30 min ciągłej jazdy (do kalibracji); ?skalapaliwa=X w adresie nadpisuje na czas testu
const PALIWO_OPARY_S = 4;     // po wyczerpaniu paliwa moc spada do zera przez tyle sekund, potem koniec próby
let tabelaPaliw;
try {
    const r = await fetch(new URL('./paliwa.json', import.meta.url));
    const o = utworzTabelePaliw(r.ok ? await r.json() : undefined);
    tabelaPaliw = o.paliwa; for (const b of o.bledy) console.warn('Paliwa:', b);
} catch (err) { console.warn('Nie udało się wczytać paliwa.json, używam wartości domyślnych:', err); tabelaPaliw = utworzTabelePaliw(undefined).paliwa; }
// EKONOMIA (ekonomia.js): premie za dystans i wysokość z ekonomia.json (brak pliku = wartości domyślne)
let ekonomia;
try {
    const r = await fetch(new URL('./ekonomia.json', import.meta.url));
    const o = utworzEkonomie(r.ok ? await r.json() : undefined);
    ekonomia = o.ekonomia; for (const b of o.bledy) console.warn('Ekonomia:', b);
} catch (err) { console.warn('Nie udało się wczytać ekonomia.json, używam wartości domyślnych:', err); ekonomia = utworzEkonomie(undefined).ekonomia; }
// TRASY (trasy.json): kolejność kampanii (odblokowywanie kolejnych tras po ukończeniu poprzedniej). Brak pliku = wszystkie trasy dostępne.
const ODBLOKUJ_WSZYSTKIE_TRASY = false;   // true = wszystkie trasy od początku (do testów); ?trasy=wszystkie w adresie robi to samo
let kampania = SG.utworzKampanie(undefined);
try {
    const r = await fetch(new URL('./trasy.json', import.meta.url));
    kampania = SG.utworzKampanie(r.ok ? await r.json() : undefined); for (const b of kampania.bledy) console.warn('Trasy:', b);
} catch (err) { console.warn('Nie udało się wczytać trasy.json, wszystkie trasy dostępne:', err); }
const wszystkieTrasyOtwarte = ODBLOKUJ_WSZYSTKIE_TRASY || parametryAdresu.get('trasy') === 'wszystkie';
const opisyTras = {};   // id trasy → { nazwa, dlugoscM } (z opisTerenu; kampania wczytywana na starcie, reszta przy wyborze terenu)
const stan = parametryAdresu.has('nowyzapis') ? SG.nowyStanGracza() : SG.wczytajLubNowy(magazynLokalny);
if (MONETY_TESTOWE !== null && Number.isFinite(MONETY_TESTOWE)) stan.monety = Math.max(0, MONETY_TESTOWE);
if (parametryAdresu.has('monety') && Number.isFinite(Number(parametryAdresu.get('monety')))) stan.monety = Math.max(0, Number(parametryAdresu.get('monety')));
if (ODBLOKUJ_WSZYSTKIE_POJAZDY || parametryAdresu.has('odblokuj')) for (const id of POJAZDY_W_GRZE) if (!Object.values(stan.pojazdy).some((p) => p.rodzaj === 'pojazd' && p.modelId === id)) SG.odblokujPojazd(stan, id);
const nazwyPojazdow = {};   // id folderu → nazwa z pojazd.json (uzupełniane po wczytaniu pojazdu; dla menu garażu)
async function wczytajPojazdStartowy() {
    // stan.aktywnyPojazd = id EGZEMPLARZA (v5); folder pojazdu = jego model. Gdy model nie wczytuje się, wracamy do domyślnego (jego pierwszego egzemplarza, jeśli jest).
    const modelAkt = stan.aktywnyPojazd && stan.pojazdy[stan.aktywnyPojazd] ? SG.modelPojazdu(stan, stan.aktywnyPojazd) : null;
    const folder = (modelAkt && /^[\w-]+$/.test(modelAkt)) ? modelAkt : POJAZD_DOMYSLNY;
    const pierwszy = (m) => Object.keys(stan.pojazdy).find((k) => stan.pojazdy[k].rodzaj === 'pojazd' && stan.pojazdy[k].modelId === m) || null;
    try { return { folder, instancja: folder === modelAkt ? stan.aktywnyPojazd : pierwszy(folder), dane: await wczytajPojazd(adresPojazdu(folder)) }; }
    catch (err) { console.error('Nie udało się wczytać zapisanego pojazdu, wracam do domyślnego:', folder, err); return { folder: POJAZD_DOMYSLNY, instancja: pierwszy(POJAZD_DOMYSLNY), dane: await wczytajPojazd(adresPojazdu(POJAZD_DOMYSLNY)) }; }
}
const startowy = await wczytajPojazdStartowy();
const pojazd = startowy.dane;
nazwyPojazdow[startowy.folder] = pojazd.nazwa;
if (startowy.instancja) SG.ustawAktywnyPojazd(stan, startowy.instancja);
// SKRZYNIA BIEGÓW I REDUKTOR (skrzynia.js): sekcja "skrzynia" z pojazd.json. Fizyka bierze stąd tylko efektywne przełożenie g
// (przekladnia.gPrzod / gWsteczny); g = 1 to dotychczasowe zachowanie. Stan (bieg, reduktor, obroty) jest jeden i podmieniany w miejscu.
let momentSilnika = przygotujMoment(pojazd.momentSilnika, pojazd.id);   // krzywa momentu (null = dotychczasowy spadek siły z prędkością)
let skrzynia = przygotujSkrzynie(pojazd.skrzynia, pojazd.id, momentSilnika);
let konfPaliwa = przygotujPaliwo(pojazd.paliwo, pojazd.id);   // bak i rodzaj paliwa pojazdu (null = pojazd bez modelu paliwa)
const paliwoStan = nowyStanPaliwa();
paliwoStan.skala = Number.isFinite(Number(parametryAdresu.get('skalapaliwa'))) && parametryAdresu.get('skalapaliwa') ? Number(parametryAdresu.get('skalapaliwa')) : SKALA_PALIWA;
paliwoStan.oparyS = PALIWO_OPARY_S; ustawTabelePaliw(paliwoStan, tabelaPaliw);
let spalanieL100 = 0;   // wygładzone chwilowe zużycie [l/100 km] do HUD
const przekladnia = nowyStanPrzekladni(skrzynia);
// OBCIĄŻENIA (obciazenia.js): tylko odczyt. Zbiera na poziomie klatki obciążenia zawieszenia, opon, napędu i nadwozia (Shift+F4 = CSV);
// podstawa do ustalania progów uszkodzeń. Nie wpływa na fizykę.
const obc = nowyRejestrObciazen(2);
function ustawObciazeniaPojazdu() {
    const R = statystykiAuta.rozstawKol, xCM = statystykiAuta.srodekCiezkosciX;
    // udział osi w obciążeniu statycznym wynika z położenia środka ciężkości: tył = (R − xCM) / 2R, przód = (R + xCM) / 2R (0 = po połowie, jak przed 1.3c)
    ustawObciazenieStatyczne(obc, statystykiAuta.masa, statystykiAuta.grawitacja, xCM !== 0 ? [(R - xCM) / (2 * R), (R + xCM) / (2 * R)] : null);
    for (let i = 0; i < obc.liczbaKol; i++) { const k = kola[i]; obc.hamulecSila[i] = statystykiAuta.silaHamowania * k.p.udzialHamowania; }
}
const obcKontekst = { x: 0, y: 0, vx_kmh: 0, vy: 0, kat_deg: 0, nachylenie_terenu: 0, gaz: 0, wsteczny: 0, hamulec: 0, bieg: 0, reduktor: false, przerwa: 0, automat: 0, obroty: 0, rpm: 0, moment: 0, kola_na_ziemi: 0, dach_licznik: 0 };
let aktualnyPojazd = { folder: startowy.folder, instancja: startowy.instancja, id: pojazd.id, nazwa: pojazd.nazwa };   // folder = model (pliki), instancja = klucz egzemplarza w stan.pojazdy (stan gracza, części, paliwo)
let grafikaAkt = pojazd.grafika;           // grafika aktywnego pojazdu (opcjonalne: felga, bieznik – wygląd kół po wymianie części)
let zabudowaKolAkt = pojazd.zabudowaKol;   // sekcja zabudowaKol aktywnego pojazdu (limity nadkoli, najmniejsza felga, seryjne rozmiary) albo null
let momentKol = [1, 1];                  // mnożnik momentu bezwładności koła [tył, przód] z masy zamontowanej opony i felgi względem fabrycznych (stanGracza.efekty, 1.2d); 1 = koło fabryczne
let liftPx = 0;                          // zestaw podnoszący (1.2d): o tyle px nadwozie (rysunek, obrys, dach) jest wyżej względem osi; zawieszenie i masa bez zmian
let oponaAbs = [null, null];            // parametry opon zamontowanych jako części z rozmiarem [tył, przód] (kola.js, 1.2a); null = opona fabryczna z pliku pojazdu
let nadwozieDane = pojazd.nadwozie;   // { przeswit, obrys } z pliku pojazdu (może być null/null = domyślny obrys)
let obrysNadwozia = null;            // wynik zbudujObrys: { punkty [[lx, ly]], przeswit, ziemiaLy, domyslny }; liczony w przeliczParametryKol
let nadwozieKolizje = NADWOZIE_KOLIZJE;   // przełącznik bryły nadwozia (Shift+F7): obrys zderza się z terenem (patrz silyNadwozia)
// Parametry kontaktu bryły z terenem. Sztywność i tłumienie każdego punktu liczone są z jego MASY EFEKTYWNEJ (masa + bezwładność obrotowa
// na dźwigni od środka masy), więc kontakt jest stabilny w każdym pojeździe niezależnie od masy i momentu bezwładności:
const NADWOZIE_CZESTOSC = 3;       // ω0 [rad/klatkę] sprężyny kontaktu: k = ω0² · m_ef. Im większa, tym twardziej (przy ~5 grozi niestabilność)
const NADWOZIE_TLUM_WZGL = 0.8;    // ζ: tłumienie względem krytycznego, c = 2ζω0·m_ef; tłumi tylko WNIKANIE w teren (odbicie nie jest hamowane)
const NADWOZIE_TARCIE = 0.5;       // μ0 tarcia ślizgowego nadwozia o grunt; mnożone przez przyczepnoscSlizgowa nawierzchni (gleba = 1)
const NADWOZIE_TARCIE_LEPKIE = 3;  // [1/klatkę] jak szybko budowane jest tarcie przy poślizgu: kl = to · m_ef (limit μ·nacisk działa zawsze)
const nadwozieWynik = { Fx: 0, Fy: 0, M: 0, kontakty: 0, nacisk: 0, maxWnikanie: 0 };   // wynik ostatniego wywołania silyNadwozia (do F3)
let nadwozieStyki = [];              // indeksy próbek obrysu w kontakcie w ostatnim podkroku (do rysowania)
let pokazObrys = false;               // Shift+F10: rysuje obrys nadwozia i linię ziemi w spoczynku (tylko rysunek)
let wymiaryNadwozia = { szerokosc: pojazd.grafika.szerokosc, wysokosc: pojazd.grafika.wysokosc, przesuniecieY: pojazd.grafika.przesuniecieY, przesuniecieX: pojazd.grafika.przesuniecieX };

const domyslnyWysokoscTerenu = terenDomyslny.wysokoscTerenu;
let aktualnyWysokoscTerenu = domyslnyWysokoscTerenu;
// Metadane terenu (opcjonalne eksporty pliku terenu; patrz odpowiedz-dla-gemini-teren-menu-hud.md):
//   opisTerenu = { nazwa, opis, motyw }  i  rodzajPodloza(x) -> identyfikator motywu. Brak = motyw 'gleba' wszędzie.
const MOTYWY_PODLOZA = ['gleba', 'piasek', 'skala', 'zwir', 'blotko', 'snieg', 'lod', 'asfalt'];
let aktualnyOpisTerenu = null;
let aktualnyMotywTerenu = 'gleba';
let aktualnyRodzajPodloza = () => 'gleba';
// NAWIERZCHNIE (nawierzchnie.js): materiał pod każdym punktem styku koła = mnożniki przyczepności, sztywności poślizgu i oporu toczenia.
// Klucz materiału to ten sam rodzajPodloza(x), którego używa renderer; plik terenu może nadpisać tabelę (nawierzchnie) lub przejąć wybór (parametryNawierzchni).
let nawierzchnieWlaczone = parametryAdresu.get('nawierzchnie') !== '0';   // Shift+F9 / ?nawierzchnie=0 = wszystkie nawierzchnie jak gleba (do porównań A/B)
let tabelaNawierzchni = utworzTabeleNawierzchni(undefined);
let terenParametryNawierzchni = null;
let ostrzezenieNawierzchni = false;
let terenPremiaWysokosci = false;   // czy aktualny teren ma premię za wysokość (opisTerenu.premiaWysokosci === true); ustawia ustawMetadaneTerenu
let terenDlugoscM = 0;              // długość trasy w metrach (opisTerenu.dlugoscM); meta stoi w x = START.x + dlugoscM * 50 px. 0 = teren bez mety (jeździ się, aż coś się zepsuje)
let aktualnyIdTrasy = null;         // identyfikator trasy (nazwa pliku terenu bez rozszerzenia) pod postęp i odblokowywanie; null = teren domyślny
function ustawMetadaneTerenu(mod) {
    let opis = null;
    const o = mod && mod.opisTerenu;
    let dlugosc = 0;
    if (o && typeof o === 'object' && o.dlugoscM !== undefined) {
        if (Number.isFinite(o.dlugoscM) && o.dlugoscM >= 100) dlugosc = o.dlugoscM;
        else console.warn('opisTerenu.dlugoscM: oczekiwano liczby >= 100 (metry), teren zostaje bez mety:', o.dlugoscM);
    }
    if (o && typeof o === 'object') {
        const motyw = MOTYWY_PODLOZA.includes(o.motyw) ? o.motyw : 'gleba';
        if (o.motyw !== undefined && motyw !== o.motyw) console.warn('opisTerenu.motyw: nieznany identyfikator', o.motyw, '(użyto "gleba")');
        opis = Object.freeze({ nazwa: String(o.nazwa ?? ''), opis: String(o.opis ?? ''), motyw, dlugoscM: dlugosc });
    }
    aktualnyOpisTerenu = opis;
    terenDlugoscM = dlugosc;
    terenPremiaWysokosci = !!(o && typeof o === 'object' && o.premiaWysokosci === true);
    aktualnyMotywTerenu = opis ? opis.motyw : 'gleba';
    const rodzaj = mod && mod.rodzajPodloza;
    aktualnyRodzajPodloza = typeof rodzaj === 'function' ? rodzaj : () => aktualnyMotywTerenu;   // renderer zawsze dostaje funkcję
    tabelaNawierzchni = utworzTabeleNawierzchni(mod && mod.nawierzchnie, (m) => console.warn('Teren:', m));
    terenParametryNawierzchni = mod && typeof mod.parametryNawierzchni === 'function' ? mod.parametryNawierzchni : null;
    ostrzezenieNawierzchni = false;
}
// Materiał pod punktem x świata (czysta funkcja x: ten sam wynik zawsze). Błąd lub zły wynik funkcji terenu = gleba, bez zatrzymywania gry.
function nawierzchniaWX(x) {
    if (!nawierzchnieWlaczone) return NAWIERZCHNIA_REF;
    try {
        if (terenParametryNawierzchni) {
            const o = terenParametryNawierzchni(x);
            if (nawierzchniaPoprawna(o)) return o;
            if (!ostrzezenieNawierzchni) { ostrzezenieNawierzchni = true; console.warn('parametryNawierzchni(x) zwróciło niepoprawne wartości (użyto rodzajPodloza):', o); }
        }
        return tabelaNawierzchni[aktualnyRodzajPodloza(x)] || NAWIERZCHNIA_REF;
    } catch (err) {
        if (!ostrzezenieNawierzchni) { ostrzezenieNawierzchni = true; console.warn('Nawierzchnia: błąd funkcji terenu (użyto gleby):', err); }
        return NAWIERZCHNIA_REF;
    }
}
ustawMetadaneTerenu(terenDomyslny);
function wysokoscTerenu(x) {
    return aktualnyWysokoscTerenu(x);
}

const canvas = document.getElementById('gra');
const ctx = canvas.getContext('2d');
canvas.width = EKRAN_SZEROKOSC; canvas.height = EKRAN_WYSOKOSC;   // rozmiar ekranu z ekran.js (te same wartości są w index.html)
// Rysowanie terenu jest w render/teren.js (warstwa wizualna). Błąd w tym module nie może zatrzymać gry:
// po pierwszym wyjątku wracamy do prostego, wbudowanego rysowania terenu.
let terenWlasnyDziala = true;
function wylaczTerenWlasny(err) {
    if (terenWlasnyDziala) console.error('render/teren.js: błąd, używam prostego rysowania terenu:', err);
    terenWlasnyDziala = false;
}
function przygotujTerenBezpiecznie() {
    if (!terenWlasnyDziala) return;
    try { przygotujTeren(ctx, aktualnyOpisTerenu); } catch (err) { wylaczTerenWlasny(err); }
}
przygotujTerenBezpiecznie();
//grafiki autka
const imgKolo = new Image();
imgKolo.src = pojazd.grafika.kolo;
const imgChmura = new Image();
imgChmura.src = 'chmura1.png';
const imgAuto = new Image();
imgAuto.src = pojazd.grafika.nadwozie;

// KASA XDXDD
// Monety gracza trzyma stan gracza (stan.monety); tu tylko monety z bieżącej próby.
let tablicaMonet = [];             // Tablica przechowująca monety aktualnie istniejące w świecie
let ostatniWygenerowanyX = 0;
let globalnyAudioCtx = null;

// STAN GRY: 'menu', 'jazda' albo 'koniec' (po wywrotce na dach fizyka staje i pokazuje się ekran końca gry)
let stanGry = 'menu';
let powodKonca = '';
let licznikDachu = 0;              // ile klatek z rzędu dach dotyka ziemi
let monetyPrzejazdu = 0;           // monety zebrane w tej próbie (portfelMonet zostaje na stałe, do sklepu)
let wynikMetrow = 0;               // dystans zapamiętany w chwili końca gry
// Postęp próby do premii (ekonomia): najlepszy dystans i najwyższy punkt względem startu, w metrach (50 px = 1 m). Opadanie i cofanie nie odejmują.
let przejazdMaxDystansM = 0, przejazdMaxWysokoscM = 0, przejazdWysokoscStartuPx = 0;
let przejazdRozliczony = true;     // true = nie ma czego rozliczać (menu, start zablokowany); restartGry ustawia false
let wynikProby = null;             // podsumowanie ostatniej próby (ekran końca, zdarzenie 'gra:koniec-proby')
let metaOsiagnieta = false;        // true = próba zakończyła się dojechaniem do mety (ustawia zakonczGre(..., true))

//NIEBO
const chmury = [
    { x: 100, y: 40, szerokosc: 120, wysokosc: 60, predkoscWlasna: 0.1 },
    { x: 350, y: 80, szerokosc: 90,  wysokosc: 45, predkoscWlasna: 0.05 },
    { x: 600, y: 30, szerokosc: 150, wysokosc: 75, predkoscWlasna: 0.15 },
    { x: 850, y: 60, szerokosc: 100, wysokosc: 50, predkoscWlasna: 0.08 }
];

// =====================================================
//   PARAMETRY AUTA: wartości z pliku pojazdu (pojazdy/<Folder>/pojazd.json), opisy i jednostki w SCHEMACIE (pojazd.js)
//   Jednostki: piksele, "klatki" (1 klatka = 1/60 s)
// =====================================================
const statystykiAuta = pojazd.statystykiAuta;
// SILNIK JAKO CZĘŚĆ (1.3a): dane fabryczne silnika (z pliku pojazdu) zostają w `silnikFab`; silnik z części (SG.efekty().silnik) podmienia krzywą momentu,
// skrzynię (obroty jałowe), moc, hamowanie silnikiem, narastanie gazu, limit obwodu kół i spalanie na biegu jałowym. Silnik fabryczny = brak podmiany (zachowanie bez zmian).
// ŚRODEK CIĘŻKOŚCI (1.3c): `auto.x, auto.y` to środek CIĘŻKOŚCI. Środek GEOMETRYCZNY (środek rozstawu osi) leży o `statystykiAuta.srodekCiezkosciX` px
// za/przed nim: dodatnie = środek ciężkości jest przed środkiem geometrycznym (w stronę przodu). Mocowania kół są więc w odległości strona·rozstawKol − srodekCiezkosciX od
// środka ciężkości, a rysunek, obrys i dach (zdefiniowane względem środka geometrycznego) przesuwa się o −srodekCiezkosciX. Wartość 0 = zachowanie sprzed 1.3c.
statystykiAuta.srodekCiezkosciX = 0;
let opisPojazduAkt = pojazd;
let silnikFab = zapamietajSilnikFab(pojazd);
const KG_NA_JEDNOSTKE_MASY = 650 / 3.8;   // jednostka masy gry: 650 kg = 3,8 (jeden przelicznik dla wszystkich pojazdów)
let silnikMasaAkt = null;                // masa silnika fabrycznego użyta do wyznaczenia różnicy masy (null = bez zmiany masy)
let silnikAkt = null;                    // dane silnika z części, który jest teraz zastosowany (null = fabryczny)
function zapamietajSilnikFab(opis) {
    const st = opis.statystykiAuta;
    return { masa: st.masa, momentBezwladnosci: st.momentBezwladnosci, mocSilnika: st.mocSilnika, hamowanieSilnikiem: st.hamowanieSilnikiem, czasNarastaniaGazu: st.czasNarastaniaGazu, czasOpadaniaGazu: st.czasOpadaniaGazu, maxPredkoscObwoduKola: st.maxPredkoscObwoduKola };
}

// =====================================================
//   STAN
// =====================================================
const START = { x: 0, y: 185, kat: 0, vx: 0, vy: 0, omega: 0, gaz: 0, wsteczny: 0 };
const WYSOKOSC_STARTU = 120;   // ile px nad terenem w x = 0 auto zaczyna (dla teren.js: 440 - 255 = 185, jak wcześniejsze START.y)
const auto = { ...START };   // x to pozycja w ŚWIECIE; na ekranie auto stoi w x = AUTO_EKRAN_X (ekran.js)

// koła: strona -1 = tył, +1 = przód

// =====================================================
//   PARAMETRY POJAZDU: WARSTWY (wspólne -> oś -> koło)
// =====================================================
// 1) statystykiAuta        = parametry WSPÓLNE pojazdu oraz WARTOŚCI DOMYŚLNE parametrów osiowych.
// 2) KONFIGURACJA_OSI      = nadpisania osobno dla tyłu i przodu (tylko parametry z PARAMETRY_OSI).
//    Oś, która czegoś nie ustawia, dziedziczy wartość z statystykiAuta (np. przód bez własnego promienia
//    jedzie na promieniu pojazdu). Tu docelowo wpisze się to, co gracz kupił dla danej osi
//    (np. inne opony na tył = tylko KONFIGURACJA_OSI.tyl się zmienia).
// 3) kolo.p                = EFEKTYWNE parametry konkretnego koła (kopia: domyślne + nadpisania osi, zamrożona).
//    Fizyka i rysowanie czytają parametry osiowe WYŁĄCZNIE z kolo.p, nigdy z statystykiAuta.
//    Dzięki kopiom zmiana jednej osi nie rusza drugiej osi ani statystykiAuta.
//
// Parametry osiowe (można je ustawić osobno dla każdej osi): lista PARAMETRY_OSI pochodzi ze SCHEMATU w pojazd.js
// (koło: promień, bezwładność; opona; przyczepność; zawieszenie).
// Wszystko inne w statystykiAuta jest WSPÓLNE dla pojazdu (silnik, hamulec, masa, bezwładność nadwozia, opory,
// rozstaw kół, grawitacja, kolizja dachu, maxPredkoscObwoduKola) i nie można tego nadpisać w osi.
//
// Przykład: większe tylne koła i niższe ciśnienie z tyłu (Ursus):
//   KONFIGURACJA_OSI.tyl = { promienKola: 34, cisnienieOpony: 1.4 };  przeliczParametryKol();
const KONFIGURACJA_OSI = {      // startowo: nadpisania osi z pliku pojazdu (kopie, nie współdzielone z plikiem)
    tyl:   { ...pojazd.osie.tyl },
    przod: { ...pojazd.osie.przod }
};

// Buduje efektywne parametry jednej osi: nowa, zamrożona kopia (domyślne + nadpisania tej osi).
function zbudujParametryOsi(os, bezOpon = false) {
    const nadpisania = KONFIGURACJA_OSI[os] || {};
    for (const klucz of Object.keys(nadpisania)) {
        if (!PARAMETRY_OSI.includes(klucz)) {
            console.warn(`KONFIGURACJA_OSI.${os}.${klucz}: to nie jest parametr osiowy (patrz PARAMETRY_OSI), pomijam`);
        }
    }
    const wynik = Object.assign({}, statystykiAuta);
    for (const klucz of PARAMETRY_OSI) {
        if (Object.prototype.hasOwnProperty.call(nadpisania, klucz)) wynik[klucz] = nadpisania[klucz];
    }
    // udziały osi w napędzie i hamowaniu (0..1) z rozdziałów procentowych pojazdu; to nie są parametry nadpisywane osią
    wynik.udzialNapedu = (os === 'tyl' ? statystykiAuta.rozdzialNapeduTyl : statystykiAuta.rozdzialNapeduPrzod) / 100;
    wynik.udzialHamowania = (os === 'tyl' ? statystykiAuta.rozdzialHamowaniaTyl : statystykiAuta.rozdzialHamowaniaPrzod) / 100;
    if (!(wynik.promienOdniesienia > 0)) wynik.promienOdniesienia = wynik.promienKola;   // brak parametru = promień odniesienia jak rzeczywisty promień koła tej osi (zachowanie bez zmian)
    // opona zamontowana jako część z rozmiarem: jej parametry (geometria, bezwładność, przyczepność, opór toczenia...) zastępują wartości osi z pliku pojazdu.
    // Promień odniesienia (przełożenie) zostaje liczony z koła seryjnego powyżej, więc większa opona zmienia przełożenie, jak w realu.
    const abs = bezOpon ? null : oponaAbs[os === 'tyl' ? 0 : 1];
    if (abs) for (const klucz of PARAMETRY_OPONY) if (abs[klucz] !== undefined) wynik[klucz] = abs[klucz];
    const mm = bezOpon ? 1 : momentKol[os === 'tyl' ? 0 : 1];
    if (mm !== 1 && !(abs && abs.momentBezwladnosciKola !== undefined)) wynik.momentBezwladnosciKola *= mm;   // masa koła (1.2d)
    return Object.freeze(wynik);
}
// kola[0] (strona -1) = tył, kola[1] (strona +1) = przód
function przeliczParametryKol() {
    const tyl = zbudujParametryOsi('tyl'), przod = zbudujParametryOsi('przod');
    for (const k of kola) { k.p = k.strona < 0 ? tyl : przod; k.pBaza = k.p; }
    obrysNadwozia = zbudujObrys(nadwozieDane, statystykiAuta, [zbudujParametryOsi('tyl', true), zbudujParametryOsi('przod', true)], null);
    if (statystykiAuta.srodekCiezkosciX !== 0) { const dx = statystykiAuta.srodekCiezkosciX; obrysNadwozia = { ...obrysNadwozia, punkty: obrysNadwozia.punkty.map(([x, y]) => [x - dx, y]), probki: obrysNadwozia.probki.map(([x, y]) => [x - dx, y]) }; }   // obrys jest zbudowany wokół środka geometrycznego
    if (liftPx > 0) obrysNadwozia = { ...obrysNadwozia, punkty: obrysNadwozia.punkty.map(([x, y]) => [x, y - liftPx]), probki: obrysNadwozia.probki.map(([x, y]) => [x, y - liftPx]), przeswit: obrysNadwozia.przeswit + liftPx };   // zestaw podnoszący: obrys wyżej   // bryła nadwozia liczona dla kół SERYJNYCH (bez zużycia, montażu i opon z części): większe koła podnoszą auto, więc rośnie realny prześwit
    wspUszkodzen.fill(1); wspOpon.fill(1); montazZastosowany.fill(-1);   // parametry bazowe = brak zużycia (i do ponownego nałożenia montażu)
}
// ZUŻYCIE ZAWIESZENIA (uszkodzenia.js): model liczy zużycie sprężyn i amortyzatorów z obciążeń (obciazenia.js).
// Skutek w grze: na granicy klatki podmieniamy k.p na kopię parametrów osi z osłabioną sprężyną / tłumikiem.
// Shift+F8 wyłącza skutki (zużycie dalej się liczy), do porównań A/B.
const uszk = nowyStanUszkodzen(2);
ustawWytrzymaloscPojazdu(uszk, pojazd.wytrzymalosc);   // wytrzymałość części tego pojazdu (opcjonalna sekcja "wytrzymalosc" w JSON; brak = 1)
let uszkodzeniaSkutki = true;
const ZUZYCIE_TRWALE = true;            // true = zużycie części zostaje między próbami i trafia do stanu gracza (garaż); false = każda próba od zera (jak do 0.40)
// MONTAŻ CZĘŚCI (efekty zamontowanych części, stanGracza.efekty): mnożniki parametrów fizyki. Działają zawsze (niezależnie od Shift+F8,
// który wyłącza tylko skutki ZUŻYCIA). Na osi: [sprężyna, tłumik, hamulec, przyczepność, przyczepność ślizgowa, ciśnienie, opór toczenia].
const montazOsi = [[1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 1, 1]];
// OPONY A NAWIERZCHNIE (0.48): czynniki bieżnika dla poszczególnych nawierzchni = (plik pojazdu) × (zamontowana opona). Indeks 0 = tył, 1 = przód;
// każdy element to { idNawierzchni: {przyczepnoscStatyczna, przyczepnoscSlizgowa, sztywnoscPoslizgu, oporToczenia} } albo {} (brak = opona jak dotąd).
let czynnikiPojazdu = [pojazd.nawierzchnieOpon.tyl, pojazd.nawierzchnieOpon.przod];
let oponaNaw = [{}, {}];
function przeliczCzynnikiOpon(ef) {
    ef = ef || SG.efekty(stan, katalogCzesci, aktualnyPojazd.instancja);
    oponaNaw = [pomnozCzynnikiOpony(czynnikiPojazdu[0], ef && ef.nawierzchnie.oponaTyl), pomnozCzynnikiOpony(czynnikiPojazdu[1], ef && ef.nawierzchnie.oponaPrzod)];
    lancuchDane = [ef && ef.lancuch && ef.lancuch.tyl || null, ef && ef.lancuch && ef.lancuch.przod || null];
    lancuchNaw = [lancuchDane[0] ? lancuchDane[0].przyczepnosc : null, lancuchDane[1] ? lancuchDane[1].przyczepnosc : null];
    ustawLancuchy(uszk, lancuchDane);   // model zużycia: które osie mają łańcuch i jaki
}
// ŁAŃCUCHY (1.4b): mnożnik przyczepności łańcucha na nawierzchni, { idNawierzchni: mnożnik } albo null (brak łańcucha). Indeks 0 = tył, 1 = przód.
// Dotyczy przyczepności statycznej i ślizgowej opony (mu_końcowe = mu_opony × mu_nawierzchni × mu_łańcucha); brak wpisu dla nawierzchni = 1. Sprawność łańcucha
// (1 = nowy; 0 = bez działania) rozmywa mnożnik do 1; zużycie ustawi ją w 1.4c.
let lancuchNaw = [null, null];
let lancuchDane = [null, null];   // dane założonych łańcuchów (tabele przyczepności, zużycia i obciążenia), 0 = tył, 1 = przód
const lancuchSprawnosc = [1, 1];
let montazMoc = 1;                       // mnożnik mocy silnika od zamontowanego silnika
let montazWersja = 0;                    // rośnie przy zmianie montażu; osie porównują ją z wersją ostatnio zastosowaną
const montazZastosowany = [-1, -1];
let wspNapedu = 1;                       // zastosowany współczynnik siły napędowej (sprzęgło i skrzynia)
const wspOpon = [1, 1, 1, 1, 1, 1];        // zastosowane współczynniki opon: [przyczepność, ciśnienie, opór toczenia] tył, potem przód
const wspUszkodzen = [1, 1, 1, 1, 1, 1];  // zastosowane współczynniki osi: [sprężyna, tłumik, hamulec] tył, potem przód
function zastosujUszkodzenia() {
    for (let i = 0; i < 2; i++) lancuchSprawnosc[i] = uszkodzeniaSkutki ? wspolczynnikLancucha(uszk, i) : 1;   // zużyty lub zerwany łańcuch przestaje pomagać (1.4c)
    wspNapedu = uszkodzeniaSkutki ? wspolczynnikNapedu(uszk) : 1;
    przekladnia.mnoznikPrzerwy = uszkodzeniaSkutki ? mnoznikPrzerwy(uszk) : 1;
    for (let i = 0; i < 2; i++) {
        const k = kola[i];
        const ws = uszkodzeniaSkutki ? wspolczynnikSprezyny(uszk, i) : 1, wt = uszkodzeniaSkutki ? wspolczynnikTlumika(uszk, i) : 1, wh = uszkodzeniaSkutki ? wspolczynnikHamulca(uszk, i) : 1;
        const wg = uszkodzeniaSkutki ? wspolczynnikPrzyczepnosciOpony(uszk, i) : 1, wc = uszkodzeniaSkutki ? wspolczynnikCisnieniaOpony(uszk, i) : 1, wo = uszkodzeniaSkutki ? wspolczynnikOporuToczenia(uszk, i) : 1;
        if (montazZastosowany[i] === montazWersja && ws === wspUszkodzen[3 * i] && wt === wspUszkodzen[3 * i + 1] && wh === wspUszkodzen[3 * i + 2] && wg === wspOpon[3 * i] && wc === wspOpon[3 * i + 1] && wo === wspOpon[3 * i + 2]) continue;
        montazZastosowany[i] = montazWersja;
        const m = montazOsi[i], bezMontazu = m.every((x) => x === 1);
        wspUszkodzen[3 * i] = ws; wspUszkodzen[3 * i + 1] = wt; wspUszkodzen[3 * i + 2] = wh;
        wspOpon[3 * i] = wg; wspOpon[3 * i + 1] = wc; wspOpon[3 * i + 2] = wo;
        const b = k.pBaza;
        k.p = (bezMontazu && ws === 1 && wt === 1 && wh === 1 && wg === 1 && wc === 1 && wo === 1) ? b : Object.freeze({ ...b, sztywnoscSprezyny: b.sztywnoscSprezyny * ws * m[0], tlumienieAmortyzatora: b.tlumienieAmortyzatora * wt * m[1], udzialHamowania: b.udzialHamowania * wh * m[2],
            przyczepnosc: b.przyczepnosc * wg * m[3], przyczepnoscSlizgowa: b.przyczepnoscSlizgowa * wg * m[4], cisnienieOpony: b.cisnienieOpony * wc * m[5], oporToczeniaOpony: b.oporToczeniaOpony * wo * m[6] });
    }
}
const kola = [
    { strona: -1, x: 0, y: 0, d: statystykiAuta.dlugoscSprezyny, sciskanie: 0, naZiemi: false, omega: 0, obrot: 0, slizga: false, X: 0, delta: 0},   // d = długość sprężyny dla sztywnego koła; X = całkowite ściskanie (zawieszenie + opona); delta = ugięcie opony
    { strona:  1, x: 0, y: 0, d: statystykiAuta.dlugoscSprezyny, sciskanie: 0, naZiemi: false, omega: 0, obrot: 0, slizga: false, X: 0, delta: 0}
];
przeliczParametryKol();
for (const k of kola) k.d = k.p.dlugoscSprezyny;
ustawObciazeniaPojazdu();

// CZĘŚCI POJAZDU → MODEL: efekty zamontowanych części (wytrzymałość slotów, parametry fizyki, ulepszenia hamulców) i ich zużycie.
// zapiszZuzycieDoStanu(): zużycie z modelu uszkodzeń do stanu gracza (przed każdą operacją garażu i na końcu próby).
// zastosujCzesciPojazdu(): wczytuje do modelu zużycie i efekty części aktualnie zamontowanych w aktywnym pojeździe.
function zapiszPaliwoDoStanu() {
    if (paliwoStan.konf) SG.zapiszPaliwo(stan, aktualnyPojazd.instancja, paliwoStan.litry, paliwoStan.rodzaj);   // paliwo zawsze zostaje w baku między próbami
}
function zapiszZuzycieDoStanu() {
    zapiszPaliwoDoStanu();
    if (!ZUZYCIE_TRWALE) return;
    SG.zapiszZuzycie(stan, aktualnyPojazd.instancja, eksportujZuzycie(uszk));
    for (let i = 0; i < 2; i++) {   // zerwany łańcuch jest utracony: usuwamy go ze stanu, oś dostaje „bez łańcucha” (1.4c)
        if (!uszk.lancuchy.zerwany[i]) continue;
        const slot = i === 0 ? 'lancuchTyl' : 'lancuchPrzod';
        SG.zapiszZuzycie(stan, aktualnyPojazd.instancja, { [slot]: null });
        if (SG.zerwijLancuch(stan, aktualnyPojazd.instancja, slot).ok) {
            lancuchDane[i] = null; lancuchNaw[i] = null; ustawLancuchy(uszk, lancuchDane);   // model: oś bez łańcucha (fizyka już nie korzystała z zerwanego)
        }
    }
}
// Paliwo ze stanu gracza do modelu: rodzaj paliwa silnika (część może nadpisać rodzaj z pojazdu), litry (null = pełny bak); niezgodny rodzaj w baku = pusty bak.
function ladujPaliwo(rodzajZCzesci) {
    const rodzaj = rodzajZCzesci || (konfPaliwa && konfPaliwa.rodzaj) || null;
    const wp = stan.pojazdy[aktualnyPojazd.instancja] && stan.pojazdy[aktualnyPojazd.instancja].paliwo;
    let litry = wp ? wp.litry : null;
    if (wp && wp.rodzaj && rodzaj && wp.rodzaj !== rodzaj) litry = 0;
    ustawPaliwo(paliwoStan, silnikAkt && konfPaliwa ? { ...konfPaliwa, jalowyLNaH: silnikAkt.jalowyLNaH } : konfPaliwa, rodzaj, litry);
}
// Dla stanGracza.js (zgodność opon z pojazdem): dane zabudowy kół aktywnego pojazdu i średnica felgi na osiach (do czasu części-felg = felgi seryjne).
function kontekstKol(pojazdId) {
    const wp = stan.pojazdy[pojazdId];
    if (wp && wp.rodzaj === 'przyczepa') {   // przyczepa: limity z jej danych (zabudowaKol z pliku albo wygenerowane z seryjnego rozmiaru); felga seryjna = felga seryjnej opony
        const d = daneModeli.przyczepy[wp.modelId]; if (!d || !d.zabudowaKol) return null;
        const f = d.osie[0].rozmiarOpony.felgaCale; return { zabudowaKol: d.zabudowaKol, felgaCale: { przod: f, tyl: f } };
    }
    if (pojazdId !== aktualnyPojazd.instancja || !zabudowaKolAkt) return null;
    const s = zabudowaKolAkt.seryjne;
    return { zabudowaKol: zabudowaKolAkt, felgaCale: s ? { przod: s.przod.felgaCale, tyl: s.tyl.felgaCale } : null };
}
function kontekstSilnika(pojazdId) {   // dla stanGracza.js (czy silnik mieści się w komorze): tylko aktywny, wczytany pojazd
    return pojazdId === aktualnyPojazd.instancja ? { komora: opisPojazduAkt.komoraSilnika || null, rozkladMasy: opisPojazduAkt.rozkladMasy || null,
        R: statystykiAuta.rozstawKol, M: silnikFab.masa, I: silnikFab.momentBezwladnosci, kgNaJednostke: KG_NA_JEDNOSTKE_MASY, mmNaPx: MM_NA_PX } : null;
}
function kontekstPaliwa(pojazdId) {   // dla stanGracza.js (tankowanie, wymiana silnika): tylko aktywny, wczytany pojazd
    if (pojazdId !== aktualnyPojazd.instancja || !konfPaliwa) return null;
    const ef = SG.efekty(stan, katalogCzesci, pojazdId);
    return { pojemnoscL: konfPaliwa.pojemnoscL, rezerwaL: konfPaliwa.rezerwaL, rodzaj: (ef && ef.paliwo.rodzaj) || konfPaliwa.rodzaj };
}
function zapiszStan() { zapiszZuzycieDoStanu(); SG.zapisz(stan, magazynLokalny); }
// Wygląd kół w grze (1.2c). Indeks jak w kola[]: 0 = tył, 1 = przód. null = koło fabryczne (rysowane z kola.png jak dotąd).
let wygladKol = [null, null];
function przeliczWygladKol(ef) {
    const g = grafikaAkt, seryjne = zabudowaKolAkt && zabudowaKolAkt.seryjne;
    wygladKol = ['tyl', 'przod'].map((os) => {
        const w = ef.kola[os]; if (!w || !w.zmienione) return null;
        const bz = w.bieznik || { styl: g.bieznik || 'seria', grafika: null };
        const fc = w.felgaCale || (seryjne && seryjne[os] ? seryjne[os].felgaCale : null);
        return { bieznik: bz, felga: { grafika: w.felgaGrafika || g.felga || null }, felgaCale: fc };
    });
}
// Podmiana silnika: dane = ef.silnik (silnik z części) albo null (fabryczny, z pliku pojazdu).
function zastosujSilnik(dane, masaFabKg = null) {
    const masaFabEf = dane && masaFabKg !== null ? masaFabKg : null;
    if (dane === silnikAkt && masaFabEf === silnikMasaAkt) return;
    silnikAkt = dane; silnikMasaAkt = masaFabEf;
    const st = statystykiAuta, f = silnikFab;
    const momFab = przygotujMoment(opisPojazduAkt.momentSilnika, opisPojazduAkt.id);
    if (dane && momFab) {     // bez krzywej fabrycznej nie ma do czego odnieść mocy: silnik z części jest wtedy ignorowany
        momentSilnika = dane.moment;
        const stosunekNm = dane.moment.szczytNm / momFab.szczytNm, stosunekRpm = dane.moment.obrotyMaxRpm / momFab.obrotyMaxRpm;
        st.mocSilnika = f.mocSilnika * stosunekNm;                         // moc w szczycie momentu rośnie z szczytowym momentem (krzywa jest normalizowana)
        st.hamowanieSilnikiem = dane.hamowanieSilnikiem;
        st.czasNarastaniaGazu = dane.czasNarastaniaGazu; st.czasOpadaniaGazu = dane.czasOpadaniaGazu;
        st.maxPredkoscObwoduKola = f.maxPredkoscObwoduKola * stosunekRpm;  // wyższe obroty maksymalne = proporcjonalnie wyższa prędkość kół na tym samym biegu
        // masa (1.3b): różnica mas silników zmienia masę całkowitą; moment bezwładności nadwozia rośnie proporcjonalnie (rozkład masy: 1.3c)
        const dm = masaFabEf === null ? 0 : (dane.masaKg - masaFabEf) / KG_NA_JEDNOSTKE_MASY;
        st.masa = f.masa + dm; st.momentBezwladnosci = f.momentBezwladnosci * (st.masa / f.masa);
    } else {
        silnikAkt = null; silnikMasaAkt = null;
        st.masa = f.masa; st.momentBezwladnosci = f.momentBezwladnosci;
        momentSilnika = momFab;
        st.mocSilnika = f.mocSilnika; st.hamowanieSilnikiem = f.hamowanieSilnikiem; st.czasNarastaniaGazu = f.czasNarastaniaGazu; st.czasOpadaniaGazu = f.czasOpadaniaGazu; st.maxPredkoscObwoduKola = f.maxPredkoscObwoduKola;
    }
    skrzynia = przygotujSkrzynie(opisPojazduAkt.skrzynia, opisPojazduAkt.id, momentSilnika);   // obroty jałowe wynikają z krzywej silnika
    resetujPrzekladnie(przekladnia, skrzynia);
    ustawObciazeniaPojazdu();
}
// Środek ciężkości z rozkładu masy (1.3c): działa tylko dla pojazdu z "rozkladMasy": { tylProc, wlaczone: true }, "komoraSilnika" i silnikiem fabrycznym w katalogu.
// Seria: xCM = R·(1 − 2p) (p = udział tylnej osi). Nadwozie bez silnika ma masę M − m_fab i środek wynikający z równania momentów; silnik z części dokłada swoją masę
// w punkcie polozenieXMm + srodekMasy.xMm. Moment bezwładności: część nadwozia + twierdzenie Steinera dla nadwozia i silnika (własny moment silnika pomijamy).
function zastosujSrodekCiezkosci(ef) {
    const rm = opisPojazduAkt.rozkladMasy, kom = opisPojazduAkt.komoraSilnika, st = statystykiAuta;
    let xPx = 0;
    if (rm && rm.wlaczone && kom && ef.silnikMasaFabrycznaKg !== null && ef.silnikFabrycznyXMm !== null) {
        const w = policzSrodekCiezkosci({ R: st.rozstawKol, M: silnikFab.masa, I: silnikFab.momentBezwladnosci, tylProc: rm.tylProc,
            fab: { masa: ef.silnikMasaFabrycznaKg / KG_NA_JEDNOSTKE_MASY, x: (kom.polozenieXMm + ef.silnikFabrycznyXMm) / MM_NA_PX },
            akt: silnikAkt ? { masa: silnikAkt.masaKg / KG_NA_JEDNOSTKE_MASY, x: (kom.polozenieXMm + silnikAkt.srodekMasyXMm) / MM_NA_PX } : null });
        xPx = w.xCM;
        if (silnikAkt) st.momentBezwladnosci = w.I;
    }
    if (xPx !== st.srodekCiezkosciX) { st.srodekCiezkosciX = xPx; przeliczParametryKol(); ustawObciazeniaPojazdu(); }
}
// NARZĘDZIA DEWELOPERSKIE (konsola przeglądarki, F12): autkoDev.statyka() – środek ciężkości, rozkład masy i ugięcie sprężyn w spoczynku aktywnego pojazdu z jego
// silnikiem. Do strojenia zawieszenia po włączeniu rozkladMasy. Opis: docs/INSTRUKCJA_DEVTOOLS.md
function statykaPojazdu() {
    const s = statystykiAuta, R = s.rozstawKol, x = s.srodekCiezkosciX, W = s.masa * s.grawitacja, kgNaJ = KG_NA_JEDNOSTKE_MASY;
    const os = (nazwa, i, ramie) => {
        const p = kola[i].p, F = obc.Fstat[i], ug = F / p.sztywnoscSprezyny;
        return { os: nazwa, 'udział masy %': +(100 * F / W).toFixed(2), 'masa na osi kg': +(F / s.grawitacja * kgNaJ).toFixed(1), 'ramię od środka ciężkości mm': Math.round(ramie * MM_NA_PX),
            'sztywność sprężyny': p.sztywnoscSprezyny, 'ugięcie w spoczynku px': +ug.toFixed(2), 'skok sprężyny px': p.skokSprezyny, 'ugięcie / skok %': +(100 * ug / p.skokSprezyny).toFixed(1), 'uwaga': ug > p.skokSprezyny ? 'ODBOJNIK: sprężyna za miękka' : '' };
    };
    const tabela = [os('tył', 0, R + x), os('przód', 1, R - x)];
    const wynik = { pojazd: aktualnyPojazd.folder, masaKg: +(s.masa * kgNaJ).toFixed(1), srodekCiezkosciOdGeometrycznegoMm: Math.round(x * MM_NA_PX), momentBezwladnosci: +s.momentBezwladnosci.toFixed(2),
        rozkladMasyWlaczony: !!(opisPojazduAkt.rozkladMasy && opisPojazduAkt.rozkladMasy.wlaczone), silnik: silnikAkt ? 'z części' : 'fabryczny', tabela };
    if (typeof console !== 'undefined') { console.log(`${wynik.pojazd}: ${wynik.masaKg} kg, środek ciężkości ${wynik.srodekCiezkosciOdGeometrycznegoMm} mm od środka geometrycznego (+ = ku przodowi), rozkład masy ${wynik.rozkladMasyWlaczony ? 'WŁĄCZONY' : 'wyłączony'}, silnik ${wynik.silnik}`); if (console.table) console.table(tabela); }
    return wynik;
}
if (typeof window !== 'undefined') window.autkoDev = Object.assign(window.autkoDev || {}, { statyka: statykaPojazdu });
function zastosujCzesciPojazdu() {
    const folder = aktualnyPojazd.instancja, ef = SG.efekty(stan, katalogCzesci, folder);   // `folder` = klucz egzemplarza w stanie gracza
    if (!ef) return;
    zastosujSilnik(ef.silnik || null, ef.silnikMasaFabrycznaKg);
    zastosujSrodekCiezkosci(ef);
    przeliczWygladKol(ef);
    const noweOpony = [ef.opony.oponaTyl, ef.opony.oponaPrzod];
    const nowyMoment = [ef.kola.tyl.momentMnoznik, ef.kola.przod.momentMnoznik], nowyLiftPx = ef.lift.liftCm * 10 / MM_NA_PX;
    if (JSON.stringify(noweOpony) !== JSON.stringify(oponaAbs) || nowyMoment[0] !== momentKol[0] || nowyMoment[1] !== momentKol[1] || nowyLiftPx !== liftPx) {
        oponaAbs = noweOpony; momentKol = nowyMoment; liftPx = nowyLiftPx; przeliczParametryKol(); ustawObciazeniaPojazdu();
    }   // inne opony: nowa geometria osi (zużycie i montaż nakłada niżej zastosujUszkodzenia)
    ustawWytrzymaloscSlotow(uszk, ef.wytrzymalosc);
    ustawModyfikatoryUszkodzen(uszk, { trwaloscKlockow: ef.ulepszenia.trwaloscKlockow || 1, odpornoscPlynu: ef.ulepszenia.odpornoscPlynu || 1 });
    const pr = (slot, nazwa) => { const v = ef.parametry[slot] && ef.parametry[slot][nazwa]; return Number.isFinite(v) && v > 0 ? v : 1; };
    ['Tyl', 'Przod'].forEach((n, i) => {
        montazOsi[i] = [pr('sprezyna' + n, 'sztywnoscSprezyny'), pr('amortyzator' + n, 'tlumienieAmortyzatora'), pr('hamulec' + n, 'udzialHamowania'),
            pr('opona' + n, 'przyczepnosc'), pr('opona' + n, 'przyczepnoscSlizgowa'), pr('opona' + n, 'cisnienieOpony'), pr('opona' + n, 'oporToczeniaOpony')];
    });
    montazMoc = pr('silnik', 'mocSilnika');
    przeliczCzynnikiOpon(ef);
    montazWersja++;
    ustawMnoznikPaliwa(paliwoStan, ef.paliwo.mnoznikZuzycia);
    ladujPaliwo(ef.paliwo.rodzaj);
    if (ZUZYCIE_TRWALE) {
        const mapa = {};
        for (const s of SG.SLOTY) mapa[s.klucz] = SG.zuzycieSlotu(stan, folder, s.klucz);
        importujZuzycie(uszk, mapa);
    }
    zastosujUszkodzenia();
}
zastosujCzesciPojazdu();
if (parametryAdresu.has('litry') && konfPaliwa && Number.isFinite(Number(parametryAdresu.get('litry')))) {   // test: ?litry=N ustawia ilość paliwa w baku
    SG.zapiszPaliwo(stan, aktualnyPojazd.instancja, Math.max(0, Number(parametryAdresu.get('litry'))), null); zastosujCzesciPojazdu();
}

// STEROWANIE:  →  gaz    ←  wsteczny    spacja lub ↓  hamulec    R  reset
let gazWcisniety = false;
let wstecznyWcisniety = false;
let hamulecWcisniety = false;
const wcisniete = {};            // które klawisze są teraz trzymane (hamulec ma dwa: spacja i ↓)

function odswiezSterowanie() {
    gazWcisniety      = !!wcisniete['ArrowRight'];
    wstecznyWcisniety = !!wcisniete['ArrowLeft'];
    hamulecWcisniety  = !!(wcisniete[' '] || wcisniete['ArrowDown']);
}
// WIRTUALNY PEDAŁ GAZU – na tym etapie tylko wartość i wskaźnik HUD.
// dt jest wyrażone w klatkach fizyki (60 klatek = 1 sekunda).
//const CZAS_NARASTANIA_GAZU = statystykiAuta.czasNarastaniaGazu; // 0–100%
//const CZAS_OPADANIA_GAZU = statystykiAuta.czasOpadaniaGazu;  // 100–0% w 0,25 sekundy

function aktualizujGaz(dt) {
    const czasZmiany = gazWcisniety
        ? statystykiAuta.czasNarastaniaGazu
        : statystykiAuta.czasOpadaniaGazu;
    const kierunek = gazWcisniety ? 1 : -1;

    auto.gaz = Math.max(0, Math.min(1, auto.gaz + kierunek * dt / (60 * czasZmiany)));
}

function aktualizujWsteczny(dt) {
    const czasZmiany = wstecznyWcisniety
        ? statystykiAuta.czasNarastaniaGazu
        : statystykiAuta.czasOpadaniaGazu;
    const kierunek = wstecznyWcisniety ? 1 : -1;

    auto.wsteczny = Math.max(0, Math.min(1, auto.wsteczny + kierunek * dt / (60 * czasZmiany)));
}

//TRYB DIAGNOSTYCZNY
let diagnostykaTryb = 0;   // F3 przełącza po kolei: 1 = tryby i zużycie, 2 = pozycja, prędkość i zawieszenie, 0 = wyłączona

// Ogranicznik przeregulowania tarcia (F11 = włącz/wyłącz): patrz komentarz w sekcji PRZYCZEPNOŚĆ, krok 3.
let ogranicznikTarcia = true;

// WIZUALNE UGIĘCIE OPONY: 1 = w skali rzeczywistej (ugięcie z fizyki), >1 = wyolbrzymione, żeby łatwiej było je zobaczyć przy strojeniu.
// To tylko rysunek – fizyki nie zmienia. F9 = pokaż/ukryj podkreślenie długości styku.
const POWIEKSZENIE_UGIECIA_OPONY = 1;
let pokazStyk = false;

// WYGŁADZANIE KIERUNKU KONTAKTU (F6 = włącz/wyłącz, do porównań A/B).
// Obwiednia gruntPodKolem wybiera jedną z 11 próbek, więc na krawędzi uskoku kierunek styku (nachylenie)
// przeskakuje w jednym podkroku (np. +0.20 -> -0.75). Siła normalna i tarcie są liczone względem tego kierunku,
// więc skok daje skok momentu. Tu ograniczamy, o ile kierunek może się zmienić w jednym podkroku.
// Geometria (wysokość osi koła) pozostaje bez zmian – wygładzany jest tylko kierunek sił.
let wygladzanieKontaktu = true;
const MAX_ZMIANA_NACHYLENIA = 0.15;   // na podkrok; teren gładki zmienia nachylenie o ~0.01 na podkrok przy dużych prędkościach

// DWA PUNKTY STYKU (F8 = włącz/wyłącz, do porównań A/B).
// Opona może dotykać terenu w dwóch miejscach naraz (np. narożnik uskoku z boku i podłoga pod kołem).
// Wcześniej fizyka dostawała JEDEN punkt (ten najniższy), więc przy przejściu narożnik -> podłoga kierunek sił
// przeskakiwał w jednym podkroku. Teraz drugi punkt dołącza płynnie: każdy styk dostaje część nacisku F
// proporcjonalną do swojej penetracji (o ile oś jest niżej niż wynika z tego punktu), a drugi pojawia się dopiero
// gdy rzeczywiście leży w oponie i jest odległy od pierwszego o co najmniej MIN_ODSTEP_STYKOW * promień koła.
// Siły normalne i tarcie liczone są dla każdego styku osobno (własne nachylenie, własny poślizg) i sumowane.
let dwaStyki = true;
const MIN_ODSTEP_STYKOW = 0.5;

// ŚCIANA (F12 lub F2 = włącz/wyłącz, do porównań A/B; przeglądarki często przechwytują F12, więc działa też F2).
// Teren jest funkcją wysokości, więc wzór obwiedni w gruntPodKolem zakłada, że punkt terenu leży PONIŻEJ osi koła
// i podnosi oś tak, żeby koło go przejechało górą. Dla ściany WYŻSZEJ niż oś (np. wyższej niż promień koła) daje to skok
// osi i ugięcia o całą różnicę wysokości w jednym podkroku (teleportacja, energia z niczego, wystrzał).
// Przy WŁ punkty terenu leżące wyżej niż oś (o więcej niż MARGINES_SCIANY) są wyłączone z pionowej obwiedni,
// a ściana jest osobnym stykiem POZIOMYM: sprężyna + tłumik zależne od wnikania w poziomie (odpycha koło od ściany),
// oraz tarcie PIONOWE tym samym prawem co na gruncie (poślizg = prędkość powierzchni opony względem ściany).
// Obracające się do przodu koło przy ścianie przed nim dostaje od niej tarcie w górę, więc auto może się wspinać,
// jeśli przyczepność (μ · nacisk na ścianę) przewyższa to, co ciągnie w dół. Gdy oś wzniesie się ponad krawędź,
// narożnik wraca do zwykłej obwiedni (wspinanie po narożniku jak dotąd).
let wspinanieSciany = true;
const MARGINES_SCIANY = 0;        // px: o ile wyżej niż oś musi leżeć punkt terenu, żeby traktować go jako ścianę
const SZTYWNOSC_SCIANY = 8.0;     // siła na 1 px wnikania koła w ścianę (duża, żeby wnikanie było rzędu ułamków px)
const TLUMIENIE_SCIANY = 3.0;     // siła na 1 px/klatkę prędkości zbliżania do ściany

// REJESTRATOR KONTAKTU (F4 = zapisz CSV, F7 = odmroź). Tylko odczyt – nie zmienia fizyki.
// Bufor kołowy ostatnich REJ_ROZMIAR podkroków dla każdego koła osobno.
// Gdy wypadkowa reakcja koła przekroczy REJ_PROG, bufor jest zamrażany (widać, co działo się tuż PRZED).
const REJ_ROZMIAR = 480, REJ_PROG = 4.0, REJ_PO_PROGU = 60;
const REJ_POLA = ['t','kolo','x_kola','F_nacisk','tarcie','fxN','fyN','fxT','fyT','Rx','Ry','R','Mn','Mt','poslizg','nachylenie_uzyte','nachylenie_surowe','nachylenie_terenu','najlepszeDx','delta','sciskanie','slizga','omega_kola','kat_auta','omega_auta','vx','vy','styki','dx2','nachylenie2','w1','w2','tarcie2','sciana_N','sciana_T'];
const rejestrator = { bufor: [], zapis: 0, zamrozony: false, licznikPo: -1, t: 0 };
function rejestruj(wiersz) {
    if (rejestrator.zamrozony) return;
    rejestrator.bufor[rejestrator.zapis % REJ_ROZMIAR] = wiersz;
    rejestrator.zapis++;
    if (rejestrator.licznikPo < 0 && wiersz.R > REJ_PROG) rejestrator.licznikPo = REJ_PO_PROGU;
    if (rejestrator.licznikPo > 0 && --rejestrator.licznikPo === 0) rejestrator.zamrozony = true;
}
function rejestratorCSV() {
    const n = Math.min(rejestrator.zapis, REJ_ROZMIAR), start = rejestrator.zapis - n, wiersze = [];
    for (let i = start; i < rejestrator.zapis; i++) wiersze.push(rejestrator.bufor[i % REJ_ROZMIAR]);
    wiersze.sort((a, b) => a.t - b.t || a.kolo - b.kolo);
    return REJ_POLA.join(',') + '\n' + wiersze.map(w => REJ_POLA.map(p => typeof w[p] === 'number' ? +w[p].toFixed(4) : w[p]).join(',')).join('\n');
}
function rejestratorPobierz() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([rejestratorCSV()], { type: 'text/csv' }));
    a.download = 'autko-kontakt.csv'; a.click();
}

// OGRANICZNIK OBROTÓW (0.50): klawisz 9 = 90%, 8 = 80%, ten sam klawisz ponownie lub 0 = wyłączony. Gracz trzyma gaz, a silnik sam przydusza go przy limicie
// (płynnie na ostatnich 5% poniżej limitu), więc nie trzeba odpuszczać gazu, żeby nie wchodzić w ogranicznik i nie zacierać silnika.
// Nie wpływa na obroty wynikające z prędkości kół (zjazd, rozpęd), tylko na moment silnika; ustawienie zostaje między próbami.
const LIMITY_OBROTOW = { '9': 0.9, '8': 0.8 };
const SZEROKOSC_LIMITU_OBROTOW = 0.05;
let limitObrotow = 0;
function ustawLimitObrotow(klawisz) {
    const nowy = klawisz === '0' ? 0 : (LIMITY_OBROTOW[klawisz] === limitObrotow ? 0 : LIMITY_OBROTOW[klawisz]);
    limitObrotow = nowy;
    pokazKomunikat(przekladnia, nowy > 0 ? `Ogranicznik obrotów: ${Math.round(nowy * 100)}%` : 'Ogranicznik obrotów: wyłączony');
}
function obsluzKlawiszPrzekladni(klawisz) {
    if (klawisz === '9' || klawisz === '8' || klawisz === '0') { ustawLimitObrotow(klawisz); return true; }
    if (klawisz === 'e' || klawisz === 'q') {
        if (!zmienBieg(przekladnia, skrzynia, klawisz === 'e' ? 1 : -1) && przekladnia.automat) pokazKomunikat(przekladnia, 'Automat: T przełącza na skrzynię ręczną');
        return true;
    }
    if (klawisz === 'n') {   // N: napęd przyczepy wł./wył. (1.5j)
        if (przyczepa.aktywna && przyczepa.napedMozliwy) { przyczepa.napedWlaczony = !przyczepa.napedWlaczony; pokazKomunikat(przekladnia, 'Napęd przyczepy: ' + (przyczepa.napedWlaczony ? 'włączony' : 'wyłączony')); }
        else pokazKomunikat(przekladnia, 'Ta przyczepa nie ma napędu');
        return true;
    }
    if (klawisz === 'x') { przelaczLuz(przekladnia, skrzynia); return true; }
    if (klawisz === 'z') { przelaczReduktor(przekladnia, skrzynia, Math.abs(auto.vx) * KMH_NA_PX_KLATKE); return true; }
    if (klawisz === 't') { przelaczAutomat(przekladnia); return true; }
    return false;
}
let pauza = false;   // P = pauza (tylko w trakcie jazdy; fizyka, czas i dźwięk stoją, scena nadal się rysuje)
window.addEventListener('keydown', function (e) {
	if ((e.key === 'p' || e.key === 'P') && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) { if (stanGry === 'jazda') pauza = !pauza; return; }
	if ((e.key === 'm' || e.key === 'M') && !e.repeat) { if (dzwiekDziala) przelaczWyciszenie(); return; }   // M = wycisz / włącz dźwięk
	// SKRZYNIA: E bieg w górę, Q w dół, X luz, Z reduktor, T automat/ręczna (tylko podczas jazdy, bez Ctrl/Alt)
	if (stanGry === 'jazda' && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && obsluzKlawiszPrzekladni(e.key.toLowerCase())) return;
	if (e.key === 'F6' && e.shiftKey) { e.preventDefault(); if (!e.repeat && stanGry === 'jazda') przelaczPrzyczepe(); return; }   // Shift+F6: przyczepa (prototyp 1.5c): kolejne przyczepy, na końcu wyłączona
	if (e.key === 'F7' && e.shiftKey) { e.preventDefault(); if (!e.repeat) nadwozieKolizje = !nadwozieKolizje; return; }   // Shift+F7: kolizje bryły nadwozia wł./wył.
	if (e.key === 'F10' && e.shiftKey) { e.preventDefault(); if (!e.repeat) pokazObrys = !pokazObrys; return; }   // Shift+F10: pokaż obrys nadwozia
	if (e.key === 'F8' && e.shiftKey) { e.preventDefault(); if (!e.repeat) { uszkodzeniaSkutki = !uszkodzeniaSkutki; zastosujUszkodzenia(); } return; }   // Shift+F8: skutki zużycia zawieszenia wł./wył.
	if (e.key === 'F4' && e.shiftKey) { e.preventDefault(); if (!e.repeat) obciazeniaPobierz(); return; }   // Shift+F4: obciążenia na klatkę (CSV)
	if (e.key === 'F4') { e.preventDefault(); if (!e.repeat) rejestratorPobierz(); return; }
	if (e.key === 'F6') { e.preventDefault(); if (!e.repeat) wygladzanieKontaktu = !wygladzanieKontaktu; return; }
	if (e.key === 'F11') { e.preventDefault(); if (!e.repeat) ogranicznikTarcia = !ogranicznikTarcia; return; }
	if (e.key === 'F10') { e.preventDefault(); if (!e.repeat) dokladnyNarozniki = !dokladnyNarozniki; return; }
	if (e.key === 'F12' || e.key === 'F2') { e.preventDefault(); if (!e.repeat) wspinanieSciany = !wspinanieSciany; return; }
	if (e.key === 'F8') { e.preventDefault(); if (!e.repeat) dwaStyki = !dwaStyki; return; }
	if (e.key === 'F9' && e.shiftKey) { e.preventDefault(); if (!e.repeat) nawierzchnieWlaczone = !nawierzchnieWlaczone; return; }   // Shift+F9: nawierzchnie wł./wył. (wył. = wszędzie jak gleba)
	if (e.key === 'F9') { e.preventDefault(); if (!e.repeat) pokazStyk = !pokazStyk; return; }
	if (e.key === 'F7') { e.preventDefault(); rejestrator.zamrozony = false; rejestrator.licznikPo = -1; return; }
	if (e.key === 'F3') {
		e.preventDefault();

		if (!e.repeat) {
			diagnostykaTryb = (diagnostykaTryb + 1) % 3;
		}

		return;
	}
    if (e.key === ' ' || e.key.startsWith('Arrow')) e.preventDefault();   // bez przewijania strony
    wcisniete[e.key] = true;
    odswiezSterowanie();
    // R = restart w dowolnej chwili, Enter = jeszcze raz po końcu gry
    if (stanGry !== 'menu' && (e.key === 'r' || e.key === 'R' || (e.key === 'Enter' && stanGry === 'koniec'))) restartGry();
    if (e.key === 'Escape' && stanGry !== 'menu') wrocDoMenu();
});
window.addEventListener('keyup', function (e) {
    wcisniete[e.key] = false;
    odswiezSterowanie();
});
// Wczytuje plik terenu (moduł z funkcją wysokoscTerenu). Ścieżka jest liczona względem main.js.
// Gdy się nie uda (brak pliku, brak funkcji), zostaje poprzedni teren, a menu dostaje 'gra:teren-status' z ok = false.
// Trasa kampanii (trasy.json) jest zablokowana, dopóki nie ukończono poprzedniej: wtedy teren się nie wczytuje, a 'gra:teren-status' ma ok = false, zablokowany = true i tekst powodu w polu blad.
async function wczytajTeren(sciezka) {
    if (!sciezka) return true;
    let ok = false, blad = '', zablokowany = false, wymagana = null;
    const id = SG.idTrasy(sciezka);
    if (id && !SG.trasaOdblokowana(stan, kampania.ids, id, wszystkieTrasyOtwarte)) {
        zablokowany = true; wymagana = SG.trasaWymagana(kampania.ids, id);
        blad = `Trasa zablokowana. Najpierw ukończ trasę „${nazwaTrasy(wymagana)}”.`;
    } else {
        try {
            const mod = await importTerenu(sciezka);
            if (typeof mod.wysokoscTerenu === 'function') {
                aktualnyWysokoscTerenu = mod.wysokoscTerenu;
                ustawMetadaneTerenu(mod);
                aktualnyIdTrasy = id;
                if (id) opisyTras[id] = { nazwa: (aktualnyOpisTerenu && aktualnyOpisTerenu.nazwa) || '', dlugoscM: terenDlugoscM };
                przygotujTerenBezpiecznie();
                ok = true;
            } else {
                console.error('Plik terenu nie eksportuje funkcji wysokoscTerenu:', sciezka);
            }
        } catch (err) {
            console.error('Nie udało się wczytać terenu:', sciezka, err);
        }
    }
    window.dispatchEvent(new CustomEvent('gra:teren-status', { detail: { plik: sciezka, ok, opis: ok ? aktualnyOpisTerenu : null, id, dlugoscM: ok ? terenDlugoscM : 0, zablokowany, wymagana, blad } }));
    return ok;
}
function importTerenu(sciezka) { return import(sciezka); }
function nazwaTrasy(id) { return (id && opisyTras[id] && opisyTras[id].nazwa) || id || ''; }
// Nazwy i długości tras kampanii potrzebne rdzeniowi do ekranu końca ("Odblokowano: ...") i do migawki dla menu; błąd pliku nie blokuje startu gry.
async function wczytajOpisyKampanii() {
    for (const id of kampania.ids) {
        try {
            const mod = await importTerenu('./' + kampania.pliki[id]);
            const o = mod && mod.opisTerenu;
            opisyTras[id] = { nazwa: o && o.nazwa ? String(o.nazwa) : id, dlugoscM: o && Number.isFinite(o.dlugoscM) && o.dlugoscM >= 100 ? o.dlugoscM : 0 };
        } catch (err) { console.warn('Trasy: nie udało się odczytać opisu terenu', kampania.pliki[id], err); }
    }
}

window.addEventListener('gra:wybierz-teren', async (e) => {
    await wczytajTeren(e.detail?.plik);
});

// Podmienia pojazd "w miejscu": obiekty statystykiAuta i KONFIGURACJA_OSI zostają te same (zmienia się ich zawartość),
// więc nic, co je trzyma, nie wymaga aktualizacji. Wywoływane tylko z menu (fizyka wtedy stoi); nowa próba
// (restartGry) przelicza parametry kół i ustawia auto na starcie.
function zastosujPojazd(nowy, folder, nowaSkrzynia, nowyMoment, instancja) {
    for (const k of Object.keys(statystykiAuta)) delete statystykiAuta[k];
    Object.assign(statystykiAuta, nowy.statystykiAuta);
    statystykiAuta.srodekCiezkosciX = 0;   // środek ciężkości = geometryczny, dopóki nie policzy go zastosujSilnik (1.3c)
    for (const os of ['tyl', 'przod']) {
        for (const k of Object.keys(KONFIGURACJA_OSI[os])) delete KONFIGURACJA_OSI[os][k];
        Object.assign(KONFIGURACJA_OSI[os], nowy.osie[os]);
    }
    imgKolo.src = nowy.grafika.kolo;
    imgAuto.src = nowy.grafika.nadwozie;
    wymiaryNadwozia = { szerokosc: nowy.grafika.szerokosc, wysokosc: nowy.grafika.wysokosc, przesuniecieY: nowy.grafika.przesuniecieY, przesuniecieX: nowy.grafika.przesuniecieX };
    aktualnyPojazd = { folder, instancja, id: nowy.id, nazwa: nowy.nazwa };
    nadwozieDane = nowy.nadwozie;
    grafikaAkt = nowy.grafika; zabudowaKolAkt = nowy.zabudowaKol; oponaAbs = [null, null]; momentKol = [1, 1]; liftPx = 0;   // opony z części nowego pojazdu wczytuje zastosujCzesciPojazdu
    czynnikiPojazdu = [nowy.nawierzchnieOpon.tyl, nowy.nawierzchnieOpon.przod]; przeliczCzynnikiOpon();
    opisPojazduAkt = nowy; silnikFab = zapamietajSilnikFab(nowy); silnikAkt = null; silnikMasaAkt = null;   // nowy pojazd startuje z silnikiem fabrycznym; silnik z części nakłada zastosujCzesciPojazdu
    skrzynia = nowaSkrzynia;
    momentSilnika = nowyMoment;
    resetujPrzekladnie(przekladnia, skrzynia);
    przeliczParametryKol();
    ustawWytrzymaloscPojazdu(uszk, nowy.wytrzymalosc);
    ustawObciazeniaPojazdu(); resetujObciazenia(obc); rozpocznijPrzejazd(uszk, false); zastosujUszkodzenia();   // nowy pojazd: zużycie od zera (trwałe zużycie będzie wczytywane per pojazd)
}
// Wczytuje pojazd z folderu i dopiero gdy wszystko się zgadza (plik, schemat, rozdziały = 100), podmienia obecny.
// Przy błędzie zostaje poprzedni pojazd, a menu dostaje 'gra:pojazd-status' z ok = false i opisem błędu.
// `klucz` = id egzemplarza (stan.pojazdy) albo, dla zgodności ze starym menu, folder modelu (wtedy pierwszy posiadany egzemplarz tego modelu).
async function wybierzPojazd(klucz) {
    let ok = false, blad = '', folder = klucz;
    try {
        if (typeof klucz !== 'string') throw new Error('Ten pojazd nie jest odblokowany.');
        const inst = (stan.pojazdy[klucz] && stan.pojazdy[klucz].rodzaj === 'pojazd') ? klucz : Object.keys(stan.pojazdy).find((k) => stan.pojazdy[k].rodzaj === 'pojazd' && stan.pojazdy[k].modelId === klucz);
        if (!inst) throw new Error('Ten pojazd nie jest odblokowany.');
        folder = SG.modelPojazdu(stan, inst);
        const nowy = await wczytajPojazd(adresPojazdu(folder));
        const nowyMoment = przygotujMoment(nowy.momentSilnika, nowy.id);   // sprawdzamy ZANIM cokolwiek podmienimy
        const nowaSkrzynia = przygotujSkrzynie(nowy.skrzynia, nowy.id, nowyMoment);
        const nowaKonfPaliwa = przygotujPaliwo(nowy.paliwo, nowy.id);
        zapiszZuzycieDoStanu();                          // zużycie dotychczasowego pojazdu zostaje w jego częściach
        zastosujPojazd(nowy, folder, nowaSkrzynia, nowyMoment, inst);
        konfPaliwa = nowaKonfPaliwa;
        nazwyPojazdow[folder] = nowy.nazwa;
        SG.ustawAktywnyPojazd(stan, inst);
        zastosujCzesciPojazdu();                          // części i zużycie nowego pojazdu
        zapiszStan();
        ok = true;
    } catch (err) {
        blad = err.message;
        console.error('Nie udało się wczytać pojazdu:', folder, err);
    }
    window.dispatchEvent(new CustomEvent('gra:pojazd-status', { detail: { folder, instancja: ok ? aktualnyPojazd.instancja : null, ok, nazwa: ok ? aktualnyPojazd.nazwa : '', blad } }));
    return ok;
}
// Ulepszenia części: detail = { trwaloscKlockow, odpornoscPlynu } (1 = bazowo). Zmieniają tempo zużycia / przegrzewania, nie fizykę.
// detail może też zawierać wytrzymalosc: { sprezyna, tlumik, sprzeglo, skrzynia, silnik, klocki, opona, oponaUderzenia } (mnożniki żywotności, 1 = bazowo).
window.addEventListener('gra:ulepszenia', (e) => { ustawModyfikatoryUszkodzen(uszk, e.detail); });
window.addEventListener('gra:wybierz-pojazd', async (e) => {
    if (stanGry === 'jazda') return;     // wybór auta tylko z menu / po końcu gry, nigdy w trakcie jazdy
    await wybierzPojazd(e.detail?.folder);
});
// Garaż i sklep (stanGracza.js ↔ ui/garaz.js, ui/sklep.js): zdarzenia 'gra:zadanie' / 'gra:pytanie-stan' → 'gra:zadanie-wynik' / 'gra:stan-gracza'.
// przed: zużycie z modelu do stanu (garaż pokazuje aktualne zdrowie części); po: przeliczenie modelu po montażu lub zmianie pojazdu.
// TABOR (1.5d): dane modeli potrzebne stanowi gracza (zgodność zaczepów, sloty przyczep, nazwy do giełdy). Ładowanie tolerancyjne: model, którego pliku nie ma
// albo jest błędny, jest pomijany (w konsoli ostrzeżenie), gra rusza bez niego (przyczepy bez danych nie da się kupić ani podpiąć).
const daneModeli = { przyczepy: {}, holowanie: {}, felgi: {} };   // felgi[idPrzyczepy] = obrazek felgi, który istnieje (osie[0].felga, domyślnie stalowa; rolnicza: czerwona, gdy plik jest)
const FELGA_DOMYSLNA = 'czesci/grafiki/felga_stalowa.png', FELGA_ROLNICZA = 'czesci/grafiki/felga_rolnicza_czerwona.png';
async function plikIstnieje(url) { try { return (await fetch(url, { method: 'HEAD' })).ok; } catch { return false; } }
async function wczytajDaneTaboru() {
    let idPrzyczep = [];
    try { const r = await fetch(new URL('./przyczepy/katalog.json', import.meta.url)); if (r.ok) { const k = await r.json(); if (Array.isArray(k.przyczepy)) idPrzyczep = k.przyczepy.filter((x) => typeof x === 'string' && /^[\w-]+$/.test(x)); } }
    catch (err) { console.warn('Katalog przyczep:', err.message); }
    const modelePojazdow = new Set([...POJAZDY_W_GRZE, ...Object.values(stan.pojazdy).filter((p) => p.rodzaj !== 'przyczepa').map((p) => p.modelId)]);
    await Promise.allSettled([
        ...[...modelePojazdow].filter((m) => /^[\w-]+$/.test(m)).map(async (m) => {
            const r = await fetch(new URL(`./pojazdy/${m}/pojazd.json`, import.meta.url)); if (!r.ok) return;
            const j = await r.json(); if (typeof j.nazwa === 'string' && !nazwyPojazdow[m]) nazwyPojazdow[m] = j.nazwa;
            const h = sprawdzHolowanie(j.holowanie); if (h.bledy.length) console.warn(`Holowanie ${m}:`, h.bledy.join('; ')); else daneModeli.holowanie[m] = h.dane;
        }),
        ...idPrzyczep.map(async (id) => {
            try {
                const d = await wczytajDanePrzyczepy(id); daneModeli.przyczepy[id] = d; nazwyPojazdow[id] = d.nazwa;
                const chciana = d.osie[0].felga || (d.klasa === 'rolnicza' ? FELGA_ROLNICZA : FELGA_DOMYSLNA);
                daneModeli.felgi[id] = (await plikIstnieje(chciana)) ? chciana : FELGA_DOMYSLNA;
            }
            catch (err) { console.warn('Przyczepa pominięta:', id, err.message); }
        })
    ]);
    // przyczepy już posiadane (np. z zapisu), których nie ma w katalogu: ostrzeżenie zamiast cichego błędu
    for (const p of Object.values(stan.pojazdy)) if (p.rodzaj === 'przyczepa' && !daneModeli.przyczepy[p.modelId]) console.warn('Brak danych przyczepy z zapisu:', p.modelId);
}
await wczytajDaneTaboru();
function zgodnoscHolowania(modelPojazdu, modelPrzyczepy) {
    const h = daneModeli.holowanie[modelPojazdu] || null, d = daneModeli.przyczepy[modelPrzyczepy];
    if (!d || !h) return null;
    return czyMoznaHolowac(h, d);
}
await wczytajOpisyKampanii();
SG.podlaczDoOkna(stan, katalogCzesci, window, {
    storage: magazynLokalny,
    kampania: { ids: kampania.ids, wszystkieOtwarte: wszystkieTrasyOtwarte }, opisTras: (id) => opisyTras[id] || null,
    nazwy: (id) => nazwyPojazdow[id], cenyPojazdow: ekonomia.cenyPojazdow, cenyPrzyczep: ekonomia.cenyPrzyczep, udzialSprzedazy: ekonomia.udzialSprzedazy,
    zgodnoscHolowania, slotyPrzyczepy: (m) => daneModeli.przyczepy[m] ? SG.slotyPrzyczepy(daneModeli.przyczepy[m]) : null,
    zablokowane: () => stanGry === 'jazda' ? 'Garaż i sklep są niedostępne podczas jazdy.' : null,
    paliwoPojazdu: kontekstPaliwa, kola: kontekstKol, silnik: kontekstSilnika, paliwa: tabelaPaliw, kwotyTankowania: [50, 100, 200],
    przed: zapiszZuzycieDoStanu,
    naprawaSilnika: () => ({ cena: ekonomia.naprawaSilnika.cena, zdrowie: ekonomia.naprawaSilnika.zdrowie, dane: daneZuzyciaSilnika }),
    po: (w) => {
        if (w.typ === 'zamontuj' || w.typ === 'zamontuj-kolo' || w.typ === 'napraw-silnik') zastosujCzesciPojazdu();
        else if (w.typ === 'tankuj') { const ef = SG.efekty(stan, katalogCzesci, aktualnyPojazd.instancja); ladujPaliwo(ef && ef.paliwo.rodzaj); }
        else if ((w.typ === 'ustaw-pojazd' || w.typ === 'ustaw-pozycje-garazu') && stan.aktywnyPojazd !== aktualnyPojazd.instancja) {
            // stan.aktywnyPojazd jest już nowy (UI od razu go pokaże); model przełącza się po wczytaniu pliku pojazdu
            wybierzPojazd(stan.aktywnyPojazd).then((ok) => {
                if (!ok) SG.ustawAktywnyPojazd(stan, aktualnyPojazd.instancja);   // nie wczytał się: zostaje poprzedni
                SG.zapisz(stan, magazynLokalny); window.dispatchEvent(new CustomEvent('gra:pytanie-stan'));
            });
        }
    }
});
window.dispatchEvent(new CustomEvent('gra:pytanie-stan'));   // UI (index.html) wysłało pierwsze pytanie, zanim ten moduł ruszył: odpowiadamy z własnej inicjatywy
let pomijajZapisPrzyWyjsciu = false;   // import zapisu: po podmianie danych w pamięci przeglądarki odświeżamy stronę i nie wolno ich nadpisać starym stanem
window.addEventListener('pagehide', () => { if (pomijajZapisPrzyWyjsciu) return; try { zapiszStan(); } catch (e) { /* zapis jest najlepszym wysiłkiem */ } });
// Eksport i import zapisu do pliku (ui/zapis.js). Import: walidacja i migracja jak przy zwykłym wczytaniu, potwierdzenie, kopia obecnego zapisu, odświeżenie strony.
window.addEventListener('gra:eksport-zapisu', () => {
    try { zapiszStan(); } catch (err) { /* eksport pracuje na tym, co jest w pamięci */ }
    const d = new Date(), dwie = (n) => String(n).padStart(2, '0');
    window.dispatchEvent(new CustomEvent('gra:zapis-plik', { detail: { nazwa: `autko-zapis-${d.getFullYear()}-${dwie(d.getMonth() + 1)}-${dwie(d.getDate())}_${dwie(d.getHours())}-${dwie(d.getMinutes())}.json`, tekst: SG.eksportujZapis(stan) } }));
});
window.addEventListener('gra:import-zapisu', (e) => {
    const wynik = (ok, tekst) => window.dispatchEvent(new CustomEvent('gra:zapis-wynik', { detail: { ok, tekst } }));
    if (stanGry === 'jazda') { wynik(false, 'Zapisu nie można wczytać podczas jazdy.'); return; }
    if (!magazynLokalny) { wynik(false, 'Przeglądarka nie udostępnia pamięci na zapis gry.'); return; }
    const w = SG.importujZapis(e.detail && e.detail.tekst, katalogCzesci);
    if (!w.ok) { wynik(false, w.blad); return; }
    const przy = (ev) => {
        window.removeEventListener('gra:zapis-potwierdzono', przy);
        if (!(ev.detail && ev.detail.ok)) { wynik(false, 'Anulowano wczytywanie zapisu.'); return; }
        try {
            const obecny = magazynLokalny.getItem(SG.KLUCZ_ZAPISU); if (obecny) magazynLokalny.setItem(SG.KLUCZ_KOPII, obecny);
            magazynLokalny.setItem(SG.KLUCZ_ZAPISU, JSON.stringify(w.stan));
        } catch (err) { wynik(false, 'Nie udało się zapisać wczytanego postępu w przeglądarce.'); return; }
        pomijajZapisPrzyWyjsciu = true;
        wynik(true, 'Zapis wczytany, odświeżam grę…');
        location.assign(location.pathname);   // bez parametrów adresu (np. ?nowyzapis), żeby nie zaczynać od zera
    };
    window.addEventListener('gra:zapis-potwierdzono', przy);
    window.dispatchEvent(new CustomEvent('gra:zapis-potwierdz', { detail: { pojazdy: w.pojazdy, monety: w.monety, ostrzezenia: w.ostrzezenia } }));
});
window.dispatchEvent(new CustomEvent('gra:pojazd-status', { detail: { folder: aktualnyPojazd.folder, instancja: aktualnyPojazd.instancja, ok: true, nazwa: aktualnyPojazd.nazwa, blad: '' } }));   // menu zaznacza pojazd startowy

// Nowa gra z menu: teren jest już wczytany przy wyborze, tu tylko upewniamy się, że to ten wybrany
window.addEventListener('gra:nowa', async () => {
    uruchomDzwiekBezpiecznie();   // kliknięcie „Nowa gra” to gest użytkownika, którego przeglądarka wymaga do włączenia dźwięku
    if (window.wybranyPlikTerenu) {
        await wczytajTeren(window.wybranyPlikTerenu);
    }
    restartGry();   // ustawia stanGry = 'jazda'
});

// Powrót do menu głównego (Esc): fizyka staje, nakładka menu zasłania scenę
function wrocDoMenu() {
    if (stanGry === 'jazda') rozliczPrzejazd('Wyjście do menu');   // wyjście w trakcie jazdy też liczy premię za przejechany odcinek
    stanGry = 'menu';
    zapiszStan();
    zatrzymajDzwiekBezpiecznie();
    for (const k in wcisniete) wcisniete[k] = false;
    odswiezSterowanie();
    if (typeof window.pokazMenuGlowne === 'function') window.pokazMenuGlowne();
}
// Nowa próba: auto wraca na start, świat monet generuje się od nowa (monety zostają w stanie gracza)
function restartGry() {
    pauza = false;
    przeliczParametryKol();      // nowa próba bierze aktualną konfigurację osi
    ustawObciazeniaPojazdu(); resetujObciazenia(obc); rozpocznijPrzejazd(uszk, ZUZYCIE_TRWALE); zastosujUszkodzenia();
    resetujPrzekladnie(przekladnia, skrzynia);   // bieg startowy, reduktor wyłączony, obroty jałowe
    Object.assign(auto, START);
    auto.y = wysokoscTerenu(auto.x) - WYSOKOSC_STARTU;   // auto spada z tej samej wysokości nad każdym terenem
    kola.forEach(k => {
        k.d = k.p.dlugoscSprezyny; k.sciskanie = 0; k.X = 0; k.delta = 0; k.omega = 0; k.slizga = false; k.naZiemi = false; k.nachWyg = undefined; k.kPrev = []; k.slizgaSciana = false;
        // pozycja koła ze starej próby wskazywałaby na teren daleko stąd, więc ustawiamy ją pod autem
        k.x = auto.x + (k.strona * statystykiAuta.rozstawKol - statystykiAuta.srodekCiezkosciX);
        k.y = auto.y + k.p.dlugoscSprezyny;
    });
    synchronizujPrzyczepe();   // 1.5e: przyczepa podpięta w garażu do tego pojazdu (albo ręczna z Shift+F6)
    tablicaMonet = [];
    ostatniWygenerowanyX = 0;
    monetyPrzejazdu = 0;
    licznikDachu = 0;
    powodKonca = '';
    metaOsiagnieta = false;
    przejazdMaxDystansM = 0; przejazdMaxWysokoscM = 0; przejazdWysokoscStartuPx = wysokoscTerenu(auto.x); wynikProby = null;
    const brakPaliwa = silnikZatartyNaStart() || przygotujPaliwoNaStart();
    if (brakPaliwa) { przejazdRozliczony = true; stanGry = 'koniec'; powodKonca = brakPaliwa; wynikMetrow = 0; zatrzymajDzwiekBezpiecznie(); return; }
    przejazdRozliczony = false;
    stanGry = 'jazda';
	kameraY = 0; aktualizujKamere(true); //start bez dojezdzania kamery
}
// Zatarty silnik (0.46): próba się nie zaczyna, dopóki silnik nie zostanie naprawiony awaryjnie albo wymieniony (garaż). Działa tylko z włączonymi skutkami zużycia.
function silnikZatartyNaStart() {
    if (!uszkodzeniaSkutki || !silnikZatarty(uszk)) return '';
    return 'Silnik zatarty. Napraw go awaryjnie albo wymień w garażu (Menu → Garaż).';
}
// Początek próby: licznik paliwa od zera; pusty bak = próba się nie zaczyna („Zatankuj w garażu”), chyba że gracza nie stać nawet na litr:
// wtedy dostaje awaryjnie rezerwę (rezerwaL) za darmo i zdarzenie 'gra:paliwo-awaryjne'.
function przygotujPaliwoNaStart() {
    rozpocznijPrzejazdPaliwo(paliwoStan); spalanieL100 = 0;
    if (!paliwoStan.konf || paliwoStan.litry > 0 || !uszkodzeniaSkutki) return '';
    const cena = (tabelaPaliw[paliwoStan.rodzaj] || {}).cenaZaLitr || 0;
    if (stan.monety >= cena) return 'Brak paliwa. Zatankuj w garażu (Menu → Garaż → Stacja).';
    const dolano = Math.max(0.5, paliwoStan.konf.rezerwaL);
    dolejPaliwo(paliwoStan, dolano);
    window.dispatchEvent(new CustomEvent('gra:paliwo-awaryjne', { detail: { litry: dolano, rodzaj: paliwoStan.rodzaj } }));
    return '';
}

// =====================================================
//   TEREN
// =====================================================

// nachylenie = ile pikseli w dół na 1 piksel w prawo (dodatnie = w dół)
function nachylenieTerenu(x) {
    return (wysokoscTerenu(x + 1) - wysokoscTerenu(x - 1)) / 2;
}

// Najniższa dozwolona pozycja ŚRODKA koła nad terenem.
// Zamiast kilku losowych próbek bierzemy "obwiednię": dla każdego punktu terenu
// pod oponą liczymy, jak nisko może zejść środek koła, i bierzemy minimum.
// Wynik jest ciągły, więc koło nie migocze.
// Dokładny narożnik uskoku w gruntPodKolem (F10 = włącz/wyłącz, do porównań A/B).
let dokladnyNarozniki = true;
const POG_SKOKU_TERENU = 3;   // px: różnica wysokości terenu między sąsiednimi próbkami, od której szukamy krawędzi bisekcją

function gruntPodKolem(x, osY, r) {      // r = promień TEGO koła
    const N = 5;
    let najlepszeY = Infinity;
    let najlepszeDx = 0;
    const punkty = [];            // wszystkie sprawdzone punkty obwiedni (dx, y): z nich wybieramy lokalne minima = kandydaci na styk
    // ŚCIANA: gdy włączone F12 i znamy oś koła (osY), punkty terenu wyższe niż oś nie podnoszą osi (patrz komentarz przy wspinanieSciany)
    const filtrGorny = wspinanieSciany && osY !== undefined;
    const sciany = [];            // skoki terenu (krawędzie): { dx, yGora, yDol } = położenie ściany i wysokości jej górnego i dolnego końca
    for (let i = -N; i <= N; i++) {
        const dx = (i / N) * r;
        const yTer = wysokoscTerenu(x + dx);
        if (filtrGorny && yTer < osY - MARGINES_SCIANY) continue;
        const y = yTer - Math.sqrt(r * r - dx * dx);
        punkty.push({ dx, y });
        if (y < najlepszeY) { najlepszeY = y; najlepszeDx = dx; }
    }
    // DOKŁADNY NAROŻNIK: gdy teren między sąsiednimi próbkami zmienia wysokość o więcej niż POG_SKOKU_TERENU
    // (krawędź uskoku, ostry próg), 11 próbek co r/5 "gubi" narożnik: oś koła skakała o kilka px, gdy krawędź
    // przechodziła przez próbkę. Znajdujemy więc położenie skoku bisekcją i dodajemy oba końce przedziału
    // (stronę wysoką = narożnik i niską = podłogę) jako dodatkowe punkty kontaktu. To prawdziwe punkty terenu,
    // więc obwiednia jest tylko dokładniejsza, a oś koła zmienia się płynnie.
    if (dokladnyNarozniki || filtrGorny) {
        for (let i = -N; i < N; i++) {
            let a = (i / N) * r, b = ((i + 1) / N) * r;
            if (Math.abs(wysokoscTerenu(x + b) - wysokoscTerenu(x + a)) <= POG_SKOKU_TERENU) continue;
            for (let it = 0; it < 14; it++) {
                const m = (a + b) / 2;
                const lewy = Math.abs(wysokoscTerenu(x + m) - wysokoscTerenu(x + a));
                const prawy = Math.abs(wysokoscTerenu(x + b) - wysokoscTerenu(x + m));
                if (lewy >= prawy) b = m; else a = m;      // zostaje połowa z większym skokiem
            }
            const hA = wysokoscTerenu(x + a), hB = wysokoscTerenu(x + b);
            if (filtrGorny) sciany.push({ dx: (a + b) / 2, yGora: Math.min(hA, hB), yDol: Math.max(hA, hB) });
            if (!dokladnyNarozniki) continue;                          // bez F10 krawędź służy tylko do wykrycia ściany
            for (const dx of [a, b]) {
                const yTer = dx === a ? hA : hB;
                if (filtrGorny && yTer < osY - MARGINES_SCIANY) continue;
                const y = yTer - Math.sqrt(r * r - dx * dx);
                punkty.push({ dx, y });
                if (y < najlepszeY) { najlepszeY = y; najlepszeDx = dx; }
            }
        }
    }
    if (najlepszeY === Infinity) return gruntPodKolem(x, undefined, r);       // wszystkie punkty powyżej osi (np. koło pod ziemią): bez filtra
    // KANDYDACI NA STYK: lokalne minima obwiedni (punkt niższy lub równy obu sąsiadom po posortowaniu po dx).
    // Płaski teren daje jedno minimum pod kołem, krawędź uskoku daje dwa: narożnik i podłogę.
    punkty.sort((a, b) => a.dx - b.dx);
    const kandydaci = [];
    for (let i = 0; i < punkty.length; i++) {
        const lewy = i > 0 ? punkty[i - 1].y : Infinity, prawy = i < punkty.length - 1 ? punkty[i + 1].y : Infinity;
        if (punkty[i].y <= lewy && punkty[i].y <= prawy) kandydaci.push(punkty[i]);
    }
    // Nachylenie kontaktu z GEOMETRII koła: kierunek od punktu styku do środka koła.
    // Dla gładkiego terenu to to samo co nachylenie terenu, ale na krawędzi uskoku daje
    // realne ~1.5 (kąt ok. 55°) zamiast 5 z różnicy centralnej przez skok.
    const pierwiastek = Math.max(Math.sqrt(r * r - najlepszeDx * najlepszeDx), 0.15 * r);
    return { y: najlepszeY, nachylenie: -najlepszeDx / pierwiastek, dx: najlepszeDx, kandydaci, sciany };
}
// Nachylenie kontaktu z geometrii koła dla punktu styku o przesunięciu dx (jak w gruntPodKolem).
function nachylenieStyku(dx, r) {      // r = promień TEGO koła
    return Math.max(-3, Math.min(3, -dx / Math.max( Math.sqrt(Math.max(r * r - dx * dx, 0)), 0.15 * r)));
}
// Lista styków koła w tym podkroku: główny (najniższy punkt obwiedni) i ewentualnie drugi.
// k.y to już położenie osi po ugięciu opony, więc penetracja punktu = k.y - y_punktu (>0 = punkt leży w oponie).
// Wagi (suma = 1) dzielą nacisk F między styki proporcjonalnie do penetracji.
function zbierzStyki(k, grunt) {
    const r = k.p.promienKola;
    const lista = [{ dx: grunt.dx, p: Math.max(0, k.y - grunt.y) }];
    if (dwaStyki) {
        let drugi = null;
        for (const c of grunt.kandydaci) {
            if (Math.abs(c.dx - grunt.dx) < MIN_ODSTEP_STYKOW * r) continue;
            const p = k.y - c.y;
            if (p > 0 && (!drugi || p > drugi.p)) drugi = { dx: c.dx, p };
        }
        if (drugi) lista.push(drugi);
    }
    const suma = lista.reduce((a, c) => a + c.p, 0);
    for (const c of lista) c.w = lista.length === 1 || suma < 1e-9 ? (c === lista[0] ? 1 : 0) : c.p / suma;
    // stan z poprzedniego podkroku (wygładzenie kierunku i flaga poślizgu przechodzą na najbliższy styk, do 10 px)
    const poprzednie = k.kPrev || [];
    for (const c of lista) {
        c.surowe = nachylenieStyku(c.dx, r);
        let pp = null, odl = 10;
        for (const q of poprzednie) { const d = Math.abs(q.dx - c.dx); if (d < odl) { odl = d; pp = q; } }
        c.slizga = pp ? pp.slizga : false;
        if (wygladzanieKontaktu && pp) c.nach = pp.nach + Math.max(-MAX_ZMIANA_NACHYLENIA, Math.min(MAX_ZMIANA_NACHYLENIA, c.surowe - pp.nach));
        else c.nach = c.surowe;
    }
    return lista;
}
function zarzadzajMonetami() {
    // 1. GENEROWANIE: Jeśli auto zbliża się do końca wygenerowanego świata, twórz nowe monety 800px do przodu
    if (auto.x + WIDOK_PRZED_AUTEM + 400 > ostatniWygenerowanyX) {
        // Generujemy monety co np. 150 pikseli trasy
        let startX = Math.max(auto.x + WIDOK_PRZED_AUTEM, ostatniWygenerowanyX + 150);   // nowe monety zaczynają się tuż za prawą krawędzią ekranu
        let koniecX = auto.x + WIDOK_PRZED_AUTEM + 800;

        for (let mx = startX; mx < koniecX; mx += 350) { //odległoś cmiędzy punktami
            // 70% szans, że w danym punkcie pojawi się moneta
            if (Math.random() < 0.3) {
                // Moneta wisi 45 pikseli nad gruntem
                let yGruntu = wysokoscTerenu(mx);
                tablicaMonet.push({
                    x: mx,
                    y: yGruntu - 45,
                    promien: 8,
                    zebrana: false
                });
            }
        }
        ostatniWygenerowanyX = koniecX;
    }

    // 2. USUWANIE: Czyszczenie monet, które zostały daleko z tyłu (300px za autem), dla optymalizacji
    for (let i = tablicaMonet.length - 1; i >= 0; i--) {
        if (tablicaMonet[i].x < auto.x - 300) {
            tablicaMonet.splice(i, 1);
        }
    }
}

// =====================================================
//   FIZYKA (jeden mały krok czasu dt, w "klatkach")
// =====================================================
// Hamulec koła: zmniejsza obroty do zera i tam je zatrzymuje (koło się blokuje),
// ale nie więcej niż pozwala moment hamulca. Działa też na koło w powietrzu.
function hamujKolo(k, dt, kk) {
    if (!kk.hamulec) return;
    const p = k.p;
    // siła hamowania koła = silaHamowania * udział jego osi (rozdzialHamowania w pliku pojazdu; 50/50 = po połowie)
    const spadekObrotow = ((kk.silaHamowania * p.udzialHamowania) * p.promienOdniesienia / p.momentBezwladnosciKola) * dt;   // moment hamulca = siła * promień odniesienia (nie rzeczywisty promień koła)
    k.omega = (Math.abs(k.omega) <= spadekObrotow) ? 0 : k.omega - Math.sign(k.omega) * spadekObrotow;
}

// Ogranicznik prędkości obwodowej koła (0..1 mnożnik momentu napędowego). Bez krzywej momentu: liniowy spadek do zera przy maxObwod (jak dotąd).
// Z krzywą momentu obroty ogranicza sama krzywa, więc ogranicznik jest tylko zabezpieczeniem: działa dopiero w ostatnich 3% limitu.
function ogranicznikObwodu(obwod, maxObwod) {
    return momentSilnika ? Math.min(1, Math.max(0, (1 - obwod / maxObwod) / 0.03)) : Math.min(1, Math.max(0, 1 - obwod / maxObwod));
}
// Kontekst kroku kół (jedna instancja, pola ustawiane co krok): patrz opis przy krokKola.
const ctxKolFizyki = { cialo: auto, kola, masa: 0, rozstawKol: 0, srodekCM: 0, wplywStoku: 1, sila: 0, maxObwod: 0, hamulec: false, silaHamowania: 0, cos: 1, sin: 0, cosOgr: 1,
    oponaNaw: null, lancuchNaw: null, lancuchDane: null, lancuchSprawnosc: null, obc: null, rejestruj: false, Fx: 0, Fy: 0, M: 0, kolaNaZiemi: 0 };
// Jeden krok jednego koła (zawieszenie, opona, styk z terenem, tarcie, obrót koła) dla DOWOLNEGO ciała z kołami: auta (kk.cialo = auto) albo, w przyszłości, przyczepy.
// kk = kontekst kroku (jedna instancja, bez alokacji): stan ciała (cialo: x, y, kat, vx, vy, omega), jego parametry (masa, rozstawKol, srodekCM, wplywStoku),
// napęd i hamulec (sila, maxObwod, hamulec, silaHamowania), trig kąta (cos, sin, cosOgr), tabele osi (oponaNaw, lancuchNaw, lancuchDane, lancuchSprawnosc),
// opcjonalne obserwatory zużycia (obc) i rejestrator (rejestruj), oraz sumy sił i momentu na ciele (Fx, Fy, M) i liczba kół na ziemi (kolaNaZiemi), do których dopisuje.
// Arytmetyka dokładnie jak wcześniej w pętli krokFizyki (1.5b-1; test A/B bit w bit).
function krokKola(k, kk, dt) {
    const A = kk.cialo, cos = kk.cos, sin = kk.sin, cosOgr = kk.cosOgr;
    // numer osi (indeks w tabelach opon i łańcuchów, obserwatorach): koła auta = 0 tył / 1 przód (z k.strona), koło innego ciała podaje własne k.ixOsi
    const ixO = k.ixOsi !== undefined ? k.ixOsi : (k.strona < 0 ? 0 : 1);
    // poziome położenie mocowania zawieszenia względem środka ciężkości: auto = strona * rozstaw kół - przesunięcie środka ciężkości; inne ciało podaje k.offsetX (od środka geometrycznego)
    const ramieMoc = (k.offsetX !== undefined ? k.offsetX : k.strona * kk.rozstawKol) - kk.srodekCM;
        const p = k.p;                 // efektywne parametry TEGO koła (oś: domyślne + nadpisania)
	// DANE DIAGNOSTYCZNE – zerujemy na początku każdego kroku

		k.debugFx = 0;
		k.debugFy = 0;
		k.debugNacisk = 0;
		k.debugTarcie = 0;
		k.kontakty = [];              // lista styków opony z terenem (do 2): { dx, nachylenie, glebokosc, dlugosc, w, slizga, tarcie }; rysowanie koła używa jej do cięciw
		k.scianyStyk = [];            // styki ze ścianą (F12): { bok, e } = strona (+1 przed kołem, -1 za kołem) i wnikanie w poziomie [px]
		k.grubloscOpony = k.p.grubloscOpony;   // grubość opony tej osi: rysowanie nie zagina opony głębiej niż to
		k.dlStyku = 0;                // długość styku opony z terenem (do rysowania i panelu F3)
		k.nachRys = 0;                // kierunek styku użyty w fizyce (do rysowania spłaszczenia)
		k.nawierzchnia = null;        // materiał pod głównym stykiem (do panelu F3 i HUD)
        // punkt zamocowania zawieszenia na nadwoziu
        const ramie = ramieMoc;   // odległość mocowania od środka ciężkości
        const mx = A.x + ramie * cos;
        const my = A.y + ramie * sin;

        // ile miejsca jest między mocowaniem a gruntem
        const xGruntu = k.x;           // c.dx styków liczy się względem TEJ pozycji koła (k.x jest niżej nadpisywane)
        const grunt = gruntPodKolem(k.x, k.y, k.p.promienKola);
        grunt.surowe = grunt.nachylenie;
        if (wygladzanieKontaktu) {
            // k.naZiemi to jeszcze wartość z poprzedniego podkroku: bez kontaktu nie ma czego wygładzać
            if (k.nachWyg === undefined || !k.naZiemi) k.nachWyg = grunt.nachylenie;
            else k.nachWyg += Math.max(-MAX_ZMIANA_NACHYLENIA, Math.min(MAX_ZMIANA_NACHYLENIA, grunt.nachylenie - k.nachWyg));
            grunt.nachylenie = k.nachWyg;
        }
        k.nachRys = grunt.nachylenie;
        // Drgania łańcucha (1.4d): teren pod kołem z łańcuchem chwilowo wyżej/niżej o δ (zależnie od obrotu koła i prędkości); bez łańcucha dokładnie 0
        const ixDr = ixO;
        k.drganiaPx = (nawierzchnieWlaczone && kk.lancuchDane[ixDr]) ? drganiaLancucha(k.obrot, A.vx, kk.lancuchDane[ixDr].drgania[aktualnyRodzajPodloza(k.x)]) : 0;
        const wolne = (grunt.y - k.drganiaPx - my)/ cosOgr;

        // Długość sprężyny jest CIĄGŁA: grunt może ją skrócić od razu,
        // ale rozprężać się może tylko z ograniczoną prędkością (jak amortyzator).
        // Dzięki temu koło nigdy nie "przeskakuje" w jednej klatce.
        // dAkt = rzeczywista długość zawieszenia z poprzedniego kroku (k.d dla sztywnego koła + ugięcie opony).
        // Gdy oś jest niżej niż wynikałoby ze sztywnego koła (wolne < dAkt), opona jest odkształcona i dotyka terenu.
        const dAkt = k.d + k.delta;
        let wcisniete = false;
        if (wolne < dAkt) {
            k.d = wolne; wcisniete = true;                        // grunt wciska koło
        } else {
            k.d = Math.min(wolne, p.dlugoscSprezyny, dAkt + p.predkoscRozprezania * dt);
        }
        k.naZiemi = (k.d >= wolne - 1e-6);                        // koło dotyka terenu?
        if (k.naZiemi) kk.kolaNaZiemi++;

        // --- ŚCIANA (F12): styk poziomy z tarciem pionowym, patrz komentarz przy wspinanieSciany ---
        let momentSciany = 0;          // moment tarcia o ścianę na kole (dodatni = kręci koło do przodu)
        let napedSciany = 0;           // moment silnika, gdy koło nie dotyka gruntu, a dotyka ściany (grunt liczy go sam)
        let scianaN = 0, scianaT = 0;  // do rejestratora
        if (wspinanieSciany) {
            const rr = p.promienKola, osY = k.y;
            const vMocX = A.vx - A.omega * ramieMoc * sin;       // prędkość mocowania zawieszenia
            const vMocY = A.vy + A.omega * ramieMoc * cos;
            const momSilnika = (kk.sila * p.udzialNapedu) * p.promienOdniesienia * ogranicznikObwodu(k.omega * p.promienOdniesienia * Math.sign(kk.sila), kk.maxObwod);
            let wScianie = false;
            for (const w of grunt.sciany) {
                // ściana: górny koniec wyżej niż oś (o MARGINES), dolny niżej niż oś, więc koło dotyka jej bokiem na wysokości osi
                if (!(w.yGora < osY - MARGINES_SCIANY && w.yDol > osY)) continue;
                const e = rr - Math.abs(w.dx);                         // wnikanie w poziomie
                if (e <= 0) continue;
                const bok = w.dx > 0 ? 1 : -1;                         // +1: ściana przed kołem, -1: za kołem
                const N = Math.max(0, SZTYWNOSC_SCIANY * e + TLUMIENIE_SCIANY * bok * vMocX);
                if (N <= 0) continue;
                wScianie = true;
                k.scianyStyk.push({ bok, e });
                // poślizg wzdłuż ściany (pion): prędkość osi + prędkość powierzchni opony w punkcie styku (przód: ωr w dół, tył: ωr w górę)
                const poslizgS = vMocY + bok * k.omega * rr;
                const matS = nawierzchniaWX(xGruntu + w.dx);                // materiał ściany: ten sam rodzajPodloza(x) w miejscu krawędzi
                const zadana = -p.sztywnoscPoslizgu * matS.sztywnoscPoslizgu * poslizgS;
                const maxStat = p.przyczepnosc * N * matS.przyczepnoscStatyczna, maxSl = p.przyczepnoscSlizgowa * N * matS.przyczepnoscSlizgowa;
                if (Math.abs(zadana) > maxStat) k.slizgaSciana = true;
                else if (Math.abs(zadana) < maxSl) k.slizgaSciana = false;
                const maxT = k.slizgaSciana ? maxSl : maxStat;
                let T = Math.max(-maxT, Math.min(maxT, zadana));          // siła tarcia na koło wzdłuż pionu (dodatnia = w dół)
                if (ogranicznikTarcia) {
                    // jak na gruncie: tarcie nie może przekroczyć wartości, która w tym podkroku zeruje poślizg (z uwzględnieniem silnika)
                    const T0 = -(poslizgS * p.momentBezwladnosciKola / (rr * rr * dt)) - bok * momSilnika / rr;
                    T = Math.max(Math.min(0, T0), Math.min(Math.max(0, T0), T));
                }
                const fxS = -bok * N;                                  // ściana odpycha koło (i auto) od siebie
                kk.Fx += fxS; kk.Fy += T;
                kk.M += (k.x - A.x) * T - (k.y - A.y) * fxS;
                momentSciany += bok * rr * T;
                scianaN += N; scianaT += T;
            }
            if (!wScianie) k.slizgaSciana = false;
            if (wScianie && !k.naZiemi) napedSciany = momSilnika;
        }

        // koło kręci się (także w powietrzu); sama dynamika obrotowa jest niżej, bo potrzebuje nacisku F
        k.obrot += k.omega * dt;

        //k.x = mx;
        //k.y = my + k.d;        
		k.x = mx - k.d * sin
        k.y = my + k.d * cos;
        const X = p.dlugoscSprezyny - k.d;                        // > 0 = całkowite ściśnięcie (zawieszenie + opona), dla koła traktowanego jak sztywne

        if (X <= 0) {
            k.sciskanie = 0; k.X = 0; k.delta = 0; k.kPrev = [];
            if (napedSciany !== 0 || momentSciany !== 0) k.omega += ((napedSciany + momentSciany) / p.momentBezwladnosciKola) * dt;
            hamujKolo(k, dt, kk);        // koło w powietrzu też da się zahamować
            if (kk.obc) obserwujKoloPowietrze(kk.obc, ixO, dt);
            return;
        }

        // tempo zmiany całkowitego ściśnięcia X
        let Vx = (X - k.X) / dt;
        if (wcisniete && k.X > 0) {
            // teren przestawił koło skokiem (uskok), więc różnica pozycji / dt dałaby fikcyjnie ogromną prędkość.
            // Prędkość liczymy z kinematyki: ruch mocowania w pionie minus ruch obwiedni terenu pod kołem.
            const vMocowaniaY = A.vy + A.omega * ramieMoc * cos;
            const vMocowaniaX = A.vx - A.omega * ramieMoc * sin;
            Vx = (vMocowaniaY - grunt.nachylenie * vMocowaniaX) / cosOgr;
        }

        // OPONA: ściśnięcie X dzieli się na ugięcie zawieszenia (sc) i ugięcie opony (delta): X = sc + delta.
        // Koło nie ma masy, więc obie sprężyny dźwigają TĘ SAMĄ siłę. Szukamy delta, dla którego siły się równają.
        const kOpony = p.cisnienieOpony * p.szerokoscOpony * p.wspSztywnosciOpony;
        const silaOpony = (dl) => kOpony * dl + p.sztywnoscFelgi * Math.max(0, dl - p.grubloscOpony);
        // siła zawieszenia: sprężyna + odbojnik + tłumik (v = prędkość ściskania samego zawieszenia)
        const silaZawieszenia = (sc, vv) => {
            let Fz = p.sztywnoscSprezyny * sc;
            let c = p.tlumienieAmortyzatora;
            const nad = sc - p.skokSprezyny;
            if (nad > 0) { Fz += p.sztywnoscOdbojnika * nad; c += p.tlumienieOdbojnika * Math.min(1, nad / 3); }
            return Fz + c * vv;
        };
        // różnica sił zawieszenia i opony przy ugięciu opony dl; maleje z dl, więc ma jedno miejsce zerowe
        const roznica = (dl) => silaZawieszenia(X - dl, Vx - (dl - k.delta) / dt) - Math.max(0, silaOpony(dl) + p.tlumienieOpony * (dl - k.delta) / dt);
        let delta = 0;
        if (k.naZiemi && roznica(0) > 0) {        // opona odkształca się tylko gdy dotyka terenu
            if (roznica(X) > 0) {
                delta = X;
            } else {
                let lo = 0, hi = X;               // roznica(lo) > 0 >= roznica(hi): zawężamy połowieniem
                for (let it = 0; it < 24; it++) {
                    const mid = (lo + hi) / 2;
                    if (roznica(mid) > 0) lo = mid; else hi = mid;
                }
                delta = (lo + hi) / 2;
            }
        }
        // zawieszenie nie może się rozprężać szybciej niż predkoscRozprezania (liczone od długości z poprzedniego kroku);
        // dotyczy to też odprężania opony, bo to ono wypycha oś w dół
        delta = Math.min(delta, Math.max(0, dAkt + p.predkoscRozprezania * dt - k.d));
        const sciskanie = X - delta;                              // ugięcie samego zawieszenia
        const v = Vx - (delta - k.delta) / dt;                    // prędkość ściskania zawieszenia
        k.sciskanie = sciskanie; k.X = X; k.delta = delta;
        // oś jest bliżej terenu o delta: sprężyna jest o delta dłuższa niż dla sztywnego koła
        k.x = mx - (k.d + delta) * sin;
        k.y = my + (k.d + delta) * cos;

        let F = silaZawieszenia(sciskanie, v);
        if (F < 0) F = 0;            // sprężyna tylko pcha, nigdy nie ciągnie

        // PRZYCZEPNOŚĆ, krok 3: dynamika obrotowa koła z LIMITEM tarcia, liczona osobno dla każdego styku opony z terenem.
        // Silnik daje MOMENT na koło, a auto jest napędzane siłą tarcia wynikającą z POŚLIZGU
        // (różnicy między prędkością obwodu koła a prędkością terenu pod nim).
        // Tarcie nie może przekroczyć μ · nacisk - powyżej tego koło buksuje (lub się ślizga).
        // Każdy styk ma własne nachylenie, więc własny kierunek siły normalnej i stycznej, własny poślizg i własną
        // flagę poślizgu; dostaje część w nacisku F i część w sztywności tarcia (suma jak dla jednego styku).
        let momentNaKole = 0;     // moment silnika/hamulca (dodatni = koło kręci się do przodu)
        let silaTarcia = 0;       // suma tarcia ze wszystkich styków (dodatnia = popycha auto do przodu)
        let poslizgSr = 0;        // poślizg uśredniony wagami styków (do ogranicznika i rejestratora)
        let kont = [];            // styki w tym podkroku (pusta, gdy koło nie dotyka terenu)
        if (k.naZiemi) {
            kont = zbierzStyki(k, grunt);
            k.nachRys = kont[0].nach;
            // zablokowane koło (hamulec trzyma je w miejscu) trzyma teren sztywniej, dzięki temu auto nie pełza po stoku
            const zablokowane = kk.hamulec && k.omega === 0;
            // długość styku opony z terenem: odcinek, na którym spłaszczona opona leży na ziemi
            const dl = k.delta, r = p.promienKola;
            const dlStyku = 2 * Math.sqrt(Math.max(0, 2 * r * dl - dl * dl));
            k.dlStyku = dlStyku;
            const stosunekStyku = Math.min(3, Math.max(0.25, dlStyku / p.dlugoscStykuOdniesienia));
            const mnoznikPrzyczepnosci = Math.pow(stosunekStyku, p.wplywStykuNaPrzyczepnosc);
            const mnoznikSztywnosci = Math.pow(stosunekStyku, p.wplywStykuNaSztywnoscPoslizgu);
            const sztywnoscBazowa = zablokowane ? Math.min(p.sztywnoscPoslizguHamulca, 3 * kk.masa) : p.sztywnoscPoslizgu * mnoznikSztywnosci;
            for (const c of kont) {
                const mat = c.mat = nawierzchniaWX(xGruntu + c.dx);   // materiał pod TYM punktem styku
                // bieżnik opony na tej nawierzchni (0.48): czynniki osi nakładane na materiał; brak wpisu = dokładnie jak dotąd (mnożenie przez 1)
                let cS = 1, cG = 1, cK = 1, cO = 1;
                if (nawierzchnieWlaczone) {
                    const tabOp = kk.oponaNaw[ixO];
                    const cz = tabOp[mat.id || aktualnyRodzajPodloza(xGruntu + c.dx)];
                    if (cz) { cS = cz.przyczepnoscStatyczna; cG = cz.przyczepnoscSlizgowa; cK = cz.sztywnoscPoslizgu; cO = cz.oporToczenia; }
                    const tabLan = kk.lancuchNaw[ixO];   // łańcuch na tej osi (1.4b)
                    if (tabLan) {
                        const idL = mat.id || aktualnyRodzajPodloza(xGruntu + c.dx), ixL = ixO, daneL = kk.lancuchDane[ixL];
                        const mL = tabLan[idL]; if (mL !== undefined) { const mm = 1 + (mL - 1) * kk.lancuchSprawnosc[ixL]; cS *= mm; cG *= mm; }
                        { const oL2 = daneL.oporToczenia[idL]; if (oL2 !== undefined) cO *= oL2; }   // opór toczenia łańcucha na tej nawierzchni (1.4e); pełny dopóki łańcuch jest na kole
                        { const zL = daneL.zuzycie[idL], oL = daneL.obciazenie[idL]; if (kk.obc) obserwujLancuch(kk.obc, ixL, zL === undefined ? 1 : zL, oL === undefined ? 1 : oL, dt / kont.length); }   // tylko odczyt: zużycie i obciążenie łańcucha na tej nawierzchni (1.4c)
                    }
                }
                c.opor = mat.oporToczenia * cO;
                const sztywnosc = zablokowane ? sztywnoscBazowa * Math.min(1, mat.sztywnoscPoslizgu * cK) : sztywnoscBazowa * (mat.sztywnoscPoslizgu * cK);   // zablokowane: limit 3 * masa to granica stabilności, więc mnożnik tylko w dół
                c.dlStycznej = Math.hypot(1, c.nach);
                // rzut prędkości auta na styczną do terenu w tym styku (styczna = (1, nachylenie) / dlStycznej)
                const predkoscTerenu = (A.vx + A.vy * c.nach) / c.dlStycznej;
                c.poslizg = k.omega * p.promienKola - predkoscTerenu;   // > 0: koło kręci się szybciej niż jedzie
                const zadanaSila = sztywnosc * c.w * c.poslizg;
                // tarcie statyczne (przyczepność) i ślizgowe: po zerwaniu przyczepności koło trzyma słabiej,
                // a przyczepność wraca dopiero gdy żądana siła spadnie poniżej limitu ślizgowego (histereza, żeby nie drgało)
                const nacisk = F * c.w * c.dlStycznej;
                const maxStatyczne = p.przyczepnosc * mnoznikPrzyczepnosci * nacisk * (mat.przyczepnoscStatyczna * cS);
                const maxSlizgowe = p.przyczepnoscSlizgowa * mnoznikPrzyczepnosci * nacisk * (mat.przyczepnoscSlizgowa * cG);
                if (Math.abs(zadanaSila) > maxStatyczne) c.slizga = true;
                else if (Math.abs(zadanaSila) < maxSlizgowe) c.slizga = false;
                const maxTarcie = c.slizga ? maxSlizgowe : maxStatyczne;
                c.tarcie = Math.max(-maxTarcie, Math.min(maxTarcie, zadanaSila));
                silaTarcia += c.tarcie;
                poslizgSr += c.w * c.poslizg;
            }
            k.slizga = kont.some(c => c.slizga);
            // ogranicznik obrotów: im szybciej obwód koła kręci się W KIERUNKU napędu, tym mniejszy moment silnika
            const obwodWKierunkuNapedu = k.omega * p.promienOdniesienia * Math.sign(kk.sila);
            const ogranicznik = ogranicznikObwodu(obwodWKierunkuNapedu, kk.maxObwod);
            momentNaKole = (kk.sila * p.udzialNapedu) * p.promienOdniesienia * ogranicznik;   // moment = siła przy promieniu odniesienia * promień odniesienia; siła na gruncie = moment / rzeczywisty promień
            // opór toczenia: nacisk przesuwa się przed oś o (ugięcie * współczynnik), co daje moment hamujący obrót
            // nawierzchnia: nacisk F dzielą wagi styków, więc opór ważymy tak samo (dwa takie same materiały = wartość wprost, bez sumowania wag)
            let oporNaw = kont[0].opor;
            if (kont.length > 1 && kont[1].opor !== oporNaw) { oporNaw = 0; for (const c of kont) oporNaw += c.w * c.opor; }
            k.nawierzchnia = kont[0].mat;
            momentNaKole -= F * p.oporToczeniaOpony * oporNaw * k.delta * p.promienKola * Math.tanh(k.omega / 0.05);
            // OGRANICZNIK PRZEREGULOWANIA TARCIA (F11 = włącz/wyłącz, do porównań A/B).
            // Koło ma małą bezwładność: tarcie rzędu kilku jednostek zmienia jego obroty w JEDNYM podkroku o więcej,
            // niż wynosi cały poślizg. Poślizg zmienia wtedy znak, tarcie odwraca kierunek i tak co podkrok (chatter),
            // a moment tarcia (ramię rzędu 25-50 px) potrafi wystrzelić nadwozie. Suma tarcia nie może więc przekroczyć
            // wartości f0, która w tym podkroku doprowadza poślizg dokładnie do zera, biorąc pod uwagę moment silnika
            // i (przy hamowaniu) to, co potrafi zabrać hamulec. Gdy suma jest zmniejszana, wszystkie styki
            // zmniejszane są o ten sam ułamek (ich proporcje zostają).
            if (ogranicznikTarcia) {
                const rk = p.promienKola;
                const zapasHamulca = kk.hamulec ? (p.promienOdniesienia === rk ? (kk.silaHamowania * p.udzialHamowania) : (kk.silaHamowania * p.udzialHamowania) * p.promienOdniesienia / rk) : 0;       // = moment hamulca / r
                const f0 = (momentNaKole + poslizgSr * p.momentBezwladnosciKola / (rk * dt)) / rk;
                const przed = silaTarcia;
                if (poslizgSr > 0) silaTarcia = Math.min(silaTarcia, Math.max(f0, 0) + zapasHamulca);
                else if (poslizgSr < 0) silaTarcia = Math.max(silaTarcia, Math.min(f0, 0) - zapasHamulca);
                if (silaTarcia !== przed && Math.abs(przed) > 1e-9) { const q = silaTarcia / przed; for (const c of kont) c.tarcie *= q; }
            }
            k.kontakty = kont.map(c => ({ dx: c.dx, nachylenie: c.nach, glebokosc: c.p, dlugosc: dlStyku * c.w, w: c.w, slizga: c.slizga, tarcie: c.tarcie }));
            k.kPrev = kont.map(c => ({ dx: c.dx, nach: c.nach, slizga: c.slizga }));
        } else {
            k.slizga = false;
            k.kPrev = [];
        }
        // moment silnika minus reakcja tarcia (opona popycha auto, a auto "hamuje" koło)
        k.omega += ((momentNaKole + napedSciany + momentSciany - silaTarcia * p.promienKola) / p.momentBezwladnosciKola) * dt;
        hamujKolo(k, dt, kk);            // hamulec działa po tarciu, więc może zatrzymać koło

        // siła od gruntu w każdym styku jest prostopadła do terenu: pion = F * waga, poziom = F * waga * nachylenie
        // (poziomy składnik i napęd tylko wtedy, gdy opona naprawdę dotyka terenu)
        let fx = 0;
        for (const c of kont) fx += F * c.w * c.nach * kk.wplywStoku;
        let fy = -F;
		// Zapisujemy siły do późniejszej wizualizacji F3
			k.debugFx = fx;
			k.debugFy = fy;
			k.debugNacisk = F;
			k.debugTarcie = silaTarcia;
        // napęd/hamowanie wzdłuż powierzchni terenu (każdy styk wzdłuż własnej stycznej)
        for (const c of kont) {
            fx += c.tarcie * (1 / c.dlStycznej);
            fy += c.tarcie * (c.nach / c.dlStycznej);
        }

        // moment siły względem środka masy: M = rx * Fy - ry * Fx
        const rx = k.x - A.x;
        const ry = k.y - A.y;
        if (kk.obc) obserwujKolo(kk.obc, ixO, k, p, F, v, poslizgSr, silaTarcia, dt);   // tylko odczyt
        // --- REJESTRATOR (tylko odczyt) ---
        if (kk.rejestruj) {
            const fxN = k.debugFx, fyN = k.debugFy, fxT = fx - fxN, fyT = fy - fyN;
            const xk = k.x + grunt.dx, h = 0.5;
            const c0 = kont[0], c1 = kont[1];
            rejestruj({
                t: rejestrator.t, kolo: kk.kola.indexOf(k), x_kola: k.x, F_nacisk: F, tarcie: silaTarcia,
                fxN, fyN, fxT, fyT, Rx: fx, Ry: fy, R: Math.hypot(fx, fy),
                Mn: rx * fyN - ry * fxN, Mt: rx * fyT - ry * fxT,
                poslizg: poslizgSr,
                nachylenie_uzyte: c0 ? c0.nach : grunt.nachylenie, nachylenie_surowe: grunt.surowe,
                nachylenie_terenu: (wysokoscTerenu(xk + h) - wysokoscTerenu(xk - h)) / (2 * h),
                najlepszeDx: grunt.dx, delta: k.delta, sciskanie: k.sciskanie, slizga: k.slizga ? 1 : 0,
                omega_kola: k.omega, kat_auta: A.kat, omega_auta: A.omega, vx: A.vx, vy: A.vy,
                styki: kont.length, dx2: c1 ? c1.dx : 0, nachylenie2: c1 ? c1.nach : 0,
                w1: c0 ? c0.w : 0, w2: c1 ? c1.w : 0, tarcie2: c1 ? c1.tarcie : 0,
                sciana_N: scianaN, sciana_T: scianaT
            });
        }
        kk.Fx += fx;
        kk.Fy += fy;
        kk.M += rx * fy - ry * fx;
}
// Całkowanie ruchu bryły (semi-implicit Euler: najpierw prędkości, potem pozycje) dla dowolnego ciała { x, y, kat, vx, vy, omega } (auto, w przyszłości przyczepa).
function calkujCialo(c, Fx, Fy, M, masa, momentBezwladnosci, dt) {
    c.vx    += (Fx / masa) * dt;
    c.vy    += (Fy / masa) * dt;
    c.omega += (M / momentBezwladnosci) * dt;

    c.x   += c.vx * dt;
    c.y   += c.vy * dt;
    c.kat += c.omega * dt;
}
// ===== PRZYCZEPA (1.5c, prototyp za przełącznikiem Shift+F6; bez garażu i zapisu) =====
// Osobne ciało z jednym kołem liczonym przez krokKola (własny kontekst), połączone z autem sprężyną-tłumikiem w punktach zaczepu (przyczepy.js).
// Punkty zaczepu są liczone od środka GEOMETRYCZNEGO (stałego); środek masy pojazdu (srodekCiezkosciX) i przyczepy (srodekMasy) odejmujemy tutaj.
// Wyłączona (domyślnie) nie zmienia nic w fizyce auta.
// Część siły napędowej napędzanej osi ciągnika, którą przejmuje napędzana przyczepa (reszta zostaje na kołach ciągnika). Stała na razie wspólna; później może trafić do danych holowania.
const UDZIAL_NAPEDU_PRZYCZEPY = 0.4;
const PRZYCZEPA_ID = ['przyczepa_lekka_400', 'przyczepa_lekka_750', 'przyczepa_transportowa_1500', 'przyczepa_rolnicza_napedzana_3500'];
const przyczepa = {
    napedMozliwy: false, napedWlaczony: true, silaNapedu: 0, maxObwod: 0,   // napęd z ciągnika (1.5j): możliwy = dane przyczepy, włączony = klawisz N
    aktywna: false, reczna: false, instancja: null, wyglad: null, indeks: -1, dane: null, img: new Image(), komunikat: '',   // reczna = tryb testowy Shift+F6 (ignoruje garaż); instancja = klucz przyczepy w stanie gracza
    cialo: { x: 0, y: 0, kat: 0, vx: 0, vy: 0, omega: 0 }, masa: 1, I: 1, smx: 0, smy: 0, hx: 0, hy: 0,
    kola: [], kk: null, sila: { fx: 0, fy: 0 }, buforDane: {}
};
async function wczytajDanePrzyczepy(id) {
    if (daneModeli.przyczepy[id]) return daneModeli.przyczepy[id];   // bufor wspólny z taborem (wczytajDaneTaboru działa przed inicjalizacją obiektu `przyczepa`)
    const odp = await fetch(`przyczepy/${id}/przyczepa.json`);
    if (!odp.ok) throw new Error('brak pliku przyczepy ' + id);
    const w = sprawdzPrzyczepe(await odp.json());
    if (!w.dane) throw new Error(w.bledy.join('; '));
    return (daneModeli.przyczepy[id] = w.dane);
}
// Ustawia przyczepę za autem (punkty zaczepu się pokrywają), koło na pozycji spoczynkowej. Wołane przy włączeniu i w restartGry.
function ustawPrzyczepeZaAutem() {
    const T = przyczepa, d = T.dane; if (!d) return;
    const s = statystykiAuta, ho = opisPojazduAkt.holowanie, os = d.osie[0];
    T.masa = d.masaWlasnaKg / KG_NA_JEDNOSTKE_MASY;
    T.smx = d.srodekMasy.x; T.smy = d.srodekMasy.y; T.hx = d.zaczep.punkt.x; T.hy = d.zaczep.punkt.y;
    const xs = d.obrys.map((q) => q.x), ys = d.obrys.map((q) => q.y), dl = Math.max(...xs) - Math.min(...xs), wy = Math.max(...ys) - Math.min(...ys);
    T.I = T.masa * (dl * dl + wy * wy) / 12;
    const spadek = os.y - T.smy;   // pionowa odległość mocowania zawieszenia (środek masy) -> oś
    const masaOsi = T.masa * (1 - d.zaczep.obciazeniePionoweProc / 100);
    // koło z ZAMONTOWANYCH CZĘŚCI przyczepy (1.5e): opona z rozmiarem nadaje geometrię i parametry bezwzględne, części dają mnożniki (jak na osi pojazdu);
    // seryjna opona (bez parametrów w części) = geometria z rozmiaru w pliku przyczepy. Podstawa przyczepności/oporu = fabryczna tylna oś pojazdu (bez jego zamontowanych opon).
    const ef = T.instancja ? SG.efekty(stan, katalogCzesci, T.instancja) : null;
    const prc = (slot, nazwa) => { const v = ef && ef.parametry[slot] && ef.parametry[slot][nazwa]; return Number.isFinite(v) && v > 0 ? v : 1; };
    const abs = ef && ef.opony.oponaTyl;
    let pB = { ...zbudujParametryOsi('tyl', true) };
    pB.przyczepnosc *= prc('oponaTyl', 'przyczepnosc'); pB.przyczepnoscSlizgowa *= prc('oponaTyl', 'przyczepnoscSlizgowa'); pB.cisnienieOpony *= prc('oponaTyl', 'cisnienieOpony'); pB.oporToczeniaOpony *= prc('oponaTyl', 'oporToczeniaOpony');
    if (abs) for (const k of PARAMETRY_OPONY) if (abs[k] !== undefined) pB[k] = abs[k];
    const geom = abs ? { promienKola: abs.promienKola, szerokoscOpony: abs.szerokoscOpony, grubloscOpony: abs.grubloscOpony } : geometria(os.rozmiarOpony);
    let p = parametryKolaPrzyczepy(Object.freeze(pB), geom, d.zawieszenie, masaOsi, s.grawitacja, spadek, s.masa / 2, { sprezyna: prc('sprezynaTyl', 'sztywnoscSprezyny'), tlumik: prc('amortyzatorTyl', 'tlumienieAmortyzatora') });
    if (abs && abs.momentBezwladnosciKola !== undefined) p = Object.freeze({ ...p, momentBezwladnosciKola: abs.momentBezwladnosciKola });
    // hamulce przyczepy (1.5j): dane hamulce {obecne, skutecznosc}; skutecznosc = maksymalne opóźnienie w g przy pełnym hamowaniu (ograniczone przyczepnością); brak hamulców = koło toczy się swobodnie
    const hamPrz = !!(d.hamulce && d.hamulce.obecne && d.hamulce.skutecznosc > 0);
    if (hamPrz) p = Object.freeze({ ...p, udzialHamowania: 1 });
    T.napedMozliwy = !!(d.naped && d.naped.typ === 'przekazywany_z_ciagnika');   // napęd przekazywany z ciągnika (1.5j): jedno koło-oś modelu przyczepy, napędzane osie [0]
    if (T.napedMozliwy) p = Object.freeze({ ...p, udzialNapedu: 1 });
    // wygląd koła: felga z pliku przyczepy (albo z zamontowanej części), opona z bieżnikiem zamontowanej opony
    const wk = ef && ef.kola.tyl, felgaPlik = (wk && wk.felgaGrafika) || daneModeli.felgi[d.id] || FELGA_DOMYSLNA;
    T.wyglad = { bieznik: (wk && wk.bieznik) || { styl: 'seria', grafika: null }, felga: { grafika: felgaPlik }, felgaCale: (wk && wk.felgaCale) || os.rozmiarOpony.felgaCale };
    // położenie: punkt zaczepu przyczepy w punkcie zaczepu auta (kąt 0)
    const hcx = auto.x + (ho.zaczep.punkt.x - s.srodekCiezkosciX), hcy = auto.y + ho.zaczep.punkt.y;
    const c = T.cialo; c.x = hcx - (T.hx - T.smx); c.y = hcy - (T.hy - T.smy); c.kat = 0; c.vx = auto.vx; c.vy = auto.vy; c.omega = 0;
    T.kola = [{ strona: -1, ixOsi: 0, offsetX: os.x, x: c.x + os.x - T.smx, y: c.y + p.dlugoscSprezyny, d: p.dlugoscSprezyny, sciskanie: 0, naZiemi: false, omega: 0, obrot: 0, slizga: false, X: 0, delta: 0, p, pBaza: p, kPrev: [] }];
    T.kk = { cialo: c, kola: T.kola, masa: T.masa, rozstawKol: 0, srodekCM: T.smx, wplywStoku: s.wplywStoku, sila: 0, maxObwod: s.maxPredkoscObwoduKola, hamulec: false, silaHamowania: hamPrz ? d.hamulce.skutecznosc * T.masa * s.grawitacja : 0, cos: 1, sin: 0, cosOgr: 1,
        oponaNaw: [{}], lancuchNaw: [null], lancuchDane: [null], lancuchSprawnosc: [1], obc: null, rejestruj: false, Fx: 0, Fy: 0, M: 0, kolaNaZiemi: 0 };
    T.img.src = `przyczepy/${d.id}/${d.grafika.nadwozie}`;
}
async function przelaczPrzyczepe() {
    const T = przyczepa;
    T.indeks++;
    while (T.indeks < PRZYCZEPA_ID.length) {
        try {
            const d = await wczytajDanePrzyczepy(PRZYCZEPA_ID[T.indeks]);
            const z = czyMoznaHolowac(opisPojazduAkt.holowanie, d);
            if (z.ok) { T.dane = d; T.aktywna = true; T.reczna = true; T.instancja = null; T.komunikat = d.nazwa; ustawPrzyczepeZaAutem(); return; }
            console.warn('Przyczepa ' + d.id + ' nie pasuje: ' + z.powody.join('; '));
        } catch (e) { console.warn('Przyczepa: ' + e.message); }
        T.indeks++;
    }
    T.aktywna = false; T.indeks = -1; T.dane = null; T.komunikat = ''; T.reczna = false; T.instancja = null;
    synchronizujPrzyczepe(); if (T.aktywna) T.komunikat += ' (z garażu)';   // koniec cyklu testowego: wraca przyczepa podpięta w garażu (jeśli jest)
}
// Przyczepa z GARAŻU (1.5e): jeśli do aktywnego pojazdu jest podpięta przyczepa (stan gracza), gra ją holuje. Tryb ręczny (Shift+F6) ma pierwszeństwo.
// Dane przyczep i zaczepów są wczytane przy starcie (wczytajDaneTaboru), więc to wywołanie jest synchroniczne; brak danych/zgodności = jazda bez przyczepy.
function synchronizujPrzyczepe() {
    const T = przyczepa;
    if (T.reczna) { if (T.aktywna) ustawPrzyczepeZaAutem(); return; }
    const id = SG.przyczepaPojazdu(stan, aktualnyPojazd.instancja), wp = id && stan.pojazdy[id], d = wp && daneModeli.przyczepy[wp.modelId];
    const zgodna = d && opisPojazduAkt.holowanie && czyMoznaHolowac(opisPojazduAkt.holowanie, d).ok;
    if (!zgodna) { T.aktywna = false; T.dane = null; T.instancja = null; T.komunikat = ''; return; }
    T.dane = d; T.instancja = id; T.aktywna = true; T.komunikat = d.nazwa; ustawPrzyczepeZaAutem();
}
// Krok przyczepy w podkroku dt: siły na przyczepę (koło, ciężar, opór, zaczep), całkowanie, reakcja zaczepu dopisana do sił auta (Fx, Fy, M).
const przyczepaReakcja = { Fx: 0, Fy: 0, M: 0 };
function krokPrzyczepy(dt) {
    const T = przyczepa, c = T.cialo, kk = T.kk, s = statystykiAuta, ho = opisPojazduAkt.holowanie;
    const cos = Math.cos(c.kat), sin = Math.sin(c.kat);
    kk.cos = cos; kk.sin = sin; kk.cosOgr = Math.max(cos, 0.7); kk.wplywStoku = s.wplywStoku;
    kk.sila = T.silaNapedu; kk.maxObwod = T.maxObwod;   // napęd z ciągnika (1.5j): 0 gdy wyłączony / brak napędu
    kk.hamulec = hamulecWcisniety && kk.silaHamowania > 0;   // hamulec przyczepy działa razem z hamulcem pojazdu (1.5j)
    kk.Fx = -s.opory * c.vx * T.masa; kk.Fy = T.masa * s.grawitacja; kk.M = 0; kk.kolaNaZiemi = 0;
    for (const k of T.kola) krokKola(k, kk, dt);
    // zaczep: punkty w świecie (ramię od środka masy obrócone o kąt ciała), prędkości punktów = v + ω × r
    const ca = Math.cos(auto.kat), sa = Math.sin(auto.kat);
    const rcx0 = ho.zaczep.punkt.x - s.srodekCiezkosciX, rcy0 = ho.zaczep.punkt.y;
    const rcx = rcx0 * ca - rcy0 * sa, rcy = rcx0 * sa + rcy0 * ca;
    const rtx0 = T.hx - T.smx, rty0 = T.hy - T.smy;
    const rtx = rtx0 * cos - rty0 * sin, rty = rtx0 * sin + rty0 * cos;
    const pc = { x: auto.x + rcx, y: auto.y + rcy, vx: auto.vx - auto.omega * rcy, vy: auto.vy + auto.omega * rcx };
    const pt = { x: c.x + rtx, y: c.y + rty, vx: c.vx - c.omega * rty, vy: c.vy + c.omega * rtx };
    const f = silaZaczepu(pc, pt, wzmocnieniaZaczepu({ m: s.masa, I: s.momentBezwladnosci, rx: rcx, ry: rcy }, { m: T.masa, I: T.I, rx: rtx, ry: rty }), T.sila);
    kk.Fx += f.fx; kk.Fy += f.fy; kk.M += rtx * f.fy - rty * f.fx;
    przyczepaReakcja.Fx = -f.fx; przyczepaReakcja.Fy = -f.fy; przyczepaReakcja.M = -(rcx * f.fy - rcy * f.fx);
    // ogranicznik kąta zaczepu: dyszel opiera się o pojazd (poza limitem moment sprężysto-tłumiący na kącie względnym)
    const mLim = momentOgranicznikaZaczepu(c.kat - auto.kat, c.omega - auto.omega, T.I * statystykiAuta.momentBezwladnosci / (T.I + statystykiAuta.momentBezwladnosci));
    kk.M += mLim; przyczepaReakcja.M -= mLim;
    calkujCialo(c, kk.Fx, kk.Fy, kk.M, T.masa, T.I, dt);
}
function rysujPrzyczepe() {
    const T = przyczepa, d = T.dane, c = T.cialo; if (!T.aktywna || !d) return;
    const sx = AUTO_EKRAN_X + (c.x - auto.x), g = d.grafika;
    ctx.save(); ctx.translate(sx, c.y); ctx.rotate(c.kat);
    // grafika ma początek w środku geometrycznym: od środka masy to (-smx, -smy)
    if (T.img.complete && T.img.naturalWidth) ctx.drawImage(T.img, -T.smx - g.szerokosc / 2 + g.przesuniecieX, -T.smy - g.wysokosc + g.przesuniecieY, g.szerokosc, g.wysokosc);
    else { ctx.fillStyle = '#8395a7'; ctx.fillRect(-T.smx - g.szerokosc / 2, -T.smy - g.wysokosc, g.szerokosc, g.wysokosc); }
    ctx.restore();
    for (const k of T.kola) rysujKolo(ctx, AUTO_EKRAN_X + (k.x - auto.x), k.y, k.obrot, k, k.p.promienKola, POWIEKSZENIE_UGIECIA_OPONY, pokazStyk, imgKolo, T.wyglad);
}
function rysujEtykietePrzyczepy() {
    if (!przyczepa.aktywna || !przyczepa.reczna) return;   // etykieta tylko w trybie testowym
    ctx.save(); ctx.font = '12px sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText('PRZYCZEPA (test, Shift+F6, bez garażu): ' + przyczepa.komunikat, 10, canvas.height - 10); ctx.restore();
}

function krokFizyki(dt) {
    obc.hamulec = hamulecWcisniety ? 1 : 0;
    rejestrator.t++;
    if (dt <= 0) return;             // pierwsza klatka: dzielenie przez zero by zepsuło tłumik
	aktualizujGaz(dt);
	aktualizujWsteczny(dt);
    // PRZEKŁADNIA: obroty, przerwa przy zmianie biegu, automat. Wejście: prędkość obwodowa kół napędzanych (średnia ważona udziałem napędu).
    let obwNaped = 0, obwNapedZnak = 0;
    for (const k of kola) { obwNaped += k.p.udzialNapedu * Math.abs(k.omega) * k.p.promienOdniesienia; obwNapedZnak += k.p.udzialNapedu * k.omega * k.p.promienOdniesienia; }   // obroty silnika wynikają z obrotów kół i promienia odniesienia (większe koło = niższe obroty przy tej samej prędkości jazdy)
    aktualizujPrzekladnie(przekladnia, skrzynia, dt, { gaz: auto.gaz, wsteczny: auto.wsteczny, predkoscObwodowa: obwNaped, predkoscAuta: Math.abs(auto.vx), maxObwod: statystykiAuta.maxPredkoscObwoduKola, limitObrotow });
    // przydusznie gazu przy limicie obrotów (1 = bez ograniczenia); pedał, HUD i logika skrzyni dalej widzą pełny gaz gracza
    const limFaktor = limitObrotow > 0 ? Math.max(0, Math.min(1, (limitObrotow - Math.max(przekladnia.obroty, przekladnia.obrotyKol)) / SZEROKOSC_LIMITU_OBROTOW)) : 1;
    const gazEf = auto.gaz * limFaktor, wstEf = auto.wsteczny * limFaktor;
    // efektywne przełożenie dla kierunku jazdy, którym teraz steruje gracz (ta sama kolejność co w wyborze siły poniżej)
    const gAkt = (!(auto.gaz > 0) && auto.wsteczny > 0) ? przekladnia.gWsteczny : przekladnia.gPrzod;
    const s = statystykiAuta;
    const maxObwod = s.maxPredkoscObwoduKola / gAkt;      // limit prędkości obwodowej kół na tym przełożeniu
    const cos = Math.cos(auto.kat);
    const sin = Math.sin(auto.kat);
	const cosOgr = Math.max(cos, 0.7);

    // siła napędowa silnika (dodatnia = do przodu), rozdzielona na oba koła.
    // Hamulec nie jest już częścią silnika: działa osobno, bezpośrednio na koła (funkcja hamujKolo),
    // i ma pierwszeństwo przed gazem (przy wciśniętym hamulcu silnik nie napędza kół).
    let sila = 0;
    // Przełożenie gAkt: więcej siły (mnożenie) i niższy limit prędkości (dzielenie). Luz i przerwa przy zmianie biegu odcinają napęd.
    przekladnia.moment = 0;
    if (hamulecWcisniety || !napedAktywny(przekladnia)) {
        sila = 0;
    } else if (momentSilnika) {
        // krzywa momentu: siła zależy od obrotów silnika (nie od prędkości auta); przy obrotyMaxRpm krzywa spada do zera (ogranicznik)
        const mom = momentWzgledny(momentSilnika, przekladnia.obroty);
        if (auto.gaz > 0) { sila = gazEf * s.mocSilnika * gAkt * mom; przekladnia.moment = mom * gazEf; }
        else if (auto.wsteczny > 0) { sila = -wstEf * s.mocSilnika * gAkt * mom; przekladnia.moment = mom * wstEf; }
    } else if (auto.gaz > 0) {
        sila = gazEf * s.mocSilnika * gAkt * Math.max(0, 1 - auto.vx / (s.maxPredkoscWPrzod / gAkt));
    } else if (auto.wsteczny > 0) {
        sila = wstEf * (-s.mocSilnika * gAkt * Math.min(1, Math.max(0, 1 - auto.vx / (s.maxPredkoscWTyl / gAkt))));
    }

    // PALIWO: moc mechaniczna silnika [kW] = moment [Nm] · ω [rad/s]; po wyczerpaniu paliwa mocFaktor spada do zera (paliwo.js)
    if (paliwoStan.konf) {
        paliwoStan.skutki = uszkodzeniaSkutki;
        const mocKW = momentSilnika ? przekladnia.moment * momentSilnika.szczytNm * montazMoc * (przekladnia.obroty * momentSilnika.obrotyMaxRpm * 2 * Math.PI / 60) / 1000
            : Math.max(gazEf, wstEf) * paliwoStan.konf.mocBezKrzywejKW * montazMoc;
        przetworzPaliwo(paliwoStan, dt, mocKW);
    }
    obserwujNaped(obc, sila, obwNaped, przekladnia.obroty, przekladnia.obrotyKol, przekladnia.moment, dt, s.mocSilnika > 0 ? Math.abs(sila) / s.mocSilnika : 0);   // tylko odczyt
    sila *= wspNapedu * montazMoc * paliwoStan.mocFaktor;       // zużyte sprzęgło i skrzynia (uszkodzenia.js); przy braku zużycia = 1
    // HAMOWANIE SILNIKIEM (silnik.hamowanieSilnikiem, 0 = wyłączone): przy puszczonym gazie obracany przez koła silnik hamuje auto.
    // Moment hamujący = ułamek momentu szczytowego * (0,4 + 0,6 * obroty z kół), więc rośnie z obrotami; przez przełożenie (gAkt) działa jak siła napędowa:
    // na niskim biegu (z reduktorem) silnik trzyma mocno, na wysokim słabo. Znika przy obrotach jałowych (żeby auto nie hamowało do zera ani nie szarpało),
    // przy luzie, zmianie biegu, naciśniętym hamulcu i gdy gaz jest wciśnięty (maleje liniowo z pedałem). Nie wlicza się do obciążenia i zużycia silnika.
    if (s.hamowanieSilnikiem > 0 && !hamulecWcisniety && napedAktywny(przekladnia) && obwNapedZnak !== 0) {
        const pedal = Math.max(auto.gaz, auto.wsteczny);
        const rampa = Math.min(1, Math.max(0, (przekladnia.obrotyKol - skrzynia.obrotyJalowe) / 0.1));
        const ham = s.hamowanieSilnikiem * s.mocSilnika * gAkt * (0.4 + 0.6 * Math.min(1.5, przekladnia.obrotyKol)) * rampa * (1 - pedal);
        sila -= Math.sign(obwNapedZnak) * ham * wspNapedu;
    }

    // Podział siły napędowej między osie: każde koło dostaje sila * p.udzialNapedu (rozdzialNapedu w pliku pojazdu,
    // procenty tył/przód; 50/50 = po połowie, 100/0 = tylko tył). Dwa miejsca użycia: moment silnika w bloku ściany
    // i momentNaKole w bloku gruntu.
    // Przełożenie (skrzynia + reduktor) działa przez gAkt: mnoży siłę napędową `sila` i dzieli limity prędkości (maxObwod, maxPredkoscWPrzod/Tyl).

    // siły działające na nadwozie
    let Fx = -s.opory * auto.vx * s.masa;
    let Fy = s.masa * s.grawitacja;
    let M = 0;                       // moment obrotowy (dodatni = przód w dół)
    let kolaNaZiemi = 0;

    const kk = ctxKolFizyki;
    kk.masa = s.masa; kk.rozstawKol = s.rozstawKol; kk.srodekCM = s.srodekCiezkosciX; kk.wplywStoku = s.wplywStoku;
    // napęd przyczepy (1.5j): przyczepa przejmuje część siły napędowej ciągnika (bez przyczepy lub przy wyłączonym napędzie udział = 0, fizyka bez zmian)
    const udzialPrz = przyczepa.aktywna && przyczepa.napedMozliwy && przyczepa.napedWlaczony ? UDZIAL_NAPEDU_PRZYCZEPY : 0;
    przyczepa.silaNapedu = sila * udzialPrz; przyczepa.maxObwod = maxObwod;
    kk.sila = sila * (1 - udzialPrz); kk.maxObwod = maxObwod; kk.hamulec = hamulecWcisniety; kk.silaHamowania = s.silaHamowania;
    kk.cos = cos; kk.sin = sin; kk.cosOgr = cosOgr;
    kk.oponaNaw = oponaNaw; kk.lancuchNaw = lancuchNaw; kk.lancuchDane = lancuchDane; kk.lancuchSprawnosc = lancuchSprawnosc; kk.obc = obc; kk.rejestruj = true;
    kk.Fx = Fx; kk.Fy = Fy; kk.M = M; kk.kolaNaZiemi = 0;
    for (const k of kola) krokKola(k, kk, dt);
    Fx = kk.Fx; Fy = kk.Fy; M = kk.M; kolaNaZiemi = kk.kolaNaZiemi;

    // BRYŁA NADWOZIA (krok C): spód i boki obrysu mogą oprzeć się o teren; za przełącznikiem, domyślnie wyłączone
    if (nadwozieKolizje && obrysNadwozia) {
        silyNadwozia();
        Fx += nadwozieWynik.Fx; Fy += nadwozieWynik.Fy; M += nadwozieWynik.M;
    } else if (nadwozieWynik.kontakty !== 0) { nadwozieWynik.kontakty = 0; nadwozieWynik.nacisk = 0; nadwozieWynik.maxWnikanie = 0; nadwozieStyki.length = 0; }

    // w powietrzu gaz/hamulec obracają auto, a obrót powoli wygasa
    if (kolaNaZiemi === 0) {
        if (gazWcisniety)      M -= s.momentWPowietrzu;  // → przód w górę
        if (wstecznyWcisniety) M += s.momentWPowietrzu;  // ← przód w dół
        auto.omega *= 1 - 0.01 * dt;
    }

    // całkowanie (semi-implicit Euler: najpierw prędkości, potem pozycje)
    if (przyczepa.aktywna) { krokPrzyczepy(dt); Fx += przyczepaReakcja.Fx; Fy += przyczepaReakcja.Fy; M += przyczepaReakcja.M; }   // 1.5c: reakcja zaczepu
    const vx0 = auto.vx, vy0 = auto.vy, om0 = auto.omega;
    calkujCialo(auto, Fx, Fy, M, s.masa, s.momentBezwladnosci, dt);
    obserwujNadwozie(obc, auto.vx - vx0, auto.vy - vy0, auto.omega - om0, dt, s.grawitacja);   // tylko odczyt
    obserwujOmegeNadwozia(obc, auto.omega);
}

// =====================================================
//   KOLIZJA NADWOZIA Z TERENEM (wywrotka na dach = koniec gry)
// =====================================================
// Na dachu mamy trzy punkty kolizji (tył, środek i przód dachu). Są zapisane w układzie auta
// (lx do przodu, ly w dół od środka masy), więc po obrocie o auto.kat przeliczamy je na świat:
//     świat_x = auto.x + lx * cos - ly * sin
//     świat_y = auto.y + lx * sin + ly * cos
// Jeśli punkt leży poniżej powierzchni terenu (większe y = niżej), dach dotyka ziemi.
// =====================================================
//   BRYŁA NADWOZIA: kontakt obrysu z terenem
// =====================================================
// Każdy punkt kontaktu (wierzchołki obrysu i punkty co ~8 px na krawędziach) leżący poniżej terenu daje:
//   siłę normalną  Fn = k · wnikanie + c · (prędkość wnikania), nigdy ciągnącą (odbicie nie jest tłumione),
//   tarcie         Ft = −clamp(kl · prędkość_styczna, ±μ · Fn), μ = NADWOZIE_TARCIE × przyczepnoscSlizgowa nawierzchni.
// Normalna wynika z nachylenia terenu w tym punkcie. Siły dodają się do Fx, Fy, M tak samo jak siły kół: M += rx·Fy − ry·Fx.
// Wynik trafia do nadwozieWynik (bez alokacji w pętli fizyki).
function silyNadwozia() {
    const s = statystykiAuta, w = nadwozieWynik;
    w.Fx = 0; w.Fy = 0; w.M = 0; w.kontakty = 0; w.nacisk = 0; w.maxWnikanie = 0;
    nadwozieStyki.length = 0;
    const cos = Math.cos(auto.kat), sin = Math.sin(auto.kat);
    const probki = obrysNadwozia.probki;
    const odwM = 1 / s.masa, odwI = 1 / s.momentBezwladnosci, w0 = NADWOZIE_CZESTOSC, w02 = w0 * w0, zw = 2 * NADWOZIE_TLUM_WZGL * w0;
    for (let i = 0; i < probki.length; i++) {
        const lx = probki[i][0], ly = probki[i][1];
        const rx = lx * cos - ly * sin, ry = lx * sin + ly * cos;          // wektor od środka masy do punktu (świat)
        const wx = auto.x + rx, wy = auto.y + ry;
        const h = wysokoscTerenu(wx);
        if (wy <= h) continue;
        const nach = nachylenieTerenu(wx);                                  // piksele w dół na piksel w prawo
        const dl = Math.sqrt(1 + nach * nach);
        const nx = nach / dl, ny = -1 / dl;                                 // normalna terenu, w górę (poza grunt)
        const tx = 1 / dl, ty = nach / dl;                                  // styczna terenu (w prawo)
        const wnik = (wy - h) / dl;                                         // głębokość wnikania wzdłuż normalnej
        const px = auto.vx - auto.omega * ry, py = auto.vy + auto.omega * rx;   // prędkość punktu
        const vn = px * nx + py * ny, vt = px * tx + py * ty;
        const rn = rx * ny - ry * nx, rt = rx * ty - ry * tx;               // ramiona siły normalnej i stycznej względem środka masy
        const mN = 1 / (odwM + rn * rn * odwI), mT = 1 / (odwM + rt * rt * odwI);   // masy efektywne w kierunku normalnej i stycznej
        let Fn = w02 * mN * wnik + (vn < 0 ? -zw * mN * vn : 0);
        if (Fn <= 0) continue;
        const mi = NADWOZIE_TARCIE * nawierzchniaWX(wx).przyczepnoscSlizgowa * Fn;
        let Ft = -NADWOZIE_TARCIE_LEPKIE * mT * vt; if (Ft > mi) Ft = mi; else if (Ft < -mi) Ft = -mi;
        const fx = Fn * nx + Ft * tx, fy = Fn * ny + Ft * ty;
        w.Fx += fx; w.Fy += fy; w.M += rx * fy - ry * fx;
        w.kontakty++; w.nacisk += Fn; if (wnik > w.maxWnikanie) w.maxWnikanie = wnik;
        nadwozieStyki.push(i);
    }
}

// Rysunek obrysu nadwozia (Shift+F10): zielony wielokąt, żółta linia = płaska ziemia w spoczynku (tam stoją koła), czerwone kropki = punkty obrysu.
// Tylko rysunek, fizyki nie zmienia. Ten sam układ co rysujAuto: środek masy w (400, auto.y), obrót o auto.kat.
function rysujObrysNadwozia() {
    if (!pokazObrys || !obrysNadwozia) return;
    ctx.save();
    ctx.translate(AUTO_EKRAN_X, auto.y);
    ctx.rotate(auto.kat);
    const L = statystykiAuta.rozstawKol + 40;
    ctx.strokeStyle = 'rgba(255, 220, 0, 0.9)'; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(-L, obrysNadwozia.ziemiaLy); ctx.lineTo(L, obrysNadwozia.ziemiaLy); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = nadwozieKolizje ? 'rgba(0, 255, 120, 0.95)' : 'rgba(0, 200, 255, 0.95)'; ctx.lineWidth = 2;
    ctx.beginPath();
    obrysNadwozia.punkty.forEach(([lx, ly], i) => { if (i === 0) ctx.moveTo(lx, ly); else ctx.lineTo(lx, ly); });
    ctx.closePath(); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 60, 60, 0.95)';
    for (const [lx, ly] of obrysNadwozia.punkty) { ctx.beginPath(); ctx.arc(lx, ly, 2.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = 'rgba(255, 160, 0, 1)';
    for (const i of nadwozieStyki) { const [lx, ly] = obrysNadwozia.probki[i]; ctx.beginPath(); ctx.arc(lx, ly, 4, 0, Math.PI * 2); ctx.fill(); }   // punkty w kontakcie z terenem (ostatni podkrok)
    ctx.restore();
}

// Zmierzony prześwit: najmniejsza PIONOWA odległość punktu obrysu od terenu (px). Tylko odczyt do panelu F3.
function przeswitZmierzony() {
    if (!obrysNadwozia) return NaN;
    const cos = Math.cos(auto.kat), sin = Math.sin(auto.kat);
    let min = Infinity;
    for (const [lx, ly] of obrysNadwozia.punkty) {
        const wx = auto.x + lx * cos - ly * sin, wy = auto.y + lx * sin + ly * cos;
        min = Math.min(min, wysokoscTerenu(wx) - wy);
    }
    return min;
}

function dachDotykaZiemi() {
    const s = statystykiAuta;
    const cos = Math.cos(auto.kat);
    const sin = Math.sin(auto.kat);
    const ly = -s.dachWysokosc - liftPx;        // (zestaw podnoszący unosi dach) dach jest NAD środkiem masy, więc y ujemne
    for (const lx of [-s.dachPolDlugosc, 0, s.dachPolDlugosc]) {
        const lxCM = lx - s.srodekCiezkosciX;       // dach zdefiniowany względem środka geometrycznego
        const wx = auto.x + lxCM * cos - ly * sin;
        const wy = auto.y + lxCM * sin + ly * cos;
        if (wy >= wysokoscTerenu(wx)) return true;
    }
    return false;
}

function zakonczGre(powod, meta = false) {
    if (stanGry === 'koniec') return;
    stanGry = 'koniec';
    powodKonca = powod;
    metaOsiagnieta = !!meta;   // true = dojechano do mety (rozliczPrzejazd zapisze ukończenie trasy i bonus)
    rozliczPrzejazd(powod);   // premie, zapis (zużycie części i monety z tej próby) i zdarzenie 'gra:koniec-proby'
    zatrzymajDzwiekBezpiecznie();
}
// Aktualizuje postęp próby (raz na klatkę i przy rozliczeniu): najlepszy dystans do przodu i najwyższy punkt względem startu.
function sledzPostepPrzejazdu() {
    if (!isFinite(auto.x)) return;
    let d = (auto.x - START.x) / 50;
    if (terenDlugoscM > 0 && d > terenDlugoscM) d = terenDlugoscM;   // za metą nic się nie liczy
    if (d > przejazdMaxDystansM) przejazdMaxDystansM = d;
    const h = (przejazdWysokoscStartuPx - wysokoscTerenu(auto.x)) / 50;
    if (isFinite(h) && h > przejazdMaxWysokoscM) przejazdMaxWysokoscM = h;
}
// Meta trasy (opisTerenu.dlugoscM): auto przejeżdża linię = próba kończy się sukcesem. Sprawdzane raz na klatkę, po ewentualnej wywrotce (wywrotka wcześniej wygrywa).
function sprawdzMete() {
    if (stanGry !== 'jazda' || !(terenDlugoscM > 0)) return;
    if ((auto.x - START.x) / 50 >= terenDlugoscM) zakonczGre('Trasa ukończona', true);
}
// Rozliczenie próby: dokładnie raz (koniec gry albo wyjście do menu w trakcie jazdy). Premie trafiają do stanu gracza, potem zapis.
function rozliczPrzejazd(powod) {
    if (przejazdRozliczony) return;
    przejazdRozliczony = true;
    sledzPostepPrzejazdu();
    const premia = obliczPremie(ekonomia, przejazdMaxDystansM, przejazdMaxWysokoscM, terenPremiaWysokosci);
    // Trasa z metą: zapis najlepszego dystansu i ukończenia; jednorazowy bonus za pierwsze ukończenie, ewentualnie odblokowanie następnej trasy kampanii.
    const trasa = { id: null, ukonczona: false, bonus: 0, pierwsze: false, odblokowano: null, kampaniaUkonczona: false, najlepszyM: 0 };
    if (terenDlugoscM > 0 && aktualnyIdTrasy) {
        trasa.id = aktualnyIdTrasy; trasa.ukonczona = metaOsiagnieta;
        trasa.pierwsze = SG.zapiszWynikTrasy(stan, trasa.id, przejazdMaxDystansM, metaOsiagnieta).pierwszeUkonczenie;
        if (trasa.pierwsze) {
            trasa.bonus = obliczBonusTrasy(ekonomia, terenDlugoscM);
            const i = kampania.ids.indexOf(trasa.id), nast = i >= 0 ? kampania.ids[i + 1] : undefined;
            if (nast !== undefined && !wszystkieTrasyOtwarte) trasa.odblokowano = { id: nast, nazwa: nazwaTrasy(nast) };
            trasa.kampaniaUkonczona = i >= 0 && kampania.ids.every((x) => SG.postepTrasy(stan, x).ukonczona);
        }
        trasa.najlepszyM = Math.floor(SG.postepTrasy(stan, trasa.id).najlepszyM);
    }
    const premiaRazem = premia.suma + trasa.bonus;
    if (premiaRazem > 0) SG.dodajMonety(stan, premiaRazem);
    wynikMetrow = premia.dystansM;
    const cenaPaliwa = (tabelaPaliw[paliwoStan.rodzaj] || {}).cenaZaLitr || 0;
    const litry = paliwoStan.konf ? paliwoStan.sumaL : 0;
    const paliwoWartosc = Math.round(litry * cenaPaliwa);
    wynikProby = Object.freeze({
        powod: powod || '', silnikZatarty: silnikZatarty(uszk), dystansM: premia.dystansM, wysokoscM: premia.wysokoscM,
        monetyZebrane: monetyPrzejazdu, premiaDystansu: premia.premiaDystansu, premiaWysokosci: premia.premiaWysokosci, naliczonoWysokosc: premia.naliczonoWysokosc,
        premiaRazem, monetyRazem: monetyPrzejazdu + premiaRazem, saldoMonet: stan.monety,
        paliwoZuzytoL: litry, paliwoWartosc, zyskNetto: monetyPrzejazdu + premiaRazem - paliwoWartosc,
        // trasa z metą (0.47); dla terenu bez mety: trasaId null, dlugoscM 0, reszta false/0
        trasaId: trasa.id, dlugoscM: terenDlugoscM, trasaUkonczona: trasa.ukonczona, premiaUkonczenia: trasa.bonus, pierwszeUkonczenie: trasa.pierwsze,
        odblokowanoTrase: trasa.odblokowano, kampaniaUkonczona: trasa.kampaniaUkonczona, najlepszyM: trasa.najlepszyM
    });
    zapiszStan();
    window.dispatchEvent(new CustomEvent('gra:koniec-proby', { detail: wynikProby }));
}

function sprawdzKolizjeNadwozia(dt) {
    // zabezpieczenie: gdyby fizyka się rozjechała (NaN) albo auto wypadło pod mapę, kończymy próbę
    if (!isFinite(auto.x + auto.y + auto.kat) || auto.y > wysokoscTerenu(auto.x) + 400) {
        zakonczGre('Auto wypadło poza świat');
        return;
    }
    // dt jest w klatkach, więc licznik liczy klatki; krótkie muśnięcie dachem nie kończy gry
    licznikDachu = dachDotykaZiemi() ? licznikDachu + dt : 0;
    if (licznikDachu > statystykiAuta.tolerancjaDachu) zakonczGre('Dach dotknął ziemi');
}

// =====================================================
//   RYSOWANIE
// =====================================================
function rysujTerenWarstwa() {
    if (terenWlasnyDziala) {
        try { rysujTerenModulu(ctx, canvas, auto.x - AUTO_EKRAN_X, wysokoscTerenu, aktualnyRodzajPodloza, aktualnyMotywTerenu); return; }
        catch (err) { wylaczTerenWlasny(err); }
    }
    rysujTerenAwaryjny();
}
function rysujTerenAwaryjny() {
    const poczatekEkranu = auto.x - AUTO_EKRAN_X;
    ctx.beginPath();
    ctx.moveTo(0, canvas.height);
    for (let sx = 0; sx <= canvas.width; sx++) {
        ctx.lineTo(sx, wysokoscTerenu(poczatekEkranu + sx));
    }
    ctx.lineTo(canvas.width, canvas.height);
    ctx.fillStyle = '#2ed573';
    ctx.fill();
}

function rysujIZbierajMonety() {
    for (const m of tablicaMonet) {
        if (m.zebrana) continue;

        // 1. DETEKCJA KOLIZJI: Sprawdzamy odległość monety od środka auta
        let dx = m.x - auto.x;
        let dy = m.y - auto.y;
        let odleglosc = Math.sqrt(dx * dx + dy * dy);

        if (odleglosc < 35 && stanGry === 'jazda') { // Promień łapania monety (po końcu gry już nie zbieramy)
            m.zebrana = true;
            SG.dodajMonety(stan, 1); // moneta trafia od razu do stanu gracza (zapis na końcu próby)
            monetyPrzejazdu += 1;
            
            // Prosty, retro dźwięk zebrania monet (wykorzystuje Twój mikser audio prosto z procesora)
            if (typeof AudioContext !== 'undefined' || typeof webkitAudioContext !== 'undefined') {
                try {
					// Inicjalizujemy kontekst tylko raz przy pierwszej monecie
					if (!globalnyAudioCtx) {
						globalnyAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
					}
					// Jeśli przeglądarka uśpiła audio, wybudzamy je
					if (globalnyAudioCtx.state === 'suspended') {
						globalnyAudioCtx.resume();
					}

					let osc = globalnyAudioCtx.createOscillator();
					let gain = globalnyAudioCtx.createGain();
					osc.type = 'sine';
					osc.frequency.setValueAtTime(880, globalnyAudioCtx.currentTime); // Wysokie brzdęk
					gain.gain.setValueAtTime(0.1, globalnyAudioCtx.currentTime);
					gain.gain.exponentialRampToValueAtTime(0.01, globalnyAudioCtx.currentTime + 0.1);
					osc.connect(gain); gain.connect(globalnyAudioCtx.destination);
					osc.start(); osc.stop(globalnyAudioCtx.currentTime + 0.1);
				} catch(e) {}

            }
            continue;
        }

        // 2. RYSOWANIE MONETY na ekranie (Z uwzględnieniem kamery: 400 + (m.x - auto.x))
        const sx = AUTO_EKRAN_X + (m.x - auto.x);
        
        ctx.save();
        ctx.beginPath();
        ctx.arc(sx, m.y, m.promien, 0, 2 * Math.PI);
        ctx.fillStyle = '#ffc107'; // Piękny złoty kolor
        ctx.fill();
        
        // Ciemniejsza krawędź monety dla efektu 3D
        ctx.strokeStyle = '#ff9800';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.closePath();
        ctx.restore();
    }
}


function rysujChmury() {
    for (const ch of chmury) {
        // 1. Chmury płyną same na wietrze (ruch własny)
        if (!pauza) ch.x += ch.predkoscWlasna;
        
        // 🔮 PARALAKSA zintegrowana z nowym kodem:
        // Czytamy aktualną pozycję auta w świecie (auto.x) zamiast przesuniecieTrasy!
        let pozycjaEkranuX = ch.x - auto.x * 0.2;

        // 🔄 ZAPĘTLENIE TRASY: Jeśli chmura uciekła całkowicie za lewy ekran
        if (pozycjaEkranuX < -ch.szerokosc) {
            ch.x += (canvas.width + ch.szerokosc);
            pozycjaEkranuX = ch.x - auto.x * 0.2;
        }
        // Jeśli chmura uciekła w prawo za ekran
        else if (pozycjaEkranuX > canvas.width) {
            ch.x -= (canvas.width + ch.szerokosc);
            pozycjaEkranuX = ch.x - auto.x * 0.2;
        }

        // 2. Bezpieczne rysowanie grafiki
        if (imgChmura.complete) {
            ctx.drawImage(imgChmura, pozycjaEkranuX, ch.y, ch.szerokosc, ch.wysokosc);
        }
    }
}

// Ekran końca gry (nakładka na zatrzymaną scenę)
function rysujKoniecGry() {
    if (stanGry !== 'koniec') return;
    if (wynikProby && wynikProby.trasaUkonczona) { rysujKoniecTrasy(); return; }
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff4757';
    ctx.font = 'bold 48px Arial';
    ctx.fillText('KONIEC GRY', canvas.width / 2, 170);

    ctx.fillStyle = '#ffffff';
    ctx.font = '20px Arial';
    ctx.fillText(powodKonca, canvas.width / 2, 205);

    ctx.fillStyle = '#ffa502';
    ctx.font = 'bold 26px Arial';
    ctx.fillText(terenDlugoscM > 0 ? `Dystans: ${wynikMetrow} m z ${terenDlugoscM} m (${Math.min(100, Math.floor(wynikMetrow / terenDlugoscM * 100))}% trasy)` : `Dystans: ${wynikMetrow} m`, canvas.width / 2, 250);

    ctx.fillStyle = '#ffc107';
    let yW = 286;
    const w = wynikProby;
    ctx.fillText(`Monety: +${monetyPrzejazdu}`, canvas.width / 2, yW); yW += 34;
    if (w) {
        ctx.fillText(`Premia za dystans: +${w.premiaDystansu}`, canvas.width / 2, yW); yW += 34;
        if (w.naliczonoWysokosc) { ctx.fillText(`Premia za wysokość (${w.wysokoscM} m): +${w.premiaWysokosci}`, canvas.width / 2, yW); yW += 34; }
        ctx.fillStyle = '#ffffff';
        ctx.fillText(`Razem: +${w.monetyRazem}  (stan konta ${stan.monety})`, canvas.width / 2, yW); yW += 30;
        ctx.font = '16px Arial';
        ctx.fillText(`Paliwo zużyte: ${w.paliwoZuzytoL.toFixed(1)} l (ok. ${w.paliwoWartosc} monet), zysk netto ${w.zyskNetto}`, canvas.width / 2, yW); yW += 24;
    } else {
        ctx.fillText(`(stan konta ${stan.monety})`, canvas.width / 2, yW); yW += 34;
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = '18px Arial';
    ctx.fillText('Enter lub R: jeszcze raz     Esc: menu', canvas.width / 2, Math.max(yW + 16, 380));
    ctx.restore();
}
// Ekran po dojechaniu do mety (nakładka na zatrzymaną scenę)
function rysujKoniecTrasy() {
    const w = wynikProby, cx = canvas.width / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#2ed573';
    ctx.font = 'bold 46px Arial';
    ctx.fillText('TRASA UKOŃCZONA', cx, 100);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px Arial';
    ctx.fillText(`${(aktualnyOpisTerenu && aktualnyOpisTerenu.nazwa) || w.trasaId} – ${w.dlugoscM} m`, cx, 132);
    let y = 176;
    const wiersz = (tekst, kolor, font = 'bold 22px Arial', krok = 30) => { ctx.fillStyle = kolor; ctx.font = font; ctx.fillText(tekst, cx, y); y += krok; };
    wiersz(`Monety: +${w.monetyZebrane}`, '#ffc107');
    wiersz(`Premia za dystans: +${w.premiaDystansu}`, '#ffc107');
    if (w.naliczonoWysokosc) wiersz(`Premia za wysokość (${w.wysokoscM} m): +${w.premiaWysokosci}`, '#ffc107');
    if (w.pierwszeUkonczenie) wiersz(`Bonus za ukończenie trasy: +${w.premiaUkonczenia}`, '#2ed573', 'bold 24px Arial', 34);
    else wiersz('Trasa była już ukończona – bez bonusu', '#9ca3af', '17px Arial', 26);
    wiersz(`Razem: +${w.monetyRazem}  (stan konta ${stan.monety})`, '#ffffff');
    if (w.odblokowanoTrase) wiersz(`Odblokowano trasę: ${w.odblokowanoTrase.nazwa}`, '#38bdf8', 'bold 22px Arial', 30);
    if (w.kampaniaUkonczona) wiersz('Kampania ukończona!', '#fbbf24', 'bold 22px Arial', 30);
    wiersz(`Paliwo zużyte: ${w.paliwoZuzytoL.toFixed(1)} l (ok. ${w.paliwoWartosc} monet), zysk netto ${w.zyskNetto}`, '#ffffff', '16px Arial', 24);
    wiersz('Enter lub R: jeszcze raz     Esc: menu', '#ffffff', '18px Arial', 0);
    ctx.restore();
}
// Brama mety w świecie gry (rysowana za autem, w tym samym układzie co teren) i pasek postępu na górze ekranu.
function rysujMete() {
    if (!(terenDlugoscM > 0)) return;
    const mx = START.x + terenDlugoscM * 50, ox = auto.x - AUTO_EKRAN_X;   // ekran: x_świata - ox
    if (mx - ox < -200 || mx - ox > canvas.width + 200) return;
    const xl = mx - 70, xp = mx + 70, yl = wysokoscTerenu(xl), yp = wysokoscTerenu(xp), yGora = Math.min(yl, yp) - 170;
    ctx.save();
    ctx.fillStyle = '#d1d5db';
    ctx.fillRect(xl - ox - 3, yGora, 6, yl - yGora + 4);
    ctx.fillRect(xp - ox - 3, yGora, 6, yp - yGora + 4);
    const kw = 10, kolumny = 14;
    for (let wi = 0; wi < 3; wi++) for (let k = 0; k < kolumny; k++) {
        ctx.fillStyle = (wi + k) % 2 === 0 ? '#111317' : '#f3f4f6';
        ctx.fillRect(xl - ox + k * kw, yGora + wi * kw, kw, kw);
    }
    ctx.fillStyle = '#fbbf24'; ctx.font = 'bold 18px Arial'; ctx.textAlign = 'center';
    ctx.fillText('META', mx - ox, yGora - 8);
    ctx.restore();
}
function rysujPostepTrasy() {   // cienki pasek na samej górze, napis z metrami nałożony na pasek (0.49: nie zachodzi na kontrolki HUD)
    if (!(terenDlugoscM > 0) || stanGry === 'menu') return;
    const d = Math.max(0, Math.min(terenDlugoscM, przejazdMaxDystansM)), sz = 260, wys = 11, x0 = (canvas.width - sz) / 2, y0 = 2;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x0, y0, sz, wys);
    ctx.fillStyle = d >= terenDlugoscM ? '#2ed573' : '#fbbf24'; ctx.fillRect(x0, y0, sz * d / terenDlugoscM, wys);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, y0 + 0.5, sz - 1, wys - 1);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 10px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowColor = '#000'; ctx.shadowBlur = 3;
    ctx.fillText(`${Math.floor(d)} / ${terenDlugoscM} m`, canvas.width / 2, y0 + wys / 2 + 0.5);
    ctx.restore();
}
function rysujDiagnostyke() {
    if (!diagnostykaTryb) return;

    ctx.save();

    const s = statystykiAuta;

    // =================================================
    // USTAWIENIA WIZUALIZACJI
    // =================================================

    const SKALA_WEKTORA = 12; // piksele ekranu na jednostkę siły

    // Rysowanie strzałki siły
    function rysujWektor(x, y, fx, fy, kolor) {
        const koniecX = x + fx * SKALA_WEKTORA;
        const koniecY = y + fy * SKALA_WEKTORA;

        ctx.strokeStyle = kolor;
        ctx.fillStyle = kolor;
        ctx.lineWidth = 2;

        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(koniecX, koniecY);
        ctx.stroke();

        // Główka strzałki
        const kat = Math.atan2(fy, fx);
        const dlugosc = 8;

        ctx.beginPath();
        ctx.moveTo(koniecX, koniecY);
        ctx.lineTo(
            koniecX - dlugosc * Math.cos(kat - 0.5),
            koniecY - dlugosc * Math.sin(kat - 0.5)
        );
        ctx.lineTo(
            koniecX - dlugosc * Math.cos(kat + 0.5),
            koniecY - dlugosc * Math.sin(kat + 0.5)
        );
        ctx.closePath();
        ctx.fill();
    }

    // =================================================
    // WIZUALIZACJA KÓŁ I ZAWIESZENIA
    // =================================================

    for (let i = 0; i < kola.length; i++) {
        const k = kola[i];

        const sx = AUTO_EKRAN_X + (k.x - auto.x);
        const sy = k.y;

        // Punkt środka koła
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sx, sy, 4, 0, Math.PI * 2);
        ctx.fill();

        // Linia pomocnicza do profilu terenu
        const gruntY = wysokoscTerenu(k.x);

        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, gruntY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Wektor siły działającej na nadwozie
        if (k.debugNacisk > 0) {
            rysujWektor(
                sx,
                sy,
                k.debugFx,
                k.debugFy,
                '#ff4757'
            );
        }

        // Informacja o poślizgu
        ctx.font = 'bold 12px Arial';
        ctx.textAlign = 'center';
        ctx.fillStyle = k.slizga ? '#ff4757' : '#2ed573';

        ctx.fillText(
            k.slizga ? 'POŚLIZG' : 'OK',
            sx,
            sy - 30
        );
    }

    // =================================================
    // PANEL INFORMACYJNY
    // =================================================

    const panelX = 15;
	ctx.translate(0,
	Math.round(kameraY));
    const panelY = 65;

    const wiersze = [
        `Wygładzanie [F6]: ${wygladzanieKontaktu ? 'WŁ' : 'WYŁ'}  Styk [F9]: ${pokazStyk ? 'WŁ' : 'WYŁ'}  Narożnik [F10]: ${dokladnyNarozniki ? 'WŁ' : 'WYŁ'}`,
        `Ogranicznik tarcia [F11]: ${ogranicznikTarcia ? 'WŁ' : 'WYŁ'}  Dwa styki [F8]: ${dwaStyki ? 'WŁ' : 'WYŁ'}`,
        `Ściana [F12/F2]: ${wspinanieSciany ? 'WŁ' : 'WYŁ'}`,
        `Bryła nadwozia [Shift+F7]: ${nadwozieKolizje ? 'WŁ' : 'WYŁ'}  Obrys [Shift+F10]: ${pokazObrys ? 'WŁ' : 'WYŁ'}  prześwit ${obrysNadwozia ? obrysNadwozia.przeswit.toFixed(1) : '-'} px (zmierzony pod autem: ${przeswitZmierzony().toFixed(1)} px)${obrysNadwozia && obrysNadwozia.domyslny ? ' [obrys domyślny]' : ''}  styki ${nadwozieWynik.kontakty}, nacisk ${nadwozieWynik.nacisk.toFixed(2)}, wnikanie ${nadwozieWynik.maxWnikanie.toFixed(1)} px`,
        `Zużycie zawieszenia [Shift+F8 skutki ${uszkodzeniaSkutki ? 'WŁ' : 'WYŁ'}]: sprężyna T ${(100 * uszk.osie[0].Ds).toFixed(0)}% P ${(100 * uszk.osie[1].Ds).toFixed(0)}% | amortyzator T ${(100 * uszk.osie[0].Dt).toFixed(0)}% P ${(100 * uszk.osie[1].Dt).toFixed(0)}%`,
        `Silnik: zużycie ${(100 * uszk.naped.Dsil).toFixed(0)}%, temperatura ${uszk.naped.Tsil.toFixed(2)} | Hamulce: klocki T ${(100 * uszk.ham.Dh[0]).toFixed(0)}% P ${(100 * uszk.ham.Dh[1]).toFixed(0)}%, płyn ${uszk.ham.Tplyn.toFixed(1)} (siła ×${wspUszkodzen[2].toFixed(2)}/${wspUszkodzen[5].toFixed(2)})`,
        `Opony: bieżnik T ${(100 * uszk.opony.Db[0]).toFixed(0)}% P ${(100 * uszk.opony.Db[1]).toFixed(0)}% (przyczepność ×${wspOpon[0].toFixed(2)}/${wspOpon[3].toFixed(2)}) | uderzenia T ${(100 * uszk.opony.Pu[0]).toFixed(0)}% P ${(100 * uszk.opony.Pu[1]).toFixed(0)}%, wyciek T ${(100 * uszk.opony.wyciek[0]).toFixed(0)}% P ${(100 * uszk.opony.wyciek[1]).toFixed(0)}%`,
        `Kierowca: zdrowie ${(100 * (1 - uszk.kierowca.D)).toFixed(0)}%, przeciążenie ${uszk.kierowca.g.toFixed(2)} g (szczyt próby ${uszk.kierowca.gMax.toFixed(1)} g)`,
        `Zużycie napędu: sprzęgło ${(100 * uszk.naped.Dsp).toFixed(0)}% skrzynia ${(100 * Math.min(1, uszk.naped.Dzeb + uszk.naped.Dsyn + uszk.naped.Dud)).toFixed(0)}%  (siła napędu ×${wspNapedu.toFixed(2)}, zmiana biegu ×${przekladnia.mnoznikPrzerwy.toFixed(2)})`,
        `Paliwo: ${paliwoStan.konf ? `${paliwoStan.litry.toFixed(2)}/${paliwoStan.konf.pojemnoscL} l ${paliwoStan.rodzaj}, ${paliwoStan.przeplywLNaH.toFixed(1)} l/h (skala ×${paliwoStan.skala}), moc ${paliwoStan.mocKW.toFixed(1)} kW, ${spalanieL100.toFixed(0)} l/100 km, zużyto ${paliwoStan.sumaL.toFixed(2)} l, moc silnika ${(100 * paliwoStan.mocFaktor).toFixed(0)}%` : 'pojazd bez modelu paliwa'}`,
        `Rejestrator [F4/F7]: ${rejestrator.zamrozony ? 'ZAMROŻONY' : (rejestrator.licznikPo > 0 ? 'dopisuje' : 'nagrywa')}`,
        `Bieg: ${przekladnia.bieg === 0 ? 'N' : przekladnia.bieg + '/' + skrzynia.przelozenia.length}${przekladnia.przerwa > 0 ? ' (zmiana)' : ''}  ${przekladnia.automat ? 'AUTOMAT' : 'RĘCZNA'}  Reduktor: ${skrzynia.reduktor ? (przekladnia.reduktor ? 'WŁ' : 'wył') : '-'}`,
        `Obroty: ${(100 * przekladnia.obroty).toFixed(0)}%${momentSilnika ? ' = ' + (przekladnia.obroty * momentSilnika.obrotyMaxRpm).toFixed(0) + ' obr/min, moment ' + (100 * przekladnia.moment).toFixed(0) + '%' : ''} (koła ${(100 * przekladnia.obrotyKol).toFixed(0)}%)  g: ${przekladnia.gPrzod.toFixed(2)} / wst. ${przekladnia.gWsteczny.toFixed(2)}`,
        `Obciążenie osi 1 s [Shift+F4 = CSV]: tył n ${maksima1s(obc, 0).n.toFixed(1)} dob ${maksima1s(obc, 0).dobicie.toFixed(1)} px | przód n ${maksima1s(obc, 1).n.toFixed(1)} dob ${maksima1s(obc, 1).dobicie.toFixed(1)} px`,
        `Nadwozie 1 s: nz max ${nzMax1s(obc).toFixed(1)} g  (zapis: ${Math.min(obc.zapis, obc.pojemnosc)} klatek)`,
        '',
        `Pozycja X: ${auto.x.toFixed(1)} px`,
        `Pozycja Y: ${auto.y.toFixed(1)} px`,
        `Prędkość X: ${auto.vx.toFixed(2)} px/kl.`,
        `Prędkość Y: ${auto.vy.toFixed(2)} px/kl.`,
        `Obrót auta: ${(auto.kat * 180 / Math.PI).toFixed(1)}°`,
        `Obrót nadwozia: ${auto.omega.toFixed(3)}`,
        '',
        '--- ZAWIESZENIE ---'
    ];

    // Koła w dwóch kolumnach (tył | przód), żeby panel mieścił się na ekranie
    const kolumny = kola.map((k, i) => {
        const p = k.p;
        return [
            `${i === 0 ? 'Tył' : 'Przód'}:`,
            `Ugięcie: ${k.sciskanie.toFixed(2)} px`,
            `Długość: ${k.d.toFixed(2)} px`,
            `Nacisk: ${k.debugNacisk.toFixed(3)}`,
            `Tarcie: ${k.debugTarcie.toFixed(3)}`,
            `Obroty: ${k.omega.toFixed(3)}`,
            `Kontakt: ${k.naZiemi ? 'TAK' : 'NIE'}`,
            `Opona: ${p.cisnienieOpony} bar, ${p.szerokoscOpony} px`,
            `δ opony: ${k.delta.toFixed(2)} px`,
            `  (${(100 * k.delta / p.grubloscOpony).toFixed(0)}% grubości)`,
            `Styk: ${k.dlStyku.toFixed(1)} px`,
            `Styki: ${k.kontakty.length}` + (k.kontakty.length > 1 ? ` (${k.kontakty.map(c => (100 * c.w).toFixed(0) + '%').join(' / ')})` : ''),
            `Podłoże: ${k.nawierzchnia ? k.nawierzchnia.id || '?' : '-'}` + (nawierzchnieWlaczone ? '' : ' (WYŁ)')
        ];
    });

    // F3: grupa 1 = tryby i zużycie (do wiersza "Nadwozie 1 s"), grupa 2 = reszta parametrów i zawieszenie kół
    const granica = wiersze.findIndex((w) => w.startsWith('Nadwozie 1 s'));
    // długie wiersze grupy 1 zawijamy (przy ostatnim " | " lub ", " przed szerokością panelu), żeby nie wychodziły poza ekran
    const MAKS_ZNAKOW = 104;
    const zawin = (w) => { const r = []; while (w.length > MAKS_ZNAKOW) { const okno = w.slice(0, MAKS_ZNAKOW); const i = Math.max(okno.lastIndexOf(' | '), okno.lastIndexOf(', ')); const c = i > 20 ? i + (okno.startsWith(' | ', i) ? 3 : 2) : MAKS_ZNAKOW; r.push(w.slice(0, c)); w = '  ' + w.slice(c); } r.push(w); return r; };
    const wierszeWidoczne = diagnostykaTryb === 1 ? wiersze.slice(0, granica + 1).flatMap(zawin) : wiersze.slice(granica + 2);
    const panelW = diagnostykaTryb === 1 ? 770 : 340;
    const panelH = 43 + 14 * wierszeWidoczne.length + (diagnostykaTryb === 2 ? 14 * kolumny[0].length : 0) + 12;

    ctx.fillStyle = 'rgba(0,0,0,0.78)';
    ctx.fillRect(panelX, panelY, panelW, panelH);

    ctx.fillStyle = '#00d2d3';
    ctx.font = 'bold 16px Arial';
    ctx.textAlign = 'left';
    ctx.fillText('DIAGNOSTYKA FIZYKI [F3] ' + diagnostykaTryb + '/2', panelX + 12, panelY + 23);

    ctx.font = '12px monospace';
    ctx.fillStyle = '#ffffff';

    let y = panelY + 43;

    for (const wiersz of wierszeWidoczne) {
        ctx.fillStyle = '#ffffff';
        ctx.fillText(wiersz, panelX + 12, y);
        y += 14;
    }

    const SZEROKOSC_KOLUMNY = 160;
    for (let i = 0; i < kolumny.length && diagnostykaTryb === 2; i++) {
        let yk = y;
        for (const wiersz of kolumny[i]) {
            ctx.fillStyle = (wiersz === 'Tył:' || wiersz === 'Przód:') ? '#00d2d3' : '#ffffff';
            ctx.fillText(wiersz, panelX + 12 + i * SZEROKOSC_KOLUMNY, yk);
            yk += 14;
        }
    }

    ctx.restore();
}

// =====================================================
//   PĘTLA GŁÓWNA: czas klatki podzielony na podkroki
//   (fizyka liczy się tak samo na monitorze 60 i 144 Hz)
// =====================================================
// =====================================================
//   DŹWIĘK (moduł dzwiek.js)
// =====================================================
// main.js tylko PRZEKAZUJE dane do dzwiek.js (obiekt stanDzwieku, patrz instrukcja-dzwiek-gemini.md); nic stamtąd nie wraca
// do fizyki. Obiekt jest tworzony raz i co klatkę nadpisywany (bez alokacji w pętli). Kolejność kół: [0] = tył, [1] = przód.
// Błąd w module dźwięku NIE może zatrzymać gry: pierwszy wyjątek wyłącza dźwięk do końca sesji (komunikat w konsoli).
const PX_NA_METR = 50;                                   // skala świata: 50 px = 1 m
const KMH_NA_PX_KLATKE = 60 / PX_NA_METR * 3.6;          // 1 px/klatkę = 4,32 km/h (60 klatek na sekundę)
let dzwiekDziala = true;
const stanDzwieku = {
    stanGry: 'menu', pojazdId: '', gaz: 0, wsteczny: 0, hamulec: false,
    predkosc: 0, predkoscKmh: 0, vy: 0,
    bieg: 1, reduktor: false, obroty: 0, obrotyRpm: 0, obrotyMaxRpm: 0, moment: 0, przerwaNapedu: false, automat: true,
    kola: [
        { naZiemi: false, poslizg: false, omega: 0, ugiecie: 0 },
        { naZiemi: false, poslizg: false, omega: 0, ugiecie: 0 }
    ]
};
function wylaczDzwiek(err) {
    if (dzwiekDziala) console.error('Dźwięk wyłączony z powodu błędu w dzwiek.js:', err);
    dzwiekDziala = false;
}
function uruchomDzwiekBezpiecznie() {
    if (!dzwiekDziala) return;
    try { uruchomDzwiek(); } catch (err) { wylaczDzwiek(err); }
}
function zatrzymajDzwiekBezpiecznie() {
    if (!dzwiekDziala) return;
    try { zatrzymajDzwiek(); } catch (err) { wylaczDzwiek(err); }
}
// Dane uszkodzeń dla HUD-u (6. argument rysujInterfejs). Model uszkodzeń jeszcze nie istnieje: dostepne = false, części -1 (brak modelu), poziom 0.
// Obiekt jest tworzony raz i w przyszłości uzupełniany w miejscu (bez alokacji w pętli). Kontrakt: odpowiedz-dla-gemini-teren-menu-hud.md.
const CZESCI_USZKODZEN = ['sprezynaTyl', 'sprezynaPrzod', 'amortyzatorTyl', 'amortyzatorPrzod', 'oponaTyl', 'oponaPrzod', 'silnik', 'skrzynia', 'sprzeglo', 'kierowca', 'hamulecTyl', 'hamulecPrzod', 'hamulecPlyn'];
const daneUszkodzen = { dostepne: false, komunikat: '' };   // wypełniane przez uzupelnijDaneUszkodzen() (części bez modelu zostają -1)
for (const c of CZESCI_USZKODZEN) { daneUszkodzen[c] = -1; daneUszkodzen[c + 'Poziom'] = 0; }
daneUszkodzen.oponaTylPrzebita = false; daneUszkodzen.oponaPrzodPrzebita = false;

// Dane skrzyni dla HUD-u (interface.js dostaje je jako 5. argument rysujInterfejs; starszy interface.js po prostu je ignoruje).
const daneHud = { bieg: 1, liczbaBiegow: 1, automat: true, reduktor: false, maReduktor: false, obroty: 0, obrotyRpm: 0, obrotyMaxRpm: 0, moment: 0, przerwaNapedu: false, komunikat: '' };
const hudNaw = { id: '', przyczepnoscStatyczna: 1, przyczepnoscSlizgowa: 1, sztywnoscPoslizgu: 1, oporToczenia: 1 };
function hudNawierzchnia() {
    let m = null;
    for (const k of kola) if (k.nawierzchnia) { m = k.nawierzchnia; if (k.strona < 0) break; }   // preferujemy koło tylne, w powietrzu null
    if (!m) return null;
    hudNaw.id = m.id || ''; hudNaw.przyczepnoscStatyczna = m.przyczepnoscStatyczna; hudNaw.przyczepnoscSlizgowa = m.przyczepnoscSlizgowa; hudNaw.sztywnoscPoslizgu = m.sztywnoscPoslizgu; hudNaw.oporToczenia = m.oporToczenia;
    return hudNaw;
}
function odswiezHud() {
    daneHud.limitObrotow = limitObrotow;
    daneHud.bieg = przekladnia.bieg; daneHud.liczbaBiegow = skrzynia.przelozenia.length; daneHud.automat = przekladnia.automat;
    daneHud.reduktor = przekladnia.reduktor; daneHud.maReduktor = !!skrzynia.reduktor; daneHud.obroty = przekladnia.obroty;
    daneHud.obrotyMaxRpm = momentSilnika ? momentSilnika.obrotyMaxRpm : 0; daneHud.obrotyRpm = przekladnia.obroty * daneHud.obrotyMaxRpm; daneHud.moment = przekladnia.moment;
    daneHud.przerwaNapedu = przekladnia.przerwa > 0; daneHud.komunikat = przekladnia.komunikat;
    const vKmh = Math.abs(auto.vx) * 4.32;   // 1 px/klatkę = 4,32 km/h
    if (vKmh > 3) spalanieL100 += (paliwoStan.przeplywLNaH / vKmh * 100 - spalanieL100) * 0.05;
    if (stanGry !== 'menu') { const h = (przejazdWysokoscStartuPx - wysokoscTerenu(auto.x)) / 50; daneHud.wysokoscM = isFinite(h) ? h : 0; daneHud.wysokoscMaxM = przejazdMaxWysokoscM; }   // wysokość względem startu (m), do HUD
    daneHud.nawierzchnia = hudNawierzchnia();   // materiał pod autem (Gemini: opcjonalnie w HUD), null w powietrzu
    daneHud.paliwo = danePaliwa(paliwoStan); daneHud.paliwo.spalanieL100 = spalanieL100;   // wskaźnik paliwa w HUD (Gemini): patrz instrukcja
    return daneHud;
}
function odswiezDzwiek() {
    if (!dzwiekDziala) return;
    const d = stanDzwieku;
    d.stanGry = pauza ? 'pauza' : stanGry;   // w pauzie silnik milczy
    d.pojazdId = aktualnyPojazd.id;
    d.gaz = auto.gaz;
    d.wsteczny = auto.wsteczny;
    d.hamulec = hamulecWcisniety;
    d.predkosc = auto.vx;
    d.predkoscKmh = Math.abs(auto.vx) * KMH_NA_PX_KLATKE;
    d.vy = auto.vy;
    d.bieg = przekladnia.bieg; d.reduktor = przekladnia.reduktor; d.obroty = przekladnia.obroty; d.obrotyMaxRpm = momentSilnika ? momentSilnika.obrotyMaxRpm : 0; d.obrotyRpm = przekladnia.obroty * d.obrotyMaxRpm; d.moment = przekladnia.moment; d.przerwaNapedu = przekladnia.przerwa > 0; d.automat = przekladnia.automat;
    for (let i = 0; i < kola.length; i++) {
        d.kola[i].naZiemi = kola[i].naZiemi;
        d.kola[i].poslizg = kola[i].slizga;
        d.kola[i].omega = kola[i].omega;
        d.kola[i].ugiecie = kola[i].delta;
    }
    try { aktualizujDzwiek(d); } catch (err) { wylaczDzwiek(err); }
}

function zamknijObcKlatke() {
    const c = obcKontekst, h = 0.5;
    c.x = auto.x; c.y = auto.y; c.vx_kmh = auto.vx * KMH_NA_PX_KLATKE; c.vy = auto.vy; c.kat_deg = auto.kat * 180 / Math.PI;
    c.nachylenie_terenu = (wysokoscTerenu(auto.x + h) - wysokoscTerenu(auto.x - h)) / (2 * h);
    c.gaz = auto.gaz; c.wsteczny = auto.wsteczny; c.hamulec = hamulecWcisniety ? 1 : 0;
    c.bieg = przekladnia.bieg; c.reduktor = przekladnia.reduktor; c.przerwa = przekladnia.przerwa; c.automat = przekladnia.automat ? 1 : 0;
    c.obroty = przekladnia.obroty; c.rpm = momentSilnika ? przekladnia.obroty * momentSilnika.obrotyMaxRpm : 0; c.moment = przekladnia.moment;
    c.kola_na_ziemi = (kola[0].naZiemi ? 1 : 0) + (kola[1].naZiemi ? 1 : 0); c.dach_licznik = licznikDachu;
    if (obc.dtSuma > 0) { przetworzUszkodzenia(uszk, obc.dtSuma, obc.kola, obc.Fstat, kola[0].p.sztywnoscSprezyny, kola[1].p.sztywnoscSprezyny); przetworzUszkodzeniaNapedu(uszk, obc.dtSuma, obc.naped, obc.kola, kola[0].p.udzialNapedu > 0, kola[1].p.udzialNapedu > 0, przekladnia.bieg, przekladnia.obroty, przekladnia.obrotyKolPot, Math.abs(auto.vx) * KMH_NA_PX_KLATKE); przetworzUszkodzeniaHamulcow(uszk, obc.dtSuma, obc.kola); przetworzUszkodzeniaOpon(uszk, obc.dtSuma, obc.kola); przetworzUszkodzeniaLancuchow(uszk, obc.dtSuma, obc.kola); przetworzUszkodzeniaKierowcy(uszk, obc.dtSuma, obc.nadwozie); zastosujUszkodzenia();
        if (uszkodzeniaSkutki && !kierowcaWytrzymal(uszk)) zakonczGre('Kierowca nie wytrzymał przeciążeń');
        if (uszkodzeniaSkutki && silnikZatarty(uszk)) zakonczGre('Silnik się zatarł'); }
    if (uszkodzeniaSkutki && paliwoStan.koniec) zakonczGre('Skończyło się paliwo');   // zdrowie kierowcy wyczerpane: koniec próby
    zamknijKlatke(obc, c);
}
function obciazeniaPobierz() {
    const csv = obciazeniaCSV(obc, { gra: 'autko 0.33', pojazd: aktualnyPojazd.id, podkroki_na_klatke: PODKROKI_NA_KLATKE, masa: statystykiAuta.masa, grawitacja: statystykiAuta.grawitacja,
        skala: '50 px = 1 m; 1 px/klatke = 4.32 km/h', jednostki: 'n = sila/obciazenie statyczne; energie w jednostkach gry (sila*px); czasy w klatkach; nz/nx w g' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'autko-obciazenia.csv'; a.click();
}

const KLATKA_MS = 1000 / 60;      // 1 "klatka" fizyki = 1/60 s
const PODKROKI_NA_KLATKE = 24;    // im więcej, tym stabilniejsze sprężyny i odbojnik (przy 8 odbojnik rozhuśtywał auto, patrz ściągawka)
let poprzedniCzas = null;
let gradientNieba = null, gradientNiebaWysokosc = 0;

// KAMERA PIONOWA: scena świata jest przesuwana o -kameraY; auto zostaje w pasie ekranu między 30% a 70% wysokości.
let kameraY = 0;
function aktualizujKamere(natychmiast) {
    const m = canvas.height * 0.3;                    // margines: auto nie wchodzi w górne/dolne 30% ekranu
    const yAuta = auto.y - kameraY;                   // gdzie auto jest teraz na ekranie
    let cel = kameraY;
    if (yAuta < m) cel = auto.y - m;
    else if (yAuta > canvas.height - m) cel = auto.y - (canvas.height - m);
    kameraY = natychmiast ? cel : kameraY + (cel - kameraY) * 0.08;   // 0.08 = płynność (większe = sztywniej)
}

function rysujPauze() {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 56px Arial';
    ctx.fillText('PAUZA', canvas.width / 2, canvas.height / 2);
    ctx.font = '20px Arial';
    ctx.fillText('P: wznów     R: restart     Esc: menu', canvas.width / 2, canvas.height / 2 + 40);
    ctx.restore();
}

function petla(czas) {
    if (poprzedniCzas === null) poprzedniCzas = czas;
    // ile "klatek fizyki" minęło od ostatniego rysowania (limit po powrocie z innej karty)
    const dtKlatek = Math.min((czas - poprzedniCzas) / KLATKA_MS, 3);
    poprzedniCzas = czas;

    // czas dzielimy na małe, równe podkroki - ruch jest płynny na 60, 120 i 144 Hz
    if (stanGry !== 'jazda') pauza = false;   // pauza kończy się razem z jazdą (menu, koniec próby)
    const podkroki = Math.max(1, Math.ceil(dtKlatek * PODKROKI_NA_KLATKE));
    for (let i = 0; i < podkroki && stanGry === 'jazda' && !pauza; i++) {   // po końcu gry fizyka stoi
        krokFizyki(dtKlatek / podkroki);
        zarzadzajMonetami(); // Logika monet liczy się w każdym kroku fizyki!
        sprawdzKolizjeNadwozia(dtKlatek / podkroki);
    }
    if (stanGry === 'jazda' && !pauza) { sledzPostepPrzejazdu(); sprawdzMete(); }
    if ((stanGry === 'jazda' && !pauza) || obc.dtSuma > 0) zamknijObcKlatke();
	
	if (!gradientNieba || gradientNiebaWysokosc !== canvas.height) {   // gradient nieba tworzymy raz (nie co klatkę)
        gradientNieba = ctx.createLinearGradient(0, 0, 0, canvas.height);
        gradientNieba.addColorStop(0, '#1e3799'); // Głęboki błękit na górze
        gradientNieba.addColorStop(0.6, '#4a69bd'); // Jaśniejsze niebo nad trasą
        gradientNieba.addColorStop(1, '#fad390'); // Lekka łuna zachodu słońca przy horyzoncie
        gradientNiebaWysokosc = canvas.height;
    }
    ctx.fillStyle = gradientNieba;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
	
	aktualizujKamere(false);
	rysujChmury();
	ctx.save();
	ctx.translate(0, -Math.round(kameraY));
    rysujTerenWarstwa();
	rysujIZbierajMonety();
	rysujMete();
    rysujPrzyczepe();
    rysujAuto(ctx, auto, kola, statystykiAuta, imgAuto, POWIEKSZENIE_UGIECIA_OPONY, pokazStyk, imgKolo, liftPx > 0 ? { ...wymiaryNadwozia, przesuniecieY: wymiaryNadwozia.przesuniecieY - liftPx } : wymiaryNadwozia, wygladKol);
	rysujObrysNadwozia();
	rysujDiagnostyke();
	ctx.restore();
	odswiezDzwiek();
	uzupelnijDaneUszkodzen(uszk, daneUszkodzen);
	rysujInterfejs(ctx, canvas, auto, stan.monety, odswiezHud(), daneUszkodzen);
	rysujPostepTrasy();
	rysujEtykietePrzyczepy();
    rysujKoniecGry();
    if (pauza) rysujPauze();
    requestAnimationFrame(petla);
}
// <trasa-startowa>
// Po uruchomieniu gry domyślnie wybrana jest trasa „Polne i leśne drogi” (zaznaczona też na liście tras), dopóki gracz nie wybierze innej.
if (!window.wybranyPlikTerenu) {
    window.wybranyPlikTerenu = './tereny/teren-lesnedrogi.js';
    await wczytajTeren(window.wybranyPlikTerenu);
}
// </trasa-startowa>
requestAnimationFrame(petla);