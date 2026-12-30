// Łańcuchy na koła jako części (krok 1.4a): node tests/lancuchy-1.4a.test.mjs
// Dane i walidacja, dopasowanie rozmiaru do opony, montaż na obu osiach niezależnie, blokada zmiany opony pod łańcuchem, migracja zapisu v3 → v4.
import assert from 'node:assert/strict';
import * as SG from '../stanGracza.js';
import { sprawdzLancuch, czyPasujeLancuch } from '../lancuchy.js';
let ok = 0, zle = 0; const test = (n, f) => { try { f(); ok++; console.log('  ok  ', n); } catch (e) { zle++; console.log('  BŁĄD', n, '\n       ', e.message.split('\n')[0]); } };
const R = (szerokoscMm, profilProc, felgaCale) => ({ szerokoscMm, profilProc, felgaCale });
const lan = (id, extra = {}, lancuch = {}) => ({ id, slot: 'lancuch', nazwa: id, klasa: 'sport', cena: 100, zlom: 10, lancuch: { rozmiar: { felgaCale: [14, 15], szerokoscMm: { min: 145, max: 185 }, profilProc: { min: 55, max: 80 } }, masaKg: 4, wytrzymalosc: 1,
    przyczepnosc: { snieg: 1.38, lod: 1.65, asfalt: 0.78 }, drgania: { asfalt: 1.7 }, zuzycie: { asfalt: 2 }, obciazenie: { asfalt: 2 }, ...lancuch }, ...extra });
const op = (id, rozmiar) => ({ id, slot: 'opona', nazwa: id, cena: 10, zlom: 1, rozmiar });
const fe = (id, felgaCale) => ({ id, slot: 'felga', nazwa: id, cena: 10, zlom: 1, rozmiar: { felgaCale } });
const katalog = SG.utworzKatalog([lan('lan_maly'), lan('lan_16', {}, { rozmiar: { felgaCale: [16], szerokoscMm: { min: 195, max: 245 } } }), op('op155', R(155, 65, 15)), op('op205', R(205, 70, 16)), op('op195', R(195, 50, 15)), fe('fe15', 15), fe('fe16', 16)]);
const opcje = {};
const s0 = () => SG.nowyStanGracza({ monety: 100000, pojazdStartowy: 'samurai' });
const kupId = (s, c) => { const w = SG.kup(s, katalog, c); assert.ok(w.ok, w.blad); return w.instancjaId; };
const slot = (s, sl) => s.instancje[s.pojazdy.samurai.zamontowane[sl]].typId;
const mont = (s, id, os) => SG.zamontuj(s, katalog, 'samurai', id, { ...opcje, os });

