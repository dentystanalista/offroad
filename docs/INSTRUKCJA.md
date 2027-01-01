# AUTKO 1.0 – instrukcja

Dokument ma dwie części:

- **Część I – dla graczy i testerów:** jak się gra, co się dzieje z autem, ile co kosztuje.
- **Część II – dla twórcy:** formaty plików (pojazdy, części, trasy, ekonomia), opis fizyki (skąd się bierze siła napędowa, tarcie, nacisk) i model zużycia.

Wartości liczbowe w tekście pochodzą z kodu i plików gry w wersji 1.0. Gdy je zmieniasz w plikach, zmieniają się też skutki opisane niżej.

---

# CZĘŚĆ I – DLA GRACZA

## 1. Cel gry

Jedziesz terenowym autem po trasie widzianej z boku. Za dystans i zebrane monety dostajesz pieniądze, za które naprawiasz i ulepszasz auto, kupujesz paliwo i nowe pojazdy. Trasy mają metę: dojechanie do niej odblokowuje kolejną trasę kampanii i daje jednorazowy bonus.

Próba (jedna jazda) kończy się, gdy:

| Powód | Co się stało |
|---|---|
| Trasa ukończona | dojechałeś do mety |
| Dach dotknął ziemi | wywrotka (krótkie muśnięcie dachem nie liczy się) |
| Silnik się zatarł | zużycie silnika doszło do 100% |
| Kierowca nie wytrzymał przeciążeń | zdrowie kierowcy doszło do zera (twarde lądowania, uderzenia) |
| Skończyło się paliwo | pusty bak, po ok. 4 s jazdy „na oparach” silnik gaśnie |
| Auto wypadło poza świat | zabezpieczenie, gdy auto spadnie pod mapę |

## 2. Sterowanie

| Klawisz | Działanie |
|---|---|
| **→** | gaz |
| **←** | gaz na wstecznym |
| **Spacja** lub **↓** | hamulec |
| **R** | restart próby (po końcu próby także **Enter**) |
| **Esc** | powrót do menu |
| **T** | skrzynia: automat / ręczna |
| **E / Q** | bieg wyżej / niżej (w ręcznej; w automacie tylko wejście z luzu na 1. bieg) |
| **X** | luz |
| **Z** | reduktor wł./wył. (tylko pojazdy z reduktorem i tylko przy małej prędkości, domyślnie do 3 km/h) |
| **N** | napęd przyczepy wł./wył. (tylko przyczepy z napędem z ciągnika, np. rolnicza 3500 za Ursusem; domyślnie włączony) |
| **9 / 8** | ogranicznik obrotów silnika na 90% / 80% |
| **0** (lub ponownie 9 / 8) | ogranicznik wyłączony |
| **M** | wycisz / włącz dźwięk |
| **P** | pauza (tylko w trakcie jazdy; ponowne P wznawia) |

Pedał gazu nie działa natychmiast: narasta i opada w czasie zależnym od pojazdu (np. 2 s w Ursusie), więc gaz „wchodzi” płynnie.

### Ogranicznik obrotów (9 / 8)

Na długich podjazdach, szczególnie w pojazdach z dużym momentem i niskimi przełożeniami (Ursus), obroty szybko dochodzą do maksimum i silnik się zużywa (zużycie rośnie przy pracy na ograniczniku). Z włączonym ogranicznikiem możesz trzymać gaz, a silnik sam przydusza moment w ostatnich 5% przed limitem. Automat zmienia wtedy bieg w górę ok. 4% przed limitem.

Ogranicznik **tnie tylko moment silnika**: na zjeździe lub przy hamowaniu silnikiem obroty narzucają koła i mogą przekroczyć limit. Ustawienie zostaje między próbami.

### Skrzynia i reduktor

- **Automat** zmienia bieg w górę, gdy obroty przekroczą próg (domyślnie 75%), a w dół poniżej progu (domyślnie 35%, a przy mocnym gazie 21%). Między zmianami musi minąć 0,5 s.
- Każda zmiana biegu to krótka **przerwa w napędzie** (np. 0,5 s w Ursusie). Zużyte synchronizatory ją wydłużają (do 2 razy przy pełnym zużyciu skrzyni).
- **Reduktor** (Ursus, Samurai) mnoży przełożenie wszystkich biegów (więcej siły, mniejsza prędkość).

## 3. Ekran gry (HUD)

- **Górny pasek postępu** (na trasach z metą): ile zostało do mety.
- **Monety** i kokpit z trzema licznikami: **WYSOKOŚĆ** (m względem startu), **DYSTANS** (m), **KM/H**.
- **Obroty** i bieg, tryb skrzyni, ogranicznik (niebieska kreska na pasku obrotów i napis „LIMIT”).
- **Paliwo**.
- **Kafelki zużycia** części: sprężyny, amortyzatory, opony, silnik, skrzynia, sprzęgło, kierowca, hamulce tył/przód, płyn hamulcowy. Kolory: żółty od 50% zużycia, czerwony od 80%.

Podczas jazdy na dole ekranu pojawiają się komunikaty o zużyciu („Silnik: traci moc”, „Opona z tyłu: przebita” itp.).

## 4. Pojazdy i salon

Na starcie masz **Fiata 126p**. W menu **Wybór auta** Ursus C-330 i Suzuki Samurai są zablokowane:

| Pojazd | Cena |
|---|---|
| Fiat 126p | startowy |
| Ursus C-330 | 8000 zł |
| Suzuki Samurai SJ413 | 12 000 zł |

Kliknij kartę zablokowanego pojazdu: pierwsze kliknięcie prosi o potwierdzenie (4 s), drugie kupuje. Po zakupie pojazd ma komplet części fabrycznych. Kupiony pojazd trzeba jeszcze wybrać. Pod listą widać saldo. Ceny zmienia się w `ekonomia.json` (sekcja `cenyPojazdow`).

## 5. Pieniądze

Gra liczy w „zł” (w kodzie: monety). Nowy zapis zaczyna od **0**.

**Dochody z próby:**

| Źródło | Ile |
|---|---|
| Zebrana moneta | 1 |
| Dystans | 10 za każde pełne 100 m, plus 50 za każdy pełny 1000 m |
| Wysokość | 5 za każde 10 m najwyższego punktu nad startem (tylko na trasach z flagą `premiaWysokosci`) |
| Pierwsze ukończenie trasy | 200 plus 200 za każdy kilometr trasy |

Na trasie jest średnio ok. 40 monet na kilometr. Przykład: pełna pierwsza trasa 5 km daje ok. 750 za dystans i 1200 bonusu (1000 + 200), czyli niecałe 2000.

**Wydatki:** części, paliwo, pojazdy. Na końcu próby widać zestawienie: dystans, monety, premie, wartość spalonego paliwa i zysk netto.

Ponowne ukończenie tej samej trasy daje tylko premie za dystans.

## 6. Garaż i sklep

**Garaż** pokazuje zamontowane części w 13 miejscach (slotach):

| Grupa | Sloty |
|---|---|
| Napęd | silnik, skrzynia, sprzęgło |
| Zawieszenie | sprężyna przód/tył, amortyzator przód/tył |
| Opony i hamulce | opona przód/tył, hamulce przód/tył, płyn hamulcowy |
| Kabina | fotel i pasy (kierowca) |

- Części kupujesz w **sklepie**, potem **montujesz** w garażu. Zdjęta część wraca do magazynu **razem ze swoim zużyciem**.
- Część pasuje tylko do wymienionych pojazdów.
- Klasy części: **seria** (zwykła), **sport**, **hd** (wzmocniona). Efekty (np. „Wytrzymałość 135%”, „Przyczepność +40% na błocie”) pokazuje karta części.
- **Złomuj** daje kilkadziesiąt monet za część z magazynu (zamontowanej nie da się złomować).
- Garaż i sklep są niedostępne podczas jazdy.

### Stacja paliw

Z garażu: **Stacja paliw**. Tankujesz za **50, 100, 200** zł albo „do pełna”. Silnik pracuje na swoim paliwie (benzyna 8 zł/l, diesel 7 zł/l, wartości w `paliwa.json`). Nowy silnik innego rodzaju zmienia paliwo, na którym jeździ pojazd. Pusty bak oznacza, że próba nie wystartuje („Zatankuj w garażu”). Jeśli nie stać Cię nawet na litr, dostajesz awaryjnie rezerwę za darmo.

### Zatarty silnik

Silnik zużyty w 100% zaciera się i kończy próbę. Do kolejnej próby trzeba go **wymienić** albo zrobić **druciarską naprawę** (garaż): kosztuje 100 zł (kto ma mniej, płaci ile ma) i podnosi zdrowie silnika tylko do 20%. Każdy silnik można naprawić tak jeden raz.

## 7. Zużycie części

Części zużywają się od tego, jak jeździsz, i **zużycie zostaje między próbami** (zapisuje się w przeglądarce). Opisy poniżej mówią, co je przyspiesza:

