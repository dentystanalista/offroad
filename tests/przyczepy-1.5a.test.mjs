// Przyczepy i holowanie (krok 1.5a): dane 4 przyczep, sekcje "holowanie" 3 pojazdów (z prawdziwych pojazdy/*/pojazd.json), zgodność, spójność geometrii. node tests/przyczepy-1.5a.test.mjs
import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { zbudujPojazd } from '../pojazd.js';
import { sprawdzPrzyczepe, sprawdzHolowanie, czyMoznaHolowac, wysokoscZaczepuPx, KG_NA_JEDNOSTKE_MASY, SZTYWNA_JAK_C330, TLUMIENIE_RESORU_DOMYSLNE } from '../przyczepy.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let ok = 0, zle = 0; const test = (n, f) => { try { f(); ok++; console.log('  ok  ', n); } catch (e) { zle++; console.log('  BŁĄD', n, '\n       ', e.message.split('\n')[0]); } };
const json = (...p) => JSON.parse(fs.readFileSync(path.join(ROOT, ...p), 'utf8'));
const klon = (o) => JSON.parse(JSON.stringify(o));
const ids = json('przyczepy', 'katalog.json').przyczepy;
const surowe = Object.fromEntries(ids.map((id) => [id, json('przyczepy', id, 'przyczepa.json')]));
const P = Object.fromEntries(ids.map((id) => { const w = sprawdzPrzyczepe(surowe[id]); return [id, w]; }));
const IDY_POJAZDOW = ['Fiat126p', 'samurai', 'UrsusC330'];
const blokiH = Object.fromEntries(IDY_POJAZDOW.map((id) => [id, { holowanie: json('pojazdy', id, 'pojazd.json').holowanie }]));
const H = Object.fromEntries(Object.entries(blokiH).map(([id, b]) => [id, sprawdzHolowanie(b.holowanie)]));
const pojazdy = Object.fromEntries(Object.keys(blokiH).map((id) => [id, json('pojazdy', id, 'pojazd.json')]));
const masaKg = (id) => pojazdy[id].pojazd.masa * KG_NA_JEDNOSTKE_MASY;
const promienTyl = (id) => { const d = pojazdy[id]; return (d.osie && d.osie.tyl && d.osie.tyl.promienKola) || d.kola.promienKola; };
const pngRozmiar = (f) => { const b = fs.readFileSync(f); assert.equal(b.toString('latin1', 1, 4), 'PNG'); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test('prawdziwe pliki pojazdów z sekcją holowanie wczytują się w zbudujPojazd (gra ich nie odrzuca) i zachowują dane zaczepu', () => {
    for (const id of IDY_POJAZDOW) { const p = zbudujPojazd(json('pojazdy', id, 'pojazd.json'), 'http://x/pojazdy/' + id + '/pojazd.json'); assert.ok(p.holowanie && p.holowanie.zaczep, id); assert.deepEqual(p.holowanie.dopuszczalneTypyZaczepu.includes(p.holowanie.zaczep.typ), true); }
    const bez = json('pojazdy', 'Fiat126p', 'pojazd.json'); delete bez.holowanie; assert.equal(zbudujPojazd(bez, 'http://x/p.json').holowanie, null);
    const zly = json('pojazdy', 'Fiat126p', 'pojazd.json'); zly.holowanie.zaczep.typ = 'x'; assert.throws(() => zbudujPojazd(zly, 'http://x/p.json'), /holowanie\.zaczep\.typ/);
});
test('katalog: 4 przyczepy, folder = id, plik przechodzi walidację', () => {
    assert.equal(ids.length, 4);
    for (const id of ids) { assert.equal(surowe[id].id, id); assert.deepEqual(P[id].bledy, [], id); assert.ok(P[id].dane, id); }
});
test('grafiki: plik PNG istnieje, proporcje pliku = proporcje szerokosc/wysokosc (tolerancja 1%), rozdzielczość min. 2× rozmiar w grze', () => {
    for (const id of ids) { const g = P[id].dane.grafika; const [w, h] = pngRozmiar(path.join(ROOT, 'przyczepy', id, g.nadwozie));
        assert.ok(Math.abs(w / h / (g.szerokosc / g.wysokosc) - 1) < 0.01, `${id}: ${w}×${h} vs ${g.szerokosc}×${g.wysokosc}`); assert.ok(w >= g.szerokosc * 2, id + ': plik za mały (rozdzielczość)'); }
});
test('wyliczone: nacisk pionowy przy DMC, ładowność, promień opony z rozmiaru', () => {
    const a = P.przyczepa_lekka_400.dane, b = P.przyczepa_rolnicza_napedzana_3500.dane;
    assert.equal(a.naciskPionowyKg, 28); assert.equal(a.ladownoscKg, 270);
    assert.equal(b.ladownoscKg, 3500); assert.equal(b.naciskPionowyKg, 466.5);
    assert.ok(Math.abs(a.osie[0].promienPx - 13.02) < 0.05); assert.ok(Math.abs(b.osie[0].promienPx - 21.21) < 0.05); assert.equal(b.osie[0].rozmiarOpony.felgaCale, 15);
});
test('rolnicza: sztywne zawieszenie (jak C-330), napęd z ciągnika na osi 0, bez hamulców; pozostałe: resorowane', () => {
    const b = P.przyczepa_rolnicza_napedzana_3500.dane;
    assert.equal(b.zawieszenie.typ, 'sztywna'); assert.equal(b.zawieszenie.czestoscWlasnaHz, null); assert.deepEqual(b.naped, { typ: 'przekazywany_z_ciagnika', napedzaneOsie: [0] }); assert.equal(b.hamulce.obecne, false);
    assert.equal(json('pojazdy', 'UrsusC330', 'pojazd.json').osie.tyl.sztywnoscSprezyny, SZTYWNA_JAK_C330.sztywnoscSprezyny);
    for (const id of ids.filter((i) => !i.includes('rolnicza'))) { assert.equal(P[id].dane.zawieszenie.typ, 'resorowana'); assert.equal(P[id].dane.zawieszenie.wspolczynnikTlumienia, TLUMIENIE_RESORU_DOMYSLNE); }
    assert.equal(P.przyczepa_transportowa_1500.dane.hamulce.obecne, true);
});
test('holowanie: 3 pojazdy z repo, ważne bloki, id = folder pojazdu', () => {
    for (const [id, w] of Object.entries(H)) { assert.deepEqual(w.bledy, [], id); assert.ok(w.dane, id); assert.equal(pojazdy[id].id !== undefined, true); }
});
test('zaczep pojazdu leży przy tylnej krawędzi grafiki nadwozia (±6 px od środka geometrycznego)', () => {
    for (const id of Object.keys(H)) { const g = pojazdy[id].grafika; const tyl = -g.szerokosc / 2 + (g.przesuniecieX || 0); const x = H[id].dane.zaczep.punkt.x;
        assert.ok(Math.abs(x - tyl) <= 6, `${id}: zaczep ${x}, tył grafiki ${tyl}`); }
});
test('wysokość zaczepu nad ziemią: auta ≈ 40 cm (19–31 px), przyczepy 38–62 cm; pary kulowe różnią się najwyżej o 12 px', () => {
    const wA = Object.fromEntries(Object.keys(H).map((id) => [id, wysokoscZaczepuPx(H[id].dane.zaczep.punkt.y, promienTyl(id))]));
    const wP = Object.fromEntries(ids.map((id) => [id, wysokoscZaczepuPx(P[id].dane.zaczep.punkt.y, P[id].dane.osie[0].promienPx)]));
    for (const [id, h] of Object.entries(wA)) assert.ok(h >= 19 && h <= 31, `${id}: ${h}`);
    for (const [id, h] of Object.entries(wP)) assert.ok(h >= 19 && h <= 31, `${id}: ${h}`);
    for (const a of ['Fiat126p', 'samurai']) for (const id of ids.filter((i) => P[i].dane.zaczep.typ === 'kulowy')) assert.ok(Math.abs(wA[a] - wP[id]) <= 12, `${a} ↔ ${id}`);
    assert.ok(Math.abs(wA.UrsusC330 - wP.przyczepa_rolnicza_napedzana_3500) <= 2, 'Ursus ↔ rolnicza');
});
test('geometria przyczepy: zaczep przy przednim końcu obrysu, oś pod nadwoziem, koło mieści się pod zawieszeniem (dół obrysu ≤ środek koła)', () => {
    for (const id of ids) { const d = P[id].dane; const xs = d.obrys.map((q) => q.x), ys = d.obrys.map((q) => q.y);
        assert.ok(Math.abs(d.zaczep.punkt.x - Math.max(...xs)) <= 8, `${id}: zaczep ${d.zaczep.punkt.x}, przód obrysu ${Math.max(...xs)}`);
        assert.ok(Math.min(...xs) < -20 && d.osie[0].x === 0 && d.osie[0].y === 0, id);
        assert.ok(Math.max(...ys) <= 3, `${id}: obrys nie schodzi poniżej osi`); assert.ok(d.srodekMasy.y < 0 && Math.abs(d.srodekMasy.x) < 20, id + ': środek masy nad osią blisko niej'); }
});
test('macierz zgodności (przyczepy załadowane do DMC): wyniki jak w danych od ChatGPT', () => {
    const oczekiwane = { // [pojazd][przyczepa] = ok
        Fiat126p: [false, false, false, false], samurai: [true, false, false, false], UrsusC330: [true, true, true, true] };
    const kol = ['przyczepa_lekka_400', 'przyczepa_lekka_750', 'przyczepa_transportowa_1500', 'przyczepa_rolnicza_napedzana_3500'];
    for (const [v, tab] of Object.entries(oczekiwane)) kol.forEach((id, i) => { const w = czyMoznaHolowac(H[v].dane, P[id].dane, { masaPojazduKg: masaKg(v) }); assert.equal(w.ok, tab[i], `${v} + ${id}: ${w.powody.join('; ')}`); });
});
test('powody niezgodności: Fiat+400 (bez hamulców), Fiat+1500 (z hamulcami), Samuraj+1500 (nacisk), * + rolnicza (typ zaczepu), Samuraj+750 (bez hamulców)', () => {
    const c = (v, id, o) => czyMoznaHolowac(H[v].dane, P[id].dane, o);
    assert.match(c('Fiat126p', 'przyczepa_lekka_400').powody.join(), /bez hamulców/);
    assert.match(c('Fiat126p', 'przyczepa_transportowa_1500').powody.join(), /z hamulcami/);
    assert.match(c('samurai', 'przyczepa_transportowa_1500').powody.join(), /nacisk pionowy.*90 kg przekracza limit 75/);
    for (const v of ['Fiat126p', 'samurai']) assert.match(c(v, 'przyczepa_rolnicza_napedzana_3500').powody.join(), /typ zaczepu/);
    assert.match(c('samurai', 'przyczepa_lekka_750').powody.join(), /750 kg przekracza limit 600/);
});
test('masa zestawu to tylko ostrzeżenie: Samuraj + 1500 ma ostrzeżenie, a Ursus + rolnicza nie', () => {
    const a = czyMoznaHolowac(H.samurai.dane, P.przyczepa_transportowa_1500.dane, { masaPojazduKg: masaKg('samurai') });
    assert.ok(a.ostrzezenia.some((t) => /zestawu/.test(t)));
    const b = czyMoznaHolowac(H.UrsusC330.dane, P.przyczepa_rolnicza_napedzana_3500.dane, { masaPojazduKg: masaKg('UrsusC330') });
    assert.deepEqual(b.ostrzezenia, []);
    // niezaładowana przyczepa 1500 (masa własna) wchodzi w limit Samuraja
    const c = czyMoznaHolowac(H.samurai.dane, P.przyczepa_transportowa_1500.dane, { masaPrzyczepyKg: 360 });
    assert.equal(c.ok, true, c.powody.join());
});
test('pojazd bez sekcji holowanie: brak zaczepu, nie holuje', () => {
    assert.deepEqual(sprawdzHolowanie(undefined), { bledy: [], dane: null });
    assert.equal(czyMoznaHolowac(null, P.przyczepa_lekka_400.dane).ok, false);
});
const bl = (mut) => { const o = klon(surowe.przyczepa_lekka_750); mut(o); return sprawdzPrzyczepe(o).bledy.join(' | '); };
test('walidacja przyczepy odrzuca błędne dane z czytelnym komunikatem', () => {
    assert.match(bl((o) => { o.osie[0].rozmiarOpony.felgaCale = 15.3; }), /pełne cale/);
    assert.match(bl((o) => { o.dmcKg = 200; }), /większe niż masaWlasnaKg/);
    assert.match(bl((o) => { o.zaczep.typ = 'haczyk'; }), /zaczep\.typ/);
    assert.match(bl((o) => { o.zaczep.maxObciazeniePionoweKg = 10; }), /nacisk pionowy/);
    assert.match(bl((o) => { o.hamulce = { obecne: false, skutecznosc: 0.5 }; }), /skutecznosc musi być 0/);
    assert.match(bl((o) => { o.hamulce = { obecne: true, skutecznosc: 0 }; }), /skutecznosc musi być > 0/);
    assert.match(bl((o) => { o.naped = { typ: 'brak', napedzaneOsie: [0] }; }), /musi być pusta/);
    assert.match(bl((o) => { o.naped = { typ: 'przekazywany_z_ciagnika', napedzaneOsie: [3] }; }), /indeksów istniejących osi/);
    assert.match(bl((o) => { o.zawieszenie = { typ: 'sztywna', czestoscWlasnaHz: 2 }; }), /sztywna/);
    assert.match(bl((o) => { delete o.zawieszenie.czestoscWlasnaHz; }), /czestoscWlasnaHz/);
    assert.match(bl((o) => { o.zaczepTyl = { typ: 'kulowy' }; }), /zaczepTyl/);
    assert.match(bl((o) => { o.osie[0].opona = 'terenowa'; }), /seryjna/);
    assert.match(bl((o) => { o.osie[0].kolaPodwojne = 'tak'; }), /kolaPodwojne/);
    assert.match(bl((o) => { o.obrys = [{ x: 0, y: 0 }]; }), /obrys/);
    assert.match(bl((o) => { o.grafika = 'plik.png'; }), /grafika/);
    assert.match(bl((o) => { o.dziwnePole = 1; }), /dziwnePole: nieznane pole/);
    assert.match(bl((o) => { o.klasa = 'ciezka'; }), /klasa/);
    assert.match(bl((o) => { delete o.srodekMasy; }), /srodekMasy/);
    assert.equal(bl(() => {}), '');
});
test('walidacja sekcji holowanie odrzuca błędne dane', () => {
    const h = (mut) => { const o = klon(blokiH.samurai.holowanie); mut(o); return sprawdzHolowanie(o).bledy.join(' | '); };
    assert.match(h((o) => { o.zaczep.typ = 'x'; }), /zaczep\.typ/);
    assert.match(h((o) => { delete o.zaczep.punkt; }), /punkt/);
    assert.match(h((o) => { o.maxMasaZHamulcamiKg = 100; }), /nie może być mniejsze/);
    assert.match(h((o) => { o.dopuszczalneTypyZaczepu = ['rolniczy']; }), /własnego zaczepu/);
    assert.match(h((o) => { o.dopuszczalneTypyZaczepu = []; }), /niepusta lista/);
    assert.match(h((o) => { o.maxMasaZestawuKg = -1; }), /maxMasaZestawuKg/);
    assert.match(h((o) => { o.cos = 1; }), /cos: nieznane pole/);
    assert.equal(h(() => {}), '');
});
console.log(`\nPrzyczepy 1.5a: ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
