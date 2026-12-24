// Silnik jako część w prawdziwej grze (krok 1.3a): node tests/fizyka/silnik-czesci.test.mjs
// (1) silnik fabryczny z katalogu daje dokładnie te same parametry co silnik z pliku pojazdu, (2) mocniejszy silnik zmienia moc, krzywą, limit obwodu, jałowe spalanie,
// (3) za duży silnik nie wchodzi, (4) powrót do silnika fabrycznego przywraca wartości z pliku pojazdu, (5) zmiana pojazdu zeruje podmianę.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { uruchom } from './harness.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let ok = 0, zle = 0; const wy = (s) => process.stdout.write(s + '\n');
const test = async (n, f) => { try { await f(); ok++; wy('  ok   ' + n); } catch (e) { zle++; wy('  BŁĄD ' + n + '\n        ' + e.message.split('\n')[0]); } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'autko-silnik-'));
for (const f of fs.readdirSync(ROOT)) if (!['tests', 'tereny', '.git', 'docs'].includes(f)) fs.cpSync(path.join(ROOT, f), path.join(tmp, f), { recursive: true });
fs.copyFileSync(path.join(ROOT, 'tests', 'fizyka', 'plaski.mjs'), path.join(tmp, 'plaski.mjs'));
const pjSam = path.join(tmp, 'pojazdy', 'samurai', 'pojazd.json'); const sam = JSON.parse(fs.readFileSync(pjSam, 'utf8'));
sam.komoraSilnika = { maxDlugoscMm: 650, maxSzerokoscMm: 700, maxWysokoscMm: 750, mocowanie: ['samochodowe'], polozenieXMm: 100 }; sam.rozkladMasy = { tylProc: 45 };
fs.writeFileSync(pjSam, JSON.stringify(sam));
const mf = sam.momentSilnika, sf = sam.silnik;
const czesc = (o) => ({ kod: 'T', slot: 'silnik', klasa: 'seria', cena: 100, zlom: 10, pasuje: ['*'], masa: 90, wymiary: { dlugoscMm: 560, szerokoscMm: 600, wysokoscMm: 640 }, srodekMasy: { xMm: 0 },
    mocowanie: 'samochodowe', rodzajPaliwa: 'benzyna', ...o });