| Część | Co ją zużywa | Skutek zużycia |
|---|---|---|
| Sprężyny | wiele mocnych ugięć (zmęczenie), uderzenia w odbojnik | do 30% mniejsza sztywność |
| Amortyzatory | praca i przegrzanie (długie wybojowanie) | do 70% mniejsze tłumienie |
| Sprzęgło | poślizg sprzęgła (ruszanie pod górę, jazda na wysokich obrotach), przegrzanie | od 50% zużycia spadek przenoszonego momentu, do 50% |
| Skrzynia | duży moment na niskich biegach, zmiany biegów przy różnicy obrotów, szarpnięcia napędu | do 10% mniej siły, dłuższa przerwa przy zmianie biegu |
| Silnik | obciążenie przy wysokich obrotach, ogranicznik (praca na limicie), przegrzanie, jazda na zbyt niskich obrotach | do 30% mniej mocy; 100% = zatarcie |
| Opony | poślizg (buksowanie, hamowanie), uderzenia w felgę | od 50% zużycia gorsza przyczepność (do 35%); przebicie: miękka opona, 25% gorsza przyczepność, 3× większy opór toczenia |
| Klocki hamulcowe | hamowanie | od 50% zużycia do 40% mniej siły hamowania |
| Płyn hamulcowy | seria hamowań | chwilowy spadek siły do 50% (mija po ostygnięciu) |
| Kierowca | przeciążenia pionowe i wzdłużne powyżej 1,5 g | 100% = koniec próby; regeneruje się po próbie |

Pierwsze 5 sekund próby nic się nie zużywa (lądowanie z wysokości startowej). Typowe żywotności (minuty typowej jazdy do 100%): sprężyna 25, amortyzator 30, sprzęgło 40, opony 30, silnik 60, skrzynia 90, kierowca 10 (na jedną próbę). Części typu „hd” lub „sport” mnożą te czasy, a pojazd może mieć własne mnożniki (np. Ursus: sprzęgło zużywa się szybciej).

Miękkie zawieszenie jest łagodniejsze dla kierowcy (przeciążenie rozkłada się w czasie), ale zużywa się inaczej niż twarde.

## 8. Nawierzchnie i opony

Pod kołem jest zawsze jakaś **nawierzchnia**, która zmienia przyczepność i opór toczenia (w tabeli wartości względem gleby = 1,00):

| Nawierzchnia | Przyczepność (stat./ślizg.) | Sztywność poślizgu | Opór toczenia |
|---|---|---|---|
| gleba | 1,00 / 1,00 | 1,00 | 1,00 |
| piasek | 0,80 / 0,75 | 0,75 | 2,50 |
| błoto | 0,55 / 0,45 | 0,60 | 2,00 |
| skała | 1,25 / 1,15 | 1,20 | 0,80 |
| żwir | 0,90 / 0,85 | 0,90 | 1,40 |
| śnieg | 0,45 / 0,35 | 0,50 | 1,80 |
| lód | 0,15 / 0,10 | 0,35 | 0,60 |
| asfalt | 1,30 / 1,20 | 1,15 | 0,85 |

Każda opona ma własne „czynniki bieżnika” dla nawierzchni. Opona terenowa w błocie lub piasku (np. jodełka błotna do Ursusa) przyczepia się lepiej, ale na twardej glebie czy lodzie bywa gorsza. Na trasach mieszanych opłaca się dobrać oponę do tego, co dominuje.

## 9. Trasy

Kampania odblokowuje trasy po kolei (kolejność w `trasy.json`). Trasy spoza listy są zawsze dostępne. Trasa ma długość (`dlugoscM`) i metę; pasek postępu u góry pokazuje, ile zostało. Parametry testowe w adresie:

| Parametr | Efekt |
|---|---|
| `?nowyzapis` | zacznij od zera |
| `?monety=N` | ustaw monety |
| `?odblokuj` | odblokuj wszystkie pojazdy |
| `?trasy=wszystkie` | odblokuj wszystkie trasy |
| `?litry=N` | ustaw ilość paliwa w baku |
| `?skalapaliwa=X` | skala zużycia paliwa (domyślnie 10) |
| `?nawierzchnie=0` | wszystkie nawierzchnie jak gleba (porównania A/B) |

Zamiast parametrów adresu (np. przy uruchamianiu pliku z dysku) można ustawić stałe na górze `main.js`: `ODBLOKUJ_WSZYSTKIE_POJAZDY = true` (odblokowuje pojazdy z listy `POJAZDY_W_GRZE`) i `MONETY_TESTOWE = liczba` (ustawia monety przy każdym uruchomieniu; `null` = wyłączone). Parametr adresu `?monety=N` ma pierwszeństwo. Po testach przywróć `false` i `null`.

## 10. Porady

- Na stromym podjeździe nie dociskaj gazu na wysokich obrotach: włącz ogranicznik (9 lub 8) albo wrzuć niższy bieg i reduktor.
- Hopki i doły pokonuj wolniej: przy dużej prędkości twardo lądujesz, a to męczy kierowcę i zawieszenie.
- Przed długą trasą zatankuj i sprawdź kafelki zużycia.
- Dobór opon do nawierzchni to często największy wzrost przyczepności.

---

# CZĘŚĆ II – DLA TWÓRCY

## 11. Struktura projektu

| Plik / folder | Rola |
|---|---|
| `index.html`, `style.css` | menu, garaż, sklep, stacja, instrukcja w grze |
| `main.js` | **cała fizyka**, pętla gry, kamera, monety, koniec próby, rozliczenie |
| `skrzynia.js` | skrzynia, reduktor, obroty silnika, krzywa momentu |
| `uszkodzenia.js` | model zużycia i skutki |
| `obciazenia.js` | tylko odczyt: zbiera obciążenia z fizyki do modelu zużycia (i CSV pod Shift+F4) |
| `paliwo.js` | zużycie paliwa |
| `nawierzchnie.js` | tabela nawierzchni i czynniki opon |
| `pojazd.js` | schemat parametrów i wczytywanie pojazdu |
| `stanGracza.js` | monety, pojazdy, magazyn, zamontowane części, katalog części, zapis |
| `ekonomia.js`, `ekonomia.json` | premie, ceny, naprawy |
| `paliwa.json` | ceny i parametry paliw |
| `dzwiek.js` | dźwięk silnika |
| `render/*`, `interface.js`, `ui/*` | rysowanie (teren, auto, koła, HUD) i ekrany menu |
| `teren.js` | teren domyślny |
| `tereny/*.js`, `trasy.json` | trasy i kolejność kampanii |
| `pojazdy/<Folder>/` | pojazd (JSON + grafiki) |
| `czesci/*.json`, `czesci/katalog.json`, `czesci/grafiki/` | części do sklepu |

Zasada: **fizyka jest tylko w `main.js`**. Moduły logiki nie znają DOM-u (oprócz `podlaczDoOkna` w `stanGracza.js`), UI niczego nie zmienia samo: wysyła zdarzenie `gra:zadanie` i dostaje `gra:zadanie-wynik` oraz `gra:stan-gracza`.

## 12. Jednostki

- **Skala:** 50 px = 1 m. Oś Y rośnie w dół (mniejsze `y` = wyżej).
- **Czas:** 1 klatka = 1/60 s. Jeden krok fizyki to 1/24 klatki (**24 podkroki na klatkę**, stała `PODKROKI_NA_KLATKE`). Wartości „na klatkę” (px/klatkę) trzeba mnożyć przez 60.
- **Prędkość:** 1 px/klatkę = 4,32 km/h. Parametr `maxPredkoscObwoduKola` itp. podawane są w px/klatkę.
- **Masa** i **siły** są w jednostkach gry (nie w kg i N). W HUD „kg” to `masa × 171`.
- **Koła:** `kola[0]` = tył, `kola[1]` = przód.

## 13. Plik pojazdu (`pojazdy/<Folder>/pojazd.json`)

**Nazwa folderu** jest identyfikatorem pojazdu w grze (np. `Fiat126p`, `UrsusC330`, `samurai`) i pojawia się w `czesci/*.json` w polu `pasuje` (wielkość liter ma znaczenie!). Pole `id` w pliku jest inną rzeczą (np. do dźwięku).

Układ pliku:

```
id, nazwa, opis
grafika { nadwozie, kolo, szerokosc, wysokosc, przesuniecieY, przesuniecieX?, podglad? }
pojazd, silnik, naped, hamulce, swiat, kola, opony, przyczepnosc, zawieszenie   ← sekcje z parametrami
osie { tyl: {...}, przod: {...} }          ← nadpisania parametrów osiowych
skrzynia {...}  momentSilnika {...}  paliwo {...}  wytrzymalosc {...}  nawierzchnieOpon {...}
```

Nazwy sekcji służą porządkowi pliku: program je spłaszcza. Każdy parametr ma unikalną nazwę, a **brak parametru, literówka albo wartość nie-liczbowa** to błąd wczytywania z czytelnym komunikatem. Parametr `os: true` można nadpisać osobno dla tyłu i przodu w `osie`.

### Parametry (sekcja → nazwa: znaczenie)

**pojazd:** `masa`, `momentBezwladnosci` (większy = mniej chętnie się obraca), `rozstawKol` (odległość koła od środka masy wzdłuż osi auta), `opory` (opór toczenia/powietrza proporcjonalny do prędkości), `wplywStoku` (1 = fizycznie), `momentWPowietrzu` (jak mocno gaz/hamulec obraca auto w locie), `dachWysokosc`, `dachPolDlugosc` (punkty kolizji dachu), `tolerancjaDachu` (klatki, zanim gra się skończy).

**silnik:** `hamowanieSilnikiem` (opcjonalny, domyślnie 0 = brak: ułamek momentu szczytowego, który hamuje auto przy puszczonym gazie; typowo 0,05–0,3), `mocSilnika` (siła napędowa w szczycie momentu), `maxPredkoscWPrzod`, `maxPredkoscWTyl` (bez krzywej momentu), `maxPredkoscObwoduKola` (ogranicznik: moment na kole spada do zera przy tej prędkości obwodowej, px/klatkę; `Infinity` wyłącza), `czasNarastaniaGazu`, `czasOpadaniaGazu` (s).

