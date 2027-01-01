# Autko – Change log

Fizyka jest w `main.js`, rysowanie koła w `kolo.js`. Wpisy od najnowszych.
Zakres: od 0.15.1 (wcześniejsze wersje nie są tu opisane).

## Odłożone / pomysły na później

- **Wytrzymałość zależna od pojazdu i od części:** żywotności elementów (sprężyny, tłumiki, sprzęgło, skrzynia, silnik, klocki, płyn) mają być różne w każdym pojeździe (np. w Ursusie C-330 sprzęgło zużyło się bardzo szybko) i modyfikowane przez zakup lepszych części. Zrobione w 0.39: sekcja `wytrzymalosc` w JSON pojazdu i mnożniki z ulepszeń.

- **Trwałe zużycie** (zrobione w 0.41; zostaje ekonomia i wymiana części):: zużycie części zostaje po wyjściu do menu, co jakiś czas trzeba wymieniać części. Kod modelu pisany pod to: stan zużycia osobny od próby, przypisany do pojazdu, zapisywalny i wczytywalny (`zapiszUszkodzenia` / `wczytajUszkodzenia`). Do rozstrzygnięcia: ochrona startu i zerowanie przy nowej próbie, wartość minimalna, żeby zużycie nie tworzyło błędnego koła, koszt wymiany.
- **Hamulce:** model zużycia klocków i przegrzewania płynu jest w 0.37; do zrobienia zostaje wymiana klocków po kilku trasach (razem z trwałym zużyciem).
- System uszkodzeń, dalsze etapy: zawieszenie jest w 0.35, sprzęgło i skrzynia w 0.36, silnik i hamulce w 0.37, opony w 0.39, kierowca w 0.40 (model zniszczeń gotowy). Zasady: fizyka bez zmian, zero losowości, progi z danych.
- Kolizja podwozia nadwozia z terenem (punkty podwozia z siłą jak w oponie, prześwit jako parametr, zestaw podwyższający): plan jest, odłożony, nie zamknięty.
- Skalowanie parametrów siłowych (zawieszenie, opony, hamulce) przy innej masie pojazdu: reguły do spisania w instrukcji dla ChatGPT po ustaleniu masy (maluch: masa 3,8 = 650 kg, ok. 171 kg na jednostkę).
- Pojazdy o liczbie osi różnej od 2 (wymaga listy osi w JSON-ie i przesunięć osi zamiast `strona = ±1`).


## 1.5k – porządki w repo i domyślne ikony części

- `index.html`: `style.css?v=1.5k` (cache-buster; przy zmianach CSS podbijać numer).
- Domyślne ikony części bez pola `grafika` (`grafikaDomyslnaCzesci` w `stanGracza.js`): opony wg stylu bieżnika (`czesci/grafiki/opona_<styl>.png`), łańcuchy (`lancuch.png`), lifty (`lift.png`). Brak pliku = w sklepie nadal kod części. `resor_przyczepy_hd` i `amortyzator_przyczepy_gazowy` dostały własne pola `grafika`.
- Do skasowania ręcznie: 11 duplikatów silników w `czesci/` (`Silnik *.json`, `Turbodiesel 1.9 TD.json`; identyczne z `silnik_*.json`), `felga_c330_przod.png` (katalog główny), `czesci/grafiki/felga_c330-tyl.png`, stare `devTools/GPX_Lab_1.0/1.1/1.2/1.3.html` (zostaje 1.3.2).
- Nowy test `tests/dane-spojnosc-1.5k.test.mjs`: nazwa pliku części = id, katalog bez dziur i powtórzeń, istnienie grafik, domyślne ikony, pliki terenów z menu i z `trasy.json`.
- `docs/MAPA_ROZWOJU.md`: sekcja „Stan po 1.5j”; `docs/INSTRUKCJA_DEVTOOLS.md`: GPX Lab 1.3.2.
- Bez zmian w fizyce.

## 1.5j – hamulce i napęd przyczep

- Przyczepa z `hamulce.obecne: true` hamuje razem z pojazdem (spacja / strzałka w dół). Siła hamowania = `skutecznosc` × masa przyczepy × grawitacja (`skutecznosc` = maksymalne opóźnienie w g, realnie ogranicza je przyczepność koła). Koło hamuje tym samym modelem co koła auta (`hamujKolo`), więc może się zablokować i ślizgać.
- Przyczepa bez hamulców (lekka 400, lekka 750, rolnicza 3500) toczy się swobodnie jak dotąd – bez zmian w fizyce. Bez przyczepy fizyka bez zmian (A/B 45/45 bit w bit).
- Nowy test `tests/fizyka/przyczepa-hamulce.test.mjs`: Ursus + transportowa 1500 z hamulcami i bez (krótsza droga hamowania) oraz lekka 750 (brak siły hamowania).
- Ograniczenie: klocki przyczepy się nie zużywają (zużycie przyczep to osobny etap).
- **Napęd przyczepy** (`naped.typ: "przekazywany_z_ciagnika"`, u nas rolnicza 3500 za Ursusem): przyczepa przejmuje 40% siły napędowej ciągnika (stała `UDZIAL_NAPEDU_PRZYCZEPY` w `main.js`), pozostałe 60% zostaje na kołach ciągnika. Siła przechodzi przez to samo przełożenie, limit prędkości obwodowej i model przyczepności co w aucie; przy hamulcu i na luzie napęd jest odcięty razem z napędem ciągnika.
- **Klawisz N** włącza/wyłącza napęd przyczepy (domyślnie włączony; komunikat na ekranie). Przyczepa bez napędu: komunikat „Ta przyczepa nie ma napędu”.
- Bez przyczepy lub z wyłączonym napędem udział = 0 i fizyka ciągnika jest identyczna jak wcześniej (A/B 45/45 bit w bit).
- Nowy test `tests/fizyka/przyczepa-naped.test.mjs` (napęd wł./wył., przyczepa bez napędu).
- Ograniczenie: obroty silnika wynikają nadal z kół ciągnika (koło przyczepy nie wpływa na nie wprost); przyczepa nie ma zużycia.

## 1.5i – limity kół w plikach pojazdów (wg tabeli ChatGPT)

- `pojazdy/Fiat126p/pojazd.json`: `zabudowaKol.nadkole` 703/215 → **530 mm / 145 mm** (poprzednie wartości wyglądały na skopiowane z Samuraia).
- `pojazdy/samurai/pojazd.json`: nowa sekcja `zabudowaKol`: nadkole **700 mm / 215 mm**, felga min. 15″, seryjne 205/70 R15, stopień liftu 5 cm: 733/235 (z wcześniejszej paczki danych 1.2d).
- `pojazdy/UrsusC330/pojazd.json`: nowa sekcja `zabudowaKol`: tył **1300 mm / 330 mm**, przód 760 mm (bez limitu szerokości, jak w paczce 1.2d), felga min. 16″ z przodu i 28″ z tyłu, seryjne 152/108 R16 i 315/87 R28.
- Skutek w grze: opony większe od limitu bazowego (np. Fiat 155/70 R12 i szersze, Samurai 215/75 R15 i większe) są dostępne dopiero z zestawem podnoszącym 5 cm; do tej pory Samurai i Ursus nie miały żadnych limitów. Ursus 13.6-28 (345 mm) nie mieści się w limicie 330 mm i nie da się jej założyć.
- Fizyka bez zmian (A/B 45/45). Nowy test `tests/limity-kol-1.5i.test.mjs` (5) pilnuje wartości z tabeli i tego, że opony fabryczne oraz cały katalog Fiata i Samuraja dają się założyć najpóźniej z liftem 5 cm.

## 1.5h – nowy wygląd Garażu i Sklepu (UI), przyciski Tabor

- **Garaż (Wariant A):** statystyki zużycia na całą wysokość po lewej (klikalne sloty: klik zaznacza slot i filtruje części po prawej, przełącznik „Tylko do wybranego slotu” wyłącza filtr; slot ze zużyciem ≤10% ma czerwone obramowanie). Zwężony nagłówek z odznakami „Budżet” i „Stanowisko”. Środek: mniejszy obrazek, nawigacja „Zmień pozycję”, „Egzemplarz #n” i najważniejsze parametry, pod spodem „Inspekcja części” (porównanie „Obecnie zamontowane” z „Wybrana część” i opis). Prawa strona: kategorie w jednym rzędzie, części w dwóch kolumnach z pełnymi nazwami, „Zamontuj” jako akcja główna, „Złomuj” stonowane (z potwierdzeniem jak dotąd).
- **Sklep:** dwa poziomy filtrów (kategoria; klasa, „Tylko do wybranego auta”, sortowanie Nazwa/Cena↑/Cena↓/Klasa, wyszukiwanie po nazwie lub kodzie), kompaktowa lista w dwóch kolumnach z licznikiem „×n w magazynie”, panel szczegółów bez powielania klasy i ceny (cena jest na przycisku „Kup”), zwarty nagłówek.
- **Przyciski:** Sklep ma „Tabor”, Garaż ma „Tabor” w dolnym pasku, Tabor ma „Garaż”.
- Rdzeń i fizyka bez zmian (A/B 45/45). Bez „Kup i zamontuj” (osobny krok, wymaga łączenia dwóch zadań).

## 1.5g – Garaż i Sklep z przyczepą jako stanowiskiem

- **Stanowisko garażu:** w Garażu i Sklepie pracujesz nad pojazdem do jazdy albo nad przyczepą (niezależnie od tego, czym jedziesz). Rdzeń: `pozycjaGarazuId()` zwraca przyczepę z `pozycjaGarazu` albo pojazd do jazdy; migawka ma nowe pole `stanowisko {id, modelId, rodzaj, numer, nazwa}`; `magazyn` i `sklep` (zgodność części) liczą się względem stanowiska, `paliwo` i `naprawaSilnika` zostają przy pojeździe do jazdy (stacja paliw).
- **Zadania:** `zamontuj` i `zamontuj-kolo` bez `pojazdId` trafiają na stanowisko. `ustaw-pozycje-garazu` na pojeździe ustawia go także do jazdy i zeruje pozycję przyczepy (dane kół, silnika i paliwa ma tylko wczytany pojazd); gra wczytuje wtedy jego model.
- **Sklep dla przyczepy:** tylko części do slotów przyczepy (koła, resor, amortyzator); silniki, skrzynie, hamulce i łańcuchy „dla wszystkich” nie są już do niej oferowane.
- **Garaż:** „Zmień pozycję” przechodzi przez cały tabor (pojazdy, potem przyczepy); obrazek i nazwa z numerem egzemplarza; skrót „Przyczepa: X →” / „Podpięta do: Y →” przełącza stanowisko; naprawa silnika ukryta dla przyczepy.
- **Sklep:** etykieta „Części do: …”. Lista już wcześniej pokazywała tylko części pasujące do wybranego pojazdu, więc osobny filtr jest zbędny.
- **Tabor:** przycisk „Do garażu” na każdej karcie.
- Fizyka bez zmian (A/B 45/45). Nowy test `tests/garaz-1.5g.test.mjs` (7).
- Do zrobienia później: osobne przeprojektowanie wyglądu Garażu i Sklepu wg specyfikacji, zużycie i hamulce przyczep.

## 1.5f – ekrany Tabor i Giełda (UI)

