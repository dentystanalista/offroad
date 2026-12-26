// Kontrakt rdzeń ↔ interfejs (ui/*.js): node tests/ui-kontrakt.test.mjs
// Pilnuje, żeby UI używał tylko takich zdarzeń, rodzajów zadań i pól migawki/wyniku, które rdzeń naprawdę zna (literówka albo własna nazwa pola
// w UI wychodzi tu, a nie jako cicho puste pole albo wyjątek w grze). Pola DOM/JS są na liście dozwolonych w tests/dane/ui-pola-dom.json.
import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import * as SG from '../stanGracza.js';
import { sprawdzZabudoweKol } from '../kola.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const czytaj = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
let ok = 0, zle = 0; const test = (n, f) => { try { f(); ok++; console.log('  ok  ', n); } catch (e) { zle++; console.log('  BŁĄD', n, '\n       ', e.message.split('\n').slice(0, 6).join('\n        ')); } };
const pliki = fs.readdirSync(path.join(ROOT, 'ui')).filter((f) => f.endsWith('.js')).map((f) => 'ui/' + f);
const zrodla = Object.fromEntries(pliki.map((p) => [p, czytaj(p).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')]));
const znajdz = (re, tekst) => [...tekst.matchAll(re)].map((m) => m[1]);

// katalog i stan jak w prawdziwej grze (części z czesci/), pojazd z danymi kół, kilka magazynów
const lista = JSON.parse(czytaj('czesci/katalog.json')).czesci.map((id) => JSON.parse(czytaj(`czesci/${id}.json`)));
lista.push({ id: 'demo_opona_205_70_r16', slot: 'opona', nazwa: 'Opona 205/70 R16', cena: 10, zlom: 1, pasuje: ['*'], rozmiar: { szerokoscMm: 205, profilProc: 70, felgaCale: 16 } });
const katalog = SG.utworzKatalog(lista);
const zab = sprawdzZabudoweKol(JSON.parse(czytaj('tests/dane/kola-dane-pojazdow.json')).samurai);
const opcje = { kola: (p) => (p === 'samurai' ? { zabudowaKol: zab, felgaCale: null } : null), nazwy: { samurai: 'Suzuki Samurai' }, cenyPojazdow: { Fiat126p: 100 },
    paliwoPojazdu: () => ({ pojemnoscL: 40, rezerwaL: 4, rodzaj: 'benzyna' }), opisTras: () => ({ nazwa: 'T', dlugoscM: 100 }), kampania: { ids: ['a'], wszystkieOtwarte: false } };
const stan = SG.nowyStanGracza({ monety: 100000, pojazdStartowy: 'samurai' }); SG.odblokujPojazd(stan, 'Fiat126p');
const wyniki = [];
const zad = (z) => { const w = SG.obsluzZadanie(stan, katalog, z, opcje); wyniki.push(w); return w; };
const k1 = zad({ typ: 'kup', czescId: 'felga_stalowa_16' }), k2 = zad({ typ: 'kup', czescId: 'opona_przod_mt' }), k3 = zad({ typ: 'kup', czescId: 'demo_opona_205_70_r16' });
zad({ typ: 'zamontuj', instancjaId: k2.instancjaId, os: 'przod' }); zad({ typ: 'zamontuj', instancjaId: k3.instancjaId, os: 'przod' });
// łańcuchy (1.4f): jeden założony na przód Samuraja (205/70 R15 ≈ 668 mm), drugi w magazynie – migawka ma wtedy pola łańcucha (lancuch.*, pasujeNaOsi, powodyNaOsi)
const kL1 = zad({ typ: 'kup', czescId: 'chain_xl' }); zad({ typ: 'kup', czescId: 'chain_terenowe_xl' }); zad({ typ: 'kup', czescId: 'chain_s' });
zad({ typ: 'zamontuj', instancjaId: kL1.instancjaId, os: 'przod' });   // błąd: opona 16″ na felgę 15″ (wynik z blad)
zad({ typ: 'zamontuj-kolo', felgaInstancjaId: k1.instancjaId, oponaInstancjaId: k3.instancjaId, os: 'tyl' });
zad({ typ: 'zlomuj', instancjaId: zad({ typ: 'kup', czescId: 'felga_stalowa_12' }).instancjaId }); SG.zapiszPaliwo(stan, 'samurai', 10, null); zad({ typ: 'tankuj', rodzaj: 'benzyna', kwota: 'pelny' }); zad({ typ: 'napraw-silnik' }); zad({ typ: 'ustaw-pojazd', pojazdId: 'Fiat126p' }); zad({ typ: 'kup-pojazd', pojazdId: 'Fiat126p' });
assert.ok(wyniki.some((w) => w.typ === 'zamontuj-kolo' && w.ok), 'przygotowanie testu: zamontuj-kolo musi się udać');
const migawka = SG.migawka(stan, katalog, opcje);

function klucze(x, zbior, glebokosc = 0) {
    if (glebokosc > 8 || x === null || typeof x !== 'object') return;
    if (Array.isArray(x)) { for (const e of x) klucze(e, zbior, glebokosc + 1); return; }
    for (const [k, v] of Object.entries(x)) { zbior.add(k); klucze(v, zbior, glebokosc + 1); }
}
const dozwolone = new Set(); klucze(migawka, dozwolone); for (const w of wyniki) klucze(w, dozwolone);
for (const k of Object.keys(migawka.trasy.lista)) dozwolone.delete(k);   // identyfikatory tras to dane, nie pola
const dom = new Set(JSON.parse(czytaj('tests/dane/ui-pola-dom.json')).pola);

test('migawka ma pola, na których opiera się obsługa kół w UI', () => {
    for (const k of ['rodzaj', 'sloty', 'osie', 'pasujeNaOsi', 'powodyNaOsi', 'pasujeDoPojazduNaOsi', 'wymagaKompletu', 'partnerzy', 'pasujeDoAktywnego', 'powodNiezgodnosci', 'rozmiar', 'os', 'instancjaId', 'slotEtykieta', 'grupa'])
        assert.ok(dozwolone.has(k), 'brak pola w migawce: ' + k);
    for (const k of ['zdjeteFelga', 'zdjetaOpona', 'nazwa', 'szerokoscMm', 'profilProc', 'felgaCale']) assert.ok(dozwolone.has(k), 'brak pola w wyniku/migawce: ' + k);
    assert.ok(migawka.magazyn.every((m) => m.partnerzy), 'partnerzy w każdej pozycji magazynu');
});
test('UI wysyła tylko znane rodzaje zadań (typ: ...)', () => {
    const znane = new Set(znajdz(/case '([a-z-]+)':/g, czytaj('stanGracza.js').slice(czytaj('stanGracza.js').indexOf('export function obsluzZadanie'))));
    const uzyte = []; for (const [p, t] of Object.entries(zrodla)) for (const typ of znajdz(/\btyp:\s*'([\w-]+)'/g, t)) uzyte.push([p, typ]);
    const zle = uzyte.filter(([, typ]) => !znane.has(typ)); assert.deepEqual(zle, [], 'nieznane zadania: ' + JSON.stringify(zle));
    assert.ok(uzyte.length > 0);
});
test('UI używa tylko zdarzeń gra:*, które istnieją w rdzeniu (poza gra:pokaz-ekran – tylko zapasowa ścieżka UI)', () => {
    const rdzen = new Set(); for (const p of ['stanGracza.js', 'main.js', 'interface.js', 'index.html']) for (const e of znajdz(/'(gra:[a-z-]+)'/g, czytaj(p))) rdzen.add(e);
    const zle = []; for (const [p, t] of Object.entries(zrodla)) for (const e of znajdz(/'(gra:[a-z-]+)'/g, t)) if (!rdzen.has(e) && e !== 'gra:pokaz-ekran') zle.push([p, e]);
    assert.deepEqual(zle, [], 'nieznane zdarzenia: ' + JSON.stringify(zle));
});
test('UI czyta tylko pola, które istnieją w migawce/wynikach albo są polami DOM/JS (tests/dane/ui-pola-dom.json)', () => {
    const nieznane = new Map();
    for (const [p, t] of Object.entries(zrodla)) for (const pole of znajdz(/\??\.([A-Za-z_]\w*)/g, t)) if (!dozwolone.has(pole) && !dom.has(pole)) { if (!nieznane.has(pole)) nieznane.set(pole, new Set()); nieznane.get(pole).add(p); }
    const wiersze = [...nieznane.entries()].map(([k, v]) => `${k} (${[...v].join(', ')})`);
    assert.deepEqual(wiersze, [], 'pola spoza migawki i spoza listy DOM/JS: ' + wiersze.join('; ') + '. Jeśli to pole DOM/JS, dopisz je do tests/dane/ui-pola-dom.json; jeśli pole gry, użyj nazwy z migawki.');
});
console.log(`\nWynik: ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