**naped:** `rozdzialNapeduTyl`, `rozdzialNapeduPrzod` (procenty, suma 100; 100/0 = tylko tył).

**hamulce:** `silaHamowania`, `rozdzialHamowaniaTyl`, `rozdzialHamowaniaPrzod` (suma 100).

**swiat:** `grawitacja`.

**kola (osiowe):** `promienKola`, `momentBezwladnosciKola`, opcjonalnie `promienOdniesienia` (px): promień koła, dla którego podane są `mocSilnika`, `maxPredkoscObwoduKola` i `silaHamowania`. Brak = `promienKola` danej osi (zachowanie jak dotąd). Koło większe od odniesienia: mniejsza siła napędowa i hamowania na gruncie, wyższa prędkość maksymalna na biegu i niższe obroty silnika przy tej samej prędkości jazdy; mniejsze: odwrotnie. Hamulec o danej sile ma więc stały moment i trudniej zablokować nim większe koło.

**opony (osiowe):** `cisnienieOpony`, `szerokoscOpony`, `grubloscOpony` (maksymalne ugięcie opony), `wspSztywnosciOpony`, `sztywnoscFelgi`, `tlumienieOpony`, `dlugoscStykuOdniesienia`, `wplywStykuNaPrzyczepnosc`, `wplywStykuNaSztywnoscPoslizgu`, `oporToczeniaOpony`.

**przyczepnosc (osiowe):** `przyczepnosc` (μ statyczne), `przyczepnoscSlizgowa` (μ w poślizgu), `sztywnoscPoslizgu`, `sztywnoscPoslizguHamulca`.

**zawieszenie (osiowe):** `dlugoscSprezyny`, `skokSprezyny`, `sztywnoscSprezyny`, `tlumienieAmortyzatora`, `sztywnoscOdbojnika`, `tlumienieOdbojnika`, `predkoscRozprezania`.

### Sekcje opcjonalne

**`skrzynia`** (brak = jeden bieg, bez reduktora i przerwy):

| Pole | Znaczenie |
|---|---|
| `przelozeniaBiegow` | lista 1–10 realnych przełożeń, np. `[3.096, 1.597, 1.0]` |
| `biegOdniesienia` | numer biegu (od 1), dla którego obowiązują liczby z reszty pliku (domyślnie ostatni) |
| `przelozenieWsteczne` | domyślnie jak bieg odniesienia |
| `czasZmianyBiegu` | s, przerwa w napędzie (0–3) |
| `biegStartowy` | domyślnie 1 |
| `reduktor` | `{ przelozenie, maxPredkoscZmianyKmh }` albo brak |
| `automat` | `{ obrotyWGore, obrotyWDol }`, domyślnie 0,75 i 0,35 |
| `obrotyJalowe` | 0–0,5, tylko bez `momentSilnika` |

Efektywne przełożenie biegu *i*: `g = przelozenie_i / przelozenie_odniesienia` (razy przełożenie reduktora, jeśli włączony). Dla `g = 1` pojazd zachowuje się dokładnie jak „bez skrzyni”.

**`momentSilnika`** (krzywa): `{ obrotyMaxRpm, obrotyJaloweRpm, punkty: [[obr/min, Nm], ...] }`. Obroty w punktach rosnąco, ostatni punkt najlepiej 0 Nm przy `obrotyMaxRpm` (ogranicznik). Gra **normalizuje krzywą do maksimum = 1**, więc `mocSilnika` to siła w szczycie momentu.

**`paliwo`:** `{ pojemnoscBakuL, rezerwaL, rodzaj: "benzyna"|"diesel", jalowyLNaH, bsfcGNaKWh?, mocBezKrzywejKW? }`. Pojazd bez sekcji nie zużywa paliwa.

**`nadwozie`** (bryła nadwozia, patrz krok C; brak sekcji = obrys domyślny): `{ przeswit, obrys }`.
- `przeswit` (px, ≥ 0): odległość najniższego punktu nadwozia od ziemi, gdy koła stoją na płaskim, poziomym terenie. Brak = 0,6 × średni promień koła. To jedyny parametr, który ustala wysokość nadwozia nad ziemią.
- `obrys`: lista co najmniej 3 punktów `[lx, hy]` (`lx` do przodu od środka masy, `hy` w górę od najniższego punktu; najniższy punkt jest przesuwany do `hy = 0` automatycznie). Kształt i prześwit są niezależne. Brak = prostokąt między kołami, od spodu do dachu (`dachWysokosc`).
- Prześwit nominalny liczy gra z ugięcia sprężyn i opon pod ciężarem; panel F3 pokazuje obok niego wartość zmierzoną (przy aucie pochylonym, np. Ursus z różnymi kołami, różnią się o kilka px). Podgląd: Shift+F10.

**`zabudowaKol`** (rozmiary kół i limity nadkoli; opcjonalna, osobna od sekcji `kola` z parametrami fizycznymi; patrz `kola.js`):

```json
"zabudowaKol": {
  "seryjne":      { "przod": {"szerokoscMm": 205, "profilProc": 70, "felgaCale": 15}, "tyl": {"szerokoscMm": 205, "profilProc": 70, "felgaCale": 15} },
  "felgaMinCale": 15,
  "nadkole":      { "maxSrednicaMm": 703, "maxSzerokoscMm": 215 },
  "nadkoleZLiftem": { "liftCm": 5, "maxSrednicaMm": 733, "maxSzerokoscMm": 235 }
}
```
- `felgaMinCale` i `nadkole` mogą być jedną wartością dla obu osi albo `{ "przod": ..., "tyl": ... }` (np. ciągnik).
- Opona pasuje, gdy jej średnica osadzenia = średnica felgi, felga nie jest mniejsza niż `felgaMinCale`, a średnica koła i szerokość opony mieszczą się w `nadkole` (z tolerancją 1 mm; z zestawem podnoszącym obowiązuje `nadkoleZLiftem`).
- Geometria opony z rozmiaru: średnica [mm] = felga·25,4 + 2·szerokość·profil/100, promień [px] = średnica/2/20. Seryjne rozmiary muszą mieścić się we własnych limitach pojazdu, inaczej wczytanie zgłasza błąd danych.
- Sekcja służy do sprawdzania zgodności przy montażu opon z rozmiarem (patrz rozdział 16). `maxSzerokoscMm` można pominąć (brak limitu szerokości, np. ciągnik z odwróconą felgą).

**`komoraSilnika`** i **`rozkladMasy`** (od 1.3a; opcjonalne; patrz `silnik.js`):

```json
"komoraSilnika": { "maxDlugoscMm": 650, "maxSzerokoscMm": 700, "maxWysokoscMm": 750, "mocowanie": ["samochodowe"], "polozenieXMm": 100 },
"rozkladMasy":   { "tylProc": 45, "wlaczone": false }
```
- `komoraSilnika` = ile miejsca ma silnik i jakie mocowanie przyjmuje (`samochodowe`, `ciagnikowe`). **Brak sekcji = pojazd przyjmuje tylko swój silnik fabryczny.** `polozenieXMm` = punkt mocowania silnika względem środka geometrycznego pojazdu (+ = w stronę przodu); używane od 1.3c.
- `rozkladMasy.tylProc` = jaki procent masy pojazdu (w stanie seryjnym, z silnikiem fabrycznym) leży na tylnej osi.
- `rozkladMasy.wlaczone` (domyślnie `false`) = włącznik środka ciężkości z rozkładu masy (1.3c). **`false`: fizyka jak dotąd (środek ciężkości w środku rozstawu osi, obciążenie osi po połowie).** `true`: środek ciężkości wynika z `tylProc`, a przy wymianie silnika także z jego masy i położenia. Włącz dopiero po sprawdzeniu zawieszenia narzędziem `autkoDev.statyka()` (patrz `docs/INSTRUKCJA_DEVTOOLS.md`). Wymaga też `komoraSilnika` i silnika fabrycznego (`fabrycznaDla`) w katalogu części.

**`wytrzymalosc`:** mnożniki żywotności części pojazdu (> 0, 1 = bazowo): `sprezyna`, `tlumik`, `sprzeglo`, `skrzynia`, `silnik`, `klocki`, `opona`, `oponaUderzenia`, `kierowca`.

**`nawierzchnieOpon`** (oraz `osie.<os>.nawierzchnie`): czynniki opon pojazdu na nawierzchniach, np. `{ "blotko": { "przyczepnosc": 1.2 } }`. Pola: `przyczepnosc` (skrót: statyczna i ślizgowa naraz), `przyczepnoscStatyczna`, `przyczepnoscSlizgowa`, `sztywnoscPoslizgu`, `oporToczenia`; zakres 0,1–5, brak = 1. Szczegóły: `instrukcja-opony-nawierzchnie.md`.

## 14. Fizyka: skąd się bierze ruch

Wszystko dzieje się w funkcji `krokFizyki(dt)` w `main.js` (dt w klatkach, 1/24 klatki w jednym wywołaniu). Poniżej kolejność obliczeń.

### 14.1. Gaz i obroty silnika