const wlasny = { hamowanieSilnikiem: sf.hamowanieSilnikiem, czasNarastaniaGazu: sf.czasNarastaniaGazu, czasOpadaniaGazu: sf.czasOpadaniaGazu, jalowyLNaH: sam.paliwo.jalowyLNaH };
const silniki = [
    czesc({ id: 'test_fab', nazwa: 'Fabryczny', fabrycznaDla: { pojazd: 'samurai', osie: [] }, silnik: { obrotyMaxRpm: mf.obrotyMaxRpm, obrotyJaloweRpm: mf.obrotyJaloweRpm, momentSilnika: mf.punkty, ...wlasny } }),
    czesc({ id: 'test_mocny', nazwa: 'Mocny', masa: 150, silnik: { obrotyMaxRpm: mf.obrotyMaxRpm * 1.2, obrotyJaloweRpm: 900, momentSilnika: mf.punkty.map(([r, n]) => [r * 1.2, n * 1.5]), hamowanieSilnikiem: 0.8, czasNarastaniaGazu: 0.5, czasOpadaniaGazu: 0.25, jalowyLNaH: 1.4 } }),
    czesc({ id: 'test_duzy', nazwa: 'Za duży', wymiary: { dlugoscMm: 900, szerokoscMm: 600, wysokoscMm: 640 }, silnik: { obrotyMaxRpm: mf.obrotyMaxRpm, obrotyJaloweRpm: mf.obrotyJaloweRpm, momentSilnika: mf.punkty, ...wlasny } }),
    czesc({ id: 'test_diesel', nazwa: 'Diesel', rodzajPaliwa: 'diesel', silnik: { obrotyMaxRpm: 4200, obrotyJaloweRpm: 800, momentSilnika: [[800, 100], [1800, 190], [3000, 170], [4200, 0]], ...wlasny } })
];
for (const s of silniki) fs.writeFileSync(path.join(tmp, 'czesci', s.id + '.json'), JSON.stringify(s));
const kat = path.join(tmp, 'czesci', 'katalog.json'); const kj = JSON.parse(fs.readFileSync(kat, 'utf8'));
// test ma własne silniki (w tym fabryczny Samuraja): prawdziwe silniki Samuraja z repo wyrzucamy z katalogu kopii, żeby nie mieszały się z testowymi
kj.czesci = kj.czesci.filter((id) => { try { const c = JSON.parse(fs.readFileSync(path.join(tmp, 'czesci', id + '.json'), 'utf8')); return !(c.slot === 'silnik' && c.fabrycznaDla && c.fabrycznaDla.pojazd === 'samurai'); } catch { return true; } });
kj.czesci.push(...silniki.map((s) => s.id)); fs.writeFileSync(kat, JSON.stringify(kj));
const start = () => uruchom({ root: tmp, pojazd: 'samurai', teren: path.join(tmp, 'plaski.mjs'), adres: '?nowyzapis&odblokuj&monety=100000' });
async function wMenu(h) { h.klawisz('Escape', true); h.klawisz('Escape', false); h.klatka(); await h.czekaj(); }
async function kup(h, id) { h.zdarzenie('gra:zadanie', { typ: 'kup', czescId: id }); await h.czekaj(); return Object.values(h.api.gracz.instancje).filter((i) => i.typId === id && !i.zamontowanaW).pop().id; }
async function zad(h, z) { let w = null; const n = (e) => { w = e.detail; }; h.okno.addEventListener('gra:zadanie-wynik', n); h.zdarzenie('gra:zadanie', z); await h.czekaj(); h.okno.removeEventListener('gra:zadanie-wynik', n); return w; }
const odczyt = (h) => { const a = h.api, d = a.silnik(); return { masa: a.s.masa, I: a.s.momentBezwladnosci, fstat: a.obc.Fstat[0] + a.obc.Fstat[1], moc: a.s.mocSilnika, ham: a.s.hamowanieSilnikiem, narast: a.s.czasNarastaniaGazu, opad: a.s.czasOpadaniaGazu, obw: a.s.maxPredkoscObwoduKola,
    szczyt: d.moment && d.moment.szczytNm, maxRpm: d.moment && d.moment.obrotyMaxRpm, jalowe: d.skrzynia.obrotyJalowe, jalowyL: d.konfPaliwa && d.konfPaliwa.jalowyLNaH, paliwo: a.paliwo().rodzaj }; };
const montuj = async (h, id) => { await wMenu(h); const iid = await kup(h, id); return zad(h, { typ: 'zamontuj', instancjaId: iid }); };

