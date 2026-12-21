// Opony i felgi jako części niezależne od osi (krok 1.2b): node tests/kola-czesci.test.mjs
import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import * as SG from '../stanGracza.js';
import { sprawdzZabudoweKol, STYLE_BIEZNIKA } from '../kola.js';
import { zbudujPojazd } from '../pojazd.js';
import { STYLE_BIEZNIKA as STYLE_RENDER } from '../render/opona.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dane = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'dane', 'kola-dane-pojazdow.json'), 'utf8'));
let ok = 0, zle = 0; const test = (n, f) => { try { f(); ok++; console.log('  ok  ', n); } catch (e) { zle++; console.log('  BŁĄD', n, '\n       ', e.message.split('\n')[0]); } };
const kopia = (x) => JSON.parse(JSON.stringify(x));
const R = (szerokoscMm, profilProc, felgaCale) => ({ szerokoscMm, profilProc, felgaCale });
const op = (id, rozmiar, extra = {}) => ({ id, slot: 'opona', nazwa: id, cena: 10, zlom: 1, rozmiar, ...extra });
const fe = (id, felgaCale, extra = {}) => ({ id, slot: 'felga', nazwa: id, cena: 10, zlom: 1, rozmiar: { felgaCale }, ...extra });
const katalog = SG.utworzKatalog([op('op15', R(215, 75, 15)), op('op15b', R(205, 70, 15)), op('op16', R(205, 70, 16)), op('op16duza', R(235, 75, 16)), op('op12', R(135, 80, 12)),
    fe('fe15', 15), fe('fe16', 16), fe('fe10', 10), op('opKonkretna', R(205, 70, 15), { slot: 'oponaPrzod' })]);
const zab = { samurai: sprawdzZabudoweKol(dane.samurai), Fiat126p: sprawdzZabudoweKol(dane.Fiat126p) };
const opcje = { kola: (pid) => (zab[pid] ? { zabudowaKol: zab[pid], felgaCale: null } : null) };
function start(pojazd = 'samurai') { const s = SG.nowyStanGracza({ monety: 100000, pojazdStartowy: pojazd }); return s; }
function kupId(s, czesc) { const w = SG.kup(s, katalog, czesc); assert.ok(w.ok, w.blad); return w.instancjaId; }
const slot = (s, pid, sl) => s.instancje[s.pojazdy[pid].zamontowane[sl]].typId;

