// Testy 1.5g: stanowisko garażu (pojazd do jazdy albo przyczepa), magazyn i sklep liczone względem stanowiska. Uruchomienie: node tests/garaz-1.5g.test.mjs
import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import * as SG from '../stanGracza.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const czytaj = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
let ok = 0, zle = 0; const test = (n, f) => { try { f(); ok++; console.log('  ok  ', n); } catch (e) { zle++; console.log('  BŁĄD', n, '\n       ', e.message.split('\n').slice(0, 6).join('\n        ')); } };
const lista = JSON.parse(czytaj('czesci/katalog.json')).czesci.map((id) => JSON.parse(czytaj(`czesci/${id}.json`)));
const katalog = SG.utworzKatalog(lista);
const OPISY = { przyczepa_lekka_400: { zawieszenie: { typ: 'resorowana' } } };
const opcje = {
    nazwy: { Fiat126p: 'Fiat 126p', przyczepa_lekka_400: 'Lekka 400' }, cenyPojazdow: { samurai: 12000 }, cenyPrzyczep: { przyczepa_lekka_400: 1200 },
    zgodnoscHolowania: () => ({ ok: true, powody: [], ostrzezenia: [] }), slotyPrzyczepy: (m) => (OPISY[m] ? SG.slotyPrzyczepy(OPISY[m]) : null),
    paliwoPojazdu: (id) => (id === 'Fiat126p' ? { pojemnoscL: 30, rezerwaL: 3, rodzaj: 'benzyna' } : null)
};
const nowy = () => SG.nowyStanGracza({ monety: 100000 });
const zad = (s, z) => SG.obsluzZadanie(s, katalog, z, opcje);
const mig = (s) => SG.migawka(s, katalog, opcje);
const opona = 'opona_przyczepy_165_70_r13';

test('bez przyczepy w garażu: stanowisko = pojazd do jazdy, magazyn i sklep jak dotąd', () => {
    const s = nowy(); const m = mig(s); assert.equal(m.stanowisko.id, 'Fiat126p'); assert.equal(m.stanowisko.rodzaj, 'pojazd'); assert.equal(m.pozycjaGarazu, 'Fiat126p');
    assert.ok(m.sklep.some((t) => t.pasujeDoAktywnego));
});
test('przyczepa jako stanowisko: pojazd do jazdy bez zmian, sklep liczy zgodność względem przyczepy', () => {
    const s = nowy(); const p = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'przyczepa:przyczepa_lekka_400' }).id;
    const przed = mig(s).sklep.find((t) => t.id === opona);
    assert.equal(przed.pasujeDoAktywnego, false, 'opona przyczepy nie pasuje do Fiata');
    assert.ok(zad(s, { typ: 'ustaw-pozycje-garazu', id: p }).ok); const m = mig(s);
    assert.equal(s.aktywnyPojazd, 'Fiat126p'); assert.equal(m.aktywnyPojazd, 'Fiat126p'); assert.equal(m.stanowisko.id, p); assert.equal(m.stanowisko.rodzaj, 'przyczepa'); assert.equal(m.stanowisko.numer, 1);
    const po = m.sklep.find((t) => t.id === opona); assert.ok(po, 'opona jest w sklepie');
    assert.equal(po.pasujeDoAktywnego, true, 'opona przyczepy pasuje do stanowiska-przyczepy (bez kontekstu kół: bez limitów)');
    assert.ok(m.paliwo, 'paliwo zostaje dla pojazdu do jazdy (stacja)'); assert.ok(m.naprawaSilnika, 'naprawa silnika też dla pojazdu do jazdy');
});
test('sklep dla przyczepy pokazuje tylko części do jej slotów (bez silników, skrzyń, łańcuchów)', () => {
    const s = nowy(); const p = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'przyczepa:przyczepa_lekka_400' }).id; zad(s, { typ: 'ustaw-pozycje-garazu', id: p });
    const sloty = new Set(mig(s).sklep.filter((t) => t.pasujeDoAktywnego).map((t) => t.slot));
    for (const zly of ['silnik', 'skrzynia', 'sprzeglo', 'hamulecPrzod', 'kierowca', 'lancuch']) assert.ok(!sloty.has(zly), 'nie powinno być: ' + zly);
    assert.ok(sloty.has('sprezynaTyl') && sloty.has('felga') && sloty.has('opona'));
});
test('montaż domyślnie trafia na stanowisko (przyczepę), a nie na pojazd do jazdy', () => {
    const s = nowy(); const p = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'przyczepa:przyczepa_lekka_400' }).id; zad(s, { typ: 'ustaw-pozycje-garazu', id: p });
    const k = zad(s, { typ: 'kup', czescId: opona }); assert.ok(k.ok, k.blad);
    const w = zad(s, { typ: 'zamontuj', instancjaId: k.instancjaId, os: 'tyl' }); assert.ok(w.ok, w.blad);
    assert.equal(s.instancje[k.instancjaId].zamontowanaW, p); assert.equal(s.pojazdy[p].zamontowane.oponaTyl, k.instancjaId);
    assert.notEqual(s.pojazdy.Fiat126p.zamontowane.oponaTyl, k.instancjaId);
    const m = mig(s); assert.equal(m.przyczepy.find((x) => x.id === p).czesci.find((c) => c.slot === 'oponaTyl').instancja.instancjaId, k.instancjaId);
});
test('wybór pojazdu jako stanowiska ustawia go do jazdy i zeruje pozycję przyczepy', () => {
    const s = nowy(); const sam = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'pojazd:samurai' }).id; const p = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'przyczepa:przyczepa_lekka_400' }).id;
    zad(s, { typ: 'ustaw-pozycje-garazu', id: p }); assert.equal(mig(s).stanowisko.id, p);
    const w = zad(s, { typ: 'ustaw-pozycje-garazu', id: sam }); assert.ok(w.ok); assert.equal(s.aktywnyPojazd, sam); assert.equal(s.pozycjaGarazu, null); assert.equal(mig(s).stanowisko.id, sam);
    assert.equal(zad(s, { typ: 'ustaw-pozycje-garazu', id: 'nie-ma' }).ok, false);
});
test('zapis i odczyt z przyczepą jako stanowiskiem; sprzedaż przyczepy wraca do pojazdu do jazdy', () => {
    const s = nowy(); const p = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'przyczepa:przyczepa_lekka_400' }).id; zad(s, { typ: 'ustaw-pozycje-garazu', id: p });
    const mag = { t: null, getItem() { return this.t; }, setItem(k, v) { this.t = v; } }; assert.ok(SG.zapisz(s, mag)); const w = SG.wczytaj(mag); assert.equal(SG.pozycjaGarazuId(w), p);
    zad(s, { typ: 'sprzedaj', id: p }); assert.equal(mig(s).stanowisko.id, 'Fiat126p');
});
test('napraw-silnik na przyczepie jest odrzucone', () => {
    const s = nowy(); const p = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'przyczepa:przyczepa_lekka_400' }).id; zad(s, { typ: 'ustaw-pozycje-garazu', id: p });
    assert.equal(zad(s, { typ: 'napraw-silnik', pojazdId: p }).ok, false);
});
console.log(`\nGaraż 1.5g: ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
