# AUTKO – 2D off-road (widok z boku)

Gra przeglądarkowa w czystym JavaScript i HTML5 Canvas: terenowe auto w stylu Hill Climb, z fizyką zawieszenia, zużyciem części, garażem, sklepem, stacją paliw i kampanią tras. Bez bibliotek, bez budowania.

## Uruchomienie

Gra używa modułów ES i `fetch`, więc **nie działa z `file://`**. Uruchom lokalny serwer w folderze z grą, np.:

```
python -m http.server 8000
```

i otwórz `http://localhost:8000`. Gra działa też jako statyczna strona (np. GitHub Pages: Settings → Pages → branch `main`, folder `/ (root)`).

## Sterowanie (skrót, pełna lista: menu → Instrukcja)

| Klawisz | Akcja |
|---|---|
| Strzałka w prawo / lewo | gaz / wsteczny |
| Spacja, strzałka w dół | hamulec |
| 9 / 8 | ogranicznik obrotów 90% / 80% (ponownie lub 0 = wyłącz) |

## Struktura

- `main.js` – fizyka i pętla gry; `skrzynia.js`, `uszkodzenia.js`, `obciazenia.js`, `paliwo.js`, `nawierzchnie.js`, `ekonomia.js`, `stanGracza.js` – moduły logiki
- `pojazdy/<Folder>/pojazd.json` – dane pojazdów; `czesci/*.json` + `czesci/katalog.json` – części do sklepu (`czesci/_wzor-czesci.json` to wzór)
- `tereny/*.js` – trasy (`opisTerenu`, `wysokoscTerenu(x)`, `rodzajPodloza(x)`); `trasy.json` – kolejność kampanii
- `ekonomia.json` – nagrody, ceny (w tym `cenyPojazdow`); `paliwa.json` – paliwa
- `instrukcja-*.md` – opisy formatów plików

Parametry testowe w adresie: `?nowyzapis`, `?monety=5000`, `?trasy=wszystkie`, `?odblokuj`.

Zmiany: `CHANGELOG.md`.