test('katalog: części ogólne opona/felga są poprawne, błędy dla felg bez rozmiaru lub z obcymi polami', () => {
    assert.deepEqual(katalog.bledy, []);
    const zle = SG.utworzKatalog([{ id: 'a', slot: 'felga', nazwa: 'a', cena: 1 }, { id: 'b', slot: 'felga', nazwa: 'b', cena: 1, rozmiar: { felgaCale: 15, szerokoscMm: 5 } },
        { id: 'c', slot: 'felga', nazwa: 'c', cena: 1, rozmiar: { felgaCale: 3 } }, { id: 'd', slot: 'felga', nazwa: 'd', cena: 1, rozmiar: { felgaCale: 15 }, efekty: { nawierzchnie: {} }, rodzina: {} }]);
    assert.equal(zle.bledy.length, 4); assert.equal(zle.typy.size, 0);
    assert.deepEqual([...katalog.typy.get('op15').sloty], ['oponaPrzod', 'oponaTyl']); assert.equal(katalog.typy.get('fe16').rodzaj, 'felga');
});
test('nowy pojazd ma fabryczne felgi na obu osiach', () => {
    const s = start(); assert.equal(slot(s, 'samurai', 'felgaPrzod'), 'fabryczna:samurai:felgaPrzod'); assert.equal(slot(s, 'samurai', 'felgaTyl'), 'fabryczna:samurai:felgaTyl');
});
test('opona ogólna: wymaga osi, montuje się na przód i na tył, stara wraca do magazynu', () => {
    const s = start(); const a = kupId(s, 'op15'), b = kupId(s, 'op15');
    assert.match(SG.zamontuj(s, katalog, 'samurai', a, opcje).blad, /oś/);
    const w1 = SG.zamontuj(s, katalog, 'samurai', a, { ...opcje, os: 'przod' }); assert.ok(w1.ok); assert.equal(w1.slot, 'oponaPrzod'); assert.equal(w1.os, 'przod');
    const w2 = SG.zamontuj(s, katalog, 'samurai', b, { ...opcje, os: 'tyl' }); assert.ok(w2.ok); assert.equal(w2.slot, 'oponaTyl');
    assert.equal(slot(s, 'samurai', 'oponaPrzod'), 'op15'); assert.equal(slot(s, 'samurai', 'oponaTyl'), 'op15');
    assert.equal(s.instancje[w1.zdjetaInstancjaId].zamontowanaW, null);
    assert.ok(!SG.zamontuj(s, katalog, 'samurai', kupId(s, 'op15'), { ...opcje, os: 'bok' }).ok);
});
test('efekty: parametry opony ogólnej trafiają do osi, na którą ją założono', () => {
    const s = start(); const a = kupId(s, 'op15'); SG.zamontuj(s, katalog, 'samurai', a, { ...opcje, os: 'tyl' });
    const ef = SG.efekty(s, katalog, 'samurai'); assert.equal(ef.opony.oponaPrzod, null); assert.ok(ef.opony.oponaTyl && ef.opony.oponaTyl.promienKola > 0);
});
test('opona o innej średnicy osadzenia niż felga na osi jest odrzucona, felga o innej średnicy niż opona też', () => {
    const s = start(); const o16 = kupId(s, 'op16'), f16 = kupId(s, 'fe16');
    assert.match(SG.zamontuj(s, katalog, 'samurai', o16, { ...opcje, os: 'przod' }).blad, /^Ta opona nie pasuje: .*15/);
    assert.match(SG.zamontuj(s, katalog, 'samurai', f16, { ...opcje, os: 'przod' }).blad, /^Ta felga nie pasuje: .*razem z pasującą oponą/);
});
test('limity pojazdu: za duże koło i za mała felga odrzucone', () => {
    const s = start(); assert.match(SG.zamontuj(s, katalog, 'samurai', kupId(s, 'op16duza'), opcje).blad || 'brak', /oś/);
    const w = SG.zamontujKolo(s, katalog, 'samurai', kupId(s, 'fe16'), kupId(s, 'op16duza'), 'przod', opcje); assert.ok(!w.ok); assert.match(w.blad, /za szeroka|za duże/);
    const f = SG.zamontuj(start('Fiat126p'), katalog, 'Fiat126p', 0, opcje); assert.ok(!f.ok);
    const sf = start('Fiat126p'); const w2 = SG.zamontuj(sf, katalog, 'Fiat126p', kupId(sf, 'fe10'), { ...opcje, os: 'tyl' }); assert.ok(!w2.ok); assert.match(w2.blad, /mniejsza|opony/);
});
test('zamontujKolo: felga 16″ + opona 16″ naraz, stary komplet wraca do magazynu, reszta osi bez zmian', () => {
    const s = start(); const f = kupId(s, 'fe16'), o = kupId(s, 'op16');
    const przed = slot(s, 'samurai', 'oponaTyl');
    const w = SG.zamontujKolo(s, katalog, 'samurai', f, o, 'przod', opcje); assert.ok(w.ok, w.blad); assert.equal(w.os, 'przod');
    assert.equal(slot(s, 'samurai', 'felgaPrzod'), 'fe16'); assert.equal(slot(s, 'samurai', 'oponaPrzod'), 'op16'); assert.equal(slot(s, 'samurai', 'oponaTyl'), przed);
    assert.equal(s.instancje[w.zdjetaFelgaId].typId, 'fabryczna:samurai:felgaPrzod'); assert.equal(s.instancje[w.zdjetaFelgaId].zamontowanaW, null); assert.equal(s.instancje[w.zdjetaOponaId].zamontowanaW, null);
    // teraz pojedyncza opona 15″ na przód nie pasuje (felga 16″), ale na tył tak
    const o15 = kupId(s, 'op15b');
    assert.ok(!SG.zamontuj(s, katalog, 'samurai', o15, { ...opcje, os: 'przod' }).ok); assert.ok(SG.zamontuj(s, katalog, 'samurai', o15, { ...opcje, os: 'tyl' }).ok);
    // a felga 15″ z magazynu (zdjęta fabryczna) wraca razem z oponą 15″
    const w2 = SG.zamontujKolo(s, katalog, 'samurai', kupId(s, 'fe15'), kupId(s, 'op15'), 'przod', opcje); assert.ok(w2.ok, w2.blad);
});
test('zamontujKolo: niepasujący komplet nic nie zmienia (stan identyczny)', () => {
    const s = start(); const f = kupId(s, 'fe16'), o = kupId(s, 'op15'); const przed = kopia(s);
    const w = SG.zamontujKolo(s, katalog, 'samurai', f, o, 'przod', opcje); assert.ok(!w.ok); assert.match(w.blad, /^Ten komplet nie pasuje/); assert.deepEqual(s, przed);
    for (const [ff, oo, os] of [[o, f, 'przod'], [f, f, 'przod'], [f, kupId(s, 'op16'), 'bok'], ['x', 'y', 'przod']]) { const p2 = kopia(s); assert.ok(!SG.zamontujKolo(s, katalog, 'samurai', ff, oo, os, opcje).ok); assert.deepEqual(s, p2); }
});
test('części fabryczne zostają na swojej osi; część z konkretnym slotem (stare pliki) działa jak dotąd', () => {
    const s = start(); const f = kupId(s, 'op15b'); const w = SG.zamontuj(s, katalog, 'samurai', f, { ...opcje, os: 'przod' }); assert.ok(w.ok);
    const fab = w.zdjetaInstancjaId; // fabryczna opona przód
    assert.match(SG.zamontuj(s, katalog, 'samurai', fab, { ...opcje, os: 'tyl' }).blad, /swoją oś/);
    assert.ok(SG.zamontuj(s, katalog, 'samurai', fab, { ...opcje, os: 'przod' }).ok);
    const k = kupId(s, 'opKonkretna'); const wk = SG.zamontuj(s, katalog, 'samurai', k, opcje); assert.ok(wk.ok); assert.equal(wk.slot, 'oponaPrzod');
});
test('migawka: sloty, rodzaj, osie, pasujeNaOsi i partnerzy dla magazynu', () => {
    const s = start(); const f16 = kupId(s, 'fe16'), o16 = kupId(s, 'op16'), o15 = kupId(s, 'op15b'), f15 = kupId(s, 'fe15'); const m = SG.migawka(s, katalog, opcje);
    assert.ok(m.sloty.some((x) => x.klucz === 'felgaPrzod') && m.sloty.some((x) => x.klucz === 'felgaTyl'));
    const poj = m.pojazdy[0]; const cf = poj.czesci.find((c) => c.slot === 'felgaTyl'); assert.equal(cf.os, 'tyl'); assert.equal(cf.rodzaj, 'felga'); assert.equal(poj.czesci.find((c) => c.slot === 'silnik').os, null);
    const mf16 = m.magazyn.find((x) => x.instancjaId === f16); assert.equal(mf16.rodzaj, 'felga'); assert.deepEqual(mf16.sloty, ['felgaPrzod', 'felgaTyl']); assert.deepEqual(mf16.osie, ['przod', 'tyl']);
    assert.deepEqual(mf16.rozmiar, { felgaCale: 16 }); assert.deepEqual(mf16.pasujeNaOsi, { przod: false, tyl: false }); assert.ok(mf16.powodyNaOsi.przod); assert.equal(mf16.pasujeDoAktywnego, true, 'mieści się w limitach pojazdu, więc sklep i magazyn ją pokazują');
    assert.deepEqual(mf16.wymagaKompletu, { przod: true, tyl: true }); assert.equal(mf16.powodNiezgodnosci, null);
    assert.deepEqual(mf16.partnerzy, { przod: [o16], tyl: [o16] });
    const mo15 = m.magazyn.find((x) => x.instancjaId === o15); assert.deepEqual(mo15.pasujeNaOsi, { przod: true, tyl: true }); assert.deepEqual(mo15.wymagaKompletu, { przod: false, tyl: false }); assert.equal(mo15.pasujeDoAktywnego, true);
    assert.deepEqual(mo15.partnerzy, { przod: [f15], tyl: [f15] });
    const sk = m.sklep.find((x) => x.id === 'op16duza'); assert.equal(sk.pasujeDoAktywnego, false); assert.match(sk.powodNiezgodnosci, /za szeroka|za duże/); assert.equal(m.sklep.find((x) => x.id === 'fe10').pasujeDoAktywnego, false);
    const fab = poj.czesci.find((c) => c.slot === 'oponaPrzod').instancja; assert.deepEqual(fab.osie, ['przod']); assert.equal(fab.pasujeDoAktywnego, true);
    JSON.stringify(m);   // czysty JSON
});
test('obsluzZadanie: zamontuj z osią i zamontuj-kolo (z opisami dla UI)', () => {
    const s = start(); const o = kupId(s, 'op15'); const w = SG.obsluzZadanie(s, katalog, { typ: 'zamontuj', instancjaId: o, os: 'tyl' }, opcje); assert.ok(w.ok, w.blad); assert.equal(w.slot, 'oponaTyl');
    const f = kupId(s, 'fe16'), o2 = kupId(s, 'op16');
    const w2 = SG.obsluzZadanie(s, katalog, { typ: 'zamontuj-kolo', felgaInstancjaId: f, oponaInstancjaId: o2, os: 'przod' }, opcje); assert.ok(w2.ok, w2.blad);
    assert.equal(w2.typ, 'zamontuj-kolo'); assert.match(w2.nazwa, /fe16 \+ op16/); assert.equal(w2.zdjeteFelga.czescId, 'fabryczna:samurai:felgaPrzod'); assert.equal(w2.zdjetaOpona.czescId, 'fabryczna:samurai:oponaPrzod');
    const w3 = SG.obsluzZadanie(s, katalog, { typ: 'zamontuj-kolo', felgaInstancjaId: f, oponaInstancjaId: o2, os: 'przod' }, opcje); assert.ok(!w3.ok);
});
test('bez danych o pojeździe (brak opcje.kola) części fabryczne nie blokują, a opona z felgą z katalogu są sprawdzane', () => {
    const s = start(); const o16 = kupId(s, 'op16'); assert.ok(SG.zamontuj(s, katalog, 'samurai', o16, { os: 'przod' }).ok);   // felga fabryczna o nieznanym rozmiarze
    const f16 = kupId(s, 'fe16'); assert.ok(SG.zamontuj(s, katalog, 'samurai', f16, { os: 'przod' }).ok);
    assert.ok(!SG.zamontuj(s, katalog, 'samurai', kupId(s, 'fe15'), { os: 'przod' }).ok);
});

