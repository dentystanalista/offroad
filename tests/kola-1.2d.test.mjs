// Dane kół, masy i zestawy podnoszące (krok 1.2d): node tests/kola-1.2d.test.mjs
import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import * as SG from '../stanGracza.js';
import { sprawdzZabudoweKol, czyPasuje, geometria } from '../kola.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let ok = 0, zle = 0; const test = (n, f) => { try { f(); ok++; console.log('  ok  ', n); } catch (e) { zle++; console.log('  BŁĄD', n, '\n       ', e.message.split('\n')[0]); } };
const katalogIds = JSON.parse(fs.readFileSync(path.join(ROOT, 'czesci', 'katalog.json'), 'utf8')).czesci;
const lista = katalogIds.map((id) => JSON.parse(fs.readFileSync(path.join(ROOT, 'czesci', id + '.json'), 'utf8')));
const katalog = SG.utworzKatalog(lista);
const bloki = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'dane', 'zabudowa-1.2d.json'), 'utf8'));
const zab = Object.fromEntries(Object.entries(bloki).map(([k, v]) => [k, sprawdzZabudoweKol(v)]));
const opcje = { kola: (pid) => (zab[pid] ? { zabudowaKol: zab[pid], felgaCale: null } : null) };
const typ = (id) => katalog.typy.get(id);
const nowy = (pid) => SG.nowyStanGracza({ monety: 1e6, pojazdStartowy: pid });
const kupId = (s, id) => { const w = SG.kup(s, katalog, id); assert.ok(w.ok, w.blad); return w.instancjaId; };
const zam = (s, pid, iid, os) => SG.zamontuj(s, katalog, pid, iid, { ...opcje, os });

