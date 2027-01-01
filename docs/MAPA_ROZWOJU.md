# Mapa drogowa rozwoju gry „autko" po wersji 1.0

Gra: 2D side-view off-road, własny silnik fizyki w JavaScript (HTML5 Canvas). Skala: 50 px = 1 m.
Status: **1.0 opublikowana** (GitHub Pages). Dokument jest żywy: zmiany i decyzje dopisujemy na bieżąco.

## 1. Cel i zasady

Cel: rozbudowany symulator off-road, w którym pojazd można modyfikować, naprawiać i przygotowywać do konkretnej trasy. Nie chodzi o liczbę funkcji, tylko o głębię: każdy pojazd ma własny charakter, dobór części ma realny wpływ, przygotowanie do trasy ma znaczenie, a sukces wynika z umiejętności i dobrego przygotowania auta.

Zasady nadrzędne:

1. Stabilność istniejącej wersji; powrót do stanu stabilnego zawsze możliwy (tag `v1.0`, gałąź `main`).
2. Nie przebudowywać działających mechanizmów bez potrzeby.
3. Nie zmieniać podstawowego modelu fizyki przy okazji niezwiązanych funkcji. Każda zmiana, która ma zachować dotychczasowe zachowanie, jest weryfikowana testem **bit w bit** względem wersji bazowej. Zmiany celowo zmieniające zachowanie wchodzą za przełącznikiem.
4. Przed większą zmianą: analiza architektury, plan w małych krokach, lista ryzyk; kod dopiero po uzgodnieniu planu.
5. Systemy modułowe, bez duplikowania danych pojazdów i części (parametr należy do tego, kogo opisuje: opona do opony, silnik do silnika).
6. Każdy etap kończy się testami funkcjonalnymi i sprawdzeniem, że nic wcześniej działającego nie przestało działać.
7. Nie zakładać, że coś działa tylko dlatego, że konsola nie zgłasza błędów.

## 2. Stan wyjściowy (1.0)

Już jest, więc nie planujemy od nowa:

- fizyka jazdy i zawieszenia, model zużycia 11 części, paliwo, nawierzchnie (8 rodzajów) z czynnikami opon;
- trzy pojazdy (Fiat 126p, Ursus C-330, Suzuki Samurai), zakup pojazdów, kampania tras z metą i bonusami;
- garaż, sklep, magazyn części (13 slotów, `pasuje`, klasy części), stacja paliw, złomowanie, naprawa silnika;
- zapis w `localStorage`, walidacja JSON pojazdów i części, ogranicznik obrotów, diagnostyka (F3–F12);
- instrukcja: `docs/INSTRUKCJA.md`.

Czego brakuje (i to jest przedmiotem planu): rozmiar koła i silnik jako samodzielne obiekty z masą i geometrią, napęd liczony z momentu, kontakt podwozia z terenem, migracja zapisu, zestawy wyposażenia, misje.

## 2a. Stan po 1.5j (dopisane)

Od wersji 1.0 doszły (szczegóły w `CHANGELOG.md`):

- egzemplarze pojazdów i przyczep w zapisie (v5), **Tabor** i **Giełda** (zakup, sprzedaż, sprzęganie przyczep), garaż i sklep pracujące na wybranym stanowisku (pojazd lub przyczepa), nowy wygląd Garażu i Sklepu;
- przyczepy: zaczep, własne koło liczone tym samym modelem co auto, hamulce przyczep i napęd przekazywany z ciągnika (klawisz N);
- limity kół z plików pojazdów (`zabudowaKol`: nadkole, felga, lift);
- testy: `tests/*.test.mjs`, `tests/fizyka/*.test.mjs`, porównanie A/B fizyki (`tests/fizyka/ab.mjs`).

Następny etap: misje (sekcja 7), na bazie Taboru, przyczep i ekonomii.

## 3. Podział ról