test('1.2c: walidacja pól wyglądu (bieznik tylko dla opon, grafikaKola tylko dla felg, styl znany, "obraz" wymaga grafiki)', () => {
    const k = SG.utworzKatalog([op('a', R(205, 70, 15), { bieznik: { styl: 'mt' } }), op('b', R(205, 70, 15), { bieznik: { styl: 'obraz', grafika: 'x.png' } }), fe('c', 15, { grafikaKola: 'czesci/grafiki/f.png' }),
        op('d', R(205, 70, 15), { bieznik: { styl: 'xx' } }), op('e', R(205, 70, 15), { bieznik: { styl: 'obraz' } }), fe('f', 15, { bieznik: { styl: 'mt' } }), op('g', R(205, 70, 15), { grafikaKola: 'x.png' }), fe('h', 15, { grafikaKola: '' })]);
    assert.deepEqual([...k.typy.keys()].sort(), ['a', 'b', 'c']); assert.equal(k.bledy.length, 5);
    assert.deepEqual(k.typy.get('a').bieznik, { styl: 'mt', grafika: null }); assert.equal(k.typy.get('c').grafikaKola, 'czesci/grafiki/f.png');
    assert.deepEqual([...STYLE_RENDER], [...STYLE_BIEZNIKA]);
});
test('1.2c: efekty().kola – koło fabryczne nie jest "zmienione", wymiana opony lub felgi tak (z bieżnikiem, grafiką i rozmiarem felgi)', () => {
    const kat = SG.utworzKatalog([op('mt16', R(205, 70, 16), { bieznik: { styl: 'mt' } }), fe('alu16', 16, { grafikaKola: 'czesci/grafiki/alu.png' }), op('gola', R(205, 70, 15))]);
    const s = start(); let ef = SG.efekty(s, kat, 'samurai');
    assert.deepEqual(ef.kola, { przod: { zmienione: false, bieznik: null, felgaGrafika: null, felgaCale: null, momentMnoznik: 1 }, tyl: { zmienione: false, bieznik: null, felgaGrafika: null, felgaCale: null, momentMnoznik: 1 } });
    const kupK = (id) => { const w = SG.kup(s, kat, id); assert.ok(w.ok, w.blad); return w.instancjaId; };
    const w = SG.zamontujKolo(s, kat, 'samurai', kupK('alu16'), kupK('mt16'), 'przod', opcje); assert.ok(w.ok, w.blad);
    ef = SG.efekty(s, kat, 'samurai');
    assert.deepEqual(ef.kola.przod, { zmienione: true, bieznik: { styl: 'mt', grafika: null }, felgaGrafika: 'czesci/grafiki/alu.png', felgaCale: 16, momentMnoznik: 1 }); assert.equal(ef.kola.tyl.zmienione, false);
    assert.ok(SG.zamontuj(s, kat, 'samurai', kupK('gola'), { ...opcje, os: 'tyl' }).ok); ef = SG.efekty(s, kat, 'samurai');
    assert.deepEqual(ef.kola.tyl, { zmienione: true, bieznik: null, felgaGrafika: null, felgaCale: 15, momentMnoznik: 1 });   // goła opona: styl dobiera gra (bieznik pojazdu albo "seria")
});
test('1.2c: pojazd – opcjonalne grafika.felga i grafika.bieznik (walidacja, adresy)', () => {
    const baza = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'dane', 'pojazdy-1.0', 'Fiat126p', 'pojazd.json'), 'utf8'));
    assert.equal(zbudujPojazd(baza, 'http://x/p/').grafika.felga, null);
    const z = zbudujPojazd({ ...baza, grafika: { ...baza.grafika, felga: 'felga.png', bieznik: 'mt' } }, 'http://x/p/'); assert.equal(z.grafika.felga, 'http://x/p/felga.png'); assert.equal(z.grafika.bieznik, 'mt');
    assert.throws(() => zbudujPojazd({ ...baza, grafika: { ...baza.grafika, bieznik: 'xx' } }, 'http://x/p/'), /grafika\.bieznik/);
    assert.throws(() => zbudujPojazd({ ...baza, grafika: { ...baza.grafika, felga: 5 } }, 'http://x/p/'), /grafika\.felga/);
});
console.log(`\nWynik: ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