1. **Pedał:** `auto.gaz` rośnie od 0 do 1 w czasie `czasNarastaniaGazu` (s), opada w `czasOpadaniaGazu`. Tak samo `auto.wsteczny`.
2. **Przekładnia** (`aktualizujPrzekladnie`): obroty silnika to liczba 0–1 (`obroty` = rpm / `obrotyMaxRpm`).
   - Obroty z kół: `obrotyKol = prędkośćObwodowaNapędzanychKół · g / maxPredkoscObwoduKola` (obwód średnia ważona `udzialNapedu` osi).
   - Obroty „na gazie”: `wolne = jałowe + gaz · (1 − jałowe) · 0,35` (w luzie i podczas zmiany biegu współczynnik 1, czyli silnik kręci się swobodnie).
   - Cel: `max(obrotyKol, wolne)`, a obroty doganiają cel z bezwładnością (stała czasowa 0,10 s w górę, 0,25 s w dół).
3. Napęd jest odcięty w **luzie** i podczas **przerwy** na zmianie biegu.

### 14.2. Siła napędowa

```
mom   = momentWzgledny(krzywa, obroty)            (0…1, krzywa znormalizowana)
sila  = gaz · mocSilnika · g · mom                (z krzywą momentu)
sila  = gaz · mocSilnika · g · max(0, 1 − vx / (maxPredkoscWPrzod / g))   (bez krzywej)
```

Wstecz analogicznie z `wsteczny` i znakiem minus. Siła jest **zerowa, gdy wciśnięty jest hamulec** (hamulec ma pierwszeństwo). Potem:

```
sila *= limFaktor                 ogranicznik obrotów gracza (klawisze 9/8)
sila *= wspNapedu · montazMoc · mocFaktorPaliwa
```

- `wspNapedu` – sprzęgło, skrzynia i silnik po zużyciu (`uszkodzenia.js`, 1 = bez zużycia).
- `montazMoc` – mnożnik `mocSilnika` z zamontowanej części.
- `mocFaktorPaliwa` – spada do 0 po wyczerpaniu paliwa (przez 4 s).

### 14.3. Podział na koła i ogranicznik obwodu

Każde koło dostaje `sila · udzialNapedu` (udział osi z `rozdzialNaped*`/100). Moment na kole (z promieniem odniesienia, który domyślnie równa się promieniowi koła):

```
momentNaKole = sila · udzialNapedu · promienOdniesienia · ogranicznik
obwód        = omega · promienOdniesienia
ogranicznik  = 1 − obwód / maxObwod   (w ostatnich 3% przy krzywej momentu; liniowo w całym zakresie bez krzywej)
maxObwod     = maxPredkoscObwoduKola / g
```

Dzięki temu na niższym biegu (większe `g`) siła rośnie, a limit prędkości maleje. Siła na gruncie to moment podzielony przez rzeczywisty promień koła, więc większe koło daje mniejszą siłę, a obroty silnika wynikają z `omega · promienOdniesienia`.

### 14.3b. Hamowanie silnikiem

Przy puszczonym gazie obracany przez koła silnik hamuje auto, jeśli w `silnik` jest `hamowanieSilnikiem` > 0:

```
ham = hamowanieSilnikiem · mocSilnika · g · (0,4 + 0,6 · min(1,5; obrotyZKół)) · rampa · (1 − pedał)
rampa = clamp((obrotyZKół − obrotyJałowe) / 0,1; 0; 1)
sila −= znak(prędkość kół) · ham · wspNapedu
```

Działa na osiach z napędem (przez `udzialNapedu`), tylko na biegu (nie w luzie ani w przerwie zmiany biegu) i bez naciśniętego hamulca; maleje liniowo z pedałem gazu. Moment rośnie z obrotami, a przez `g` na niskim biegu (z reduktorem) hamuje mocno, na wysokim słabo. Nie wlicza się do obciążenia i zużycia silnika, a spalanie spada do biegu jałowego. Tuning (zjazd 25%, 1. bieg): Samurai z reduktorem ok. 0,15–0,2, Ursus ok. 0,05–0,1; Fiat ma tak małą `mocSilnika`, że potrzebuje wyższych wartości.

### 14.4. Nacisk koła na teren (zawieszenie + opona)

Koło nie ma masy. Dla każdego koła w każdym kroku:

1. **Długość zawieszenia** `d`: grunt może ją skrócić od razu, rozprężać się może tylko z prędkością `predkoscRozprezania`.
2. **Całkowite ściśnięcie** `X = dlugoscSprezyny − d` dzieli się na ugięcie **zawieszenia** (`sc`) i **opony** (`delta`): `X = sc + delta`.
3. Obie sprężyny dźwigają tę samą siłę `F`. `delta` znajdowane jest **połowieniem przedziału** (24 iteracje) z warunku równości sił:
   ```
   siła opony       = kOpony · delta + sztywnoscFelgi · max(0, delta − grubloscOpony) + tlumienieOpony · d(delta)/dt
   kOpony           = cisnienieOpony · szerokoscOpony · wspSztywnosciOpony
   siła zawieszenia = sztywnoscSprezyny · sc  + (odbojnik, gdy sc > skokSprezyny)  + tlumienieAmortyzatora · v
   ```
4. `F = siła zawieszenia` (nie mniej niż 0: sprężyna tylko pcha). To jest **nacisk koła**.

Zawieszenie pracuje prostopadle do osi nadwozia (`cosOgr = max(cos kąta, 0.7)`).

### 14.5. Styk z terenem

`gruntPodKolem` szuka najniższego punktu „obwiedni”: dla 11 punktów terenu pod kołem (co `promień/5`) liczy, jak nisko może zejść środek koła. Przy ostrych uskokach dokłada dokładny narożnik (bisekcja), a styków może być **dwa** (np. narożnik i podłoga). Każdy styk ma **wagę** (proporcjonalną do penetracji) i własne nachylenie, wyliczone z geometrii koła (a nie z terenu), dzięki czemu na krawędzi nie ma nieskończonego nachylenia. Nachylenie jest wygładzane (zmiana najwyżej 0,15 na podkrok).

**Ściany** (F12/F2): gdy punkt terenu leży wyżej niż oś koła, nie podnosi osi, tylko działa jako ściana: siła normalna ze sztywnością i tłumieniem, plus tarcie pionowe (koło „wspina się”).

### 14.6. Tarcie (przyczepność) i poślizg

Dla każdego styku:

```
poślizg      = omega · promienKola − prędkośćTerenu          (>0: koło kręci się szybciej niż jedzie)
prędkośćTerenu = rzut prędkości auta na styczną do terenu
zadana siła  = sztywnoscPoslizgu · mnożniki · waga · poślizg
nacisk       = F · waga · dlStycznej
maxStatyczne = przyczepnosc          · mnożnikStyku · nacisk · (nawierzchnia · opona)
maxŚlizgowe  = przyczepnoscSlizgowa  · mnożnikStyku · nacisk · (nawierzchnia · opona)
```

- Gdy `|zadana| > maxStatyczne`, styk przechodzi w **poślizg** i trzyma słabiej (`maxŚlizgowe`). Wraca do przyczepności dopiero, gdy żądana siła spadnie poniżej limitu ślizgowego (**histereza**, żeby nie drgało).
- `tarcie = clamp(zadana, −max, +max)`.
- `mnożnikStyku = (dlugośćStyku / dlugoscStykuOdniesienia)^wplyw…`: dłuższy styk (miękka, ugięta opona) trzyma lepiej.
- **Zablokowane koło** (hamulec trzyma je w miejscu) ma sztywność `sztywnoscPoslizguHamulca` (nie więcej niż 3 × masa), dzięki czemu auto nie pełza po stoku.
- **Nawierzchnia** (`mat.*`) i **bieżnik opony** (`cS, cG, cK, cO`) mnożą przyczepność, sztywność poślizgu i opór toczenia dla materiału pod danym stykiem.
- **Ogranicznik przeregulowania tarcia** (F11): koło ma małą bezwładność, więc suma tarcia nie może przekroczyć wartości, która w tym podkroku **zeruje poślizg**. Zapobiega drganiom (chatter) i „wystrzeliwaniu” nadwozia.

### 14.7. Obrót koła

```
omega += ( momentNaKole − tarcie · promienKola − oporToczenia ) / momentBezwladnosciKola · dt
oporToczenia = F · oporToczeniaOpony · oporNawierzchni · delta · promienKola · tanh(omega / 0,05)
```

Potem **hamulec** (`hamujKolo`): `omega` maleje o `silaHamowania · udzialHamowania · promienOdniesienia / momentBezwladnosciKola · dt` (moment hamulca nie zależy od rzeczywistego promienia koła), ale nie poniżej zera (koło się blokuje). Działa także na koło w powietrzu.

Tarcie jest więc **jedyną siłą, która popycha auto do przodu**: silnik kręci kołem, a poślizg koła względem terenu daje siłę tarcia ograniczoną przez `μ · nacisk`.

### 14.8. Siły na nadwozie

Dla każdego koła, w każdym styku:

```
siła normalna (prostopadle do terenu):   fy = −F ,   fx = F · nachylenie · wplywStoku
siła tarcia (wzdłuż terenu):             fx += tarcie / dlStycznej ,   fy += tarcie · nachylenie / dlStycznej
```

Razem z oporami i grawitacją:

```
Fx = −opory · vx · masa  + Σ fx
Fy =  masa · grawitacja  + Σ fy
M  =  Σ ( rx · fy − ry · fx )          (moment względem środka masy, rx, ry = położenie koła względem niego)
```