| Kto | Zakres |
|---|---|
| Claude | kod gry i fizyka (`main.js`, moduły logiki), architektura nowych mechanizmów, testy, diagnostyka, changelog, instrukcja |
| ChatGPT | planowanie i kontrola koncepcji, specyfikacje, analiza założeń fizycznych i ekonomicznych, JSON-y pojazdów i części, trasy |
| Gemini | grafika i zasoby wizualne: pojazdy, otoczenie, ikony części, miniatury tras, interfejs |
| Właściciel | testy w grze, strojenie pojazdów, wgrywanie plików do repozytorium, decyzje |

Repozytorium: pliki wgrywa właściciel; Claude czyta repozytorium i dostarcza zmienione pliki oraz wpis w `CHANGELOG.md`.

## 4. Kolejność prac

| Etap | Zakres | Weryfikacja |
|---|---|---|
| **1.1 Fundament A** | migracja zapisu (wersja N → N+1 zamiast kasowania), eksport i import zapisu do pliku, folder `tests/` z testami i zapisanymi przebiegami odniesienia z 1.0 | stary zapis wczytuje się po zmianie struktury; import odrzuca uszkodzony plik |
| **1.1 Fundament B** | napęd oparty na momencie: siła na kole = moment × przełożenie całkowite ÷ promień; promień koła i przełożenie główne jawnie w modelu | porównanie bit w bit z 1.0 dla trzech pojazdów |
| **1.1 Fundament C** | bryła nadwozia: zarys podwozia, prześwit, kontakt z terenem (nacisk + tarcie ślizgowe z nawierzchnią), możliwość zawieszenia się na terenie | przełącznik wyłączony = identycznie jak 1.0; włączony = testy ręczne i botem |
| **1.2 Koła, felgi, opony** | osobne części; kompatybilność felga ↔ opona ↔ pojazd; parametry opony należą do opony | zgodność z dotychczasowymi oponami bit w bit |
| **1.2b Łańcuchy na koła** | akcesorium (po 1.2, bo zależy od rozmiaru opony) | patrz sekcja 6 |
| **1.3 Silniki i napęd** | silnik jako część z masą, położeniem, krzywą momentu, zakresem obrotów | auto z fabrycznym silnikiem = jak dziś |
| **1.4 Garaż, magazyn, zestawy** | komplety wyposażenia (np. koła drogowe / błotne), przenoszenie części | |
| **1.5 Misje i wyzwania** | wyzwania trasowe, ładunek, holowanie i zrywka | prototyp holowania w osobnym teście, potem w grze |
| równolegle | trasy (w tym z GPX), grafiki, balans, dalsze pojazdy po przebudowie | |
| osobno | interfejs mobilny | |

Uwagi o numeracji: dodawanie tras, części i (po przebudowie) pojazdów jest „treścią" i nie podnosi numeru wersji. Dotychczasowa mapa nazywała 1.1 rozbudowę treści; tu 1.1 to fundament, bo od niego zależą etapy 1.2 i 1.3.

## 5. Fundament (1.1)

### 5.1 Zapis i migracja (A)

Dziś zapis ma `WERSJA_ZAPISU = 1`, a wczytanie odrzuca cały zapis przy innej wersji, więc pierwsza zmiana struktury skasowałaby postęp testerów. Plan:

- zapis nosi wersję; każde przejście N → N+1 to osobna funkcja migrująca, uruchamiana łańcuchowo;
- zapis nowszy niż gra jest odrzucany z komunikatem (bez nadpisywania);
- eksport: pobranie pliku JSON, import: odczyt, walidacja tym samym walidatorem, migracja, pytanie o potwierdzenie nadpisania;
- przy wczytaniu pozycje wskazujące na usunięte części są naprawiane lub zgłaszane, nie wywracają gry.

### 5.2 Napęd oparty na momencie (B)

Dziś siła napędowa to `mocSilnika · przełożenie względne · krzywa`; `mocSilnika` jest siłą na kole przy biegu odniesienia i niejawnie zawiera przełożenie główne oraz promień koła. W efekcie zmiana promienia koła nie zmienia ciągu ani prędkości, a silnik z krzywą w Nm nie ma gdzie się podpiąć. Plan:

- jawne: moment silnika [Nm], przełożenie biegu, przełożenie główne, promień koła;
- obecne pojazdy przeliczone tak, aby jechały dokładnie jak w 1.0 (kontrola: A/B bit w bit);
- `maxPredkoscObwoduKola` i model obrotów zależne od promienia koła.

### 5.3 Bryła nadwozia (C)

Dziś nadwozie ma tylko trzy punkty dachu (dotknięcie ziemi kończy próbę). Podwozie niczego nie dotyka, więc auto nie może zawisnąć na brzuchu. Plan:

- zarys podwozia w JSON pojazdu (punkty lub wielokąt) i parametr prześwitu;
- kontakt: nacisk (sprężysto-tłumiący) i tarcie ślizgowe z tabeli nawierzchni;
- zawieszenie się na terenie nie kończy próby (restart klawiszem R);
- po wdrożeniu większe koła i zestawy podnoszące zyskują sens (prześwit);
- ten sam kontakt posłuży później kłodzie i przyczepie (1.5);
- wprowadzane za przełącznikiem; ostateczne strojenie tras z ostrymi uskokami dopiero po tej zmianie.

## 6. Etapy 1.2 – 1.4

### 6.1 Koła, felgi, opony (1.2)

- Felga: średnica (cale), szerokość, ewentualnie dalsze parametry zgodności (zaczynamy od prostych reguł: średnica i zakres szerokości).
- Opona: rozmiar, szerokość, wysokość profilu, bieżnik, przyczepność, opór toczenia, współczynniki per nawierzchnia (drogowa, AT, MT, zimowa, rolnicza jodełka).
- Przykłady: Maluch na oponach drogowych ma duże problemy w błocie; Samurai na MT jest bardziej uniwersalny; Ursus na rolniczych ma przewagę w błocie (to już działa po stronie przyczepności).
- Pojazd określa, co przyjmie (średnica felgi, limit szerokości); część określa swoje wymagania. Możliwość przekładania kół między pojazdami.
- Promień koła zmienia geometrię: długość sprężyny, wysokość nadwozia, grafikę koła, długość styku odniesienia. Do wyjaśnienia na etapie planu.

### 6.2 Łańcuchy na koła (1.2b)

- Przyczepność: dodatkowy mnożnik na oponie per nawierzchnia (śnieg, błoto, lód, piasek w górę; asfalt, skała w dół) – mechanizm czynników opon już istnieje.
- Nowe: osobny slot akcesorium; na twardym podłożu drgania styku (mała pionowa nierówność o częstotliwości zależnej od prędkości koła), które obciążają zawieszenie i kierowcę; szybsze zużycie na twardym; zerwanie po przekroczeniu zużycia.
- Zależność: pasują do konkretnego rozmiaru opony, więc po systemie kół i felg.

### 6.3 Silniki i napęd (1.3)

- Silnik jako część z: masą, położeniem w pojeździe, charakterystyką momentu, zakresem i maksimum obrotów, wymaganiami montażowymi, rodzajem paliwa i własnym zużyciem.
- Wymiana silnika zmienia masę, środek masy i moment bezwładności (a więc rozkład obciążenia osi), a nie tylko moc; wymaga walidacji zgodności ze skrzynią (zakres obrotów, przełożenia).
- Zależność: napęd oparty na momencie (1.1 B) oraz rozdzielenie masy pojazdu bez silnika od masy silnika.
- Później, stopniowo: wymienne skrzynie, przełożenia, reduktory, blokady mostów.

### 6.4 Garaż i magazyn (1.4)

Magazyn, montaż, demontaż i kontrola zgodności już działają. Do dodania: zestawy wyposażenia (np. koła drogowe i błotne), szybkie przełączanie zestawów, przenoszenie części między pojazdami.

## 7. Misje i wyzwania (1.5)

Wyzwania mają korzystać z istniejących mechanizmów, a nie z osobnej fizyki.