let baza;
await test('pojazd z komoraSilnika i rozkladMasy wczytuje się; stan odniesienia (silnik z pliku pojazdu)', async () => { const h = await start(); baza = odczyt(h); h.koniec(); assert.equal(baza.moc, sf.mocSilnika); assert.equal(baza.szczyt, 100); });
await test('silnik fabryczny z katalogu (fabrycznaDla) = dokładnie te same parametry co z pliku pojazdu', async () => {
    const h = await start(); const w = await montuj(h, 'test_fab'); assert.ok(w.ok, JSON.stringify(w)); const o = odczyt(h); h.koniec(); assert.deepEqual(o, baza);
});
await test('mocniejszy silnik: moc ×1,5 (stosunek szczytów momentu), krzywa i obroty z części, limit obwodu ×1,2, gaz i hamowanie silnikiem z części, jałowe spalanie', async () => {
    const h = await start(); const w = await montuj(h, 'test_mocny'); assert.ok(w.ok, JSON.stringify(w)); const o = odczyt(h); h.koniec();
    assert.ok(Math.abs(o.moc / baza.moc - 1.5) < 1e-12, `moc ${o.moc / baza.moc}`); assert.equal(o.szczyt, 150); assert.ok(Math.abs(o.maxRpm - 7800) < 1e-9);
    assert.ok(Math.abs(o.obw / baza.obw - 1.2) < 1e-12); assert.equal(o.ham, 0.8); assert.equal(o.narast, 0.5); assert.equal(o.opad, 0.25); assert.equal(o.jalowyL, 1.4);
    assert.ok(Math.abs(o.jalowe - 900 / 7800) < 1e-12);
});
await test('masa silnika (1.3b): silnik cięższy o 60 kg zwiększa masę o 60/(650/3,8) i moment bezwładności nadwozia proporcjonalnie, obciążenie statyczne = masa·g; fabryczny i powrót bez zmian', async () => {
    const h = await start(); const w = await montuj(h, 'test_mocny'); assert.ok(w.ok); const o = odczyt(h);
    const dm = 60 / (650 / 3.8); assert.ok(Math.abs(o.masa - (baza.masa + dm)) < 1e-12, `masa ${o.masa} vs ${baza.masa + dm}`);
    assert.ok(Math.abs(o.I / baza.I - o.masa / baza.masa) < 1e-12);
    assert.ok(Math.abs(o.fstat - o.masa * h.api.s.grawitacja) < 1e-9, `Fstat ${o.fstat}`);
    const fab = Object.values(h.api.gracz.instancje).find((i) => i.typId === 'fabryczna:samurai:silnik' && !i.zamontowanaW);
    assert.ok((await zad(h, { typ: 'zamontuj', instancjaId: fab.id })).ok); const p = odczyt(h); h.koniec();
    assert.equal(p.masa, baza.masa); assert.equal(p.I, baza.I); assert.equal(p.fstat, baza.fstat);
});
await test('mocniejszy silnik realnie przyspiesza auto szybciej (ta sama trasa, 5 s od startu)', async () => {
    const jedz = async (id) => { const h = await start(); if (id) { const w = await montuj(h, id); assert.ok(w.ok); h.zdarzenie('gra:nowa'); await h.czekaj(); } h.klawisz('ArrowRight', true); for (let i = 0; i < 300; i++) h.klatka(); const x = h.api.auto.x; h.koniec(); return x; };
    const x0 = await jedz(null), x1 = await jedz('test_mocny'); assert.ok(x1 > x0 * 1.02, `droga ${x1} vs ${x0}`);
});
await test('za duży silnik nie wchodzi (komunikat po polsku), silnik fabryczny zostaje', async () => {
    const h = await start(); const w = await montuj(h, 'test_duzy'); const o = odczyt(h); h.koniec();
    assert.equal(w.ok, false); assert.match(w.blad, /Ten silnik nie pasuje: długość 900 mm > 650 mm/); assert.deepEqual(o, baza);
});
await test('powrót do silnika fabrycznego przywraca wartości z pliku pojazdu', async () => {
    const h = await start(); assert.ok((await montuj(h, 'test_mocny')).ok);
    const fab = Object.values(h.api.gracz.instancje).find((i) => i.typId === 'fabryczna:samurai:silnik' && !i.zamontowanaW);
    const w = await zad(h, { typ: 'zamontuj', instancjaId: fab.id }); assert.ok(w.ok); const o = odczyt(h); h.koniec(); assert.deepEqual(o, baza);
});
await test('diesel: zmiana paliwa opróżnia bak (spuszczonoL w wyniku), rodzaj paliwa w modelu = diesel', async () => {
    const h = await start(); const w = await montuj(h, 'test_diesel'); assert.ok(w.ok, JSON.stringify(w)); const o = odczyt(h);
    assert.equal(w.nowyRodzajPaliwa, 'diesel'); assert.ok(w.spuszczonoL > 0); assert.equal(o.paliwo, 'diesel'); assert.equal(h.api.paliwo().litry, 0); assert.equal(o.szczyt, 190); h.koniec();
});
await test('silnik z części zostaje po starcie nowej jazdy (menu → jazda)', async () => {
    const h = await start(); assert.ok((await montuj(h, 'test_mocny')).ok); h.zdarzenie('gra:nowa'); await h.czekaj(); for (let i = 0; i < 60; i++) h.klatka();
    const o = odczyt(h); h.koniec(); assert.ok(Math.abs(o.moc / baza.moc - 1.5) < 1e-12);
});
wy(`\nWynik: ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
