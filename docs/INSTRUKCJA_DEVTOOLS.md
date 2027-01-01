# Narzędzia deweloperskie (dev tools)

Narzędzia pomocnicze do tworzenia i strojenia gry. Nie są potrzebne do samej gry.

## 1. Konsola przeglądarki: `autkoDev`

Otwórz grę (plik `index.html`), naciśnij **F12**, zakładka **Konsola (Console)**. Wpisuj polecenia i zatwierdzaj Enterem. Narzędzia działają na **aktywnym pojeździe z aktualnie zamontowanym silnikiem i częściami** (wybierz pojazd w garażu, zamontuj części, potem uruchom polecenie).

### `autkoDev.statyka()`: statyka pojazdu i strojenie zawieszenia

Wypisuje jedną linię opisu i tabelę dla tyłu i przodu:

| Kolumna | Znaczenie |
|---|---|
| udział masy % | jaka część masy leży na tej osi (po włączeniu rozkładu masy np. 60/40) |
| masa na osi kg | to samo w kilogramach |
| ramię od środka ciężkości mm | odległość mocowania koła od środka ciężkości |
| sztywność sprężyny | `sztywnoscSprezyny` z pliku pojazdu (dla tej osi) |
| ugięcie w spoczynku px | ile sprężyna jest ściśnięta pod stałym obciążeniem osi (obciążenie / sztywność; bez odkształcenia opony) |
| skok sprężyny px | `skokSprezyny` |
| ugięcie / skok % | jak głęboko jest sprężyna w swoim skoku; sensownie ok. 20–50% |
| uwaga | „ODBOJNIK: sprężyna za miękka”, gdy ugięcie jest większe niż skok |

Linia nad tabelą pokazuje masę, położenie środka ciężkości w mm od środka geometrycznego (`+` = ku przodowi), czy rozkład masy jest włączony i czy silnik jest fabryczny.

**Typowe użycie (strojenie po włączeniu `rozkladMasy`):**
1. W `pojazd.json` ustaw `"rozkladMasy": { "tylProc": 60, "wlaczone": true }` (plus `komoraSilnika`).
2. Uruchom grę, wpisz `autkoDev.statyka()`.
3. Jeśli jedna oś ma ugięcie znacznie większe niż druga albo kolumna „uwaga” krzyczy o odbojniku, popraw `sztywnoscSprezyny` dla tej osi (sekcja `zawieszenie` / osie w pliku pojazdu). Porównaj z wynikiem dla innych silników z garażu.
4. Powtarzaj, aż obie osie mają podobny stosunek ugięcia do skoku.

## 2. Pliki w katalogu `devTools/`

- `GPX_Lab_1.3.2.html`: generator terenów z danych GPX. Otwiera się w przeglądarce (plik lokalny). Jego opis jest w osobnym dokumencie tego narzędzia.

## Jak dodać nowe narzędzie

Narzędzia konsolowe rejestruj w `main.js` w obiekcie `window.autkoDev` (patrz funkcja `statykaPojazdu`) i opisz tutaj: polecenie, co wypisuje i do czego służy.