- Trasowe: konkretny pojazd, przejazd bez poważnych uszkodzeń, limit czasu, limit budżetu napraw. Korzystają z tego, co już jest mierzone, więc to dobry początek.
- Ładunek: zmienna masa i środek masy (wymaga masy modularnej z 1.3).
- Holowanie i zrywka: przyczepa (ciało z własnymi kołami liczonymi tym samym modelem koło–teren, zaczep jako sprężyna z tłumieniem) oraz kłoda wleczona na łańcuchu (ciało bez kół, tarcie z tabeli nawierzchni; łańcuch ciągnie tylko gdy napięty). To nowa fizyka (drugie ciało sztywne z więzami), więc najpierw prototyp w osobnym teście (ryzyko drgań sztywnych więzów), potem wpięcie do gry. Zależy od wspólnego kontaktu z 1.1 C. Pojazdy do zrywki: Ursus i inne ciągniki.
- Nagrody, koszty napraw i eksploatacji, odblokowywanie części i pojazdów, cele długoterminowe.

## 8. Trasy

- Pliki w `tereny/`, karta w `index.html`, opcjonalnie wpis w `trasy.json`; tworzone niezależnie od kodu.
- Trasy z GPX: surowy GPX nie nadaje się wprost (szum wysokości GPS, nierówne próbkowanie). Planowany **konwerter** GPX → plik trasy: dystans (haversine), równe próbkowanie (ok. 1 m), filtr wygładzający, opcjonalne skalowanie nachyleń; nawierzchnie, hopki i doły dodawane ręcznie.
- Dwie dotychczasowe trasy na bazie GPX (Stare Wierchy; Klikuszowa – Bukowina) pochodzą z plików z Veloplanera. Kwestia praw do danych (OpenStreetMap i model terenu): do wyjaśnienia; w razie wątpliwości własne nagrania GPX i informacja o źródle w README.
- Dostrajanie tras z ostrymi uskokami po wdrożeniu bryły nadwozia (1.1 C).
- Do rozstrzygnięcia: kolejność kart a kolejność kampanii w `trasy.json`; „Czarny szlak" bez wpisu w kampanii.

## 9. Pojazdy

Nowe pojazdy (np. Lada Niva, kolejne terenówki, użytkowe i rolnicze) dodajemy dopiero po przebudowie i przetestowaniu fundamentu (1.1–1.3). Priorytet to różnorodność charakterów, nie liczba aut. Osobny salon pojazdów jest planowany na później (dziś zakup jest na karcie w „Wybór auta").

## 10. Etap techniczny (równolegle)

- Diagnostyka: czytelne narzędzia, logowanie błędów, kontrola wydajności przy dużej liczbie elementów terenu.
- Zapis: tylko dane, które naprawdę wymagają trwałego przechowywania; migracje (1.1 A).
- Odporność na błędy: walidacja JSON pojazdów i części (jest), obsługa niekompletnych danych, zgodność starszych zapisów.
- Testy: folder `tests/` w repozytorium (boty jeżdżące po trasach, porównania A/B, przebiegi odniesienia z 1.0).

## 11. Interfejs mobilny

Osobny, ograniczony zakres. Poziomo, duże przyciski gazu i hamulca, jednoczesne naciskanie, poprawne puszczenie i przerwanie dotyku. Sterowanie dotykowe ustawia te same wejścia co klawiatura (jedna mapa wciśniętych klawiszy), bez osobnej fizyki. Do rozstrzygnięcia: odpowiedniki dla biegów (Q/E/X/Z/T) i ogranicznika obrotów, domyślnie automat. HUD, menu, garaż i sklep do dostosowania do małych ekranów.

## 12. Organizacja repozytorium i testów

- `main` = stabilna wersja (publikowana), tag `v1.0`; rozwój na osobnej gałęzi (np. `dev`).
- `docs/`: `INSTRUKCJA.md`, `MAPA_ROZWOJU.md`.
- `tests/`: testy i przebiegi odniesienia.
- Zgłoszenia testerów: GitHub Issues (jedno zgłoszenie = jedna sprawa; auto, trasa, najlepiej z eksportem zapisu).
- Specyfikacje od ChatGPT przekazywane jako pliki `.md`.
- Wersja 1.0 ma niezależną kopię lokalną właściciela.

## 13. Najważniejsza zasada

Każdy nowy system ma zwiększać głębię rozgrywki, a nie tylko liczbę opcji.