Całkowanie to **semi-implicit Euler**: najpierw prędkości (`vx += Fx/masa · dt`, `vy`, `omega += M/I · dt`), potem pozycje i kąt. W powietrzu (żadne koło nie dotyka) gaz obraca auto o `momentWPowietrzu` (przód w górę), wsteczny w drugą stronę, a obrót powoli wygasa (1% na klatkę).

### 14.8b. Bryła nadwozia (kolizja obrysu z terenem)

Włączana stałą `NADWOZIE_KOLIZJE` w `main.js` albo klawiszem Shift+F7. Dla każdego punktu kontaktu obrysu (wierzchołki i punkty co ok. 8 px na krawędziach), który leży poniżej terenu:

```
wnikanie   = (y punktu − wysokość terenu) / √(1 + nachylenie²)         (wzdłuż normalnej terenu)
m_ef       = 1 / (1/masa + (ramię)² / momentBezwladnosci)               (masa efektywna w kierunku normalnej)
Fn         = ω0² · m_ef · wnikanie + 2ζ · ω0 · m_ef · (−vn, tylko gdy punkt wnika)      (Fn ≥ 0)
Ft         = −clamp( NADWOZIE_TARCIE_LEPKIE · m_ef,styczna · vt , ±μ · Fn )
μ          = NADWOZIE_TARCIE · przyczepnoscSlizgowa nawierzchni pod punktem
```

Siła `Fn·n + Ft·t` dodaje się do `Fx`, `Fy`, a moment do `M` jak siły kół. Stałe w `main.js`: `NADWOZIE_CZESTOSC` (ω0, 3), `NADWOZIE_TLUM_WZGL` (ζ, 0,8), `NADWOZIE_TARCIE` (0,5), `NADWOZIE_TARCIE_LEPKIE` (3). Ponieważ sztywność wynika z masy efektywnej, kontakt jest stabilny w każdym pojeździe; zbyt duże ω0 (powyżej ok. 5) grozi drganiami. Auto zawieszone na brzuchu nie kończy próby; dach nadal kończy ją po `tolerancjaDachu` klatek jak dotąd. Wyłączony przełącznik = fizyka identyczna jak w 1.0.

### 14.9. Paliwo

```
przepływ [l/h] = ( jalowyLNaH + bsfc · P[kW] / (1000 · gęstość) ) · skala · mnożnikCzęści
P              = moment[Nm] · ω[rad/s]       (moment z krzywej × gaz × mnożnik mocy, obroty z przekładni)
```

`skala` = `SKALA_PALIWA` (10 w `main.js`): przy 1 zużycie jest realistyczne, przy 10 pełny bak starcza na ok. 30 min ciągłej jazdy. Pusty bak: `mocFaktor` spada do 0 przez `PALIWO_OPARY_S` (4 s), potem koniec próby.

### 14.10. Koniec próby i rozliczenie

W każdym podkroku `sprawdzKolizjeNadwozia` sprawdza trzy punkty dachu względem terenu (wywrotka po `tolerancjaDachu` klatek), a raz na klatkę sprawdzane są: meta, zdrowie kierowcy, zatarcie silnika i paliwo. `rozliczPrzejazd` liczy premie (`ekonomia.js`), zapisuje wynik trasy, zużycie części i monety, a następnie wysyła `gra:koniec-proby`.

## 15. Model zużycia (`uszkodzenia.js`, `obciazenia.js`)

`obciazenia.js` **tylko odczytuje**: z 24 podkroków każdej klatki zbiera szczyty, energie (siła · px) i czasy, i przekazuje je modelowi zużycia. Model nie zmienia fizyki, tylko liczy zużycie `D` (0–1) i na granicy klatki podmienia **współczynniki** parametrów osi (sztywność sprężyny, tłumienie, siła hamulca, przyczepność i ciśnienie opony, opór toczenia) oraz siłę napędową.

Stałe i opisy wszystkich parametrów są w `PARAMETRY_DOMYSLNE` na początku `uszkodzenia.js` (żywotności, progi, skutki).

Skrót mechanizmów:

- **Sprężyna:** zmęczenie metodą Minera (liczba cykli do zniszczenia zależy od amplitudy do potęgi −5) i osobny składnik udarowy od uderzeń w odbojnik.
- **Amortyzator:** energia tłumika (z filtrem pików) i „temperatura” (stygnięcie 10 s).
- **Sprzęgło:** energia poślizgu sprzęgła (różnica obrotów silnik–koła ponad 15%) i przegrzanie.
- **Skrzynia:** zębatki (`(L/Lref)^3`, L = moment × przełożenie), synchronizatory (różnica obrotów przy zmianie biegu) i udary (nagłe tarcie napędzanych kół).
- **Silnik:** `moment · obroty²`, czas na ograniczniku (>97% obrotów), jazda na zbyt niskich obrotach, przegrzanie (stygnięcie 20 s).
- **Hamulce:** energia hamowania osi (klocki) i „temperatura” płynu (stygnięcie 90 s).
- **Opony:** energia poślizgu (bieżnik) i uderzenia w felgę (przebicie).
- **Kierowca:** `Σ (g − 1,5)² · czas` z filtrowanego przeciążenia, regeneracja po próbie.

Żywotność całkowita to iloczyn: bazowa żywotność × mnożnik `wytrzymalosc` pojazdu × mnożnik `efekty.wytrzymalosc` zamontowanej części (części `hd` i `sport` zwykle ją podnoszą).

## 16. Pliki części (`czesci/<id>.json`)

Wzór: `czesci/_wzor-czesci.json`. Każda część to osobny plik, a jej `id` (litery, cyfry, `_`) musi być wpisany w `czesci/katalog.json` na liście `czesci`.

```json
{
  "id": "silnik_hd",
  "kod": "KOD-1",
  "slot": "silnik",
  "nazwa": "Nazwa w sklepie",
  "klasa": "seria",
  "cena": 900,
  "zlom": 150,
  "pasuje": ["Fiat126p", "samurai"],
  "opis": "Krótki opis (bez efektów, UI generuje je z pola efekty).",
  "grafika": "czesci/grafiki/silnik_hd.png",
  "efekty": {
    "wytrzymalosc": 1.35,
    "parametry": { "mocSilnika": 1.05 },
    "ulepszenia": {},
    "paliwo": { "rodzaj": "diesel", "mnoznikZuzycia": 0.9 },
    "nawierzchnie": { "blotko": { "przyczepnosc": 1.5 } }
  }
}
```

| Pole | Reguły |
|---|---|
| `slot` | jeden z 13: `silnik`, `skrzynia`, `sprzeglo`, `sprezynaPrzod`, `sprezynaTyl`, `amortyzatorPrzod`, `amortyzatorTyl`, `oponaPrzod`, `oponaTyl`, `hamulecPrzod`, `hamulecTyl`, `hamulecPlyn`, `kierowca` |
| `klasa` | `seria`, `sport`, `hd` (domyślnie `seria`) |
| `cena`, `zlom` | monety ≥ 0 |
| `pasuje` | niepusta lista **nazw folderów pojazdów** (wielkość liter!) albo `["*"]` (wszystkie) |
| `grafika` | ścieżka **względem `index.html`**, np. `czesci/grafiki/<id>.png` (256×256 px, PNG) |
| `efekty.wytrzymalosc` | mnożnik żywotności części (1 = bazowo) |
| `efekty.parametry` | mnożniki parametrów dozwolonych dla slotu (patrz niżej) |
| `efekty.ulepszenia` | `trwaloscKlockow`, `odpornoscPlynu` (hamulce) |
| `efekty.paliwo` | tylko slot `silnik`: `rodzaj`, `mnoznikZuzycia` |
| `efekty.nawierzchnie` | tylko sloty opon: czynniki na nawierzchniach (zakres 0,1–5) |

Parametry mnożone przez część w danym slocie: `silnik` → `mocSilnika`; `sprezyna*` → `sztywnoscSprezyny`; `amortyzator*` → `tlumienieAmortyzatora`; `opona*` → `przyczepnosc`, `przyczepnoscSlizgowa`, `cisnienieOpony`, `oporToczeniaOpony`; `hamulec*` → `udzialHamowania`. Wartość ≤ 0 lub parametr spoza listy to błąd (część nie wczyta się, błąd widać w konsoli).

**Opona z rozmiarem** (sloty `oponaPrzod`, `oponaTyl`; krok 1.2a): część może podać `rozmiar` i dalej:

```json
{ "id": "opona_mt_215_75_r15_tyl", "slot": "oponaTyl", "nazwa": "Opona M/T 215/75 R15", "klasa": "hd", "cena": 260, "zlom": 26, "pasuje": ["*"],
  "rozmiar": { "szerokoscMm": 215, "profilProc": 75, "felgaCale": 15 },
  "rodzina": { "rozmiarRef": { "szerokoscMm": 205, "profilProc": 70, "felgaCale": 15 }, "przyczepnosc": 3, "oporToczeniaOpony": 0.005, "cisnienieOpony": 2,
               "wspSztywnosciOpony": 0.0056, "wplywStykuNaPrzyczepnosc": 0.3, "momentBezwladnosciKola": 26.4, "dlugoscStykuOdniesienia": 16, "sztywnoscFelgi": 1.8 },
  "efekty": { "wytrzymalosc": 1.3, "nawierzchnie": { "blotko": { "przyczepnosc": 1.3 } } } }
```
- `rozmiar` + `rodzina`: geometria wynika z rozmiaru, a parametry fizyczne skalują się z rozmiarem względem `rozmiarRef` rodziny (patrz `kola.js`). `parametry` (opcjonalnie) podają wartości jawne, które nadpisują wynik, np. dla opony seryjnej z wartościami z pliku pojazdu. Dozwolone klucze: `promienKola`, `szerokoscOpony`, `grubloscOpony`, `momentBezwladnosciKola`, `dlugoscStykuOdniesienia`, `przyczepnosc`, `przyczepnoscSlizgowa`, `oporToczeniaOpony`, `cisnienieOpony`, `wspSztywnosciOpony`, `wplywStykuNaPrzyczepnosc`, `sztywnoscFelgi`.
- Zamontowana opona z rozmiarem **zastępuje** te parametry osi (wartości z pliku pojazdu dotyczą tylko opony fabrycznej). `efekty.parametry` i `efekty.nawierzchnie` działają jak dotąd, jako mnożniki na wierzchu.
- **Przełożenie zostaje seryjne.** `promienOdniesienia` liczy się z koła fabrycznego pojazdu, więc większa opona daje wyższe przełożenie: słabsze przyspieszenie, wyższa prędkość maksymalna i trudniejsze zablokowanie koła hamulcem.
- **Auto stoi wyżej.** Zawieszenie jest zamocowane na wysokości środka masy, więc większe koło podnosi nadwozie o różnicę promieni. Obrys nadwozia i `przeswit` są liczone dla kół seryjnych, więc realny prześwit rośnie o tę różnicę (mniejsze koło: maleje).
- **Zgodność przy montażu** (sekcja pojazdu `zabudowaKol`): opona o innej średnicy osadzenia niż felga seryjna, za duża dla nadkola albo felga poniżej minimum jest odrzucana (`Ta opona nie pasuje: ...`). W migawce dla UI część dostaje `pasujeDoAktywnego: false`, `powodNiezgodnosci` (tekst) i `rozmiar`.

Wersja bez pliku: **część fabryczna** (`fabryczna:<pojazd>:<slot>`), każdy pojazd startuje z kompletem takich części.

### 16.x Opony i felgi niezależne od osi (od 1.2b)

- `"slot": "opona"` albo `"slot": "felga"` = część na dowolną oś (komplet na jedną oś). Gracz wskazuje oś przy montażu (`os: "przod" | "tyl"`). Stare pliki z `oponaPrzod` / `oponaTyl` działają dalej, tylko na swojej osi.
- Opona: `rozmiar {szerokoscMm, profilProc, felgaCale}` jak dotąd. Felga: `"rozmiar": {"felgaCale": 16}` (tylko średnica w calach; masa i inne parametry w 1.2d).
- Opona pasuje do felgi, gdy mają tę samą średnicę osadzenia, a koło mieści się w limitach pojazdu (`zabudowaKol`: `felgaMinCale`, nadkole). Opony i felgi fabryczne zostają na swojej osi (ich rozmiar to `zabudowaKol.seryjne`).
- Felgę o innej średnicy niż założona opona montuje się razem z pasującą oponą: zadanie `zamontuj-kolo` (`felgaInstancjaId`, `oponaInstancjaId`, `os`) – albo obie, albo żadna.
- Pole opcjonalne `"wSklepie": false` ukrywa część w sklepie, ale zostawia ją w katalogu (stare zapisy nadal ją znają). Użyte dla zdublowanych opon przód/tył (`opona_tyl_seria`, `opona_tyl_mt`).
- Zapis gry ma wersję 2 (dodane sloty `felgaPrzod`, `felgaTyl`; migracja z wersji 1 dodaje fabryczne felgi).

### 16.y Wygląd koła złożonego (od 1.2c)

- Koło fabryczne rysuje się z `kola.png`. Po wymianie opony lub felgi koło jest składane: opona to pierścień rysowany proceduralnie, felga to obraz.
- Opona: `"bieznik": {"styl": "seria|mt|jodelka|zima|piasek|obraz", "grafika": "plik.png"}` (`grafika` tylko dla `obraz`).
- Felga: `"grafikaKola": "plik.png"` – kwadratowy PNG z przezroczystością, widok na wprost, krawędź felgi dotyka brzegu obrazu, środek obrazu = oś, bez opony i cienia (np. 512x512). Brak = felga zastępcza.
- Pojazd (opcjonalnie): `"grafika": {"felga": "felga.png", "bieznik": "mt"}` – wygląd części fabrycznej, gdy wymieniona jest tylko druga część.
- Podgląd stylów: otwórz `tests/render/arkusz.html`.

### 16.z Masa, części fabryczne i zestawy podnoszące (od 1.2d)

- `"masa": 11.5` (kg, jedna sztuka) w oponie i feldze. Moment bezwładności koła osi skaluje się o (masa·promień²) zamontowanych części względem fabrycznych; koło fabryczne daje mnożnik 1.
- `"fabrycznaDla": {"pojazd": "samurai", "osie": ["przod", "tyl"]}` oznacza oponę lub felgę fabryczną pojazdu (rozmiar i masa odniesienia do skalowania momentu; koło z takich części rysuje się z `kola.png`). Można je kupić w sklepie i założyć na dowolną pasującą oś.
- Zestaw podnoszący: `"slot": "lift", "lift": {"liftCm": 5}`. Podnosi nadwozie o liftCm/2 px (1 px = 20 mm) względem osi; limity nadkola bierze ze stopnia `zabudowaKol.nadkoleZLiftem` o tym samym `liftCm`: `[{"liftCm": 5, "maxSrednicaMm": 820, "maxSzerokoscMm": 235}, ...]` (może być też pojedynczy obiekt). Nie da się zdjąć zestawu, gdy opony przestałyby się mieścić.
- Zapis gry ma wersję 3 (slot `lift`).

### 16.ź Silnik jako część (od 1.3a)
Część w slocie `silnik` może zawierać dane silnika (wszystkie pola razem; stare silniki bez nich działają jak dotąd, tylko mnożą wytrzymałość i moc):
```json
"masa": 92, "wymiary": {"dlugoscMm": 560, "szerokoscMm": 600, "wysokoscMm": 640}, "srodekMasy": {"xMm": 20},
"mocowanie": "samochodowe", "rodzajPaliwa": "benzyna",
"silnik": {"obrotyMaxRpm": 6500, "obrotyJaloweRpm": 850, "momentSilnika": [[850,70],[3500,100],[6500,0]],
           "hamowanieSilnikiem": 0.5, "czasNarastaniaGazu": 1, "czasOpadaniaGazu": 0.5, "jalowyLNaH": 0.9}
```
- Silnik fabryczny pojazdu to część z `"fabrycznaDla": {"pojazd": "samurai", "osie": []}`: gra używa wtedy danych z pliku pojazdu (zachowanie bez zmian), a część jest do kupienia jak każda inna.
- Silnik z części podmienia: krzywą momentu i obroty (a z nich obroty jałowe skrzyni), moc (mnożnik = szczytowy moment nowego / fabrycznego), `hamowanieSilnikiem`, narastanie i opadanie gazu, limit prędkości kół (proporcjonalnie do obrotów maksymalnych) i spalanie na biegu jałowym.
- Dopasowanie: wymiary ≤ `komoraSilnika` pojazdu i `mocowanie` z listy komory; inaczej montaż jest odrzucany komunikatem np. „Ten silnik nie pasuje: długość 640 mm > 580 mm”. Silnik fabryczny pojazdu pasuje zawsze.
- Paliwo wynika z silnika (`rodzajPaliwa`). Montaż silnika na inne paliwo opróżnia bak; w migawce dla UI silnik ma pole `ostrzezenie` do pokazania przed montażem.
- Masa silnika zmienia masę pojazdu (1.3b). Położenie silnika (`komoraSilnika.polozenieXMm` + `srodekMasy.xMm`, w mm od środka rozstawu osi, `+` = ku przodowi) wchodzi do fizyki w 1.3c.

### 16.ż Środek ciężkości i środek geometryczny (od 1.3c)
- **Środek geometryczny** = środek rozstawu osi. Od niego liczone są `rozstawKol`, `przesuniecieX/Y` grafiki, obrys, dach i komora silnika.
- **Środek ciężkości** = punkt, wokół którego liczona jest fizyka (`auto.x`, `auto.y`). Dla pojazdu bez włączonego rozkładu masy leży w środku geometrycznym (zachowanie sprzed 1.3c).
- Po włączeniu (`rozkladMasy.wlaczone`): seria `xCM = R·(1 − 2p)`, gdzie R to `rozstawKol`, a p = `tylProc`/100. Nadwozie bez silnika ma masę z JSON minus masa silnika fabrycznego. Silnik z części dokłada swoją masę w swoim miejscu i środek ciężkości przesuwa się zgodnie z równaniem momentów.
- Koła są mocowane w odległościach `R + xCM` (tył) i `R − xCM` (przód) od środka ciężkości; rozstaw osi się nie zmienia. Grafika, obrys i dach są przesuwane o `−xCM`, więc na ekranie nic się nie przesuwa. Obciążenie statyczne osi: tył `(R − xCM)/2R`, przód `(R + xCM)/2R`.
- Moment bezwładności: moment z pliku pojazdu jest dobrany pod grę (promień bezwładności ok. 12 px), więc nie sumujemy go ze Steinerem wprost. Zmianę liczymy względnie modelem fizycznym (nadwozie o promieniu bezwładności 0,3 rozstawu osi plus silnik w swoim miejscu) i stosujemy jako mnożnik momentu z pliku. Silnik fabryczny nie zmienia momentu.
- Wysokość środka ciężkości zostaje na linii mocowania (liczymy tylko poziomo). Paliwo nie zmienia masy.