test('katalog z paczki 1.2d wczytuje się bez błędów; każda opona i felga ma masę, każda felga grafikę koła', () => {
    assert.deepEqual(katalog.bledy, []);
    for (const t of katalog.typy.values()) if (t.rodzaj) {
        if (t.rodzaj === 'opona' && !t.opona) continue;   // stare opony bez rozmiaru (ukryte w sklepie)
        if (t.rodzaj === 'lancuch') { assert.ok(t.lancuch.masaKg > 0, `${t.id}: brak lancuch.masaKg`); continue; }   // łańcuch ma masę w polu lancuch.masaKg
        assert.ok(t.masa > 0, `${t.id}: brak masy`);
        if (t.rodzaj === 'felga') assert.ok(t.grafikaKola && fs.existsSync(path.join(ROOT, t.grafikaKola)), `${t.id}: brak pliku grafiki koła ${t.grafikaKola}`);
    }
    for (const [p, z] of Object.entries(zab)) assert.ok(z.seryjne, p);
});
test('części fabryczne z katalogu: rozmiar seryjny zgodny z zabudowaKol, promień zgodny z plikiem pojazdu (±3%)', () => {
    const pliki = { Fiat126p: [13.05, 13.05], samurai: [16.7, 16.7], UrsusC330: [18, 31] };   // [przód, tył] promienKola z JSON-ów pojazdów
    for (const pid of Object.keys(zab)) for (const [i, os] of [[0, 'przod'], [1, 'tyl']]) {
        const f = SG.czesciFabryczneOsi(katalog, pid, os); assert.ok(f.opona && f.felga, `${pid}/${os}: brak fabrycznej opony lub felgi`);
        assert.deepEqual(f.opona.opona.rozmiar, zab[pid].seryjne[os], `${pid}/${os}: rozmiar opony ≠ seryjne`);
        assert.equal(f.felga.felga.felgaCale, zab[pid].seryjne[os].felgaCale);
        const r = f.opona.opona.parametry.promienKola; assert.ok(Math.abs(r / pliki[pid][i] - 1) < 0.03, `${pid}/${os}: promień ${r.toFixed(2)} vs plik ${pliki[pid][i]}`);
    }
});
test('wszystkie opony pasują do swojego pojazdu (nadkole, ewentualnie z liftem) i mają zgodną felgę w katalogu', () => {
    for (const t of katalog.typy.values()) if (t.rodzaj === 'opona' && t.opona && t.wSklepie) for (const pid of t.pasuje) {
        if (pid === '*' || !zab[pid]) continue;
        const osie = SG.osieCzesci(t); assert.ok(osie.length);
        const etapy = zab[pid].nadkoleZLiftem ? zab[pid].nadkoleZLiftem.etapy.map((e) => e.liftCm) : [];
        const pasuje = osie.some((os) => [0, ...etapy].some((cm) => czyPasuje(t.opona.rozmiar, zab[pid], os, { liftCm: cm }).ok));
        assert.ok(pasuje, `${t.id} nie mieści się w żadnej osi ${pid} nawet z liftem`);
        assert.ok([...katalog.typy.values()].some((f) => f.rodzaj === 'felga' && f.felga.felgaCale === t.opona.rozmiar.felgaCale && SG.zgodnaZPojazdem(f, pid)), `${t.id}: brak felgi ${t.opona.rozmiar.felgaCale}″ dla ${pid}`);
    }
});
test('masa: koło fabryczne (wirtualne i katalogowe) = mnożnik momentu dokładnie 1; cięższe >1, lżejsze <1', () => {
    const s = nowy('samurai'); const ef = SG.efekty(s, katalog, 'samurai'); assert.equal(ef.kola.przod.momentMnoznik, 1); assert.equal(ef.kola.tyl.momentMnoznik, 1);
    const f = (os) => SG.czesciFabryczneOsi(katalog, 'samurai', os);
    const ofab = kupId(s, f('przod').opona.id), ffab = kupId(s, f('przod').felga.id);
    assert.ok(SG.zamontujKolo(s, katalog, 'samurai', ffab, ofab, 'przod', opcje).ok);
    const e2 = SG.efekty(s, katalog, 'samurai'); assert.equal(e2.kola.przod.momentMnoznik, 1); assert.equal(e2.kola.przod.zmienione, false, 'komplet fabryczny z katalogu wygląda jak seryjny');
    const mt = kupId(s, 'opona_samurai_205_70_r15_mt'); const alu = kupId(s, 'felga_alu_15'); const stal = kupId(s, 'felga_stalowa_15');
    assert.ok(SG.zamontujKolo(s, katalog, 'samurai', alu, mt, 'tyl', opcje).ok);
    const lekka = SG.efekty(s, katalog, 'samurai').kola.tyl.momentMnoznik;
    const sf = kupId(s, 'felga_stalowa_15'); const mt2 = kupId(s, 'opona_samurai_205_70_r15_mt'); assert.ok(SG.zamontujKolo(s, katalog, 'samurai', sf, mt2, 'tyl', opcje).ok);
    const stalowa = SG.efekty(s, katalog, 'samurai').kola.tyl.momentMnoznik;
    assert.ok(lekka < stalowa, `alu ${lekka} < stal ${stalowa}`); assert.ok(lekka < 1);
    const duzy = kupId(s, 'opona_samurai_215_75_r15_mt'); const sf2 = kupId(s, 'felga_stalowa_15'); assert.ok(SG.zamontujKolo(s, katalog, 'samurai', sf2, duzy, 'tyl', opcje).ok);
    assert.ok(SG.efekty(s, katalog, 'samurai').kola.tyl.momentMnoznik > 1.2, 'większe, cięższe koło = większy moment (masa i promień²)');
});
test('części fabryczne można kupić i założyć na dowolną oś pasującą rozmiarem (Fiat: przód i tył; Ursus: tylko swoja oś)', () => {
    const s = nowy('Fiat126p'); const f = SG.czesciFabryczneOsi(katalog, 'Fiat126p', 'przod');
    for (const os of ['przod', 'tyl']) { const o = kupId(s, f.opona.id), fe = kupId(s, f.felga.id); assert.ok(SG.zamontujKolo(s, katalog, 'Fiat126p', fe, o, os, opcje).ok, os); }
    const u = nowy('UrsusC330'); const fu = SG.czesciFabryczneOsi(katalog, 'UrsusC330', 'tyl');
    const o = kupId(u, fu.opona.id), fe = kupId(u, fu.felga.id);
    assert.ok(!SG.zamontujKolo(u, katalog, 'UrsusC330', fe, o, 'przod', opcje).ok, 'tylne koło ciągnika nie mieści się z przodu');
    assert.ok(SG.zamontujKolo(u, katalog, 'UrsusC330', fe, o, 'tyl', opcje).ok);
});
test('lift: opona 235/75 R15 wymaga zestawu ≥5 cm; zestawu nie da się zdjąć, gdy koła przestałyby się mieścić', () => {
    const s = nowy('samurai'); const duza = kupId(s, 'opona_samurai_235_75_r15_mt'), fe = kupId(s, 'felga_stalowa_15');
    assert.match(SG.zamontujKolo(s, katalog, 'samurai', fe, duza, 'przod', opcje).blad, /nie pasuje/);
    const l5 = kupId(s, 'lift_5cm'); const w = zam(s, 'samurai', l5); assert.ok(w.ok, w.blad); assert.equal(w.slot, 'lift');
    assert.equal(SG.efekty(s, katalog, 'samurai').lift.liftCm, 5);
    assert.ok(SG.zamontujKolo(s, katalog, 'samurai', fe, duza, 'przod', opcje).ok);
    const zdjety = w.zdjetaInstancjaId; assert.equal(s.instancje[zdjety].typId, 'fabryczna:samurai:lift');
    const bez = zam(s, 'samurai', zdjety); assert.equal(bez.ok, false); assert.match(bez.blad, /zestawu podnoszącego/);
    const l8 = kupId(s, 'lift_8cm'); assert.ok(zam(s, 'samurai', l8).ok); assert.equal(SG.efekty(s, katalog, 'samurai').lift.liftCm, 8);
});
test('lift: wybierany jest dokładny stopień z tablicy nadkoleZLiftem (nie pierwszy pasujący)', () => {
    const z = zab.samurai; const R = geometria({ szerokoscMm: 235, profilProc: 75, felgaCale: 15 });
    assert.ok(R.srednicaMm > 720 && R.srednicaMm < 820);
    for (const [cm, spodziewane] of [[0, false], [5, true], [8, true], [10, true]]) assert.equal(czyPasuje({ szerokoscMm: 235, profilProc: 75, felgaCale: 15 }, z, 'przod', { liftCm: cm }).ok, spodziewane, `lift ${cm}`);
    // opona 255 mm szeroka mieści się dopiero na stopniu 10 cm (maxSzerokoscMm rośnie 235/245/255)
    const szeroka = { szerokoscMm: 255, profilProc: 65, felgaCale: 15 };
    assert.deepEqual([0, 5, 8, 10].map((cm) => czyPasuje(szeroka, z, 'przod', { liftCm: cm }).ok), [false, false, false, true]);
    assert.equal(z.nadkoleZLiftem.etapy.length, 3);
});
test('zabudowaKol: nadkoleZLiftem przyjmuje też pojedynczy obiekt (stary format) i odrzuca powtórzone liftCm', () => {
    const baza = { seryjne: zab.samurai.seryjne, felgaMinCale: 15, nadkole: { maxSrednicaMm: 720, maxSzerokoscMm: 225 } };
    assert.ok(sprawdzZabudoweKol({ ...baza, nadkoleZLiftem: { liftCm: 5, maxSrednicaMm: 820, maxSzerokoscMm: 235 } }).nadkoleZLiftem.etapy.length === 1);
    assert.throws(() => sprawdzZabudoweKol({ ...baza, nadkoleZLiftem: [{ liftCm: 5, maxSrednicaMm: 820 }, { liftCm: 5, maxSrednicaMm: 900 }] }), /powtórzony/);
    assert.throws(() => sprawdzZabudoweKol({ ...baza, nadkoleZLiftem: [{ maxSrednicaMm: 820 }] }), /liftCm/);
});
test('walidacja: masa, fabrycznaDla i lift tylko tam, gdzie mają sens', () => {
    const w = (o) => SG.walidujTypCzesci({ id: 'x', nazwa: 'x', cena: 1, ...o });
    assert.ok(w({ slot: 'opona', rozmiar: { szerokoscMm: 195, profilProc: 65, felgaCale: 15 }, masa: 9 }).typ);
    assert.ok(w({ slot: 'silnik', masa: 9 }).bledy[0].includes('masa'));
    assert.ok(w({ slot: 'felga', rozmiar: { felgaCale: 15 }, masa: -1 }).bledy[0].includes('masa'));
    assert.ok(w({ slot: 'felga', rozmiar: { felgaCale: 15 }, fabrycznaDla: { pojazd: 'a', osie: ['bok'] } }).bledy[0].includes('fabrycznaDla'));
    assert.ok(w({ slot: 'lift' }).bledy[0].includes('liftCm')); assert.ok(w({ slot: 'lift', lift: { liftCm: 5 } }).typ);
    assert.ok(w({ slot: 'silnik', lift: { liftCm: 5 } }).bledy[0].includes('lift'));
});
test('migracja zapisu 2→3: każdy pojazd dostaje fabryczny slot lift, reszta bez zmian', () => {
    const s = nowy('Fiat126p'); const st = JSON.parse(JSON.stringify(s)); delete st.instancje[st.pojazdy.Fiat126p.zamontowane.lift]; delete st.pojazdy.Fiat126p.zamontowane.lift; st.wersja = 2;
    const m = SG.migruj(st); assert.ok(m.ok); assert.equal(m.stan.wersja, SG.WERSJA_ZAPISU);
    assert.equal(m.stan.instancje[m.stan.pojazdy.Fiat126p.zamontowane.lift].typId, 'fabryczna:Fiat126p:lift');
    assert.equal(Object.keys(m.stan.instancje).length, Object.keys(s.instancje).length);
});
console.log(`\nWynik: ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
