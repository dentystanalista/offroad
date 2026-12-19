// Testy modułu kola.js (krok 1.2a): node tests/kola.test.mjs
import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { geometria, parametryOpony, sprawdzRozmiar, sprawdzZabudoweKol, czyPasuje, rozwinSerie, etykietaRozmiaru } from '../kola.js';
import { zbudujPojazd } from '../pojazd.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dane = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'dane', 'kola-dane-pojazdow.json'), 'utf8'));
const pojazdZamrozony = (id) => JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'dane', 'pojazdy-1.0', id, 'pojazd.json'), 'utf8'));
let ok = 0, zle = 0; const test = (n, f) => { try { f(); ok++; console.log('  ok  ', n); } catch (e) { zle++; console.log('  BŁĄD', n, '\n       ', e.message.split('\n')[0]); } };
const blisko = (a, b, tol, opis) => assert.ok(Math.abs(a - b) <= tol, `${opis || ''} ${a} ≠ ${b} (±${tol})`);
const R = (szerokoscMm, profilProc, felgaCale) => ({ szerokoscMm, profilProc, felgaCale });

test('geometria: wzór odtwarza dzisiejsze koła (Fiat 135/80 R12, Samuraj 205/70 R15, Ursus)', () => {
    const f = geometria(R(135, 80, 12)); blisko(f.promienKola, 13.05, 0.1, 'Fiat promień'); blisko(f.grubloscOpony, 5.43, 0.1, 'Fiat bok'); blisko(f.szerokoscOpony, 6.85, 0.2, 'Fiat szerokość');
    const s = geometria(R(205, 70, 15)); blisko(s.grubloscOpony, 7.175, 1e-9, 'Samuraj bok'); blisko(s.szerokoscOpony, 10.25, 1e-9, 'Samuraj szerokość'); blisko(s.promienKola, 16.7, 0.01);
    blisko(geometria(R(152, 100, 16)).promienKola, 18, 0.3, 'Ursus przód'); blisko(geometria(R(315, 87, 28)).promienKola, 31, 0.6, 'Ursus tył');
});
test('rozmiar: walidacja odrzuca śmieci', () => {
    for (const r of [null, [], {}, R(0, 70, 15), R(205, 70, 'x'), R(205, 5, 15), R(205, 70, 99), { ...R(205, 70, 15), x: 1 }]) assert.throws(() => sprawdzRozmiar(r), /rozmiar/);
});
const rodzina = { rozmiarRef: R(205, 70, 15), przyczepnosc: 3, przyczepnoscSlizgowa: 2.4, oporToczeniaOpony: 0.005, cisnienieOpony: 2, wspSztywnosciOpony: 0.0056, wplywStykuNaPrzyczepnosc: 0.3, momentBezwladnosciKola: 26, dlugoscStykuOdniesienia: 16, sztywnoscFelgi: 1.8 };
test('parametry: w rozmiarze odniesienia równe parametrom rodziny (bez skalowania)', () => {
    const p = parametryOpony(rodzina, rodzina.rozmiarRef);
    for (const k of ['przyczepnosc', 'przyczepnoscSlizgowa', 'oporToczeniaOpony', 'cisnienieOpony', 'wspSztywnosciOpony', 'wplywStykuNaPrzyczepnosc', 'momentBezwladnosciKola', 'dlugoscStykuOdniesienia', 'sztywnoscFelgi']) blisko(p[k], rodzina[k], 1e-12, k);
});
test('parametry: szersza = więcej przyczepności, większy opór toczenia i moment; większy promień = większy moment i dłuższy styk', () => {
    const a = parametryOpony(rodzina, R(205, 70, 15)), b = parametryOpony(rodzina, R(235, 70, 15)), c = parametryOpony(rodzina, R(205, 70, 16)), d = parametryOpony(rodzina, R(205, 75, 15));
    assert.ok(b.przyczepnosc > a.przyczepnosc && b.oporToczeniaOpony > a.oporToczeniaOpony && b.momentBezwladnosciKola > a.momentBezwladnosciKola);
    assert.ok(c.promienKola > a.promienKola && c.momentBezwladnosciKola > a.momentBezwladnosciKola && c.dlugoscStykuOdniesienia > a.dlugoscStykuOdniesienia);
    assert.ok(d.grubloscOpony > a.grubloscOpony && d.promienKola > a.promienKola, 'wyższy profil = wyższy bok i większy promień');
    assert.equal(b.cisnienieOpony, a.cisnienieOpony);
});
test('parametry: wykładniki rodziny (0 wyłącza wpływ szerokości)', () => {
    const p = parametryOpony({ ...rodzina, wykladniki: { przyczepnosc: 0, oporToczenia: 0 } }, R(265, 70, 15));
    blisko(p.przyczepnosc, rodzina.przyczepnosc, 1e-12); blisko(p.oporToczeniaOpony, rodzina.oporToczeniaOpony, 1e-12);
});
test('parametry: pola nieobecne w rodzinie nie pojawiają się w wyniku (zostają po stronie pojazdu)', () => {
    const p = parametryOpony({ rozmiarRef: R(205, 70, 15) }, R(205, 70, 15)); assert.deepEqual(Object.keys(p).sort(), ['grubloscOpony', 'promienKola', 'szerokoscOpony']);
});
test('sekcja kola: dane trzech pojazdów przechodzą, są znormalizowane do osi i spójne z seryjnymi oponami', () => {
    for (const [id, d] of Object.entries(dane)) { const k = sprawdzZabudoweKol(d); assert.ok(k.nadkole.przod && k.nadkole.tyl && k.felgaMinCale.przod >= 12, id); }
    assert.equal(sprawdzZabudoweKol(dane.UrsusC330).felgaMinCale.tyl, 28); assert.equal(sprawdzZabudoweKol(dane.samurai).nadkoleZLiftem.przod.maxSrednicaMm, 733);
});
test('sekcja kola: błędy odrzucane z opisem (zła felga, literówka, seryjna opona poza limitem)', () => {
    assert.throws(() => sprawdzZabudoweKol({ felgaMinCale: 5 }), /felgaMinCale/);
    assert.throws(() => sprawdzZabudoweKol({ nadkole: { maxSzerokoscMm: 200 } }), /maxSrednicaMm/);
    assert.throws(() => sprawdzZabudoweKol({ nadkole: { maxSrednicaMm: 500, maxSzerokoscMm: -1 } }), /maxSzerokoscMm/);
    assert.throws(() => sprawdzZabudoweKol({ literowka: 1 }), /nieznany/);
    assert.throws(() => sprawdzZabudoweKol({ felgaMinCale: { przod: 12 } }), /brak osi "tyl"/);
    assert.throws(() => sprawdzZabudoweKol({ seryjne: { przod: R(205, 70, 15), tyl: R(205, 70, 15) }, nadkole: { maxSrednicaMm: 600, maxSzerokoscMm: 215 } }), /nie pasuje do własnych limitów/);
    assert.equal(sprawdzZabudoweKol(undefined), null);
});
test('Samuraj: 215/75 R15 pasuje, 225/75 R15 nie (za duże), z liftem 5 cm pasuje; 235/75 R15 tylko z liftem', () => {
    const k = sprawdzZabudoweKol(dane.samurai);
    assert.ok(czyPasuje(R(215, 75, 15), k, 'tyl').ok);
    const p = czyPasuje(R(225, 75, 15), k, 'tyl'); assert.ok(!p.ok && /za duże/.test(p.powody[0]), p.powody.join());
    assert.ok(czyPasuje(R(225, 75, 15), k, 'tyl', { lift: true }).ok);
    assert.ok(!czyPasuje(R(235, 75, 15), k, 'przod').ok && czyPasuje(R(235, 75, 15), k, 'przod', { lift: true }).ok);
});
test('kompatybilność felgi: różna średnica odrzucona, felga mniejsza od minimalnej odrzucona', () => {
    const k = sprawdzZabudoweKol(dane.Fiat126p);
    const a = czyPasuje(R(145, 70, 13), k, 'tyl', { felgaCale: 12 }); assert.ok(!a.ok && /wymaga felgi 13/.test(a.powody[0]));
    assert.ok(czyPasuje(R(145, 70, 13), k, 'tyl', { felgaCale: 13 }).ok);
    const b = czyPasuje(R(135, 80, 10), k, 'tyl'); assert.ok(!b.ok && b.powody.some((x) => /najmniejsza/.test(x)));
    assert.ok(czyPasuje(R(145, 70, 12), k, 'przod').ok);
});
test('Ursus: limity średnicy osobno dla osi, szerokość bez limitu (odwrócona felga); 14.9-28 za duża na tył, 7.50-16 za duża na przód', () => {
    const k = sprawdzZabudoweKol(dane.UrsusC330);
    assert.ok(czyPasuje(R(315, 87, 28), k, 'tyl').ok && czyPasuje(R(152, 100, 16), k, 'przod').ok);
    assert.ok(!czyPasuje(R(378, 85, 28), k, 'tyl').ok);
    assert.ok(!czyPasuje(R(190, 100, 16), k, 'przod').ok);
    assert.ok(czyPasuje(R(500, 50, 28), k, 'tyl').ok, 'bardzo szeroka opona, ale średnica mieści się: brak limitu szerokości');
    assert.ok(!czyPasuje(R(152, 100, 16), k, 'tyl').ok, 'przednia opona nie pasuje na tylną felgę 28″');
});
test('seria: rozwija się do osobnych części, bez powtórzeń, z tymi samymi efektami i rozmiarem odniesienia = rodzina', () => {
    const seria = { seria: 'mt', kod: 'TIR-MT', nazwa: 'Opona terenowa M/T', klasa: 'hd', cenaRef: 200, pasuje: ['*'], efekty: { wytrzymalosc: 1.3 }, rodzina, rozmiary: [R(205, 70, 15), R(235, 75, 15), { ...R(255, 75, 16), cena: 420 }] };
    const c = rozwinSerie(seria);
    assert.equal(c.length, 3); assert.equal(new Set(c.map((x) => x.id)).size, 3);
    assert.equal(c[0].id, 'mt_205_70_r15'); assert.equal(c[0].cena, 200); assert.equal(c[2].cena, 420); assert.ok(c[1].cena > c[0].cena);
    assert.deepEqual(c[1].efekty, seria.efekty); assert.equal(c[1].parametry.przyczepnosc > c[0].parametry.przyczepnosc, true);
    blisko(c[0].parametry.przyczepnosc, rodzina.przyczepnosc, 1e-12);
    assert.match(c[1].nazwa, /235\/75 R15/);
    assert.throws(() => rozwinSerie({ ...seria, rozmiary: [R(205, 70, 15), R(205, 70, 15)] }), /powtórzony/);
    assert.throws(() => rozwinSerie({ ...seria, rozmiary: [] }), /niepustą/);
    assert.throws(() => rozwinSerie({ ...seria, rozmiary: [R(205, 70, 99)] }), /felgaCale/);
});
test('pojazd.js: sekcja "zabudowaKol" jest wczytywana i walidowana; brak sekcji = null (pojazdy z 1.0 działają)', () => {
    const d = pojazdZamrozony('samurai'); assert.equal(zbudujPojazd(d).zabudowaKol, null);
    d.zabudowaKol = dane.samurai; const p = zbudujPojazd(d); assert.equal(p.zabudowaKol.felgaMinCale.tyl, 15); assert.equal(p.zabudowaKol.seryjne.przod.szerokoscMm, 205);
    d.zabudowaKol = { felgaMinCale: 1 }; assert.throws(() => zbudujPojazd(d), /Pojazd .*zabudowaKol/);
});
console.log(`\nWynik: ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