### 16.ć Łańcuchy na koła (od 1.4a)

Część w slocie `"lancuch"` (na dowolną oś; gracz wybiera oś w garażu, każda oś ma własny łańcuch). Dopasowanie po rozmiarze opony założonej na osi, więc część może pasować do wielu rozmiarów:

```json
{ "id": "lancuch_terenowy_r14_16", "slot": "lancuch", "nazwa": "Łańcuchy terenowe", "klasa": "sport", "cena": 900, "zlom": 90, "pasuje": ["*"],
  "lancuch": {
    "rozmiar": { "felgaCale": [14, 15, 16], "szerokoscMm": { "min": 155, "max": 205 }, "profilProc": { "min": 55, "max": 80 } },
    "masaKg": 4.0, "wytrzymalosc": 1.0,
    "przyczepnosc": { "snieg": 1.38, "lod": 1.65, "asfalt": 0.78 },
    "drgania": { "asfalt": 1.7 }, "zuzycie": { "asfalt": 2.0 }, "obciazenie": { "asfalt": 2.0 } } }
```

- `rozmiar.felgaCale` (lista średnic felg) i `rozmiar.szerokoscMm` (min–max) są wymagane; `profilProc` jest opcjonalny (brak = dowolny profil).
- Rozmiar (od 1.4e): `srednicaMm: {min,max}` = zakres średnicy zewnętrznej opony (felga·25,4 + 2·szerokość·profil/100); może być jedynym warunkiem albo łączyć się z `felgaCale` + `szerokoscMm` (+ `profilProc`). Zakresy różnych łańcuchów mogą na siebie zachodzić.
- Tabele po nawierzchniach (`gleba, piasek, blotko, skala, zwir, snieg, lod, asfalt`; brak wpisu = neutralnie): `oporToczenia` (od 1.4e, mnożnik oporu toczenia opony, > 1 = łańcuch hamuje), `przyczepnosc` (mnożnik przyczepności opony), `drgania` (amplituda), `zuzycie` (tempo zużycia), `obciazenie` (ryzyko zerwania). `przyczepnosc` działa w fizyce od 1.4b (mnożnik przyczepności statycznej i ślizgowej opony na danej nawierzchni, brak wpisu = ×1). `zuzycie` (mnożnik tempa zużycia) i `obciazenie` (obciążenie mechaniczne, ryzyko zerwania) działają od 1.4c; `drgania` działają od 1.4d; od 1.4f wpis tabeli to **amplituda „bicia koła” w pikselach** przy prędkości ok. 40 km/h (np. 0,19 = asfalt lekkiego łańcucha), przeliczana przez mnożnik prędkości (0 poniżej ok. 10 km/h, 2× od ok. 70 km/h), limit 1,5 px; **brak wpisu w `drgania` = brak drgań** (wyjątek od reguły „brak wpisu = neutralnie”). Drgania wchodzą w zawieszenie i zużywają tłumik istniejącym modelem. `wytrzymalosc` mnoży żywotność i próg zerwania. Zerwany łańcuch jest utracony (bez naprawy i bez zwrotu do magazynu); parametry żywotności są w `uszkodzenia.js` (`zywotnoscLancuchaMin`, `lancuchObciazenieProg`, …).
- Zmiana opony na osi z łańcuchem jest możliwa tylko na oponę, do której łańcuch pasuje; inaczej najpierw trzeba zdjąć łańcuch (zamontować „Bez łańcucha” z magazynu).
- Testy: `node tests/lancuchy-1.4a.test.mjs`, `node tests/fizyka/lancuchy-przyczepnosc.test.mjs`, `node tests/fizyka/lancuchy-zuzycie.test.mjs`, `node tests/fizyka/lancuchy-drgania.test.mjs`, `node tests/lancuchy-1.4e.test.mjs`, `node tests/fizyka/lancuchy-opor.test.mjs`.

### 16.ś Przyczepy i holowanie (od 1.5a; dane i walidacja, fizyka później)

Folder `przyczepy/`: `katalog.json` (`{"wersja":1,"przyczepy":[id,…]}`), `<id>/przyczepa.json`, `<id>/<id>.png`; wzór: `przyczepy/_wzor-przyczepy.json`. Walidacja: `przyczepy.js` (`sprawdzPrzyczepe`). Układ współrzędnych jak w obrysie aut: px gry (50 px = 1 m), x do przodu, y w dół, początek w środku geometrycznym (przyczepa: oś koła).

- `masaWlasnaKg`, `dmcKg` (> masy własnej), `klasa` (lekka / transportowa / rolnicza).
- `grafika`: `nadwozie` (PNG), `szerokosc`, `wysokosc`, `przesuniecieX`, `przesuniecieY` (jak w pojeździe; koło rysuje gra, na wierzchu nadwozia).
- `srodekMasy {x, y}`, `obrys [{x, y}]`, `zaczep {typ: kulowy|rolniczy, punkt, maxObciazeniePionoweKg, obciazeniePionoweProc}` (nacisk = DMC · % / 100 musi mieścić się w limicie).
- `osie [{x, y, rozmiarOpony {szerokoscMm, profilProc, felgaCale (pełne cale)}, kolaPodwojne, opona: "seryjna"}]`.
- `zawieszenie`: `resorowana` (`czestoscWlasnaHz` 0,5–6, opcjonalnie `wspolczynnikTlumienia`) albo `sztywna` (jak tylna oś Ursusa C-330: sztywność 2,22, skok 1, tłumienie 0,71).
- `hamulce {obecne, skutecznosc}`, `naped {typ: brak|przekazywany_z_ciagnika, napedzaneOsie}`, `przestrzenLadunkowa`, `zaczepTyl: null`, `cena`, `zlom`.

Pojazd holuje, jeśli ma w `pojazd.json` sekcję `holowanie`: `zaczep {typ, punkt, maxObciazeniePionoweKg}`, `maxMasaBezHamulcowKg`, `maxMasaZHamulcamiKg`, `maxMasaZestawuKg` (informacyjnie), `dopuszczalneTypyZaczepu`. `czyMoznaHolowac` blokuje przy złym typie zaczepu, przekroczeniu limitu masy (przyczepa z hamulcami: limit „z hamulcami”, bez: „bez hamulców”) i nacisku pionowym; masa zestawu daje tylko ostrzeżenie. Przyczepa jest liczona jako załadowana do DMC. Test: `node tests/przyczepy-1.5a.test.mjs`.

### 16.ż Rozmiar ekranu (od 1.2e)

- Rozmiar canvasa i miejsce auta na ekranie są w `ekran.js`. Zmiana rozmiaru = zmiana tam i w atrybutach `<canvas>` w `index.html` (pilnuje tego `tests/ekran.test.mjs`).
- W kodzie rysowania nie wpisujemy pozycji auta (400) ani szerokości (800/1000): używamy `AUTO_EKRAN_X`, `canvas.width`, `WIDOK_PRZED_AUTEM`.

## 17. Pliki tras (`tereny/*.js`)

Moduł ES z eksportami:

```js
export const opisTerenu = {
    nazwa: 'Błotnisty las',
    opis: 'Opis na karcie trasy.',
    motyw: 'blotko',            // wygląd tła: gleba|piasek|skala|zwir|blotko|snieg|lod|asfalt
    dlugoscM: 7000,             // meta w metrach (brak = trasa bez mety)
    premiaWysokosci: true       // opcjonalnie: premia za wysokość (trasy wspinaczkowe)
};
export function wysokoscTerenu(x) { /* wysokość terenu w px dla x w px (Y w dół) */ }
export function rodzajPodloza(x)  { /* 'gleba' | 'blotko' | ... dla x w px */ }
// opcjonalnie: export const nawierzchnie = { blotko: { przyczepnoscStatyczna: 0.5 } };  // nadpisania tabeli dla tej trasy
// opcjonalnie: export function parametryNawierzchni(x) { ... }                          // pełne przejęcie (czysta funkcja x)
```

- `x` to pozycja w pikselach (50 px = 1 m), start auta jest przy `x = 0` (płaski odcinek startowy). **Nazwa** pliku bez `.js` jest id trasy (postęp i kampania).
- `rodzajPodloza(x)` wybiera nawierzchnię fizyczną **i** rysuje teren tym samym materiałem, więc wygląd i fizyka się nie rozjeżdżają.
- `wysokoscTerenu` powinna być ciągła; skoki wysokości (ściany) są dozwolone, ale ostre uskoki > 3 px na próbkę uruchamiają dokładne szukanie narożnika.
- Trasa ładowana w grze to **moduł importowany z `trasy.json`/karty**: błąd w pliku zostawia poprzedni teren i pokazuje komunikat.

**`trasy.json`:** `{ "wersja": 1, "kampania": ["tereny/a.js", "tereny/b.js", ...] }`: kolejność odblokowywania (pierwsza otwarta od początku, kolejna po ukończeniu poprzedniej). Trasy spoza listy są zawsze dostępne.

**Karta trasy** w `index.html`:

```html
<button class="btn-teren" data-teren="./tereny/blotyTeren.js" data-obrazek="tereny/blotyTeren.jpg">…</button>
```