- **Tabor** (przycisk „Tabor” w menu głównym, dawny „Wybór auta”): lista wszystkich pojazdów i przyczep gracza z miniaturą, danymi modelu i numerem egzemplarza (np. „Fiat 126p #1”). Akcje: „Wybierz do jazdy”, „Podepnij przyczepę…” (lista przyczep ze sprawdzeniem zgodności i powodem odmowy), „Odepnij przyczepę”; na karcie przyczepy „Podepnij do…/Przepnij do…” i „Odepnij”. Znaczniki „Do jazdy”, „Przyczepa: X”, „Podpięta do: X”.
- **Giełda** (nowy przycisk w menu głównym i w Tabor): zakładka „Kup” (oferty pojazdów i przyczep, także kolejny egzemplarz tego samego modelu, zakup drugim kliknięciem w ciągu 4 s) i „Sprzedaj” (50% ceny zakupu; przy zablokowanej sprzedaży widać powód, np. pojazd do jazdy albo ostatni pojazd).
- Usunięto stare, statyczne karty pojazdów z `index.html` i kod salonu (`uzupelnijKartyPojazdow`); nowe moduły: `ui/tabor.js`, `ui/gielda.js`, `ui/modele.js`. Karty terenów bez zmian.
- `ui/ekrany.js`: ekran `gielda`; Tabor i Giełda pytają rdzeń o stan przy otwarciu.
- Fizyka, zapis i rdzeń bez zmian (A/B 45/45 bit w bit). Lista dozwolonych pól DOM/JS w `tests/dane/ui-pola-dom.json` rozszerzona.
- Do 1.5g: Garaż (przyczepa jako osobny element garażu, „Do garażu” w Taborze) i przeprojektowany Sklep.

## 1.5e – gra holuje przyczepę z garażu; koło przyczepy z zamontowanych części

Jazda samym pojazdem bez zmian (test A/B na żywo względem repo: 45/45 identycznych bit w bit).
- **Sprzęgnięcie ze stanu gracza:** przy starcie próby (`restartGry` → `synchronizujPrzyczepe`) gra holuje przyczepę podpiętą (`sprzezonaZ`) do aktywnego egzemplarza pojazdu; brak danych albo zgodności = jazda bez przyczepy. **Shift+F6** zostaje trybem testowym (ignoruje garaż, etykieta „test”); po ostatniej przyczepie cyklu wraca przyczepa z garażu.
- **Koło przyczepy z części** (`ustawPrzyczepeZaAutem`): opona zamontowana z rozmiarem nadaje promień, szerokość i grubość (oraz parametry z rodziny, jeśli część je ma), części dają mnożniki jak na osi pojazdu (przyczepność, opór toczenia, ciśnienie); resor i amortyzator mnożą sztywność i tłumienie (`parametryKolaPrzyczepy(..., montaz)`; długość sprężyny liczona już ze zmienioną sztywnością, więc przyczepa dalej stoi we właściwym miejscu). Bazą przyczepności jest fabryczna tylna oś pojazdu (bez jego zamontowanych opon) – wcześniej brane były parametry aktualnych kół pojazdu. Opona seryjna = geometria z rozmiaru w pliku przyczepy.
- **Wygląd koła:** własne koło złożone: felga z `osie[0].felga` (nowe opcjonalne pole), domyślnie `felga_stalowa.png`, dla klasy rolniczej `felga_rolnicza_czerwona.png`, gdy plik istnieje (inaczej stalowa); felga i bieżnik zamontowanych części mają pierwszeństwo.
- **Zabudowa kół przyczepy:** nowe opcjonalne pole `zabudowaKol` w `przyczepa.json` (format jak w pojazd.json). Gdy go nie ma: seryjny rozmiar, najmniejsza felga = seryjna, nadkole = seryjna średnica +8% i szerokość +30 mm (`domyslnaZabudowaKolPrzyczepy`). Garaż sprawdza zgodność opon i felg przyczepy (`kontekstKol` obsługuje przyczepy).
- **Nowe części:** `resor_przyczepy_hd`, `amortyzator_przyczepy_gazowy`, `opona_przyczepy_165_70_r13` (dla przyczep lekkich i transportowej; przykłady do strojenia).
- Poprawka: podgląd rozkładu masy po wymianie silnika porównuje część fabryczną z modelem pojazdu (nie z kluczem egzemplarza).
- Testy: `tests/fizyka/przyczepa-garaz.test.mjs` (7).
- Na razie brak zużycia części przyczepy i hamulców przyczepy. Dalej: 1.5f (ekrany Tabor, Giełda, Garaż, Sklep).

## 1.5d – tabor: egzemplarze, przyczepy w stanie gracza, sprzęganie, giełda i sprzedaż (rdzeń, bez nowego UI)

Fizyka bez zmian (test A/B na żywo względem repo: 45/45 identycznych bit w bit). Zapis **v5** (migracja v4 → v5 automatyczna):
- **Egzemplarze:** wpis w `stan.pojazdy[id]` ma `modelId` (folder pojazdu/przyczepy: dane, grafika, zgodność części, części fabryczne `fabryczna:<modelId>:<slot>`), `rodzaj` (`pojazd`/`przyczepa`) i `numer` (kolejny egzemplarz modelu, nadawany raz). Klucz pierwszego egzemplarza = model (jak w starych zapisach), kolejne: `v<n>` (pojazd), `p<n>` (przyczepa). `main.js`: `aktualnyPojazd = { folder (model), instancja (klucz w stanie), … }`; stary ekran wyboru działa jak dotąd (po folderze modelu).
- **Przyczepy jako pozycje taboru:** własne części (opona i felga na tylnej osi, sprężyna i amortyzator tylko przy zawieszeniu resorowanym; bez silnika, paliwa, hamulców), `sprzezonaZ` (pojazd albo null). Przyczepą nie da się jeździć. Zużycia przyczep na razie nie ma (części wymienne).
- **Zadania:** `kup-z-gieldy {ofertaId}` (`pojazd:<model>` / `przyczepa:<model>`; także kolejny egzemplarz tego samego modelu), `sprzegnij {przyczepaId, pojazdId}` (kontrola `czyMoznaHolowac`; jedna przyczepa na pojazd), `odepnij`, `sprzedaj {id}` (50% ceny zakupu; nie sprzedasz pojazdu do jazdy, ostatniego pojazdu ani modelu bez ceny; części fabryczne znikają, własne wracają do magazynu, przyczepa zostaje odpięta), `ustaw-pozycje-garazu {id}` (osobny wskaźnik niż pojazd do jazdy). `kup-pojazd` (salon) działa jak dotąd.
- **Migawka:** `pojazdy` nadal tylko pojazdy (+ `modelId`, `numer`, `przyczepaId`, `cenaSprzedazy`), nowe: `przyczepy` (z `zgodnosc` względem każdego pojazdu), `tabor`, `pozycjaGarazu`, `gielda.oferty`.
- **Dane:** `ekonomia.json`: `cenyPrzyczep` (1200 / 2200 / 4500 / 6500), `sprzedaz.udzial` (0,5). Dane zaczepów i przyczep ładowane tolerancyjnie na starcie (błędny plik = model pominięty, gra rusza).
- Testy: `tests/tabor-1.5d.test.mjs` (16), starsze testy zapisu dostosowane do v5.
- Do 1.5e: gra używa zapisanego sprzęgnięcia, koło przyczepy z zamontowanych części. Do 1.5f: ekrany Tabor, Giełda, Garaż i Sklep (UI).

## 1.5c – przyczepa: prototyp fizyki za przełącznikiem (bez garażu i zapisu)

Domyślnie wyłączona, więc fizyka auta bez zmian (test A/B na żywo względem 1.5a: 45/45 scenariuszy identycznych bit w bit). **Shift+F6** podczas jazdy przełącza kolejno przyczepy, które pojazd może holować według danych (`czyMoznaHolowac`), a po ostatniej wyłącza. Fiat nie holuje żadnej (limit 300 kg bez hamulców), Samurai tylko 400, Ursus wszystkie cztery.

- Przyczepa to osobne ciało (`przyczepa` w `main.js`) z kołem liczonym przez `krokKola` (własny kontekst, bez ścian i łańcuchów), całkowane przez `calkujCialo`. Środek masy i grafika wg danych (`srodekMasy`, `grafika` od środka geometrycznego), koło „na wierzchu” jak w autach.
- Zaczep: sprężyna z tłumieniem między punktami zaczepu auta i przyczepy (długość spoczynkowa 0), ω = 8 rad/klatkę, ζ = 0,8, dostrojona masami efektywnymi (`wzmocnieniaZaczepu`, `silaZaczepu` w `przyczepy.js`). Reakcja zaczepu trafia do sił i momentu auta. Wymaga 24 podkroków (jest).
- Zawieszenie koła z danych: resorowana z częstotliwości własnej (ζ = 0,35), sztywna jak tył C-330. Odbojnik, felga i tłumienie opony skalowane masą na oś (`parametryKolaPrzyczepy`). Długość sprężyny dobrana tak, by oś w spoczynku była tam, gdzie mówią dane. Przyczepa jedzie bez napędu i hamulców (masa własna, bez ładunku).
- Przy starcie i po restarcie przyczepa jest ustawiana za autem i razem z nim spada na teren.
- Nowy test `tests/fizyka/przyczepa-zaczep.test.mjs`: dla 3 pojazdów × dopuszczonych przyczep (na prawdziwych plikach pojazdów) zaczepy nie rozjeżdżają się (< 8 px), przyczepa jedzie za autem, nie wywraca się, brak NaN.

## 1.5c-3 – zaczep: pełna macierz mas (naprawa rozbiegania z przyczepą rolniczą), powiększona przyczepa 1500

A/B na żywo względem repo: 45/45 identycznych bit w bit (auto bez przyczepy bez zmian).

- **Błąd:** Ursus z przyczepą rolniczą (6,8 jedn. masy, I = 20 240, dyszel 127 px) włączoną w locie po upadku rozbiegał się w klatkach 65–70 (siła zaczepu rzędu 10^7). Przyczyna: wzmocnienia zaczepu liczone z mas efektywnych tylko po przekątnej (osobno oś x i y), bez wyrazów pozadiagonalnych (siła w osi x obraca ciało i zmienia prędkość punktu w osi y). Przy ciężkiej przyczepie z długim dyszlem tryby drgań wychodziły szybsze niż ω = 8 i tracono stabilność przy 24 podkrokach.
- **Naprawa:** `wzmocnieniaZaczepu` liczy teraz pełną zredukowaną macierz mas 2×2 w punkcie zaczepu (M_red = (M⁻¹ pojazdu + M⁻¹ przyczepy)⁻¹, K = ω²·M_red, C = 2ζω·M_red), co podkrok (ramiona zależą od kątów). Wszystkie tryby mają dokładnie ω = 8 i ζ = 0,8. `silaZaczepu` używa macierzy.
- **Testy:** test algebry (M_red⁻¹·K = ω²·I) i regresja: Ursus, każda z 4 przyczep włączona w klatce 0 i 60 (w locie), 900 klatek bez rozbiegania. Dodatkowo skan ręczny: 3 pojazdy × dopuszczone przyczepy × 4 momenty włączenia × teren płaski i górski: bez rozbieżności.
- **Przyczepa transportowa 1500 powiększona ×1,18** (grafika, środek masy, zaczep, obrys, środek ładunku; oś i opona bez zmian).

## 1.5c-2 – poprawki po pierwszej jeździe z przyczepą (dane i ogranicznik zaczepu)

A/B na żywo względem repo: 45/45 identycznych bit w bit (auto bez przyczepy bez zmian).

- **Zaczepy pojazdów** przesunięte do widocznej krawędzi karoserii (w 1.5a mierzyłem krawędź ramki obrazka, a PNG-i mają przezroczysty margines, stąd 20–30 px szczeliny): Samurai x −115 → **−88**, Fiat x −95 → **−80**, Ursus x −96 → **−82**. Miejsce zmiany: `holowanie.zaczep.punkt.x` w `pojazdy/<pojazd>/pojazd.json`.
- **Limity holowania**: Fiat `maxMasaBezHamulcowKg` 300 → **400** (holuje przyczepę 400), Samurai 600 → **750** (holuje 400 i 750).
- **Opona przyczepy rolniczej** 292/80 R15 → **295/75 R15** (promień 20,6 px). Opony pozostałych przyczep bez zmian: 400: 135/80 R12, 750: 155/70 R13, 1500: 195/50 R13.
- **Ogranicznik kąta zaczepu** (`momentOgranicznikaZaczepu` w `przyczepy.js`): przyczepa nie obraca się względem pojazdu o więcej niż ±30° (dyszel opiera się o pojazd). Bez niego lekka przyczepa za Ursusem obracała się wokół zaczepu o ponad 70° przy lądowaniu ze startu, wpadała kołem pod teren i fizyka się rozbiegała. Teraz wszystkie kombinacje jadą stabilnie.
- Testy: macierz holowania Fiat 1 / Samurai 2 / Ursus 4 przyczepy; test położenia zaczepu sprawdza teraz tylną część ramki grafiki; test ogranicznika kąta.

## 1.5b – refaktor kroku fizyki: „ciało + lista kół” (przygotowanie pod przyczepy)

Bez zmiany zachowania: test A/B na żywo względem 1.5a, 45/45 scenariuszy identycznych bit w bit.

- Pętla kół z `krokFizyki` wyniesiona do `krokKola(k, kk, dt)`. Stan ciała i jego parametry przechodzą przez kontekst `ctxKolFizyki` (jedna instancja, bez alokacji), więc ta sama funkcja policzy koła dowolnego ciała, nie tylko auta.
- `calkujCialo(c, Fx, Fy, M, masa, I, dt)`: całkowanie ciała (semi-niejawny Euler) jako osobna funkcja.
- Koło może mieć opcjonalne pola `ixOsi` i `offsetX`. Bez nich działa jak dotąd (oś z `strona`, ramię z rozstawu kół i środka ciężkości).
- Obserwatory (powietrze, łańcuchy, rejestrator) działają tylko dla auta (`kk.obc`, `kk.rejestruj`).
- Nowy test `tests/fizyka/cialo-kola.test.mjs`: syntetyczna przyczepa z dwoma kołami osiada na płaskim terenie, toczy się i zwalnia, zjeżdża ze stromego stoku. Auto jedzie identycznie bit w bit, gdy obok liczone jest drugie ciało. Harness (`tests/fizyka/harness.mjs`) wystawia `krokKola`, `ctxKolFizyki`, `calkujCialo`.

## 1.5a – przyczepy: dane, sekcja „holowanie”, moduł `przyczepy.js` (bez fizyki i bez zmian w grze)

- Nowy folder `przyczepy/` (katalog `katalog.json` + `<id>/przyczepa.json` + grafika PNG): `przyczepa_lekka_400`, `przyczepa_lekka_750`, `przyczepa_transportowa_1500`, `przyczepa_rolnicza_napedzana_3500`. Dane liczbowe (masy, DMC, limity zaczepów, rozmiary opon, ceny) od ChatGPT bez zmian; z mojej strony: układ współrzędnych, geometria grafik i zgodność z grą.
- Układ współrzędnych przyczepy = jak aut: px gry od środka geometrycznego (dla jednej osi: oś koła); `grafika` ma te same pola co pojazd (`szerokosc`, `wysokosc`, `przesuniecieX`, `przesuniecieY`). Skala grafiki dobrana do opony (opona wypełnia nadkole), obrysy zrobione z sylwetek grafik, krzyżyki osi usunięte z PNG, PNG zmniejszone do 4× rozmiaru w grze.
- Zmiany względem paczki ChatGPT: `felgaCale` 15 (nie 15,3); każda oś ma `x`, `y` (oś = punkt odniesienia, 0, 0); `zaczep.punkt` policzony tak, by wysokość zaczepu nad ziemią była ≈ 40 cm (kulowy 20 px, rolniczy 30 px) i zgadzała się z autami; `srodekMasy` jako punkt (x z danych ChatGPT, y z sylwetki – wartość do strojenia); `zawieszenie` rolniczej = `sztywna` (parametry jak tylna oś Ursusa C-330); w osi pole `opona: "seryjna"`; `grafika` jako obiekt.
- Sekcja `holowanie` pojazdu (opcjonalna): zaczep (typ, punkt względem środka geometrycznego, maksymalny nacisk pionowy), limity masy bez/z hamulcami, limit zestawu (tylko ostrzeżenie), dopuszczalne typy zaczepu. `pojazd.js` zna teraz sekcję `holowanie` (waliduje ją przez `sprawdzHolowanie` i zwraca jako `holowanie`, albo `null`); wcześniej każda nieznana sekcja zatrzymywała ładowanie pojazdu. Bloki Fiata (−95, −7), Samuraja (−115, −3; limit z hamulcami 1500 kg) i Ursusa (−96, 1; zaczep rolniczy, przyjmuje też kulowe) są już w `pojazd.json`; gra jeszcze ich nie używa.
- `przyczepy.js` (logika bez DOM-u i fizyki): `sprawdzPrzyczepe`, `sprawdzHolowanie`, `czyMoznaHolowac` (typ zaczepu, limit masy zależny od hamulców przyczepy, nacisk pionowy = min(limit auta, limit przyczepy); masa zestawu tylko jako ostrzeżenie; przyczepa liczona jako załadowana do DMC, chyba że podano inną masę).
- `tests/przyczepy-1.5a.test.mjs` (15, w tym wczytanie prawdziwych plików pojazdów przez `zbudujPojazd`): katalog, grafiki, wyliczenia, zawieszenie/napęd, zaczepy aut przy tylnej krawędzi grafiki, wysokości zaczepów, geometria, macierz zgodności 3 pojazdy × 4 przyczepy, powody, ostrzeżenie o masie zestawu, walidacja błędnych danych.
- Uwaga: grafiki są narysowane z kołem wypełniającym nadkole, więc przyczepy są krótsze niż rzeczywiste wymiary ładunku (np. skrzynia 400 ma w grze ok. 1,1 m zamiast 1,5 m); pola `przestrzenLadunkowa.dlugoscMm/szerokoscMm` zostają jak w danych ChatGPT (do użycia przy ładunkach). Gra nie wczytuje jeszcze przyczep – fizyka, garaż i zapis dojdą w kolejnych krokach.

## 1.4g – łańcuchy: interfejs (Gemini) w garażu i sklepie

- `ui/garaz.js`, `ui/sklep.js`, `style.css`: łańcuch jak koło z wyborem osi (bez kompletów), blokada „Zamontuj" z powodem po polsku, badge rozmiaru („Pasuje na opony: śr. … mm"), masa, wytrzymałość, kolorowa tabela nawierzchni (`lancuch.tabela`), „Bez łańcucha" jako „brak" bez paska zdrowia.
- Poprawki rdzenia po przeglądzie: tabela łańcucha mieści się w wąskim panelu sklepu (`table-layout: fixed`), a panel opisu części w garażu może się bardziej skurczyć (kolumna nie wystaje na dolne przyciski).
- Znane drobiazgi do późniejszego dopracowania: komunikat po montażu „Zdjęto: Bez łańcucha (100%) → magazyn"; masa z kropką („2.25 kg"), a wytrzymałość z przecinkiem („×1,70"); w garażu panel opisu z tabelą jest niski i się przewija.

## 1.4f – łańcuchy: dane 6 części od ChatGPT, drgania w pikselach

- Dodane części (`czesci/`, wpisane do `katalog.json`): lekkie (`seria`) `chain_s`, `chain_m`, `chain_l`, `chain_xl` oraz terenowe (`sport`) `chain_terenowe_l`, `chain_terenowe_xl`; rozmiar po `srednicaMm` (S 485–550, M 540–605, L 595–660, XL 650–740 mm, bo opony Samuraja 225–235/75 R15 mają ok. 720–735 mm).
- Skala drgań: wpis tabeli `drgania` jest teraz amplitudą w pikselach przy prędkości odniesienia (≈ 40 km/h); wcześniej mnożył 0,75 px. Stała `DRGANIA_LANCUCHA.amplitudaBazowa` (=1) zostaje jako globalne pokrętło do wyważenia.
- `tests/kola-1.2d.test.mjs`: łańcuch ma masę w `lancuch.masaKg` (nie w `masa`).
- Widok części: `lancuch.tabela` = 8 wierszy (śnieg, lód, błoto, gleba, piasek, żwir, skała, asfalt) z mnożnikami i opisami procentowymi przyczepności i oporu toczenia – gotowe dla UI (zamiast parsowania `efektyOpis`). `tests/ui-kontrakt.test.mjs` zakłada teraz łańcuch w migawce testowej.
- Uwaga: `masaKg` łańcucha jest na razie tylko zapamiętywana i pokazywana, nie wpływa na masę ani bezwładność koła.

## 1.4e – łańcuchy: dopasowanie po średnicy opony i opór toczenia

- `rozmiar` łańcucha może zawierać `srednicaMm: { min, max }` (średnica zewnętrzna opony = felga·25,4 + 2·szerokość·profil/100, nominalna z parametrów opony). Wystarczy samo `srednicaMm`; można je łączyć z `felgaCale` + `szerokoscMm` (+ `profilProc`), wtedy warunki działają razem. Zakresy łańcuchów mogą na siebie zachodzić (opona pasuje wtedy do kilku). Stary format działa bez zmian. Pasują np.: Fiat 135/80 R12 ≈ 521 mm (grupa S), Samurai 205/70 R15 ≈ 668 mm (XL).
- Nowa tabela `oporToczenia` łańcucha (po nawierzchniach, brak wpisu = ×1; > 1 = łańcuch hamuje): mnoży opór toczenia opony na danej nawierzchni (ten sam czynnik `cO` co bieżnik opony). Działa tylko z założonym łańcuchem i nie zależy od zużycia.
- Widok części (`migawka`): `lancuch.srednicaMm`, `felgaCale`/`szerokoscMm` mogą być `null`, `opisRozmiaru` np. „śr. 485–550 mm", dodatkowa linia efektów „Asfalt: opór toczenia +15%". UI powinno używać `opisRozmiaru`.
- Testy: `node tests/lancuchy-1.4e.test.mjs` (7), `node tests/fizyka/lancuchy-opor.test.mjs` (4, prawdziwa gra). Bez łańcucha fizyka bez zmian (A/B).

## 1.4d – łańcuchy: drgania („bicie koła")

- Koło z łańcuchem widzi teren chwilowo wyżej lub niżej o δ = A · sin(3 · kąt obrotu koła). Promień koła i geometria kolizji bez zmian; zawieszenie reaguje istniejącą fizyką, więc drgania zużywają tłumik przez dotychczasowy model (na asfalcie ok. 1000× szybciej niż bez łańcucha).
- Amplituda A = 0,75 px · wpis tabeli `drgania` na danej nawierzchni · mnożnik prędkości (0 poniżej ok. 10 km/h, 1 przy ok. 40 km/h, rośnie liniowo, maks. 2), twardy limit 1,5 px. Stałe w `lancuchy.js` (`DRGANIA_LANCUCHA`) – wartości startowe do wyważenia.
- **Brak wpisu w tabeli `drgania` = brak drgań** (inaczej niż w pozostałych tabelach, gdzie brak wpisu = ×1), więc łańcuch bez tej tabeli jeździ jak przed 1.4d. Zużycie łańcucha nie zmienia drgań; zerwany łańcuch nie drga (zniknął). Shift+F9 (nawierzchnie wył.) wyłącza też drgania.
- Miejsce w kodzie: `main.js`, pole `k.drganiaPx` tuż po `gruntPodKolem`; bez łańcucha dokładnie 0 (test A/B bez zmian).
- Test: `node tests/fizyka/lancuchy-drgania.test.mjs` (7 testów).

## 1.4c – łańcuchy: zużycie i zerwanie

- Zużycie łańcucha (osobne na każdej osi, zapisywane w stanie gracza razem z innymi częściami): rośnie z drogą obwodową koła po nawierzchni: `mnożnik zużycia nawierzchni · (v/vRef)^1,5`, gdzie v to prędkość obwodowa KOŁA (nie auta), vRef ≈ 40 km/h. Wartości startowe: pełne zużycie po 25 min jazdy z 40 km/h po nawierzchni z mnożnikiem 1 (stałe `zywotnoscLancuchaMin` i spółka w `uszkodzenia.js`). Tabela `lancuch.zuzycie` z pliku części; brak wpisu = 1. Mnoży też `lancuch.wytrzymalosc`.
- Zużycie rozmywa wpływ łańcucha na przyczepność: sprawność = 1 − zużycie (zużycie 100% = łańcuch nie pomaga i nie przeszkadza). Wyłączenie skutków zużycia (Shift+F8) przywraca pełną sprawność.
- Zerwanie bez losowości: obciążenie = `mnożnik obciążenia nawierzchni (lancuch.obciazenie) · (v/vRef)² · (1 + 0,15·(n − 1))` (n = siła zawieszenia / obciążenie statyczne koła). Gdy przekracza próg `lancuchObciazenieProg` × wytrzymałość łańcucha (zmniejszaną zużyciem do 40%), kumuluje się przeciążenie; po `lancuchZerwanieZyw` łańcuch pęka (komunikat „Łańcuch przód: zerwany!”, od razu przestaje działać).
- Zerwany łańcuch jest utracony: przy zapisie stanu (koniec próby, operacja w garażu) zostaje usunięty, nie wraca do magazynu, oś dostaje nowe „Bez łańcucha”. `stanGracza.zerwijLancuch`. Nie ma naprawy.
- Dane o obciążeniach: `obciazenia.js` ma nowe akumulatory koła `lan_zuz`, `lan_obcMax`, `lan_dt` (nie idą do CSV), zbierane w pętli styku (`main.js`); model w `uszkodzenia.js` (`przetworzLancuchy`, `ustawLancuchy`, `wspolczynnikLancucha`). Zapis zużycia: sloty `lancuchPrzod` i `lancuchTyl` (`Dz` zużycie, `Pz` przeciążenie).
- Testy: `tests/fizyka/lancuchy-zuzycie.test.mjs` (5, prawdziwa gra na asfalcie i lodzie), `zerwijLancuch` w `tests/lancuchy-1.4a.test.mjs`. Bez łańcucha jazda jest identyczna jak w 1.4b (A/B 45/45 bit w bit). Drgania koła: 1.4d.

## 1.4b – łańcuchy: przyczepność na nawierzchniach

- Tabela `lancuch.przyczepnosc` działa w fizyce: na każdej osi z założonym łańcuchem przyczepność statyczna i ślizgowa opony na danej nawierzchni jest mnożona przez wpis z tabeli (`mu_końcowe = mu_opony × mu_nawierzchni × mu_łańcucha`). Brak wpisu dla nawierzchni = ×1 (dokładnie jak bez łańcucha). Łańcuch przedni i tylny działają niezależnie.
- Miejsce w kodzie: `main.js` w pętli styku (obok czynników bieżnika opony); `stanGracza.efekty()` zwraca `lancuch: { przod, tyl }`. Mnożnik jest rozmywany do 1 przez sprawność łańcucha (`lancuchSprawnosc`, na razie 1; zużycie ustawi ją w 1.4c).
- Shift+F9 (nawierzchnie wyłączone) wyłącza też łańcuchy. Opór toczenia nie jest zmieniany.
- Test: `tests/fizyka/lancuchy-przyczepnosc.test.mjs` (6, prawdziwa gra na płaskim lodzie). Bez łańcucha jazda jest identyczna jak w 1.4a (A/B 45/45 bit w bit).

## 1.4a – łańcuchy na koła jako części (dane i montaż, fizyka bez zmian)

- Nowy rodzaj części `lancuch` (slot `lancuch`, jak opona: na dowolną oś; konkretne sloty `lancuchPrzod` i `lancuchTyl`). Każda oś ma własny łańcuch i własne (później) zużycie. Pojazd startuje z fabrycznym „Bez łańcucha”; zdjęcie łańcucha = zamontowanie „Bez łańcucha” z magazynu (jak zestaw podnoszący).
- Dopasowanie rozmiarem: łańcuch ma ZAKRES (`felgaCale`: lista, `szerokoscMm`: min–max, `profilProc`: min–max, opcjonalnie). Gra sprawdza go z rozmiarem opony założonej na osi (np. 155/65 R15). Brak znanego rozmiaru opony (fabryczna opona pojazdu bez `zabudowaKol`) = łańcuch nie pasuje, z powodem po polsku.
- Zmiana opony pod założonym łańcuchem jest zablokowana, jeśli nowa opona do niego nie pasuje („Najpierw zdejmij łańcuch”); dotyczy też montażu kompletu (`zamontuj-kolo`).
- Plik części: pole `lancuch` (rozmiar, masaKg, wytrzymalosc, tabele przyczepnosc/drgania/zuzycie/obciazenie po nawierzchniach). Tabele są sprawdzane i zapamiętywane, ale fizyka ich jeszcze NIE używa (przyczepność: 1.4b, zużycie i zerwanie: 1.4c, drgania: 1.4d). Nowy moduł `lancuchy.js`.
- Zapis gry v4 (`WERSJA_ZAPISU = 4`), migracja v3 → v4 dodaje sloty łańcuchów do wszystkich pojazdów. Stare zapisy wczytują się bez błędu.
- Migawka: dla łańcucha `rodzaj: 'lancuch'`, `osie`, `pasujeNaOsi`, `powodyNaOsi`, `lancuch {felgaCale, szerokoscMm, profilProc, opisRozmiaru, masaKg, wytrzymalosc}`; w efektach linie „Śnieg: przyczepność +38%” i „Pasuje na opony: …”. Sklep pokazuje łańcuch zawsze, gdy pasuje do pojazdu; pasowanie do opony sprawdza się przy montażu.
- Testy: `tests/lancuchy-1.4a.test.mjs` (9). Dostosowane testy zapisu do v4. Fizyka bez zmian.

## 1.3c – środek ciężkości z rozkładu masy i położenia silnika

- Rozróżnienie **środek geometryczny** (środek rozstawu osi) i **środek ciężkości** (`statystykiAuta.srodekCiezkosciX`, px, + = ku przodowi): `auto.x/y` to teraz środek ciężkości. Koła mocują się w `R ∓ xCM`, rysunek, obrys i dach przesuwają się o `−xCM` (na ekranie bez zmian).
- Za włącznikiem `rozkladMasy.wlaczone` (domyślnie wyłączony): `xCM = R·(1 − 2p)` z `tylProc`, a silnik z części przesuwa go wg równania momentów (masa i `komoraSilnika.polozenieXMm` + `srodekMasy.xMm`). Obciążenie statyczne osi z nowej geometrii. Moment bezwładności zmienia się względnie (model fizyczny jako mnożnik momentu z pliku pojazdu).
- Wspólna funkcja `policzSrodekCiezkosci` w `silnik.js`; w migawce dla UI silnik ma `rozkladMasy { przedTylProc, poTylProc, masaPrzedKg, masaPoKg }` („40/60 → 38/62”).
- Narzędzie konsolowe `autkoDev.statyka()` (obciążenie osi, ugięcie sprężyn w spoczynku, uwaga o odbojniku) i osobna instrukcja `docs/INSTRUKCJA_DEVTOOLS.md`.
- Testy: `tests/fizyka/srodek-ciezkosci.test.mjs` (8), nowe w `silnik-1.3a.test.mjs`. Bez włączonego rozkładu fizyka bit w bit jak przed (A/B 45/45).

## 1.3b – masa silnika w fizyce

- Silnik z części zmienia masę pojazdu o różnicę względem silnika fabrycznego z katalogu (`fabrycznaDla`): kg / (650/3,8) = jednostki masy gry. Moment bezwładności nadwozia rośnie proporcjonalnie do masy (symetrycznie; rozkład względem osi dochodzi w 1.3c). Obciążenie statyczne kół (`obciazenia.js`) liczone z nowej masy.
- Brak silnika fabrycznego w katalogu = masa pojazdu bez zmian. Silnik fabryczny i stare silniki: bez zmian (A/B bit w bit).
- Sprężyny i tłumiki nie są skalowane automatycznie: cięższy silnik oznacza niższe zawieszenie, dostrojenie zostaje po stronie JSON-ów.

## 1.3a – silnik jako wymienna część (dane)

- Nowy moduł `silnik.js`: walidacja danych silnika w części (`masa`, `wymiary`, `srodekMasy.xMm`, `mocowanie`, `rodzajPaliwa`, `silnik{obroty, krzywa momentu, hamowanie silnikiem, gaz, spalanie jałowe}`), sekcje pojazdu `komoraSilnika` i `rozkladMasy` oraz test „czy silnik mieści się w komorze”.
- Montaż silnika sprawdza wymiary i mocowanie (komunikat po polsku). Pojazd bez `komoraSilnika` przyjmuje tylko silnik fabryczny. Silnik fabryczny (`fabrycznaDla`) pasuje zawsze.
- `main.js` (`zastosujSilnik`): silnik z części podmienia krzywą momentu, skrzynię (obroty jałowe), moc (× stosunek szczytowych momentów), hamowanie silnikiem, gaz, limit obwodu kół (× stosunek obrotów maksymalnych) i spalanie jałowe. Silnik fabryczny i stare silniki bez danych: bez zmian.
- Paliwo wynika z silnika; zmiana na inny rodzaj opróżnia bak (mechanizm już był), UI dostaje `ostrzezenie` przed montażem, `powodNiezgodnosci` i skrót `silnik` w migawce.
- Testy: `tests/silnik-1.3a.test.mjs` (10), `tests/fizyka/silnik-czesci.test.mjs` (8, w prawdziwej grze). Fizyka bez zmian (A/B 45/45 bit w bit). Masa i środek ciężkości silnika wchodzą do fizyki w 1.3b–1.3c.

## 1.2e – ekran 1000×680

- Canvas z 800×600 na **1000×680**. Rozmiar i pozycja auta na ekranie (x = 400) są w jednym miejscu: nowy `ekran.js` (`EKRAN_SZEROKOSC`, `EKRAN_WYSOKOSC`, `AUTO_EKRAN_X`, `WIDOK_PRZED_AUTEM`); `index.html` ma te same wartości w atrybutach `<canvas>`.
- Auto stoi nadal w x = 400, więc przed nim widać 600 px trasy zamiast 400. Zastąpiono 9 wpisanych na sztywno `400` w `main.js` i `render/auto.js`.
- Monety generują się za prawą krawędzią widoku (`WIDOK_PRZED_AUTEM`), żeby nie pojawiały się w widocznym miejscu.
- Test `tests/ekran.test.mjs`: spójność `index.html` i `ekran.js`, brak wpisanych na sztywno pozycji auta i szerokości 800.
- Fizyka bez zmian (A/B 45/45 bit w bit). Okna garażu i sklepu mają jeszcze stałe szerokości w CSS (do dopasowania przez Gemini).

## 1.2d – dane kół, masy, części fabryczne w sklepie, zestawy podnoszące

- **Katalog opon z rozmiarami** (dane ChatGPT): 28 opon dla Fiata, Samuraja i C330 (przód/tył Ursusa mają różne rozmiary), style bieżnika, realne masy. Stare opony bez rozmiaru (`opona_przod_*`, `opona_tyl_*`) są ukryte w sklepie (`wSklepie: false`), ale zostają w katalogu dla starych zapisów.
- **Felgi:** masy, nowe: aluminiowe 12/13/15/16″, stalowe 13″, terenowa 16″, ciągnikowe 16″ (przód) i 28″ (tył); 24″ ukryta. Grafiki: `felga_stalowa`, `felga_alu`, `felga_offroad`, `felga_c330_przod`, `felga_c330_tyl` (zastępcze do czasu grafik Gemini).
- **Masa koła:** pole `masa` (kg) w oponie i feldze. Moment bezwładności koła osi mnożony przez (masa·promień²) zamontowanej opony i felgi względem fabrycznych (`efekty().kola[os].momentMnoznik`). Koło fabryczne = dokładnie 1.
- **Części fabryczne w sklepie:** pole `fabrycznaDla {pojazd, osie}`; opony i felgi fabryczne każdego pojazdu można kupić i założyć na dowolną oś, na której mieszczą się rozmiarem (bez rozróżnienia przód/tył). Koło z takich części wygląda jak seryjne.
- **Zestaw podnoszący:** nowy slot `lift` (pole `lift {liftCm}`), stopnie 5/8/10 cm w katalogu. Podnosi nadwozie (rysunek, obrys, dach) o liftCm/2 px względem osi; zawieszenie, masa i środek masy bez zmian. Wybiera dokładny stopień z tablicy `zabudowaKol.nadkoleZLiftem` (stary pojedynczy obiekt nadal działa). Zestawu nie da się zdjąć ani zamienić na niższy, gdy opony przestałyby się mieścić (komunikat po polsku). Pojazd startuje z wirtualną częścią „Bez zestawu podnoszącego”.
- **Zapis gry v3:** migracja 2→3 dodaje slot `lift` każdemu pojazdowi.
- Testy: `tests/kola-1.2d.test.mjs` (10), `tests/fizyka/lift-masa.test.mjs` (6, prawdziwa gra); dane odniesienia `tests/dane/zabudowa-1.2d.json`. A/B 45/45 bit w bit.
- Do wpisania w JSON-ach pojazdów: bloki `zabudowaKol` (Fiat 135/80 R12 zamiast wpisanego 135/70, Samuraj, Ursus). Promień Ursusa z fabrycznych opon: przód 18,4 px, tył 31,5 px.

## 1.2c (krok 3) – dane kół: bieżniki i felgi

- Wszystkie opony z katalogu mają `bieznik` (seria, mt, jodelka, zima). Felgi mają `grafikaKola` (i tę samą grafikę jako miniaturę w sklepie).
- Nowe felgi: aluminiowe 12/15/16″, terenowa 16″, ciągnikowe C330 16″ (przód) i 24″ (tył, `pasuje: UrsusC330`). Rozmiary C330 są wstępne, do dostrojenia razem z katalogiem opon w 1.2d.
- Grafiki felg (`czesci/grafiki/felga_*.png`, 512x512) to na razie zastępcze rysunki, do podmiany przez Gemini (nazwy plików bez zmian).
- Fizyka bez zmian.

## 1.2c (krok 1+2) – koło składane: opona rysowana proceduralnie + obraz felgi

- **Nowy `render/opona.js`:** koło z wymienionej opony lub felgi rysuje się jako pierścień opony (style bieżnika: `seria`, `mt`, `jodelka`, `zima` z kolcami, `piasek` z łopatkami, `obraz` = opona jako obrazek) plus obraz felgi (kwadratowy PNG, środek = oś, krawędź felgi dotyka brzegu obrazu). Brak obrazu felgi = felga zastępcza rysowana proceduralnie. Bufory w cache, supersampling x3.
- **Koła fabryczne bez zmian:** dopóki ani opona, ani felga nie została wymieniona, koło rysuje się z `kola.png` jak dotąd. Test pikselowy: 12 przypadków (3 układy styku x 4 obroty) – 0 różniących się pikseli względem 1.2b.
- **Nowe pola części:** opona `bieznik {styl, grafika?}` (dla `obraz` wymagana `grafika`), felga `grafikaKola`. Opcjonalnie w JSON pojazdu `grafika.felga` i `grafika.bieznik` (wygląd opony/felgi fabrycznej, gdy tylko jedna część jest wymieniona).
- `efekty()` zwraca `kola: {przod, tyl}`; `main.js` przelicza wygląd kół przy każdej zmianie części; `render/kolo.js` i `render/auto.js` przekazują wygląd.
- Podgląd: `tests/render/arkusz.html` (arkusz kół: 4 rozmiary x 5 stylów).
- Testy: `kola-czesci` 15 (nowe: walidacja pól, `efekty().kola`, `grafika` pojazdu); A/B 45/45 bit w bit; jazda w przeglądarce z kołem złożonym (Samuraj, felga 16″ + M/T 205/70 R16) bez błędów JS.
- Fizyka bez zmian.

## 1.1 (w toku) – fundament A: zapis gry

- **Migracja zapisu:** zapis ma wersję (`WERSJA_ZAPISU`), a przejścia między wersjami opisują funkcje w `MIGRACJE` (`stanGracza.js`). Zapis w starszej wersji jest migrowany krok po kroku zamiast kasowany; zapis nowszy niż gra jest odrzucany z komunikatem. Na razie wersja zapisu to nadal 1, więc zapisy z 1.0 wczytują się dokładnie jak dotąd (sprawdzone testem na prawdziwym zapisie 1.0).
- **Kopia zapasowa:** zapis, którego nie da się wczytać (uszkodzony lub z nowszej wersji), jest przed nadpisaniem zachowany w przeglądarce pod kluczem `autko.stanGracza.kopia`.
- **Eksport i import zapisu:** w menu głównym „Eksportuj zapis” (pobiera plik `autko-zapis-RRRR-MM-DD.json`) i „Importuj zapis” (walidacja, migracja, potwierdzenie, kopia obecnego zapisu, odświeżenie gry). Import przyjmuje też surowy zapis z `localStorage`. Nowy moduł `ui/zapis.js`; logika w `stanGracza.js`, podmiana stanu w `main.js`.
- **Testy:** nowy folder `tests/` (`node tests/zapis.test.mjs`, 14 testów) z danymi odniesienia z wersji 1.0 w `tests/dane/`.
- Fizyka bez zmian.

## 1.1 (w toku) – fundament B: napęd i hamulce świadome promienia koła

- Nowy opcjonalny parametr `promienOdniesienia` (sekcja `kola`, osiowy): promień, dla którego podane są `mocSilnika`, `maxPredkoscObwoduKola` i `silaHamowania`. Brak parametru = promień koła danej osi, więc wszystkie dotychczasowe pojazdy jeżdżą **identycznie jak w 1.0** (45 przebiegów porównanych bit w bit).
- Gdy `promienKola` jest inny niż `promienOdniesienia`: siła napędowa i hamowania na gruncie skaluje się o `promienOdniesienia / promienKola`, prędkość maksymalna na biegu o `promienKola / promienOdniesienia`, obroty silnika przy danej prędkości odwrotnie. Hamulec ma stały moment, więc większe koło trudniej zablokować.
- `tests/fizyka/`: harness uruchamiający prawdziwy `main.js` w Node, test A/B (`ab.mjs`) z odniesieniem z 1.0 i test promienia (`promien.test.mjs`).
- Bez zmian: opór toczenia, bezwładność koła, geometria zawieszenia, grafika (etap 1.2).

## 1.1 (w toku) – hamowanie silnikiem (B2) i poprawki z testów

- **Hamowanie silnikiem:** nowy opcjonalny parametr `silnik.hamowanieSilnikiem` (ułamek momentu szczytowego, domyślnie 0 = wyłączone, więc dotychczasowe zachowanie bez zmian). Przy puszczonym gazie silnik hamuje auto, rosnąco z obrotami i przez przełożenie (na niskim biegu z reduktorem mocno). Wcześniej przy puszczonym gazie silnika w ogóle nie było czuć: obroty tylko podążały za kołami.
- **F3:** trzy stany: grupa 1 (tryby i zużycie), grupa 2 (pozycja, prędkość, zawieszenie), wyłączone. Długie wiersze grupy 1 są zawijane.
- **Domyślna trasa:** po uruchomieniu gry wybrana jest „Polne i leśne drogi” (zaznaczona na liście tras).
- **Eksport zapisu:** w nazwie pliku jest też godzina i minuta.
- **Stała `MONETY_TESTOWE`** na górze `main.js` (do testów bez adresu URL; `null` = wyłączona), obok istniejącej `ODBLOKUJ_WSZYSTKIE_POJAZDY`.
- Test: `tests/fizyka/hamsilnik.test.mjs`; test A/B nadal identyczny z 1.0 (hamowanie silnikiem wyłączone).

## 1.1 (w toku) – bryła nadwozia, krok C1: obrys i prześwit (jeszcze bez sił)

- Nowy moduł `nadwozie.js` i opcjonalna sekcja pojazdu `nadwozie`: `przeswit` (px; odległość najniższego punktu nadwozia od ziemi, gdy auto stoi na płaskim) oraz `obrys` (lista punktów `[lx, hy]`: `lx` do przodu od środka masy, `hy` w górę od najniższego punktu). Brak sekcji = obrys domyślny (prostokąt między kołami do dachu) i prześwit 0,6 × średni promień koła.
- Stała `NADWOZIE_KOLIZJE` (domyślnie `false`) i klawisz Shift+F7: przełącznik kolizji bryły. W C1 przełącznik jeszcze niczego nie zmienia w fizyce (siły dochodzą w C2).
- Shift+F10 rysuje obrys (niebieski, zielony po włączeniu kolizji), punkty obrysu i żółtą linię płaskiej ziemi w spoczynku. Panel F3 pokazuje prześwit nominalny i zmierzony pod autem.
- Testy: `node tests/fizyka/nadwozie.test.mjs` (walidacja, obrys własny, zgodność prześwitu nominalnego ze zmierzonym: Fiat 7,8/7,5 px, Ursus 14,7/12,6 px (stoi pochylony), Samurai 9,5/9,5 px). `ab.mjs`: 45/45 identyczne z 1.0.
- Fizyka bez zmian.

## 1.1 (w toku) – bryła nadwozia, krok C2: kontakt obrysu z terenem (za przełącznikiem)

- Przy `NADWOZIE_KOLIZJE = true` (albo Shift+F7 na żywo) obrys nadwozia zderza się z terenem. Punkty kontaktu: wierzchołki obrysu i punkty co ok. 8 px na krawędziach (`probki`, `nadwozie.js`). Auto może zawisnąć na brzuchu (koła w powietrzu); próba się wtedy nie kończy, gracz restartuje sam (R).
- Siła normalna: sprężyna z tłumieniem tylko na wnikanie (odbicie nie jest hamowane), liczona z masy efektywnej punktu (masa + bezwładność obrotowa na dźwigni), więc stabilna w każdym pojeździe. Stałe w `main.js`: `NADWOZIE_CZESTOSC` (3), `NADWOZIE_TLUM_WZGL` (0,8). Pierwsza wersja liczona względem samej masy była niestabilna dla Samuraja (mały moment bezwładności); poprawiona przed wydaniem.
- Tarcie ślizgowe o grunt: `μ = NADWOZIE_TARCIE (0,5) × przyczepnoscSlizgowa nawierzchni`, z lepkim narastaniem do limitu `μ · nacisk` (`NADWOZIE_TARCIE_LEPKIE`). Stałe w kodzie; po strojeniu mogą trafić do pliku pojazdu.
- Obrys w kontakcie jest podświetlany na pomarańczowo (Shift+F10); panel F3 pokazuje liczbę styków, nacisk i maksymalne wnikanie.
- Przy wyłączonym przełączniku fizyka bez zmian: `ab.mjs` 45/45 bit w bit.
- Testy: `nadwozie-kolizje.test.mjs` (10 testów: zawieszenie na słupie, stabilność i brak dryfu dla 3 aut, gaz na zawieszonym aucie, tarcie, płaski teren) oraz `nadwozie-trasy.mjs` (3 auta × 3 trasy z gazem, z kolizjami i bez: bez NaN, wnikanie poniżej 0,6 px, maks. prędkość obrotowa 0,14 rad/klatkę). Uwaga: domyślny obrys jest prostokątem między kołami, więc Samuraj i Fiat na stromym wzgórzu `teren.js` szorują brzuchem (Samuraj dojeżdża do x=5401 zamiast 8315). Obrysy i prześwity per auto dopracujemy w C4.

## 1.2 (w toku) – koła, krok 1.2a-1: rozmiary opon i dane zabudowy kół (jeszcze bez wpływu na fizykę)

- Nowy moduł `kola.js`: opona ma trzy parametry rozmiaru jak w realu (`szerokoscMm`, `profilProc`, `felgaCale`, np. 205/70 R15). Z nich wynika geometria jednakowa w każdym pojeździe: średnica = felga·25,4 + 2·szerokość·profil/100, 1 px = 20 mm. Parametry zależne od rozmiaru (moment bezwładności ~ szerokość·promień³, długość styku ~ promień, przyczepność ~ szerokość^0,25, opór toczenia ~ szerokość^0,5) skalują się względem rozmiaru odniesienia rodziny opon; wykładniki są domyślne i do strojenia (można je podać w rodzinie jako `wykladniki`).
- Zgodność opony z felgą: ta sama średnica w calach. Pojazd może podać w nowej, opcjonalnej sekcji `zabudowaKol` (osobna od istniejącej sekcji `kola` z parametrami fizycznymi): `seryjne` (rozmiary opon seryjnych, kontrola spójności), `felgaMinCale` (liczba albo osobno `przod`/`tyl`), `nadkole` (`maxSrednicaMm`, `maxSzerokoscMm`, liczba albo osobno per oś) i `nadkoleZLiftem` (pod zestawy podnoszące, 1.2d). Funkcja `czyPasuje` zwraca powody odrzucenia (po polsku, do pokazania w garażu).
- Serie opon: `rozwinSerie` rozwija jedną rodzinę (wspólny bieżnik i mnożniki per nawierzchnia) i listę rozmiarów do osobnych części katalogu (id `seria_szer_profil_rFelga`, cena i złom z rozmiaru, jeśli nie podano).
- Moduł podłączony tylko do walidacji sekcji `zabudowaKol` w `pojazd.js` (pole `zabudowaKol` w wczytanym pojeździe, `null` bez sekcji). Fizyka bez zmian: 45/45 scenariuszy A/B identycznych bit w bit.
- Testy: `tests/kola.test.mjs` (13 testów), dane z ChatGPT w `tests/dane/kola-dane-pojazdow.json` (Fiat, Ursus, Samuraj).
- Testy regresji fizyki jeżdżą teraz po ZAMROŻONYCH plikach pojazdów z 1.0 (`tests/dane/pojazdy-1.0/`), więc strojenie `pojazdy/*/pojazd.json` w grze nie psuje A/B ani testów `nadwozie`, `promien`, `hamsilnik` (opcja `pojazdyZrodlo` w `harness.mjs`; `null` = pliki z gry).

## 1.2 (w toku) – koła, krok 1.2a-2: opony z rozmiarem jako części

- Część w slocie opony może mieć `rozmiar` (+ `rodzina` albo jawne `parametry`). Zamontowana, zastępuje parametry osi z pliku pojazdu: geometrię (promień, szerokość, bok), moment bezwładności koła, długość styku, przyczepność, opór toczenia, sztywność. Opona fabryczna bez zmian.
- `promienOdniesienia` (przełożenie) zostaje liczony z koła seryjnego pojazdu: większa opona = wyższe przełożenie. Obrys nadwozia i `przeswit` liczone dla kół seryjnych, więc większe koło podnosi auto i zwiększa realny prześwit o różnicę promieni.
- Zgodność przy montażu (`zabudowaKol`): średnica osadzenia = felga seryjna, limity nadkola, najmniejsza felga. Niepasująca opona jest odrzucana (`Ta opona nie pasuje: ...`), a w migawce UI ma `pasujeDoAktywnego: false` i `powodNiezgodnosci`. `maxSzerokoscMm` w nadkolu jest opcjonalne (brak limitu szerokości, np. ciągniki).
- Bez opon z rozmiarem fizyka bez zmian: 45/45 scenariuszy A/B identycznych bit w bit.
- Testy: `tests/fizyka/opony-czesci.test.mjs` (4 testy: opona z jawnymi parametrami równymi fabrycznym daje identyczny przebieg, większa opona zmienia promień osi, prześwit i rozbieg zgodnie z fizyką, niepasujące opony odrzucane).
- Do zrobienia w 1.2b: sloty felg, typ części `opona` bez podziału przód/tył, migracja zapisu, UI garażu.

## 1.0 – wydanie

- Ostateczny audyt 0.51: spójność tras (karty, `trasy.json`, `opisTerenu`), dane części i pojazdów, uruchomienie w przeglądarce bez błędów i bez brakujących plików (poza grafikami tras).
- Trasa „Błotnisty las” w wersji z hopkami, dołami i wybojami (`tereny/blotyTeren.js`).
- Miniatury pojazdów w menu „Wybór auta” działają (usunięte `loading='lazy'` z miniatur tworzonych poza drzewem DOM, które przeglądarka wtedy w ogóle nie pobierała; to samo dotyczy miniatur tras).
- Karty tras: nazwy i opisy zgodne z `opisTerenu`, każda trasa ma własną grafikę `tereny/<nazwa pliku trasy>.png`.
- Polskie znaki w nazwach i opisach dwóch tras, usunięty komentarz `//tutaj` z `interface.js`.

## 0.51 – salon pojazdów (kupno Ursusa i Samuraja) i nawierzchnia „asfalt”

- **Kupowanie pojazdów:** w menu „Wybór auta” zablokowane pojazdy mają na przycisku napis „KUP · cena”. Pierwsze kliknięcie prosi o potwierdzenie (4 s), drugie kupuje: pobiera pieniądze i odblokowuje pojazd z kompletem części fabrycznych. Menu pokazuje saldo. Gdy brakuje środków, komunikat mówi ile.
- Ceny są w `ekonomia.json` w sekcji `cenyPojazdow` (domyślnie Ursus C-330 8000 zł, Samurai 12 000 zł). Pojazd bez wpisu nie jest do kupienia; Fiat 126p jest pojazdem startowym.
- `ODBLOKUJ_WSZYSTKIE_POJAZDY` ustawione na `false` (do testów nadal działa `?odblokuj` w adresie).
- Nowe żądanie `kup-pojazd` w `stanGracza.js` (funkcja `kupPojazd`), pole `salon` w migawce stanu gracza.
- **Nawierzchnia `asfalt`:** przyczepność statyczna 1,30, ślizgowa 1,20, sztywność poślizgu 1,15, opór toczenia 0,85. Wygląd jak gleba, ale z ciemnoszarym paskiem asfaltu na wierzchu zamiast zielonego. Działa w `rodzajPodloza`, `motyw` i w mnożnikach opon (`nawierzchnie.asfalt`).
- Bez asfaltu i bez zakupów wszystko działa jak w 0.50.

## 0.50 – ogranicznik obrotów silnika

- Klawisze **9** (90%) i **8** (80%) włączają ogranicznik obrotów; ponowne naciśnięcie tego samego klawisza lub **0** wyłącza. Ustawienie zostaje między próbami.
- Ogranicznik płynnie zdejmuje moment silnika w ostatnich 5% przed limitem (na podstawie obrotów kół i silnika), także przy kręceniu silnika na luzie i podczas zmiany biegu. Pedał gazu, sprzęgło i HUD działają jak dotąd.
- Automat zmienia bieg w górę ok. 4% przed limitem, żeby auto nie utknęło na ograniczniku.
- HUD: napis „OBROTY · LIMIT 90%” i niebieska kreska limitu na pasku obrotów. Tabela klawiszy w instrukcji ma nowy wiersz.
- Ograniczenie: ogranicznik tnie tylko moment silnika; obroty napędzane przez koła (zjazd, hamowanie silnikiem) mogą go przekroczyć.
- `odswiezHud`: odczyt wysokości tylko poza menu.
- Test: przy wyłączonym ograniczniku wyniki bit w bit jak 0.49; Ursus na stoku 20% i 30%: max obroty 91,2% (limit 90%) i 80,1% (limit 80%), zużycie silnika spada z 0,148 do ok. 0,007.

## 0.48 – opony a nawierzchnie (bieżnik pasuje do podłoża)

Każda opona może mieć własne mnożniki dla wybranych nawierzchni (błoto, piasek, lód, śnieg, żwir, skała, gleba), nakładane na mnożniki samej nawierzchni z `nawierzchnie.js`. Jodełka z Ursusa może więc wygrywać w błocie i piasku, a na glebie czy lodzie nie dawać nic ponad zwykłą oponę, i odwrotnie: opona zimowa z kolcami lepsza na lodzie, gorsza w błocie.

- **Pola** (każdy wpis nawierzchni, brak pola = 1, zakres 0.1–5): `przyczepnosc` (skrót: statyczna i ślizgowa naraz), `przyczepnoscStatyczna`, `przyczepnoscSlizgowa`, `sztywnoscPoslizgu`, `oporToczenia`.
- **Pojazd** (`pojazd.json`): `nawierzchnieOpon` = bieżnik fabryczny obu osi; `osie.tyl.nawierzchnie` / `osie.przod.nawierzchnie` = nadpisanie danej nawierzchni dla jednej osi.
- **Część w slocie opony** (`oponaTyl`, `oponaPrzod`): `efekty.nawierzchnie` – mnożone przez wartości z pojazdu. Sklep pokazuje je w opisie, np. „Błoto: przyczepność +50%, sztywność poślizgu +50%, opór toczenia -50%”.
- **Fizyka:** w pętli styku mnożniki opony danej osi (tył = oś napędzana w Ursusie) są nakładane na materiał pod konkretnym punktem styku; bez wpisu dla danej nawierzchni dokładnie jak w 0.47. Shift+F9 (nawierzchnie wył.) wyłącza też czynniki opon.
- **Walidacja:** nieznana nawierzchnia, nieznane pole albo wartość poza zakresem w pliku pojazdu = błąd wczytania z czytelnym komunikatem; w części = część odrzucona przy wczytaniu katalogu. `efekty.nawierzchnie` dozwolone tylko w slotach opon.
- **Testy:** A/B 0.47 ↔ 0.48 bit w bit (4 tereny × stara fizyka / skrzynia z krzywą, bez czynników, same jedynki i czynniki na nawierzchni, której teren nie ma): różnic 0. Mechanika: opona z bonusem tylko na błoto i piasek jedzie na glebie i lodzie identycznie jak seryjna, na błocie i piasku dalej; opona zamontowana z garażu działa, ta sama opona w magazynie nie.
- **Uwaga do strojenia:** na stoku Ursus w błocie reaguje na `sztywnoscPoslizgu` i `oporToczenia`; sama `przyczepnosc` prawie nie zmienia wyniku (ogranicza go sztywność poślizgu i przełożenie, nie przyczepność). W piasku pomaga głównie niski `oporToczenia`, a `sztywnoscPoslizgu` działa tam nieliniowo (zbyt duża potrafi pogorszyć wynik), więc dobieraj ją ostrożnie.
- Przykładowe części: `czesci/opona_tyl_jodelka_blotna.json` (Ursus) i `czesci/opona_tyl_lodowa.json` (wszystkie pojazdy). Nowe pliki trzeba dopisać do `czesci/katalog.json`.

## 0.47 – trasy z metą, kampania i bonus za ukończenie

- **Meta:** teren może zadeklarować długość w `opisTerenu.dlugoscM` (metry; start x = 0, meta w x = dlugoscM · 50 px). Dojechanie do mety kończy próbę z powodem „Trasa ukończona” (ekran „TRASA UKOŃCZONA” zamiast „KONIEC GRY”). Wywrotka, zatarcie itp. w tej samej klatce wygrywają. Dystans liczony do premii jest przycinany do długości trasy. Brak pola albo wartość < 100 / nie liczba = teren bez mety (z ostrzeżeniem), czyli stare tereny działają jak dotąd.
- **Kampania (`trasy.json`):** lista plików tras w kolejności odblokowywania. Pierwsza jest otwarta od początku, każda następna po ukończeniu poprzedniej. Trasy spoza listy (testowe) są zawsze dostępne. Zablokowanej trasy rdzeń nie wczytuje (`gra:teren-status` z `ok: false`, `zablokowany: true`, `wymagana`, `blad`). Zły lub brakujący plik = wszystkie trasy dostępne. Do testów: `ODBLOKUJ_WSZYSTKIE_TRASY = true` w main.js albo `?trasy=wszystkie`.
- **Postęp (`stan.trasy`):** dla każdej trasy z metą `{ukonczona, najlepszyM, ukonczenia}`, zapisywane także przy wyjściu do menu przed metą (najlepszy dystans). Format zapisu bez zmiany wersji, stare zapisy wczytują się z pustym postępem.
- **Bonus:** za PIERWSZE ukończenie trasy: `ekonomia.json` → `ukonczenieTrasy` (`bonus` + `bonusZaKm` · długość w km; robocze 200 + 200/km). Kolejne ukończenia dają tylko zwykłe premie za dystans i wysokość.
- **Dla UI:** migawka stanu gracza ma `trasy: { kampania: [id…], wszystkieOtwarte, lista: { id: { odblokowana, wymagana, wymaganaNazwa, ukonczona, najlepszyM, ukonczenia, nazwa, dlugoscM, kolejnosc, wKampanii } } }`. `gra:koniec-proby` ma nowe pola: `trasaId`, `dlugoscM`, `trasaUkonczona`, `premiaUkonczenia`, `pierwszeUkonczenie`, `odblokowanoTrase {id, nazwa}`, `kampaniaUkonczona`, `najlepszyM` (`premiaRazem` i `monetyRazem` zawierają bonus). `gra:teren-status` ma `id`, `dlugoscM`, `zablokowany`, `wymagana`, `blad`.
- **Na planszy (main.js):** brama mety (szachownica) w świecie gry, pasek postępu „X / dlugoscM m” u góry ekranu (`rysujPostepTrasy`), na ekranie przegranej na trasie z metą dopisek „(62% trasy)”.
- **Interfejs menu tras:** karty zablokowane (przyciemnione, „Zablokowana”, informacja co trzeba ukończyć), ukończone („✓ Ukończona (2×)”, zielony pasek), pasek postępu najlepszego dystansu, tag „Trasa: 5 km”. Klik w zablokowaną pokazuje powód, nic nie wysyła do rdzenia. Menu terenów odświeża stan przy każdym otwarciu.
- **Testy:** A/B 0.46 = 0.47 bit w bit (tereny 1, 2, 3, 5, stara fizyka i skrzynia z krzywą, skutki wł./wył.; dodatkowo z metą ustawioną daleko). Test mechaniki (tereny testowe 100–200 m): blokady i odblokowania, bonus tylko za pierwsze ukończenie, kwoty (konto = monety + premia + bonus), przycięcie dystansu, rekord nie spada po gorszej próbie, wyjście do menu przed metą, zapis i wczytanie (także zapis bez pola `trasy`), ukończenie całej kampanii, `?trasy=wszystkie`, błędne `dlugoscM` i `trasy.json`. Test UI w przeglądarce (Chromium): blokady, komunikaty, postęp, ✓, brak błędów JS.

## 0.46 – zatarcie silnika i druciarska naprawa

- **Zatarcie:** silnik zużyty w 100% zaciera się i próba kończy się z powodem „Silnik się zatarł” (komunikat modelu, ekran końca). Premie za przejechany dystans i zebrane monety są wypłacane normalnie. Działa tylko przy włączonych skutkach zużycia (Shift+F8 wyłącza, jak dla paliwa i kierowcy). Fizyka bez zmian: zatarcie to tylko warunek końca próby.
- **Blokada startu:** dopóki zatarty silnik jest zamontowany, kolejna próba się nie zaczyna (ekran końca: „Silnik zatarty. Napraw go awaryjnie albo wymień w garażu”). Blokada przetrwa zamknięcie i ponowne wczytanie gry (zdrowie silnika 0% w stanie gracza).
- **Druciarska naprawa (zadanie garażu `napraw-silnik`):** podnosi zdrowie zatartego silnika do 20% (ok. 12 minut typowej jazdy; siła napędu ok. ×0,76 z powodu zużycia 80%). Koszt 100 monet. Jedna naprawa na silnik; wyjątek (żeby gracz bez grosza nie utknął): kto ma mniej monet niż cena, może naprawić ponownie i płaci tyle, ile ma (nawet 0). Naprawa działa tylko na zatarty silnik i tylko poza jazdą.
- **Wymiana:** zatarty silnik można też zdjąć (zamontować inny z magazynu) i zezłomować.
- **Parametry:** `ekonomia.json`, sekcja `naprawaSilnika` (`cena`, `zdrowie` 0..1); błędna wartość = domyślna z ostrzeżeniem.
- **Dla UI:** migawka stanu gracza ma `naprawaSilnika` (`zatarty`, `mozliwa`, `koszt`, `darmowa`, `cena`, `zdrowiePoNaprawie`, `naprawy`, `powod`), a każda część w `instancja` ma `zatarta` i `naprawy`. `gra:koniec-proby` ma pole `silnikZatarty`. Szczegóły: `instrukcja-zatarcie.md`.
- **Testy:** A/B 0.45 = 0.46 bit w bit (tereny 1, 2, 3, 5, stara fizyka i skrzynia z krzywą, skutki wł./wył.; dodatkowo silnik wstępnie zużyty w 50%). Test mechaniki: zatarcie, blokada startu, garaż, naprawa (koszt, zdrowie, model), druga naprawa, bankructwo, wymiana i złomowanie, zapis i ponowne wczytanie, skutki wył., ekonomia.json.
- **Interfejs (0.46):** w garażu blok „Druciarska naprawa” (widoczny tylko przy zatartym silniku; cena, tryb „za darmo”, powód odmowy), napis ZATARTY przy silniku i w magazynie, przycisk „Stacja paliw” w stopce. Nowy ekran stacji paliw (`ui/stacja.js`, DOM jak garaż i sklep; zastępuje nieużywaną wersję na canvasie): stan baku, ceny paliw, tankowanie za 50/100/200 zł i do pełna. `ui/ekrany.js` ustawia `window.pokazEkran` (garaż i sklep wołały je, a nic go nie definiowało). Poprawka CSS: `.garaz-potwierdzenie` miało `display:flex` nadpisujące `.ukryte`, więc pytanie „Zezłomować?” było widoczne cały czas i wypychało układ garażu. Przetestowane w prawdziwej przeglądarce (Chromium) z rdzeniem `stanGracza.js`: 42 sprawdzenia, w tym pełne zadania `napraw-silnik` i `tankuj`.
- **Zmiany użytkownika przed 0.46:** sprzęgło przy pełnym zużyciu przenosi 50% momentu (`sprzegloSpadekMomentu` 0,35 → 0,50); wybite amortyzatory schodzą do 30% tłumienia (`spadekTlumienia` 0,60 → 0,70); panel F3 przesuwa się razem z kamerą (`ctx.translate(0, Math.round(kameraY))`); pliki terenów w podfolderze `tereny/`; `skrzynia.js`: `OBROTY_SPRZEGLA` 0,5 → 0,35 (mniej „ślizgania” sprzęgła, np. przy podjeżdżaniu pod górę silnik ma ok. 45% obrotów zamiast ok. 58%).

## 0.45 – ekonomia: premie za dystans i wysokość (`ekonomia.js`, `ekonomia.json`)

- **Premia za dystans:** na końcu próby gracz dostaje 10 monet za każde pełne 100 m i dodatkowo 50 za każdy pełny kilometr (150 monet za pierwszy km). Liczy się najlepszy dystans do przodu od startu (cofanie nie odejmuje, kręcenie się w miejscu nic nie daje). Parametry w `ekonomia.json` (`premiaDystansu`: `coMetrow`, `kwota`, `coWiekszyDystans`, `kwotaWiekszego`); brak pliku lub błędna wartość = domyślne z `ekonomia.js` z ostrzeżeniem w konsoli.
- **Premia za wysokość (opcjonalna, per teren):** naliczana tylko na terenach z `opisTerenu.premiaWysokosci: true`; domyślnie 5 monet za każde pełne 10 m zdobytej wysokości względem startu (najwyższy punkt, opadanie nie odejmuje). Wartości robocze w `ekonomia.json` (`premiaWysokosci`).
- **Kiedy wypłata:** raz na próbę, przy końcu gry (każdy powód) oraz przy wyjściu do menu w trakcie jazdy. Start zablokowany brakiem paliwa nic nie wypłaca. Monety trafiają do stanu gracza i są zapisywane razem ze zużyciem części.
- **Dla UI:** zdarzenie `gra:koniec-proby` z podsumowaniem próby (dystans, wysokość, monety zebrane, premie, razem, saldo, zużyte paliwo w litrach i monetach, zysk netto). Ekran końca gry w canvasie pokazuje te same pozycje. „Dystans” na ekranie końca to teraz najlepszy dystans, a nie pozycja w chwili końca.
- **Fizyka bez zmian:** test A/B 0.44 = 0.45 bit w bit (tereny 1, 2, 3, 5, stara fizyka i skrzynia z krzywą, skutki wł. i wył.).
- **W testach:** teren 5 jest sprawdzany przez użytkownika w ramach 0.45.
- **Nie zrobione, do decyzji:** zatarcie silnika i „druciarska” naprawa awaryjna (patrz wcześniejsza dyskusja); zasiłek niepotrzebny, bo zużycie tylko pogarsza parametry i nie blokuje jazdy.

## 0.44 – nawierzchnie (etap 2: ściany)

- **Zmiany użytkownika w 0.44 (UI i tereny):** poprawione błędne wyświetlanie wskaźnika paliwa; dodane 4 testowe trasy (razem z `teren_nawierzchnie.js` i terenami 1–5 do testów z ekonomią).
- **Ściany (F12):** tarcie koła o pionową krawędź terenu używa materiału z miejsca krawędzi (`nawierzchniaWX(xGruntu + w.dx)`, ten sam `rodzajPodloza(x)`). Mnożniki: przyczepność statyczna i ślizgowa (limity `maxStat`, `maxSl`) oraz sztywność poślizgu. Opór toczenia nie dotyczy ścian. Na glebie bez zmian (A/B 0.43 = 0.44 bit w bit: tereny 1, 2, 3 i 5, stara fizyka i skrzynia z krzywą, skutki wł. i wył.).
- **Sprawdzone:** limity tarcia na ścianie dla wszystkich 7 materiałów są dokładnie limitami gleby razy mnożniki z tabeli, a rzeczywiste tarcie nie przekracza limitu. Wspinanie po niewysokich stopniach (do 10 px) nie używa ściany, a od 12 px auto staje przy ścianie niezależnie od materiału (to zachowanie sprzed 0.43).
- **Wygładzanie granic materiałów:** niepotrzebne, nie wprowadzone. Testy granic (płasko i na stoku, gaz, hamulec, zablokowane koła, wąskie pasy, cały teren testowy) nie wykazały szarpnięć większych niż na jednolitym materiale. Wrócimy do tego, jeśli pojawią się na konkretnym terenie.

## 0.43 – nawierzchnie (etap 1)

- **Fizyka podłoża (`nawierzchnie.js`):** materiał pod każdym punktem styku koła daje cztery mnożniki istniejących wartości: przyczepność statyczną, przyczepność ślizgową, sztywność poślizgu i opór toczenia. Gleba = same jedynki, więc na glebie gra liczy się dokładnie jak w 0.42 (test A/B bit w bit: 3 tereny, stara fizyka i skrzynia z krzywą, skutki wł. i wył.).
- **Skąd materiał:** z tego samego `rodzajPodloza(x)`, którego używa renderer (id: gleba, piasek, blotko, skala, zwir, snieg, lod), więc wygląd i fizyka się nie rozjeżdżają. Teren bez `rodzajPodloza` ma materiał z `opisTerenu.motyw`, teren bez metadanych = gleba. Opcjonalnie plik terenu eksportuje `nawierzchnie` (nadpisania tabeli) albo `parametryNawierzchni(x)` (pełne przejęcie). Błędne wartości i wyjątki = gleba plus jedno ostrzeżenie w konsoli.
- **Gdzie w kodzie:** pętla styków w `krokFizyki`. Materiał dla styku `c` to `nawierzchniaWX(xGruntu + c.dx)`, gdzie `xGruntu` to pozycja koła użyta w `gruntPodKolem`. Mnożniki: `maxStatyczne`, `maxSlizgowe`, sztywność poślizgu (przeniesiona do pętli po stykach; w gałęzi zablokowanego koła mnożnik tylko w dół, bo `3 * masa` to granica stabilności), opór toczenia ważony wagami styków `c.w`.
- **Tabela robocza:** gleba 1/1/1/1, piasek 0.80/0.75/0.75/2.50, błoto 0.55/0.45/0.60/2.00, skała 1.25/1.15/1.20/0.80, żwir 0.90/0.85/0.90/1.40, śnieg 0.45/0.35/0.50/1.80, lód 0.15/0.10/0.35/0.60 (kolejność: statyczna, ślizgowa, sztywność, opór). Wartości do strojenia.
- **Przełączniki:** Shift+F9 albo `?nawierzchnie=0` w adresie = wszystkie nawierzchnie jak gleba (do porównań A/B). F3: wiersz „Podłoże” przy każdym kole. HUD: `daneHud.nawierzchnia` (id i mnożniki, null w powietrzu), do wykorzystania przez Gemini.
- **Uwaga:** pliki terenów z `opisTerenu.motyw` innym niż gleba i bez `rodzajPodloza` mają teraz fizykę tego materiału na całej trasie (zgodnie z tym, co pokazuje renderer).
- **Etap 2 (nie zrobione):** ściany (F12) nadal tarcie jak gleba; ewentualne wygładzanie granic materiałów, jeśli okaże się potrzebne (testy granic: brak szarpnięć).
- Poprawka z kamery (Math.round) już w pliku użytkownika; kamera pionowa bez zmian.

## 0.42 – paliwo (bak, zużycie, tankowanie)

- **Model zużycia (`paliwo.js`):** przepływ [l/h] = (jałowy + bsfc · P[kW] / (1000 · gęstość)) · skala · mnożnik silnika, gdzie P = moment z krzywej `momentSilnika` (Nm) × gaz × obroty. Zużycie zależy więc od obciążenia i obrotów, a pod górę na jedynce na kilometr schodzi dużo więcej niż na płaskim. Jedna stała skali `SKALA_PALIWA` (domyślnie 10; `?skalapaliwa=X` w adresie) reguluje tempo, dane pojazdów zostają realistyczne.
- **Dane:** sekcja `paliwo` w JSON pojazdu (pojemność baku w litrach, rezerwa, rodzaj, zużycie na biegu jałowym), `paliwa.json` (ceny, gęstość, bsfc benzyny i diesla), część-silnik może mieć `efekty.paliwo` (rodzaj, mnożnik zużycia). Rodzaj paliwa należy do silnika; wymiana na silnik innego paliwa spuszcza bak (paliwo przepada).
- **Stan gracza:** poziom paliwa jest per pojazd i zapisuje się jak zużycie części (restart klawiszem R nie dolewa paliwa). Nowa operacja `tankuj` (kwota 50/100/200 monet lub „do pełna” = tyle, na ile stać gracza), migawka ma `paliwo`, `paliwa` (z cenami) i `kwotyTankowania`; części-silniki mają `paliwoRodzaj`.
- **Koniec paliwa:** poniżej `rezerwaL` rezerwa (HUD), po wyczerpaniu moc silnika spada do zera w ciągu 4 s („opary”, `PALIWO_OPARY_S`), potem koniec próby („Skończyło się paliwo”; tylko przy włączonych skutkach, Shift+F8). Pusty bak = próba się nie zaczyna („Zatankuj w garażu”); jeśli gracza nie stać nawet na litr, dostaje darmową rezerwę i zdarzenie `gra:paliwo-awaryjne`.
- **HUD i diagnostyka:** `daneHud.paliwo` (patrz `instrukcja-dla-gemini-paliwo.md`), linia „Paliwo” w F3.
- **Testy:** v41 = v42 bit w bit (3 tereny, stary i nowy napęd, pełny bak; skutki WYŁ oraz pierwsze 300 klatek ze skutkami WŁ); jałowy 0,70 l/h i moc max Fiata 15,3 kW; opary i koniec gry; blokada startu i awaryjna rezerwa; tankowanie (kwoty, „do pełna”, zły rodzaj, brak monet); wymiana silnika na diesla; zapis i wczytanie; przełączanie pojazdów z osobnymi bakami; przepływy 0.41 bez regresji; stanGracza 36 testów.
- **Kalibracja (skala 1, pełny gaz, boty na terenach 1/2/3/5):** Fiat ≈ 5,4 l/h, C-330 ≈ 6,4–7,3 l/h, Samuraj ≈ 16 l/h. Przy skali 10 pełny bak starcza na ok. 29 min (Fiat 26 l), ok. 40 min (C-330, 45 l diesla) i ok. 15 min (Samuraj 40 l). Pojemności i jałowy w JSON-ach to wartości robocze do strojenia.

## 0.41 – integracja sklepu i garażu (stan gracza) z rdzeniem gry

- **Stan gracza w grze:** `main.js` wczytuje katalog części (`czesci/`) i stan (`localStorage`, klucz `autko.stanGracza`). Monety są teraz w `stan.monety` (zbierane monety trafiają od razu do stanu, zapis na końcu próby i przy wyjściu do menu). Odblokowany jest tylko Fiat126p (`ODBLOKUJ_WSZYSTKIE_POJAZDY`, `?odblokuj`); `?monety=N` ustawia monety, `?nowyzapis` zaczyna od zera.
- **Zdarzenia:** `gra:zadanie` (kup, zamontuj, zlomuj, ustaw-pojazd) → `gra:zadanie-wynik` + `gra:stan-gracza`; `gra:pytanie-stan` odświeża zużycie przed odpowiedzią. Po starcie rdzeń sam wysyła stan (pierwsze pytanie z `index.html` szło, zanim moduł ruszył). Garaż i sklep są zablokowane podczas jazdy. Wybór zablokowanego pojazdu w menu daje `gra:pojazd-status` z `ok: false`.
- **Wynik operacji dla UI:** `kup` → `czescId`, `nazwa`; `zamontuj` → `zdjeta` (= `zdjetaCzesc`: nazwa, zdrowie, zdrowieProcent); migawka ma `nazwa` pojazdu.
- **Części wpływają na model:** mnożniki parametrów (sztywność sprężyn, tłumienie, udział hamulców, opony, moc silnika) działają zawsze (Shift+F8 wyłącza tylko skutki zużycia); wytrzymałość każdego slotu mnoży się z wytrzymałością pojazdu i ulepszeń (stałe zużycia są teraz per oś: sprężyna, tłumik, klocki, opona); `trwaloscKlockow`/`odpornoscPlynu` z części.
- **Trwałe zużycie włączone** (`ZUZYCIE_TRWALE = true`): każda część ma własne zużycie, zdjęta wraca do magazynu z tym, co jej zostało; zużycie jest zapisywane per slot (`eksportujZuzycie` / `importujZuzycie`). Kierowca regeneruje się po przejeździe. `false` = jak do 0.40.
- **Testy:** v40 = v41 bit w bit (3 tereny × stary/nowy napęd, skutki WYŁ; pierwsze 300 klatek ze skutkami WŁ); stałe zużycia identyczne przy mnożnikach 1; eksport/import okrągły; przepływy w grze (zakup → montaż → efekt, zapis i wczytanie zużycia, blokada pojazdu i garażu, zmiana pojazdu z garażu); stanGracza 36 testów.

## Znane problemy / w toku

- **Wywrotka przy cofaniu pod pionową ścianę (po 0.22).** Gdy oś uniesionego koła znajdzie się nad szczytem ściany, narożnik trafia do obwiedni pionowej, a nie do bloku ściany. Nachylenie styku dochodzi do ok. 6,6, więc siła pozioma `F · nachylenie` jest wielokrotnie za duża (w logu: Mn = 1055 w jednym podkroku). Do sprawdzenia: obcięcie nachylenia w `nachylenieStyku()` do ±3 (test A/B). Wartości ±2 i ±1,5 psują podjazd pod ścianę 30 px, więc nie schodzić poniżej 3. Właściwa naprawa (narożniki tuż pod osią w bloku ściany, z penetracją prostopadłą) czeka na decyzję.
- Podjazd na ścianę 20 px jest wolniejszy przy `MARGINES_SCIANY = 0` (ok. 202 → 276 klatek do przodu, 208 → 405 do tyłu).
- Drgania ugięcia ok. 0,1–0,4 px przy staniu przy uskoku nie są w pełni wyjaśnione.

## 0.40 – zdrowie kierowcy (etap 6 systemu uszkodzeń)

- **Model:** kierowcę obciążają przeciążenia nadwozia: pionowe ponad 1 g (lądowania, dobicia zawieszenia) i wzdłużne (hamowanie, przyspieszanie). Przeciążenie to średnia z klatki (nowe całki `nzSuma`, `nxSuma` w `obciazenia.js`, tylko do odczytu, bez zmian w CSV), wygładzona filtrem ok. 65 ms, więc pojedyncze piki z podkroków nie liczą się, a liczy się czas trwania. Dawka = (g − 1,5)² · czas, przeciążenie liczone najwyżej jako 6 g (pojedyncze rozbicie nie zabija od razu). Poniżej 1,5 g kierowcy nic nie jest.
- **Skutek:** zdrowie kierowcy 0..1 (zużycie `kierowca`), komunikaty przy 50% i 80%. Gdy zdrowie się wyczerpie, próba kończy się („Kierowca nie wytrzymał przeciążeń”), o ile skutki uszkodzeń są włączone (Shift+F8).
- **Regeneracja:** po przejeździe kierowca odzyskuje zdrowie (`kierowcaRegeneracja` = 1: pełne; 0,5 = połowa), także przy trwałym zużyciu. Samo zdrowie w trakcie jazdy się nie regeneruje.
- **Kalibracja** (jazda z wciśniętym gazem po terenach, `zywotnoscKierowcyMin` = 10, `kierowcaRefNaMin` = 300): teren 2 ok. 5 min do utraty sił, teren 3 i 5 ok. 11–12 min, teren 1 praktycznie bez ryzyka.
- **Miękkie zawieszenie:** daje mniejsze przeciążenia tylko wtedy, gdy ma odpowiednio większy skok. Test lądowania z 0,9 m: sprężyny ×0,5 i skok ×2 → szczyt 5,0 g → 3,8 g, dawka −54%. Same miększe sprężyny bez zwiększenia skoku (`skokSprezyny`) siadają na odbojniku (ugięcie statyczne 41% → 83% skoku) i są gorsze od bazowych. To zachowanie wynika z modelu i jest ważne przy projektowaniu pojazdów (ChatGPT).
- **Wytrzymałość i interfejs:** nowa część `kierowca` w sekcji `wytrzymalosc` (JSON i ulepszenia). `daneUszkodzen`: `kierowca` (zużycie 0..1), `kierowcaPoziom` 0/1/2 oraz `kierowcaPrzeciazenie` (chwilowe przeciążenie w g). F3: linia „Kierowca”. Zapis w wersji 5 (1–4 nadal się wczytują).
- Test: jazda bit w bit jak w 0.39 (skutki wyłączone, 3 tereny, stary i nowy model napędu; pierwsze 300 klatek ze skutkami), testy modułu (stanie, spadek swobodny, filtr, ograniczenie 6 g, regeneracja, ochrona startu, wytrzymałość ×2, zapis), lądowania i koniec próby w grze.
- Do dostrojenia przez Ciebie: `kierowcaProg`, `kierowcaGMax`, `kierowcaRefNaMin`, `zywotnoscKierowcyMin`, `kierowcaFiltrKlatki`.
- Model zniszczeń gotowy (zawieszenie, sprzęgło, skrzynia, silnik, hamulce, opony, kierowca). Dalej: trwałe zużycie między trasami, wymiana części, sklep.

## 0.39 – zużycie opon i wytrzymałość zależna od pojazdu (etap 5 systemu uszkodzeń)

- **Opony – bieżnik** (`uszkodzenia.js`, osobno tył i przód): zużywa się od pracy tarcia w poślizgu (buksowanie, hamowanie, ślizg), `zywotnoscOponMin` = 30 (tylna oś napędzana; replay logów 0.33: 26–37 min, przód praktycznie się nie zużywa). Od zużycia 50% przyczepność (`przyczepnosc` i `przyczepnoscSlizgowa`) spada, do −35% przy 100%.
- **Opony – przebicie:** uderzenia w felgę (opona dobita do końca) sumują uszkodzenie: liczy się `nFelgaMax` ponad próg 6; przy sumie 150 opona jest przebita (logi: teren 5 ok. 60% na przejazd, teren 2 ok. 15–40%, teren 3 ok. 2%). Przebita opona w 10 s traci ciśnienie (do ×0,35), przyczepność spada o 25%, opór toczenia rośnie do ×3, więc auto jedzie na miękkiej oponie i feldze. Przebicie zostaje do końca próby (przy trwałym zużyciu: do wymiany).
- **Skutek:** podmiana parametrów osi (jak sprężyny): `przyczepnosc`, `przyczepnoscSlizgowa`, `cisnienieOpony`, `oporToczeniaOpony`; współczynniki zaokrąglone do 0,01.
- **Wytrzymałość zależna od pojazdu:** opcjonalna sekcja `wytrzymalosc` w JSON pojazdu (mnożniki żywotności części, patrz `instrukcja-wytrzymalosc-pojazdu.md`), plus mnożniki z ulepszeń (`gra:ulepszenia` z `wytrzymalosc`). Efektywna żywotność = bazowa × pojazd × ulepszenie. Wymaga nowego `pojazd.js` (sekcje `skrzynia`, `momentSilnika` i `wytrzymalosc` przekazywane dalej; walidacja nazw i wartości).
- **Interfejs:** `daneUszkodzen`: `oponaTyl`, `oponaPrzod` (bieżnik 0..1) z poziomem 0/1/2 (poziom 2 także po przebiciu) oraz nowe pola `oponaTylPrzebita`, `oponaPrzodPrzebita` (bool). F3: linia „Opony”.
- **Pod trwałe zużycie:** zapis w wersji 4 (wersje 1–3 nadal się wczytują); bieżnik i przebicie zostają przy `rozpocznijPrzejazd(stan, true)`.
- Test: wytrzymałość 1 = stałe zużycia bit w bit jak w 0.38; jazda bit w bit jak w 0.38 (skutki wyłączone, 3 tereny, stary i nowy model napędu; pierwsze 300 klatek ze skutkami); ×2 daje połowę zużycia we wszystkich 13 stałych; testy bieżnika, przebicia, wycieku, zapisu, `pojazd.js`, replay logów i upadek z 13 m w grze.
- Do dostrojenia przez Ciebie: `zywotnoscOponMin`, `oponaUderzeniaProg`, `oponaUderzeniaZyw`, `oponaGripSpadek`, parametry wycieku.
- Dalej: kierowca (wytrzymałość), potem trwałe zużycie między trasami i wymiana części.

## 0.38 – modyfikatory hamulców pod ulepszenia

- **`trwaloscKlockow`** (domyślnie 1): ile razy wolniej zużywają się klocki (2 = dwa razy dłużej). **`odpornoscPlynu`** (domyślnie 1): ile razy mniej nagrzewa się płyn od tego samego hamowania (2 = do przegrzania trzeba dwa razy więcej hamowania). Zakres 0,1..10, nieprawidłowe wartości są pomijane.
- Ustawianie: zdarzenie `gra:ulepszenia` z `detail = { trwaloscKlockow, odpornoscPlynu }` (można podać jedno z pól) albo `ustawModyfikatory(uszk, {...})` z `uszkodzenia.js`. Modyfikatory nie są zużyciem: nie czyści ich nowy przejazd ani reset, nie ma ich w zapisie zużycia (ulepszenia będą zapisywane osobno, przy trwałym zużyciu).
- Mechanizm przegrzewania płynu bez zmian: przy wartościach 1 wynik jest ten sam co w 0.37. Zmienia się tylko ilość ciepła dodawana do płynu.
- Test: jazda bit w bit jak w 0.37 (skutki wyłączone, 3 tereny, stary i nowy model napędu; pierwsze 300 klatek ze skutkami); moduł: ×2 daje dokładnie połowę zużycia / temperatury, drugi parametr nie rusza pierwszego; w grze: zdarzenie działa.
- Nie zmieniono domyślnej żywotności klocków (`zywotnoscKlockowHamowan` = 60 pełnych hamowań z 50 km/h): hamowanie 75 → 20 km/h to ok. 2,1 takiego hamowania, więc klocki starły się po ok. 29 cyklach.

## 0.37 – zużycie silnika i hamulców (etap 4 systemu uszkodzeń)

- **Silnik** (`uszkodzenia.js`): zużycie z trzech źródeł. (1) obciążenie: moment · obroty², (2) ogranicznik obrotów (czas powyżej 97%), (3) przegrzanie: „temperatura” z mocy cieplnej (moment · obroty) dzielonej przez chłodzenie powietrzem, które rośnie z prędkością jazdy (w postoju o połowę gorsze, pełne od 30 km/h), bezwładność 20 s. Typowa jazda daje temperaturę ok. 0,6–0,75, a dociskanie gazu w miejscu ok. 1,2. Do tego jazda na zbyt niskich obrotach pod obciążeniem (poniżej 30% obrotów przy momencie > 50%): ciągła niszczy silnik w 0,3 żywotności. Skutki: do −30% mocy przy zużyciu 100% i chwilowo do −20% przy przegrzaniu (od temperatury 0,95); mnożą siłę napędową razem ze sprzęgłem i skrzynią.
- **Hamulce:** klocki (osobno tył i przód) zużywają się proporcjonalnie do energii hamowania osi. Od zużycia 50% hamulec słabnie, do −40% przy 100%. Płyn hamulcowy ma osobną „temperaturę” w pełnych hamowaniach z 50 km/h bez ostygania: stygnie z czasem 90 s; od 2,5 (ok. 3 hamowania z rzędu) siła hamowania spada, do −50% przy 4,5; spadek mija po ostygnięciu. Skutek przez podmianę udziału hamowania osi (jak sprężyny).
- **Żywotność:** `zywotnoscSilnikaMin` = 60 (typowa jazda, replay logów 0.33: 59–91 min zależnie od terenu), `zywotnoscKlockowHamowan` = 60 pełnych hamowań z 50 km/h (przód zużywa się szybciej, ok. 105 vs 77 energii na hamowanie). Logi 0.33 nie zawierały hamowania, więc hamulce skalibrowano pomiarami w symulacji (hamowanie z 20/35/50/70 km/h).
- **Dane (`obciazenia.js`):** nowe kolumny napędu `M_obr_sum`, `M_obr2_sum`, `czasNiskie`.
- **Interfejs:** `daneUszkodzen`: `silnik` (zużycie 0..1, poziom 0/1/2) oraz nowe części `hamulecTyl`, `hamulecPrzod` (zużycie klocków 0..1, poziom 0/1/2) i `hamulecPlyn` (chwilowe przegrzanie płynu 0..1, poziom 0 chłodny, 1 słabnie, 2 mocno przegrzany; mija po ostygnięciu). Komunikaty: „Silnik: traci moc”, „Hamulec z tyłu: klocki się zużywają”, „Płyn hamulcowy: przegrzewa się” itd. F3 pokazuje silnik i hamulce.
- **Pod trwałe zużycie:** zapis w wersji 3 (wersje 1 i 2 nadal się wczytują). Przy `rozpocznijPrzejazd(stan, true)` zostają zużycie silnika i klocków, a stygną temperatura silnika i płyn hamulcowy.
- Test: skutki wyłączone = jazda bit w bit jak w 0.36 (losowe hamowania w skrypcie jazdy, stary i nowy model napędu, tereny 1–3); skutki włączone, pierwsze 300 klatek identyczne; testy modułu (silnik, hamulce, płyn, trwałość, zapis v2/v3); replay logów; w grze: 5 hamowań pod rząd wydłuża drogę z 73 do 140 klatek, po 4,5 min postoju wraca do 72; dociskanie gazu pod ścianą 2,5 min daje temperaturę 1,17 (silnik 14,5%, sprzęgło 33,5%).
- **Równolegle z Gemini (warstwa wizualna):** dodany szkielet sklepu i garażu (do dopięcia po zakończeniu modelu zniszczeń); poprawione skalowanie grafik karoserii (zmiany w `render/auto.js`: zamiast sztywnych szerokości i wysokości używane są wartości importowane z pliku JSON pojazdu); poprawiona grafika Suzuki Samurai.
- Dalej: opony (przebicie, jazda na feldze), kierowca, wypadanie biegu, trwałe zużycie między trasami (wymiana części).

## 0.36 – zużycie sprzęgła i skrzyni (etap 3 systemu uszkodzeń)

- **Sprzęgło** (`uszkodzenia.js`): okładzina zużywa się od energii poślizgu ponad próg 0,15 (różnica obrotów silnika i kół razy moment) plus przegrzanie (suma z wygasaniem 8 s, dodatkowe zużycie powyżej progu). Skutki: od zużycia 50% sprzęgło przenosi coraz mniej momentu (do −35% przy 100%), a przegrzane chwilowo do −25%. Ciągły poślizg (np. dociskanie gazu pod ścianą) zużywa sprzęgło ok. 5× szybciej niż zwykła jazda.
- **Skrzynia:** trzy składniki, sumowane do jednego zużycia 0..1. (1) zębatki: zmęczenie od obciążenia L = moment silnika × przełożenie względne, wykładnik 3 (pierwszy bieg obciąża ok. 40× mocniej niż czwarty); (2) synchronizatory: za każdą zmianę biegu różnica obrotów silnika sprzed zmiany i kół na nowym biegu (zmiana na luz nie liczy się); (3) udary napędu: tarcie napędzanych kół > 3× obciążenie statyczne (lądowanie z kręcącymi się kołami). Skutki: do −10% siły napędowej i do 2× dłuższa przerwa przy zmianie biegu przy zużyciu 100%. Wypadanie biegu na razie nie jest zrobione.
- **Żywotność:** `zywotnoscSprzeglaMin` = 40 i `zywotnoscSkrzyniMin` = 90 (typowa jazda, kalibracja na logach 0.33: sprzęgło 31–68 min, skrzynia 61–232 min zależnie od terenu). Współczynniki kalibracyjne (`poslizgRefNaMin`, `zebRefNaMin`, `synRefNaMin`) zostają, zmieniasz tylko żywotność.
- **Pod trwałe zużycie:** stan napędu jest częścią zapisu (`zapiszUszkodzenia` wersja 2; wersja 1 nadal się wczytuje). Nowa funkcja `rozpocznijPrzejazd(stan, trwale)`: przy `trwale = true` zużycie części zostaje, zerują się tylko temperatury, cykle w toku, ochrona startu i komunikat. Przełącznik `ZUZYCIE_TRWALE` w `main.js` (domyślnie `false`: każda próba od zera). Zmiana pojazdu zawsze zeruje zużycie, a wczytywanie per pojazd dojdzie razem z trwałym zużyciem.
- **Dane (`obciazenia.js`):** nowe kolumny napędu `E_poslizgSprz`, `L_sum`, `L_max` i `<oś>_tarcieMax`. `skrzynia.js`: pole `obrotyKolPot` (obroty kół na aktualnym biegu także w czasie przerwy) i `mnoznikPrzerwy`.
- **Interfejs:** `daneUszkodzen.sprzeglo` / `skrzynia` (zużycie 0..1) z poziomami 0/1/2 (od 50% i 80%), komunikaty „Sprzęgło: ślizga się”, „Skrzynia: zużyta” itd. F3 pokazuje zużycie napędu. Shift+F8 wyłącza także skutki napędu.
- Test: skutki wyłączone = jazda bit w bit jak w 0.35 (stary i nowy model napędu, tereny 1–3); skutki włączone, pierwsze 300 klatek identyczne; testy modułu (sprzęgło, zębatki, synchronizatory, udary, ochrona startu, tryb trwały, zapis v1 i v2); replay logów 0.33; jazda w grze z przyspieszonym zużyciem; restart w trybie trwałym.
- Dalej: silnik; potem opony i kierowca; hamulce (zużycie klocków, przegrzanie płynu) i trwałe zużycie między trasami.

## 0.35 – zużycie zawieszenia (etap 2 systemu uszkodzeń: sprężyny i amortyzatory)

- Nowy moduł `uszkodzenia.js` (logika bez DOM-u, deterministyczny, stan do zapisu i wczytania). Czyta z `obciazenia.js` to, co zebrano w klatce, i liczy zużycie osobno dla tylnej i przedniej osi.
- **Sprężyna:** zmęczenie metodą Minera. Amplituda cyklu a = siła w sprężynie / obciążenie statyczne koła (z energii sprężyny); cykl zamyka 3 klatki spokoju, a do sumy idzie jego szczyt. Życie N(a) = 1000 · (a/3)^-5, więc podwojenie amplitudy to ok. 32× większe zużycie; poniżej a = 1,4 nic się nie zużywa. Osobny składnik **udarowy**: energia odbojnika ponad próg 1,0 w cyklu (mocne lądowanie).
- **Amortyzator:** praca (energia tłumika w klatce) plus przegrzanie (suma z wygasaniem 10 s; dodatkowe zużycie powyżej progu). Energia tłumika w klatce jest ucinana do 6 · (energia sprężyny + odbojnika + 0,5), co odsiewa fałszywe piki z krawędzi ścian (w logach n = 70–89 w jednej klatce przy energii sprężyny ok. 0,3).
- **Skutki w grze:** sprężyna traci do 30% sztywności, amortyzator do 60% tłumienia (proporcjonalnie do zużycia). Na granicy klatki `main.js` podmienia `k.p` na zamrożoną kopię parametrów osi (współczynniki zaokrąglone do 0,01, więc obiekt zmienia się rzadko). Przy zużyciu 0 `k.p` jest dokładnie parametrami bazowymi. **Shift+F8** wyłącza skutki (zużycie dalej się liczy), do porównań A/B.
- **Żywotność:** `zywotnoscSprezynyMin` = 25 i `zywotnoscTlumikaMin` = 30 na górze `uszkodzenia.js` (`PARAMETRY_DOMYSLNE`); jedna liczba, zmiana nie wymaga niczego więcej. Sprężyna: 25 min dotyczy zmęczenia typowej jazdy (średnia z logów 0.33), udary skracają czas na ostrych terenach. Na logach 0.33: teren 3 ok. 25–33 min, teren 2 ok. 14–17 min, teren 5 ok. 9–11 min (sprężyna); amortyzator ok. 22–33 min. `odbojnikSkala = 0` wyłącza udary.
- **Ochrona startu:** przez pierwsze 300 klatek (5 s) próby nic się nie zużywa (lądowanie ze startowej wysokości 120 px to nie jazda). Zużycie zeruje się przy każdej nowej próbie.
- **Interfejs:** `daneUszkodzen` jest teraz wypełniane (`dostepne = true`): `sprezynaTyl/Przod` i `amortyzatorTyl/Przod` jako zużycie 0..1 i poziom 0 (poniżej 50%), 1 (od 50%), 2 (od 80%); pozostałe części dalej −1. `komunikat` pojawia się przy przekroczeniu poziomu (np. „Sprężyna z tyłu: osłabiona”) na 2 s. F3 pokazuje zużycie w procentach.
- Test: skutki wyłączone = ta sama jazda co w 0.34 bit w bit (stary i nowy model napędu, tereny 1–3); skutki włączone, pierwsze 300 klatek identyczne. Testy modułu: wartości cykli, skala 32×, udar, filtr pików, determinizm, zapis i wczytanie, współczynniki; replay logów 0.33; jazda w grze z przyspieszonym zużyciem (parametry osi się zmieniają, bez NaN, Shift+F8 przywraca bazowe).
- Dalej: opony (przebicie, jazda na feldze), silnik, skrzynia, sprzęgło, kierowca; progi poziomów i skutki do dostrojenia po jazdach testowych.

## 0.34.1 – dopuszczone motywy `snieg` i `lod`

- `main.js` przepuszczał tylko pięć motywów podłoża; `render/teren.js` od Gemini zna też `snieg` i `lod`, więc te dwa zostałyby zamienione na `gleba`. Lista rozszerzona. Poza tym bez zmian (fizyka identyczna).

## 0.34 – haki dla warstwy graficznej (Gemini), fizyka bez zmian

- Nowy plik `render/teren.js` (na razie zaślepka rysująca płaski zielony teren jak dotąd; Gemini podmienia go na docelowy). Eksporty: `przygotujTeren(ctx, opisTerenu)` (raz po wczytaniu terenu) i `rysujTeren(ctx, canvas, poczatekX, wysokoscTerenu, rodzajPodloza, motywDomyslny)` (co klatkę). Wyjątek z tego modułu nie zatrzymuje gry: po pierwszym błędzie `main.js` wraca do wbudowanego prostego rysowania.
- Metadane terenu (opcjonalne eksporty pliku terenu): `opisTerenu = { nazwa, opis, motyw }` i `rodzajPodloza(x)`. Motywy: `gleba`, `piasek`, `skala`, `zwir`, `blotko` (od 0.34.1 także `snieg`, `lod`). Brak eksportów lub nieznany motyw = `gleba` (z ostrzeżeniem w konsoli); renderer zawsze dostaje funkcję `rodzajPodloza`. Zdarzenie `gra:teren-status` ma teraz `detail.opis` (opis terenu albo `null`).
- `rysujInterfejs` dostaje 6. argument `daneUszkodzen` (na razie `dostepne: false`, części `-1`, poziomy `0`), żeby Gemini mógł przygotować kontrolki zużycia; zapełni go model uszkodzeń. `interface.js` musi tolerować ten argument.
- Gradient nieba jest tworzony raz (a nie co klatkę).
- Warstwa graficzna (Gemini, opis do 0.34): interfejs z kontrolkami zużycia (sprężyny przód/tył, amortyzatory przód/tył, opony przód/tył, silnik, skrzynia, kierowca); poprawione wyświetlanie biegu (R przy jeździe do tyłu); urozmaicony teren w `render/teren.js` (gleba, piasek, skała, żwir, błotko; śnieg i lód w przygotowaniu) z danymi `export const opisTerenu = {nazwa, opis, motyw}`.
- Test: ta sama jazda co w 0.33 bit w bit (stary i nowy model napędu, tereny 1–3, F-przełączniki, restart); testy metadanych (poprawne, brak, zły motyw, wczytanie z pliku), błędu w module graficznym i kształtu `daneUszkodzen`.

## 0.33 – obciążenia na klatkę (etap 1 systemu uszkodzeń, tylko odczyt)

- Nowy moduł `obciazenia.js` (logika bez DOM-u): zbiera 24 podkroki fizyki do jednego wiersza na klatkę, osobno dla tylnej i przedniej osi. Bufor ok. 60 s (3600 klatek). Fizyka nie czyta z niego niczego i niczego do niego nie zmienia.
- Zawieszenie i opona (na oś): `nMax`, `nSr` (siła zawieszenia / obciążenie statyczne koła), prędkość ściskania i rozprężania, dobicie odbojnika (px i czas), energia odbojnika i tłumika, szczyt energii sprężyny, dobicie opony do felgi (px, `nFelgaMax`), ugięcie opony jako % grubości, poślizg i energia poślizgu, energia hamulca (przybliżona), prędkość obwodowa koła, czasy w kontakcie i w powietrzu.
- Nadwozie: `nz` (przeciążenie pionowe w g: 1 = stoi, 0 = spadek, >1 = lądowanie), `nx` (wzdłużne), przyspieszenie kątowe, prędkość obrotowa.
- Napęd „na zapas”: energia napędu, proxy poślizgu sprzęgła, czas na ograniczniku obrotów i powyżej 90% obrotów, zdarzenia zmiany biegu (z–do, obroty przed zmianą), liczniki zmian biegu i reduktora, obroty, rpm, moment, bieg, stan reduktora, gaz, hamulec, nachylenie terenu, licznik dachu.
- Klawisze: **Shift+F4** zapisuje CSV (`autko-obciazenia.csv`; wiersze `#` z metadanymi: pojazd, masa, obciążenie statyczne, liczba podkroków); F3 pokazuje szczyty z ostatniej sekundy. Zwykły F4 (rejestrator kontaktu) działa jak dotąd.
- Zmiana interfejsu (Gemini; haki w `main.js` są w 0.34): wygląd terenu (nowy `render/teren.js`, zmienne podłoże, opcjonalne eksporty `opisTerenu` i `rodzajPodloza` w plikach terenu), karty terenów i pojazdów w menu oraz kontrolki zużycia podzespołów w HUD (szósty argument `rysujInterfejs`: `daneUszkodzen`, na razie z `dostepne = false`). Kontrakt: `odpowiedz-dla-gemini-teren-menu-hud.md`. Po dostarczeniu plików podłączam je w `main.js`.
- Test: ta sama jazda co w 0.32 bit w bit (stary i nowy model napędu, tereny 1–3, F-przełączniki, restart). Koszt: ok. 0,01–0,1 ms na klatkę.
- W danych z testów widać piki n na pojedynczych klatkach rzędu 25–100 na terenach 2/3/5 (uskoki, ściany). Progi uszkodzeń nie mogą opierać się na gołym maksimum; potrzebny filtr albo energia na klatkę (etap 2).

## 0.32 – krzywa momentu silnika

- Wprowadzono trzy pojazdy: **Fiat 126p** (uznany za gotowy, wzorzec do przeliczania innych), **Ursus C-330** (statystyki w dopracowaniu) i **Suzuki Samurai** (statystyki w dopracowaniu, grafika jeszcze tymczasowa, bez docelowej).
- Nowa, opcjonalna sekcja `momentSilnika` w pojazd.json: `obrotyMaxRpm`, `obrotyJaloweRpm`, `punkty` [[obr/min, Nm], ...] (obroty rosnąco). Gra normalizuje krzywą do maksimum, więc `mocSilnika` to siła w szczycie momentu. Walidacja i tabela (interpolacja liniowa) w `skrzynia.js` (`przygotujMoment`, `momentWzgledny`); `pojazd.js` przekazuje sekcję dalej.
- Z krzywą siła napędowa = `mocSilnika · g · moment(obroty silnika)`; obroty silnika to te same, które liczy skrzynia (z „sprzęgłem” przy ruszaniu), więc na postoju silnik ma moment z obrotów jałowych. Zastępuje dotychczasowy liniowy spadek siły z prędkością (`maxPredkoscWPrzod`, `maxPredkoscWTyl` przy krzywej nie mają wpływu).
- Przy krzywej ogranicznik prędkości obwodowej kół jest tylko zabezpieczeniem (działa w ostatnich 3% limitu), bo obroty ogranicza krzywa. Prędkość maksymalna na biegu: `maxPredkoscObwoduKola / g`. Bez krzywej ogranicznik działa jak dotąd (liniowo).
- Obroty jałowe z krzywej (`obrotyJaloweRpm / obrotyMaxRpm`); `obrotyJalowe` w `skrzynia` razem z krzywą jest błędem.
- Nowe pola: `stanDzwieku` i `daneHud` dostały `obrotyRpm`, `obrotyMaxRpm` (0 bez krzywej) i `moment` (0..1). Panel F3 pokazuje obroty w obr/min i moment.
- Bez sekcji `momentSilnika` pojazd jedzie dokładnie jak w 0.31 (test: bit w bit na terenach 1–3, także z przełącznikami F i restartem).
- Wniosek ze strojenia malucha: opór toczenia opon (`oporToczeniaOpony` 0,03) ograniczał prędkość bardziej niż silnik; przy krzywej i mocy ok. 0,05 potrzebne ok. 0,005. Test na płaskim: biegi 1–4 do ok. 30 / 49 / 79 / 102 km/h, 0–100 km/h ok. 49 s (automat).

## 0.31 – skrzynia biegów, reduktor, obroty silnika

- Nowy moduł `skrzynia.js` (sama logika, bez fizyki i rysowania): walidacja opcjonalnej sekcji `skrzynia` w JSON-ie, stan przekładni, zmiana biegów, reduktor, automat, obroty silnika.
- Model: przełożenie względne g = (przełożenie biegu / przełożenie odniesienia) × przełożenie reduktora. g mnoży siłę napędową i dzieli limity prędkości (też ogranicznik obwodu koła). **g = 1 daje dokładnie dotychczasową fizykę.** Auto bez sekcji `skrzynia` jedzie jak w 0.30 (test: bit w bit na terenach 1–3, także z F-przełącznikami i restartem).
- Bieg 0 = luz (silnik kręci się swobodnie, brak napędu). Zmiana biegu ma przerwę w napędzie (`czasZmianyBiegu`). Reduktor przełącza się tylko do `maxPredkoscZmianyKmh` (domyślnie 3 km/h); z włączonym reduktorem wszystkie biegi są mnożone przez jego przełożenie.
- Obroty silnika `obroty` 0..1: z prędkości kół napędzanych × g (w luzie i przy zmianie biegu swobodne, z gazem rosną), wygładzone.
- Automat (domyślnie włączony, `DOMYSLNIE_AUTOMAT` w `skrzynia.js`): decyduje po prędkości auta względem podłoża (nie po buksujących kołach), progi `obrotyWGore` 0,75 i `obrotyWDol` 0,35, odstęp min. 0,5 s, pod gazem redukcja później. W automacie E/Q działają tylko między luzem a jazdą.
- Klawisze (tylko podczas jazdy): E bieg w górę, Q w dół, X luz, Z reduktor, T automat/ręczna. Odmowa (np. reduktor w ruchu) daje komunikat w polu `komunikat`.
- `pojazd.js`: pole `skrzynia` w opisie (`POLA_OPISU` + kopia w zwracanym obiekcie). Zła sekcja odrzuca pojazd przy wyborze, poprzedni zostaje.
- `stanDzwieku`: nowe pola `bieg`, `reduktor`, `obroty`, `przerwaNapedu`, `automat`. Do HUD: obiekt `daneHud` jako 5. argument `rysujInterfejs` (obecny `interface.js` go ignoruje). Panel F3: dwie nowe linie.
- Uwaga strojenia: niskie biegi mnożą siłę napędową g-krotnie, a fizyka była stroiona przy g = 1. Przy buksowaniu zmniejsz rozpiętość przełożeń w JSON-ie.

## 0.30 – połączenie z modułem dźwięku

- `main.js`: budowanie obiektu `stanDzwieku` (gaz, prędkość i km/h według skali 50 px = 1 m, prędkość pionowa, hamulec, dane obu kół: kontakt, poślizg, prędkość obrotowa, ugięcie) i przekazywanie go do `dzwiek.js`; fizyka nie czyta niczego z dźwięku.
- Wywołania: `uruchomDzwiek` przy „Nowa gra", `aktualizujDzwiek` co klatkę, `zatrzymajDzwiek` w menu i na końcu gry, klawisz M wycisza i włącza dźwięk.
- Błąd w `dzwiek.js` nie zatrzymuje gry: pierwszy wyjątek wyłącza dźwięk do końca sesji (komunikat w konsoli).
- `dzwiek.js`: warstwa dźwiękowa (Web Audio, synteza w przeglądarce) napisana przez Gemini według `instrukcja-dzwiek-gemini.md`; działa w grze, dźwięk zależy od obrotów i różni się między pojazdami.
- Fizyka bez zmian (test: ta sama jazda co w 0.29, bit w bit).

## 0.29 – rampa gazu per pojazd, skala świata, przesunięcie grafiki

- Rampa gazu (czas narastania i opadania, w sekundach) jest parametrem pojazdu w `pojazd.json`; fizyka czyta ją z aktualnego pojazdu przy każdej klatce, więc zmienia się razem z wyborem auta (wcześniejsze stałe w `main.js` zastąpione).
- Skala świata 50 px = 1 m: licznik prędkości i dystansu (HUD) oraz dystans na ekranie końca gry przeliczone zgodnie z tą skalą.
- `grafika.przesuniecieX` w `pojazd.json`: przesunięcie obrazka nadwozia w poziomie (obok `przesuniecieY`).
- Dodano instrukcje dla warstwy dźwiękowej (`instrukcja-dzwiek-gemini.md`); sam dźwięk jeszcze niezaimplementowany.

## 0.28 – nowa grafika menu, wybór pojazdów z gry

- Nowa grafika menu (warstwa wizualna, bez zmian w skryptach) według wytycznych z `wytyczne-wyglad-gemini.md`.
- Wybór pojazdu z menu gry, bez podmiany plików: przyciski pojazdów w `index.html` (`data-pojazd` = nazwa folderu w `pojazdy/`).
- `pojazd.json`: `grafika.przesuniecieY` służy do ręcznego dopasowania obrazka nadwozia (Fiat: 16).

## 0.27 – pojazdy w folderach, wybór auta z menu

- Struktura: `pojazdy/<Folder>/pojazd.json` + grafiki nadwozia i koła w tym samym folderze (ścieżki grafik liczone od folderu pojazdu).
- `pojazd.json`: nowe pola `grafika.szerokosc`, `grafika.wysokosc`, `grafika.przesuniecieY` (wymiary rysunku nadwozia, wcześniej na stałe w `render/auto.js`).
- Menu: przycisk „Wybór auta" (`data-pojazd` = nazwa folderu); `main.js`: `wybierzPojazd`, `zastosujPojazd` (podmiana danych w miejscu, tylko z menu), zdarzenia `gra:wybierz-pojazd` / `gra:pojazd-status`; `POJAZD_DOMYSLNY` = pojazd startowy.
- Błąd wczytania pojazdu: zostaje poprzedni, menu pokazuje komunikat.
- Fizyka bez zmian (test: Fiat z folderu = wersja sprzed refaktoryzacji, bit w bit).

## 0.26 – pojazd z pliku JSON, parametry per oś, rozdział napędu i hamulców

- `pojazdy/fiat_126p.json`: wszystkie parametry auta i nazwy grafik; `pojazd.js`: schemat parametrów, wczytywanie i sprawdzanie pliku (czytelne błędy).
- `main.js`: pojazd wczytywany przy starcie (`await wczytajPojazd`); `KONFIGURACJA_OSI` (nadpisania osi) zastąpiła `OPONY_OSI`; efektywne parametry koła w `kolo.p` (zamrożone kopie).
- `promienKola` brany z danego koła (obwiednia, styk, napęd, opór toczenia, tarcie, poślizg); `render/auto.js` rysuje każde koło własnym promieniem.
- Rozdział napędu i hamowania w procentach tył/przód (`rozdzialNapeduTyl/Przod`, `rozdzialHamowaniaTyl/Przod`, suma 100). 50/50 = zachowanie sprzed zmiany (potwierdzone testem bit w bit).
- Wersje 0.24–0.25 (teren 3, menu, refaktoryzacja osi) nie są tu opisane osobno.

## 0.23 – rysowanie ugięcia opony

- `kolo.js`: ugięcie rysowane jako cięciwa na każdy styk, dwustronnie przy dwóch stykach, także przy styku ze ścianą.
- Ugięcie nie przekracza `grubloscOpony`. Gdy `delta` jest większe, koło lekko zapada się w grunt.
- F9: żółta linia na każdy styk, o fizycznej długości cięciwy.
- `main.js`: trzy drobne dodatki tylko do rysowania (`k.scianyStyk`, `k.grubloscOpony`, zapis styku ze ścianą). Fizyka identyczna jak w 0.22.
- `obrazKola.js` (stara wersja na zmiennych globalnych) nie jest potrzebny.

## 0.22 – styk ze ścianą pionową (F12 / F2)

- Punkty terenu wyższe niż oś koła nie podnoszą już osi (wcześniej oś „teleportowała się" w górę o H − r przy ścianie wyższej niż oś).
- Krawędzie skoków są zwracane jako ściany; ściana działa, gdy jej góra jest nad osią, a dół pod osią.
- Siła normalna ze ściany z penetracji poziomej, tarcie pionowe z histerezą, moment silnika przenoszony na ścianę.
- Nowe stałe: `MARGINES_SCIANY` (0), `SZTYWNOSC_SCIANY` (8,0), `TLUMIENIE_SCIANY` (3,0).
- F2 jako zapasowy klawisz (przeglądarki przechwytują F12).
- Rejestrator: kolumny `sciana_N`, `sciana_T`.
- Wspinanie zależy od przyczepności: przy domyślnym μ = 0,9 ściana 30 px nie jest pokonywana.

## 0.21 – dwa punkty styku opony (F8)

- Kandydaci na styk to lokalne minima obwiedni; drugi styk musi leżeć co najmniej `MIN_ODSTEP_STYKOW · r` (0,5 r) od głównego i mieć dodatnią penetrację.
- Nacisk dzielony wagami z penetracji; każdy styk ma własne nachylenie, poślizg i flagę poślizgu.
- Ogranicznik F11 działa na sumę tarcia.
- F6: wygładzanie nachylenia `MAX_ZMIANA_NACHYLENIA` (zalecane 0,15), opcjonalne.
- Rejestrator: kolumny `styki`, `dx2`, `nachylenie2`, `w1`, `w2`, `tarcie2`.
- Bez F8 wynik identyczny z bazą na gładkim terenie.

## 0.20 – ogranicznik przeregulowania tarcia (F11)

- Suma tarcia nie przekracza wartości, która w danym podkroku zeruje poślizg (z uwzględnieniem silnika i hamulca). Likwiduje chatter i wystrzały nadwozia.

## 0.19 – dokładny narożnik uskoku (F10)

- Położenie skoku znajdowane bisekcją (`POG_SKOKU_TERENU` = 3 px); oba końce przedziału dodawane do obwiedni. Oś koła przestała skakać o kilka px na krawędzi.

## 0.18 – wizualne ugięcie opony

- `POWIEKSZENIE_UGIECIA_OPONY` (tylko rysowanie), F9 (linia styku), panel F3 w dwóch kolumnach.

## 0.17 – opony per oś

- `OPONY_OSI`: osobne parametry opony dla przedniej i tylnej osi.

## 0.15.1 – diagnostyka kontaktu i hamowanie przy uskoku

- Opis w ściągawce „Parametry auta – ściągawka do strojenia", sekcja „Diagnostyka kontaktu i hamowanie przy uskoku".

## Rejestrator (skróty)

F3 panel · F4 zapis CSV · F6 wygładzanie · F7 odmrożenie · F8 dwa styki · F9 linia styku · F10 dokładny narożnik · F11 ogranicznik tarcia · F12/F2 ściana.

## Ustalenia stałe

- `PODKROKI_NA_KLATKE` = 24; generator terenu bez zmian.
- Nastawy użytkownika nie są zmieniane: `silaHamowania` 0,5, `momentBezwladnosci` 500, `sztywnoscOdbojnika` 2–3.
- Hamowanie i wcześniejsze poprawki zostają.

## 1.2 (w toku) – pauza (klawisz P)

- **P** włącza i wyłącza pauzę w trakcie jazdy: fizyka, licznik przejazdu, monety i chmury stoją, silnik milknie, scena rysuje się dalej z nakładką „PAUZA”. Pauza kończy się sama po wyjściu do menu (Esc), restarcie (R) lub końcu próby. P poza jazdą nic nie robi.
- Bez pauzy zachowanie gry bez zmian (A/B 45/45 bit w bit). Nowy test: `tests/fizyka/pauza.test.mjs`.

## 1.2 (w toku) – koła, krok 1.2b-1/2: opony i felgi niezależne od osi, zapis v2

- Nowe sloty `felgaPrzod`, `felgaTyl`. Części `"slot": "opona"` / `"felga"` pasują na dowolną oś (os wskazuje gracz); stare `oponaPrzod`/`oponaTyl` działają jak dotąd. Części fabryczne zostają na swojej osi.
- Felga ma tylko rozmiar (`felgaCale`). Opona i felga muszą mieć tę samą średnicę osadzenia oraz mieścić się w limitach pojazdu; sprawdzane przy każdym montażu.
- Nowe zadanie `zamontuj-kolo` (felga + opona naraz, atomowo) – do zmiany średnicy felgi. `zamontuj` przyjmuje `os`.
- Migawka dla UI: `rodzaj`, `sloty`, `osie`, `pasujeNaOsi`, `powodyNaOsi`, `partnerzy`; wpisy `czesci` pojazdu mają `os` i `rodzaj`.
- Zapis gry: wersja 2, migracja 1→2 dodaje fabryczne felgi (zapisy z 1.0/1.1 wczytują się bez zmian opon i części).
- Fizyka bez zmian (A/B 45/45 bit w bit). Testy: `tests/kola-czesci.test.mjs` (12), rozszerzony `tests/zapis.test.mjs` i `tests/fizyka/opony-czesci.test.mjs`.

## 1.2 (w toku) – koła, krok 1.2b-3: katalog opon ogólnych, felgi, kontrakt UI

- Pliki opon w `czesci/` zmienione na części ogólne (`"slot": "opona"`), nazwy bez „przód/tył”. Id zostały, więc zapisy graczy działają. Zdublowane `opona_tyl_seria` i `opona_tyl_mt` mają `"wSklepie": false` (nie są już sprzedawane).
- Nowe części: `felga_stalowa_12`, `felga_stalowa_15`, `felga_stalowa_16`.
- `pasujeDoAktywnego` dla opon i felg znaczy teraz: mieści się w limitach pojazdu (nadkole, najmniejsza felga). Czy pasuje do aktualnie założonego drugiego elementu koła mówią `pasujeNaOsi` i `wymagaKompletu`, więc sklep pokazuje też felgi o innej średnicy (do kupienia w komplecie).
- Nowy test `tests/ui-kontrakt.test.mjs`: sprawdza, że UI używa tylko zdarzeń, zadań i pól migawki, które istnieją w rdzeniu.
- Uwaga: garaż po tej zmianie wymaga nowej wersji `ui/garaz.js` (wybór osi, `zamontuj-kolo`); stary garaż nie zamontuje opon i felg ogólnych (brak `os`).

## 1.2b – zamknięcie: interfejs kół (Gemini) + kontrakt UI

- Garaż: wybór osi (Przód/Tył), montaż w komplecie z wyborem partnera (`zamontuj-kolo`), rozmiary opon i felg w garażu i sklepie, felgi bez paska zużycia. Sprawdzone w przeglądarce (Samurai: felga 16″ + opona 205/70 R16 na przód, felga 15″ na tył).
- `tests/ui-kontrakt.test.mjs` obejmuje teraz pola rozmiaru i wynik `zamontuj-kolo`; lista pól DOM/JS w `tests/dane/ui-pola-dom.json`.
