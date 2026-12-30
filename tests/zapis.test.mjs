// Testy zapisu gry (migracja, eksport/import, kopia zapasowa). Uruchomienie z katalogu głównego gry: node tests/zapis.test.mjs
// Dane odniesienia z wersji 1.0: tests/dane/zapis-1.0.json (prawdziwy zapis 1.0) i zapis-1.0.wczytany.json (co wczytanie 1.0 z niego zwraca).
import * as SG from '../stanGracza.js';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const wczyt = (n) => fs.readFileSync(new URL('./dane/' + n, import.meta.url), 'utf8');
const pamiec = (d = {}) => ({ d, getItem(k) { return k in this.d ? this.d[k] : null; }, setItem(k, v) { this.d[k] = v; } });
let ok = 0, zle = 0;
const test = (nazwa, f) => { try { f(); ok++; console.log('  ok  ', nazwa); } catch (e) { zle++; console.log('  BŁĄD', nazwa, '\n       ', e.message.split('\n')[0]); } };
const kopia = (x) => JSON.parse(JSON.stringify(x));
const zapis10 = wczyt('zapis-1.0.json');
const oczekiwany = JSON.parse(wczyt('zapis-1.0.wczytany.json'));
// Od wersji 2 (1.2b) migracja dodaje fabryczne felgi. Porównanie ze stanem z 1.0: odejmujemy felgi, wersję i licznik id.
const bezFelg = (st) => { const k = kopia(st); for (const p of Object.values(k.pojazdy)) for (const sl of ['felgaPrzod', 'felgaTyl', 'lift', 'lancuchPrzod', 'lancuchTyl']) { delete k.instancje[p.zamontowane[sl]]; delete p.zamontowane[sl]; } for (const p of Object.values(k.pojazdy)) { delete p.modelId; delete p.rodzaj; delete p.numer; } delete k.licznikiModeli; delete k.pozycjaGarazu; k.wersja = 1; k.nastepneId = oczekiwany.nastepneId; return k; };

