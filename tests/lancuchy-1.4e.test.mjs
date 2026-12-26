// Łańcuchy (krok 1.4e): zakres średnicy opony (srednicaMm, zakresy mogą na siebie zachodzić) i tabela oporToczenia.
// node tests/lancuchy-1.4e.test.mjs
import assert from 'node:assert/strict';
import * as SG from '../stanGracza.js';
import { sprawdzLancuch, czyPasujeLancuch, srednicaOponyMm, opisRozmiaruLancucha } from '../lancuchy.js';
let ok = 0, zle = 0; const test = (n, f) => { try { f(); ok++; console.log('  ok  ', n); } catch (e) { zle++; console.log('  BŁĄD', n, '\n       ', e.message.split('\n')[0]); } };
const R = (szerokoscMm, profilProc, felgaCale) => ({ szerokoscMm, profilProc, felgaCale });
const GRUPY = { S: [485, 550], M: [540, 605], L: [595, 660], XL: [650, 710] };
const lan = (id, rozmiar, extra = {}) => ({ id, slot: 'lancuch', nazwa: id, klasa: 'seria', cena: 100, zlom: 10, lancuch: { rozmiar, masaKg: 3, wytrzymalosc: 1, przyczepnosc: { lod: 1.5 }, oporToczenia: { asfalt: 1.15 }, ...extra } });
const sr = (g) => ({ srednicaMm: { min: GRUPY[g][0], max: GRUPY[g][1] } });
const katalog = SG.utworzKatalog(['S', 'M', 'L', 'XL'].map((g) => lan('chain_' + g, sr(g))));
const opcje = {};
const d = (id) => sprawdzLancuch(lan(id, sr(id)).lancuch).dane;