Nazwa i opis na karcie są nadpisywane z `opisTerenu` po wczytaniu pliku, a `data-obrazek` jest miniaturą (480×270 px). Brak obrazka nie psuje gry (zostaje napis zastępczy).

## 18. Ekonomia (`ekonomia.json`) i paliwa (`paliwa.json`)

`ekonomia.json` (brak pliku lub zła wartość = domyślna z `ekonomia.js`):

| Sekcja | Pola | Domyślnie |
|---|---|---|
| `premiaDystansu` | `coMetrow`, `kwota`, `coWiekszyDystans`, `kwotaWiekszego` | 100 m → 10, 1000 m → 50 |
| `premiaWysokosci` | `coMetrow`, `kwota` | 10 m → 5 |
| `naprawaSilnika` | `cena`, `zdrowie` | 100 zł, do 20% zdrowia |
| `cenyPojazdow` | `{ "<Folder>": cena }` | Ursus 8000, Samurai 12 000 |
| `ukonczenieTrasy` | `bonus`, `bonusZaKm` | 200 + 200 za km |

Klucz `uwaga` w sekcjach jest ignorowany (komentarz). Pojazd bez wpisu w `cenyPojazdow` nie jest do kupienia.

`paliwa.json`: `{ "paliwa": { "benzyna": { "nazwa", "cenaZaLitr", "gestosc", "bsfc" }, "diesel": {…} } }` (cena w zł/l, gęstość kg/l, `bsfc` w g/kWh).

## 19. Dodawanie nowego pojazdu: lista kontrolna

1. Skopiuj folder istniejącego pojazdu (np. `pojazdy/samurai`), nadaj mu nazwę bez spacji (to będzie jego identyfikator).
2. Edytuj `pojazd.json` (id, nazwa, opis, grafiki z rozmiarami i `przesuniecieY`, wszystkie parametry; **żaden nie może brakować**), dodaj `skrzynia`, `momentSilnika`, `paliwo`, `wytrzymalosc`.
3. Dopisz folder w `main.js` do listy `POJAZDY_W_GRZE` (lista pojazdów, które da się odblokować).
4. W `index.html` dodaj kartę `<button class="btn-pojazd" data-pojazd="<Folder>">` w menu „Wybór auta”.
5. Domyślnie odblokowany jest tylko Fiat126p. Pojazd, który ma być do kupienia, wymaga wpisu w `ekonomia.json` → `cenyPojazdow`; aby `?odblokuj` go odblokowywał, dopisz folder też do `POJAZDY_W_GRZE`.
6. Dodaj części: skopiuj `_wzor-czesci.json`, ustaw `pasuje: ["<Folder>"]` i dopisz id do `katalog.json`.
7. Sprawdź w konsoli przeglądarki, czy nie ma ostrzeżeń o błędach wczytywania.

## 20. Diagnostyka (klawisze)

| Klawisz | Działanie |
|---|---|
| **F3** | diagnostyka w trzech stanach: 1 = tryby (F6–F12), zużycie, paliwo, skrzynia i obciążenia; 2 = pozycja, prędkość i zawieszenie kół; trzecie naciśnięcie wyłącza |
| **F4** / **Shift+F4** | pobranie rejestratora kontaktu (CSV) / obciążeń na klatkę (CSV) |
| **F6** | wygładzanie kierunku kontaktu wł./wył. |
| **F7** | odmrożenie rejestratora |
| **F8** | dwa punkty styku wł./wył. |
| **Shift+F8** | skutki zużycia zawieszenia wł./wył. (zużycie dalej się liczy) |
| **F9** | pokaż styk koła |
| **Shift+F9** | nawierzchnie wł./wył. (wył. = wszędzie jak gleba) |
| **F10** | dokładny narożnik uskoku wł./wył. |
| **F11** | ogranicznik przeregulowania tarcia wł./wył. |
| **F12** / **F2** | ściany (wspinanie) wł./wył. |
| **Shift+F7** | kolizje bryły nadwozia wł./wył. (stała `NADWOZIE_KOLIZJE` w `main.js`; opis w 14.8b) |
| **Shift+F10** | pokaż obrys nadwozia i linię ziemi w spoczynku |

Przełączniki F6/F8/F10/F11/F12 służą do porównań A/B przy strojeniu fizyki.

## 21. Zapis gry

Stan gracza (monety, odblokowane pojazdy, magazyn, zamontowane części, zużycie, postęp tras, ilość paliwa) jest w `localStorage` pod kluczem `autko.stanGracza`. Zapis jest związany z przeglądarką i adresem, z którego uruchomiono grę. `?nowyzapis` zaczyna od zera.

**Eksport i import:** w menu głównym przyciski „Eksportuj zapis” i „Importuj zapis”. Eksport pobiera plik JSON `autko-zapis-RRRR-MM-DD_GG-MM.json` (koperta: `format`, `wersjaZapisu`, `data`, `stan`). Import sprawdza plik tą samą walidacją co zwykłe wczytanie, pyta o potwierdzenie, zachowuje poprzedni zapis w `autko.stanGracza.kopia` i odświeża grę. Import jest zablokowany podczas jazdy.

**Wersje zapisu:** `WERSJA_ZAPISU` w `stanGracza.js`. Przy zmianie struktury zapisu podnieś ją i dopisz funkcję w `MIGRACJE[poprzedniaWersja]`, która przerabia zapis na nową wersję (funkcja dostaje kopię zapisu i zwraca zapis; wersję podnosi sama migracja). Zapis nowszy niż gra jest odrzucany, a zapis, którego nie da się wczytać, jest przed nadpisaniem kopiowany do `autko.stanGracza.kopia`.

**Egzemplarze, przyczepy i giełda (zapis v5, 1.5d):** klucz wpisu w `stan.pojazdy` to id *egzemplarza*; `modelId` wskazuje folder modelu (`modelPojazdu(stan, id)`). Rdzeń liczy zgodność części i części fabryczne wg modelu, a stan (części, paliwo, sprzęgnięcie) wg egzemplarza. Przyczepa to wpis z `rodzaj: 'przyczepa'`, własnymi `sloty` i `sprzezonaZ`. Zadania UI: `kup-z-gieldy`, `sprzegnij`, `odepnij`, `sprzedaj`, `ustaw-pozycje-garazu`. Migawka: `pojazdy` (tylko pojazdy), `przyczepy`, `tabor`, `pozycjaGarazu`, `gielda.oferty`. Ceny: `ekonomia.json` (`cenyPojazdow`, `cenyPrzyczep`, `sprzedaz.udzial`).

Aktualna wersja zapisu: **4** (1.4a: sloty łańcuchów).

**Testy:** `node tests/zapis.test.mjs` z katalogu głównego gry.

## 22. Testy fizyki

- `node tests/fizyka/ab.mjs`: 45 przebiegów (3 pojazdy × 3 trasy × 5 skryptów wejść) porównywanych z zapisanym odniesieniem z wersji 1.0 (`tests/dane/fizyka-odniesienie.json`) bit w bit. Zmiana, która ma nie zmieniać zachowania gry, musi to przejść. Po celowej zmianie zachowania odniesienie zapisuje się na nowo: `node tests/fizyka/ab.mjs --zapisz`. Opcja `--baza <folder>` porównuje na żywo z inną kopią gry.
- `node tests/fizyka/promien.test.mjs`: test promienia odniesienia (napęd i walidacja).
- `node tests/fizyka/opony-czesci.test.mjs`: opony z rozmiarem jako części (jawne parametry = identyczny przebieg, większa opona, odrzucenie niepasującej).
- `node tests/kola.test.mjs`: rozmiary opon, kompatybilność, serie, sekcja `zabudowaKol`.
- `node tests/ui-kontrakt.test.mjs`: UI (`ui/*.js`) używa tylko zdarzeń, rodzajów zadań i pól migawki, które zna rdzeń (pola DOM/JS są w `tests/dane/ui-pola-dom.json`).
- `node tests/kola-czesci.test.mjs`: opony i felgi jako części ogólne (oś, para opona+felga, `zamontuj-kolo`, migawka).
- `node tests/ekran.test.mjs`: spójność rozmiaru canvasa (`ekran.js` i `index.html`), brak wpisanych na sztywno wymiarów.
- `node tests/kola-1.2d.test.mjs`: katalog z danymi 1.2d, masy, części fabryczne, zestawy podnoszące (stopnie nadkola), migracja zapisu 2→3.
- `node tests/fizyka/lift-masa.test.mjs`: w prawdziwej grze: lift podnosi obrys o liftCm/2 px, masa koła zmienia moment osi.
- `node tests/fizyka/nadwozie.test.mjs`: obrys i prześwit nadwozia (walidacja, zgodność nominalnego ze zmierzonym).
- `node tests/fizyka/nadwozie-kolizje.test.mjs`: kolizje bryły (zawieszenie na słupie, stabilność, tarcie).
- `node tests/fizyka/nadwozie-trasy.mjs`: przejazdy 3 aut × 3 tras z kolizją nadwozia i bez, pilnuje stabilności.
- `node tests/fizyka/hamsilnik.test.mjs`: test hamowania silnikiem (zjazd, luz, walidacja).
- `node tests/fizyka/pauza.test.mjs`: test pauzy (P zatrzymuje fizykę, wznawia, kończy się z jazdą).
- Harness (`tests/fizyka/harness.mjs`) uruchamia prawdziwy `main.js` w Node z atrapami DOM i dźwięku, ze stałym krokiem czasu i deterministycznym `Math.random`.