test('sprawdzLancuch: poprawne dane i błędy (rozmiar wymagany, zakresy, nieznana nawierzchnia, zła liczba)', () => {
    assert.deepEqual(katalog.bledy, []);
    const d = sprawdzLancuch(lan('x').lancuch).dane; assert.deepEqual(d.rozmiar.felgaCale, [14, 15]); assert.equal(d.przyczepnosc.snieg, 1.38); assert.deepEqual(d.zuzycie, { asfalt: 2 });
    assert.match(sprawdzLancuch({}).bledy.join(), /rozmiar/);
    assert.match(sprawdzLancuch(lan('x', {}, { rozmiar: { felgaCale: [], szerokoscMm: { min: 1, max: 2 } } }).lancuch).bledy.join(), /felgaCale/);
    assert.match(sprawdzLancuch(lan('x', {}, { rozmiar: { felgaCale: [15], szerokoscMm: { min: 200, max: 100 } } }).lancuch).bledy.join(), /szerokoscMm/);
    assert.match(sprawdzLancuch(lan('x', {}, { przyczepnosc: { woda: 1 } }).lancuch).bledy.join(), /nieznana nawierzchnia/);
    assert.match(sprawdzLancuch(lan('x', {}, { zuzycie: { asfalt: -1 } }).lancuch).bledy.join(), /zuzycie\.asfalt/);
    assert.match(sprawdzLancuch(lan('x', {}, { bonus: 1 }).lancuch).bledy.join(), /nieznane pole/);
    assert.equal(sprawdzLancuch(lan('x', {}, { rozmiar: { felgaCale: [15], szerokoscMm: { min: 100, max: 200 } } }).lancuch).dane.rozmiar.profilDowolny, true);
});
test('katalog: slot "lancuch" wymaga pola lancuch; pole lancuch w innych częściach to błąd', () => {
    const k = SG.utworzKatalog([{ id: 'a', slot: 'lancuch', nazwa: 'a', cena: 1 }, { id: 'b', slot: 'opona', nazwa: 'b', cena: 1, rozmiar: R(155, 65, 15), lancuch: {} }]);
    assert.equal(k.typy.size, 0); assert.equal(k.bledy.length, 2);
    const t = katalog.typy.get('lan_maly'); assert.equal(t.rodzaj, 'lancuch'); assert.deepEqual([...t.sloty], ['lancuchPrzod', 'lancuchTyl']);
});
test('czyPasujeLancuch: felga z listy, szerokość i profil z zakresów, nieznany rozmiar', () => {
    const d = sprawdzLancuch(lan('x').lancuch).dane;
    assert.ok(czyPasujeLancuch(d, R(155, 65, 15)).ok); assert.ok(czyPasujeLancuch(d, R(145, 55, 14)).ok);
    assert.match(czyPasujeLancuch(d, R(155, 65, 16)).powody.join(), /średnica felgi 16″/);
    assert.match(czyPasujeLancuch(d, R(205, 65, 15)).powody.join(), /szerokość opony 205 mm/);
    assert.match(czyPasujeLancuch(d, R(155, 50, 15)).powody.join(), /profil opony 50%/);
    assert.equal(czyPasujeLancuch(d, R(205, 50, 16)).powody.length, 3);
    assert.match(czyPasujeLancuch(d, null).powody[0], /nieznany rozmiar/);
});
test('nowy pojazd ma fabryczne „bez łańcucha” na obu osiach; stan jest spójny', () => {
    const s = s0(); assert.equal(slot(s, 'lancuchPrzod'), 'fabryczna:samurai:lancuchPrzod'); assert.equal(slot(s, 'lancuchTyl'), 'fabryczna:samurai:lancuchTyl');
    assert.equal(SG.pobierzTyp(katalog, 'fabryczna:samurai:lancuchTyl').nazwa, 'Bez łańcucha');
});
test('montaż: wymaga osi i opony pasującej rozmiarem; łańcuch na przód i na tył niezależnie', () => {
    const s = s0(); const a = kupId(s, 'lan_maly'), b = kupId(s, 'lan_maly');
    assert.match(mont(s, a, undefined).blad, /oś/);
    assert.match(mont(s, a, 'przod').blad, /nie pasuje.*nieznany rozmiar opony/);   // fabryczna opona bez danych pojazdu: rozmiar nieznany
    const o1 = kupId(s, 'op155'); assert.ok(mont(s, o1, 'przod').ok);
    const w = mont(s, a, 'przod'); assert.ok(w.ok, w.blad); assert.equal(w.slot, 'lancuchPrzod'); assert.equal(slot(s, 'lancuchPrzod'), 'lan_maly'); assert.equal(slot(s, 'lancuchTyl'), 'fabryczna:samurai:lancuchTyl');
    assert.ok(mont(s, kupId(s, 'op155'), 'tyl').ok); assert.ok(mont(s, b, 'tyl').ok); assert.equal(slot(s, 'lancuchTyl'), 'lan_maly');
    assert.notEqual(s.pojazdy.samurai.zamontowane.lancuchPrzod, s.pojazdy.samurai.zamontowane.lancuchTyl);
});
test('łańcuch nie pasuje do opony: odmowa z powodem (zła felga i szerokość)', () => {
    const s = s0(); 
    const o = kupId(s, 'op205'); const f = kupId(s, 'fe16'); assert.ok(SG.zamontujKolo(s, katalog, 'samurai', f, o, 'przod', opcje).ok);
    const w = mont(s, kupId(s, 'lan_maly'), 'przod'); assert.equal(w.ok, false); assert.match(w.blad, /Ten łańcuch nie pasuje: średnica felgi 16″.*szerokość opony 205 mm/);
    assert.ok(mont(s, kupId(s, 'lan_16'), 'przod').ok);
});
test('zmiana opony pod zamontowanym łańcuchem: blokada „najpierw zdejmij łańcuch”; po zdjęciu zmiana działa', () => {
    const s = s0(); assert.ok(mont(s, kupId(s, 'op155'), 'przod').ok);
    const l = kupId(s, 'lan_maly'); assert.ok(mont(s, l, 'przod').ok);
    const w = mont(s, kupId(s, 'op195'), 'przod'); assert.equal(w.ok, false); assert.match(w.blad, /Najpierw zdejmij łańcuch/);   // 195/50 R15: za szeroka i za niski profil
    const bl = SG.zamontujKolo(s, katalog, 'samurai', kupId(s, 'fe16'), kupId(s, 'op205'), 'przod', opcje); assert.equal(bl.ok, false); assert.match(bl.blad, /Najpierw zdejmij łańcuch/);
    assert.equal(slot(s, 'oponaPrzod'), 'op155');
    const bez = Object.values(s.instancje).find((i) => i.typId === 'fabryczna:samurai:lancuchPrzod' && !i.zamontowanaW);   // zdjęcie = montaż „bez łańcucha” z magazynu
    assert.ok(bez); assert.ok(mont(s, bez.id, 'przod').ok); assert.equal(slot(s, 'lancuchPrzod'), 'fabryczna:samurai:lancuchPrzod'); assert.equal(s.instancje[l].zamontowanaW, null);
    assert.ok(mont(s, kupId(s, 'op195'), 'przod').ok);
    const t = s0(); assert.ok(mont(t, kupId(t, 'op155'), 'przod').ok); assert.ok(mont(t, kupId(t, 'lan_maly'), 'przod').ok);
    assert.ok(mont(t, kupId(t, 'op155'), 'tyl').ok);   // druga oś bez łańcucha: dowolna zmiana
    assert.ok(mont(t, kupId(t, 'op155'), 'przod').ok); // pasująca opona pod łańcuchem jest dozwolona
});
test('migawka: łańcuch ma osie, pasowanie na osiach, powody i opis; sklep go pokazuje mimo niepasującej opony', () => {
    const s = s0(); kupId(s, 'lan_maly'); const m = SG.migawka(s, katalog, opcje);
    const w = m.magazyn.find((x) => x.id === 'lan_maly');
    assert.equal(w.rodzaj, 'lancuch'); assert.deepEqual(w.osie, ['przod', 'tyl']); assert.equal(w.pasujeNaOsi.przod, false); assert.match(w.powodyNaOsi.przod, /nieznany rozmiar/);
    assert.equal(w.wymagaKompletu.przod, false); assert.equal(w.pasujeDoAktywnego, true); assert.equal(w.lancuch.felgaCale[1], 15); assert.match(w.lancuch.opisRozmiaru, /14–15″/);
    assert.ok(w.efektyOpis.some((l) => /Śnieg: przyczepność \+38%/.test(l)) && w.efektyOpis.some((l) => /Pasuje na opony/.test(l)));
    assert.equal(w.partnerzy.przod.length, 0);
    assert.ok(m.sklep.find((x) => x.id === 'lan_maly').pasujeDoAktywnego);
    const sl = m.pojazdy[0].czesci.filter((c) => c.rodzaj === 'lancuch'); assert.equal(sl.length, 2); assert.deepEqual(sl.map((c) => c.os).sort(), ['przod', 'tyl']);
});
test('migracja v3 → v4: stary zapis dostaje sloty łańcuchów, reszta bez zmian; nowy zapis jest spójny', () => {
    const nowy = JSON.parse(JSON.stringify(s0()));
    const stary = JSON.parse(JSON.stringify(nowy)); stary.wersja = 3; const bylo = Object.keys(stary.pojazdy.samurai.zamontowane).length;
    delete stary.pojazdy.samurai.zamontowane.lancuchPrzod; delete stary.pojazdy.samurai.zamontowane.lancuchTyl;
    for (const [id, i] of Object.entries(stary.instancje)) if (/lancuch/.test(i.typId)) delete stary.instancje[id];
    stary.nastepneId = Object.keys(stary.instancje).length + 1;
    const m = SG.migruj(stary); assert.ok(m.ok, m.blad); assert.equal(m.stan.wersja, SG.WERSJA_ZAPISU);
    assert.equal(Object.keys(m.stan.pojazdy.samurai.zamontowane).length, bylo);
    const id = m.stan.pojazdy.samurai.zamontowane.lancuchTyl; assert.equal(m.stan.instancje[id].typId, 'fabryczna:samurai:lancuchTyl'); assert.equal(m.stan.instancje[id].zamontowanaW, 'samurai');
    assert.equal(m.stan.pojazdy.samurai.zamontowane.silnik, stary.pojazdy.samurai.zamontowane.silnik);
    const mag = { tekst: null, getItem() { return this.tekst; }, setItem(k, v) { this.tekst = v; } };
    assert.ok(SG.zapisz(m.stan, mag)); const w = SG.wczytaj(mag); assert.ok(w && w.wersja === SG.WERSJA_ZAPISU);
});
test('zerwijLancuch (1.4c): część znika bez zwrotu do magazynu, oś dostaje nowe „bez łańcucha”, druga oś nietknięta', () => {
    const s = s0(); assert.ok(mont(s, kupId(s, 'op155'), 'przod').ok); assert.ok(mont(s, kupId(s, 'op155'), 'tyl').ok);
    const l1 = kupId(s, 'lan_maly'), l2 = kupId(s, 'lan_maly'); assert.ok(mont(s, l1, 'przod').ok); assert.ok(mont(s, l2, 'tyl').ok);
    const r = SG.zerwijLancuch(s, 'samurai', 'lancuchPrzod'); assert.ok(r.ok); assert.equal(r.utraconyTypId, 'lan_maly');
    assert.equal(s.instancje[l1], undefined); assert.equal(slot(s, 'lancuchPrzod'), 'fabryczna:samurai:lancuchPrzod'); assert.equal(slot(s, 'lancuchTyl'), 'lan_maly');
    assert.equal(SG.zerwijLancuch(s, 'samurai', 'lancuchPrzod').ok, false);   // już bez łańcucha
    assert.equal(SG.zerwijLancuch(s, 'samurai', 'oponaPrzod').ok, false);
});
console.log(`\nWynik: ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