test('srednicaOponyMm: felga·25,4 + 2·szerokość·profil/100 (Fiat 135/80 R12 ≈ 521 mm, Samurai 205/70 R15 ≈ 668 mm)', () => {
    assert.ok(Math.abs(srednicaOponyMm(R(135, 80, 12)) - 520.8) < 0.1); assert.ok(Math.abs(srednicaOponyMm(R(205, 70, 15)) - 668.0) < 0.1);
});
test('sprawdzLancuch: samo srednicaMm wystarcza; felga bez szerokości (i odwrotnie) oraz brak wszystkiego to błąd; zły zakres', () => {
    assert.deepEqual(katalog.bledy, []); const x = d('S').rozmiar; assert.deepEqual(x.srednicaMm, { min: 485, max: 550 }); assert.equal(x.felgaCale, null); assert.equal(x.szerokoscMm, null);
    assert.match(sprawdzLancuch({ rozmiar: {} }).bledy.join(), /srednicaMm albo komplet/);
    assert.match(sprawdzLancuch({ rozmiar: { felgaCale: [15] } }).bledy.join(), /srednicaMm albo komplet/);
    assert.match(sprawdzLancuch({ rozmiar: { srednicaMm: { min: 600, max: 500 } } }).bledy.join(), /srednicaMm/);
    assert.match(sprawdzLancuch({ rozmiar: { srednicaMm: { min: 500, max: 600 }, felgaCale: [15] } }).bledy.join(), /razem/);
    assert.equal(sprawdzLancuch({ rozmiar: { srednicaMm: { min: 500, max: 600 }, felgaCale: [15], szerokoscMm: { min: 100, max: 300 } } }).bledy.length, 0, 'warunki można łączyć');
});
test('zakresy S/M/L/XL nachodzą na siebie: opona 545 mm pasuje do S i M, 600 do M i L, 655 do L i XL', () => {
    const ktore = (mm) => Object.keys(GRUPY).filter((g) => { const dd = d(g).rozmiar.srednicaMm; return mm >= dd.min && mm <= dd.max; });
    assert.deepEqual(ktore(545), ['S', 'M']); assert.deepEqual(ktore(600), ['M', 'L']); assert.deepEqual(ktore(655), ['L', 'XL']); assert.deepEqual(ktore(500), ['S']); assert.deepEqual(ktore(700), ['XL']);
});
test('czyPasujeLancuch: Fiat 135/80 R12 → tylko S; Samurai 205/70 R15 → tylko XL; opis zawiera średnicę', () => {
    const fiat = R(135, 80, 12), sam = R(205, 70, 15);
    const wyn = (o) => Object.keys(GRUPY).filter((g) => czyPasujeLancuch(d(g), o).ok);
    assert.deepEqual(wyn(fiat), ['S']); assert.deepEqual(wyn(sam), ['XL']);
    assert.match(czyPasujeLancuch(d('XL'), fiat).powody.join(), /średnica opony 521 mm \(łańcuch: 650–710 mm\)/);
    assert.equal(opisRozmiaruLancucha(d('M')), 'śr. 540–605 mm');
    assert.equal(opisRozmiaruLancucha(sprawdzLancuch({ rozmiar: { srednicaMm: { min: 500, max: 600 }, felgaCale: [15, 16], szerokoscMm: { min: 100, max: 300 } } }).dane), 'śr. 500–600 mm · 15–16″ · 100–300 mm');
});
test('stary format (felgaCale + szerokoscMm bez srednicaMm) działa jak dotąd', () => {
    const dd = sprawdzLancuch({ rozmiar: { felgaCale: [15], szerokoscMm: { min: 195, max: 215 } } }).dane;
    assert.equal(dd.rozmiar.srednicaMm, null); assert.ok(czyPasujeLancuch(dd, R(205, 70, 15)).ok); assert.ok(!czyPasujeLancuch(dd, R(205, 70, 16)).ok);
});
test('oporToczenia: tabela sprawdzana jak pozostałe (nawierzchnia, zakres 0,1–5), brak tabeli = pusta', () => {
    assert.equal(d('S').oporToczenia.asfalt, 1.15);
    assert.match(sprawdzLancuch({ ...lan('x', sr('S')).lancuch, oporToczenia: { woda: 1 } }).bledy.join(), /nieznana nawierzchnia/);
    assert.match(sprawdzLancuch({ ...lan('x', sr('S')).lancuch, oporToczenia: { asfalt: 9 } }).bledy.join(), /oporToczenia\.asfalt/);
    assert.deepEqual(sprawdzLancuch({ rozmiar: sr('S') }).dane.oporToczenia, {});
});
test('migawka: łańcuch ze średnicą ma srednicaMm i opisRozmiaru (felgaCale/szerokoscMm = null) oraz linię o oporze toczenia', () => {
    const s = SG.nowyStanGracza({ monety: 100000, pojazdStartowy: 'samurai' }); const k = SG.kup(s, katalog, 'chain_XL'); assert.ok(k.ok, k.blad);
    const m = SG.migawka(s, katalog, opcje); const w = m.magazyn.find((x) => x.id === 'chain_XL'); assert.ok(w && w.lancuch, 'widok łańcucha');
    assert.deepEqual(w.lancuch.srednicaMm, { min: 650, max: 710 }); assert.equal(w.lancuch.felgaCale, null); assert.equal(w.lancuch.szerokoscMm, null); assert.equal(w.lancuch.opisRozmiaru, 'śr. 650–710 mm');
    assert.ok(w.efektyOpis.some((l) => /Asfalt: opór toczenia \+15%/.test(l)), w.efektyOpis.join(' | '));
    const t = w.lancuch.tabela; assert.equal(t.length, 8); assert.equal(t[0].id, 'snieg'); assert.equal(t[7].id, 'asfalt'); const asf = t.find((x) => x.id === 'asfalt'); assert.equal(asf.oporToczeniaOpis, '+15%'); assert.equal(asf.przyczepnosc, 1);   // chain_XL testowy: tylko opór na asfalcie
});
console.log(`\nWynik: ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