test('zapis z 1.0 wczytuje się identycznie jak w 1.0', () => {
    const w = SG.wczytaj(pamiec({ [SG.KLUCZ_ZAPISU]: zapis10 }));
    assert.equal(w.wersja, SG.WERSJA_ZAPISU); assert.deepEqual(bezFelg(w), oczekiwany);
});
test('migracja 1→2: każdy pojazd ma zamontowane fabryczne felgi, id instancji nie kolidują, stare części bez zmian', () => {
    const w = SG.wczytaj(pamiec({ [SG.KLUCZ_ZAPISU]: zapis10 })); const ids = Object.keys(w.instancje);
    assert.equal(new Set(ids).size, ids.length);
    for (const [pid, p] of Object.entries(w.pojazdy)) for (const sl of ['felgaPrzod', 'felgaTyl']) {
        const i = w.instancje[p.zamontowane[sl]]; assert.equal(i.typId, `fabryczna:${pid}:${sl}`); assert.equal(i.zamontowanaW, pid);
    }
    for (const [id, i] of Object.entries(oczekiwany.instancje)) assert.deepEqual(w.instancje[id], i);
});
test('zapisy uszkodzone dalej są odrzucane tak jak w 1.0 (null)', () => {
    const s = JSON.parse(zapis10);
    const warianty = [
        '{', 'null', '[]', '{"wersja":1}',
        JSON.stringify({ ...s, monety: 'dużo' }),
        JSON.stringify({ ...s, instancje: {} }),
        JSON.stringify({ ...s, aktywnyPojazd: 'NieMaTakiego' }),
        JSON.stringify({ ...s, wersja: 'x' })
    ];
    for (const w of warianty) assert.equal(SG.wczytaj(pamiec({ [SG.KLUCZ_ZAPISU]: w })), null, w.slice(0, 40));
});
test('brak zapisu: nowy stan, bez kopii', () => {
    const m = pamiec(); const s = SG.wczytajLubNowy(m);
    assert.equal(s.monety, 0); assert.ok(s.pojazdy.Fiat126p); assert.equal(m.getItem(SG.KLUCZ_KOPII), null);
});
test('zapis nie do wczytania trafia do kopii, zanim zostanie nadpisany', () => {
    const nowszy = JSON.stringify({ ...JSON.parse(zapis10), wersja: 99 });
    const m = pamiec({ [SG.KLUCZ_ZAPISU]: nowszy }); SG.wczytajLubNowy(m);
    assert.equal(m.getItem(SG.KLUCZ_KOPII), nowszy);
    const m2 = pamiec({ [SG.KLUCZ_ZAPISU]: '{psuje' }); SG.wczytajLubNowy(m2);
    assert.equal(m2.getItem(SG.KLUCZ_KOPII), '{psuje');
});
test('migracja: łańcuch v1→v3 (rejestr testowy) wykonuje się po kolei', () => {
    const rej = { 1: (s) => { s.a = 1; return s; }, 2: (s) => { s.b = s.a + 1; return s; } };
    const w = SG.migruj({ wersja: 1, x: 5 }, 3, rej);
    assert.ok(w.ok); assert.equal(w.stan.wersja, 3); assert.equal(w.stan.b, 2); assert.equal(w.stan.x, 5);
});
test('migracja: wejście nie jest modyfikowane, wersję podnosi migruj', () => {
    const we = { wersja: 1 }; const w = SG.migruj(we, 2, { 1: (s) => { s.wersja = 77; return s; } });
    assert.equal(we.wersja, 1); assert.equal(w.stan.wersja, 2);
});
test('migracja: brak funkcji, błąd w funkcji i zapis nowszy dają błąd', () => {
    assert.equal(SG.migruj({ wersja: 1 }, 3, { 1: (s) => s }).ok, false);
    assert.equal(SG.migruj({ wersja: 1 }, 2, { 1: () => { throw new Error('boom'); } }).ok, false);
    assert.equal(SG.migruj({ wersja: 1 }, 2, { 1: () => null }).ok, false);
    const n = SG.migruj({ wersja: 5 }, 2, {}); assert.equal(n.ok, false); assert.equal(n.nowszy, true);
    assert.equal(SG.migruj({ wersja: 0 }).ok, false); assert.equal(SG.migruj({}).ok, false);
});
test('eksport → import: pełna zgodność stanu', () => {
    const s = SG.wczytaj(pamiec({ [SG.KLUCZ_ZAPISU]: zapis10 }));
    const tekst = SG.eksportujZapis(s, new Date('2026-12-17T20:00:00Z'));
    const k = JSON.parse(tekst); assert.equal(k.format, 'autko-zapis'); assert.equal(k.wersjaZapisu, SG.WERSJA_ZAPISU); assert.equal(k.data, '2026-12-17T20:00:00.000Z');
    const w = SG.importujZapis(tekst); assert.ok(w.ok); assert.deepEqual(w.stan, s); assert.equal(w.stan.wersja, SG.WERSJA_ZAPISU); assert.equal(w.pojazdy, 2); assert.equal(w.monety, 4345);
});
test('import przyjmuje też surowy zapis (np. skopiowany z narzędzi przeglądarki)', () => {
    const w = SG.importujZapis(zapis10); assert.ok(w.ok); assert.deepEqual(bezFelg(w.stan), oczekiwany);
});
test('import odrzuca śmieci z czytelnym komunikatem', () => {
    const s = JSON.parse(zapis10);
    const zle = ['', '   ', 'nie json', '42', 'null', '{}', '{"format":"autko-zapis"}', '{"format":"inny","stan":{}}',
        JSON.stringify({ ...s, wersja: 50 }), JSON.stringify({ ...s, monety: -5 }), JSON.stringify({ ...s, nastepneId: 0 }),
        JSON.stringify({ ...s, instancje: {} }), 'x'.repeat(6 * 1024 * 1024)];
    for (const t of zle) { const w = SG.importujZapis(t); assert.equal(w.ok, false, t.slice(0, 30)); assert.ok(typeof w.blad === 'string' && w.blad.length > 3); }
    assert.equal(SG.importujZapis(JSON.stringify({ ...s, wersja: 50 })).nowszy, true);
});
test('import ostrzega o częściach spoza katalogu', () => {
    const s = JSON.parse(zapis10); const iid = Object.keys(s.instancje)[0]; s.instancje[iid].typId = 'czesc_ktorej_nie_ma';
    const kat = SG.utworzKatalog([]);
    const w = SG.importujZapis(JSON.stringify(s), kat); assert.ok(w.ok); assert.equal(w.ostrzezenia.length, 1);
});
test('import nie zmienia przekazanego tekstu ani nie ma skutków ubocznych (czysta funkcja)', () => {
    const t = SG.eksportujZapis(SG.nowyStanGracza({ monety: 5 })); const a = SG.importujZapis(t), b = SG.importujZapis(t);
    assert.deepEqual(a, b);
});
test('uzupełnienie postępu tras dla zapisów sprzed 0.47 działa też przy imporcie', () => {
    const s = JSON.parse(zapis10); delete s.trasy; const w = SG.importujZapis(JSON.stringify(s)); assert.ok(w.ok); assert.deepEqual(w.stan.trasy, {});
});
test('zapis stanu po imporcie jest wczytywalny (pełny obieg przez magazyn)', () => {
    const w = SG.importujZapis(zapis10); const m = pamiec(); assert.ok(SG.zapisz(w.stan, m));
    const wc = SG.wczytajLubNowy(m); assert.deepEqual(wc, w.stan); assert.deepEqual(bezFelg(wc), oczekiwany);
});
console.log(`\nWynik: ${ok} ok, ${zle} błędów`);
process.exit(zle ? 1 : 0);
