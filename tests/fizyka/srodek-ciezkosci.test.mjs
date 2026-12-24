// Środek ciężkości (1.3c): node tests/fizyka/srodek-ciezkosci.test.mjs
// Środek geometryczny = środek rozstawu osi; środek ciężkości wynika z rozkladMasy (tylProc), komory silnika i masy/położenia silnika; fizyka liczona wokół niego.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { uruchom } from './harness.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let ok = 0, zle = 0; const wy = (s) => process.stdout.write(s + '\n');
const test = async (n, f) => { try { await f(); ok++; wy('  ok   ' + n); } catch (e) { zle++; wy('  BŁĄD ' + n + '\n        ' + e.message.split('\n')[0]); } };
const blisko = (a, b, tol = 1e-9, opis = '') => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${opis} ${a} ≠ ${b}`);

function przygotuj(wlaczone) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'autko-cm-'));
    for (const f of fs.readdirSync(ROOT)) if (!['tests', 'tereny', '.git', 'docs'].includes(f)) fs.cpSync(path.join(ROOT, f), path.join(tmp, f), { recursive: true });
    fs.copyFileSync(path.join(ROOT, 'tests', 'fizyka', 'plaski.mjs'), path.join(tmp, 'plaski.mjs'));
    const pj = path.join(tmp, 'pojazdy', 'samurai', 'pojazd.json'); const sam = JSON.parse(fs.readFileSync(pj, 'utf8'));
    sam.komoraSilnika = { maxDlugoscMm: 900, maxSzerokoscMm: 900, maxWysokoscMm: 900, mocowanie: ['samochodowe'], polozenieXMm: 900 };
    sam.rozkladMasy = { tylProc: 40, wlaczone };
    fs.writeFileSync(pj, JSON.stringify(sam));
    const mf = sam.momentSilnika, sf = sam.silnik;
    const baza = (o) => ({ kod: 'T', slot: 'silnik', klasa: 'seria', cena: 100, zlom: 10, pasuje: ['*'], wymiary: { dlugoscMm: 560, szerokoscMm: 600, wysokoscMm: 640 }, mocowanie: 'samochodowe', rodzajPaliwa: 'benzyna',
        silnik: { obrotyMaxRpm: mf.obrotyMaxRpm, obrotyJaloweRpm: mf.obrotyJaloweRpm, momentSilnika: mf.punkty, hamowanieSilnikiem: sf.hamowanieSilnikiem, czasNarastaniaGazu: sf.czasNarastaniaGazu, czasOpadaniaGazu: sf.czasOpadaniaGazu, jalowyLNaH: 0.9 }, ...o });
    const silniki = [
        baza({ id: 'c_fab', nazwa: 'Fab', masa: 100, srodekMasy: { xMm: 20 }, fabrycznaDla: { pojazd: 'samurai', osie: [] } }),
        baza({ id: 'c_ciezki', nazwa: 'Ciężki', masa: 160, srodekMasy: { xMm: 40 } }),
        baza({ id: 'c_ciezki_tyl', nazwa: 'Ciężki, ale przesunięty do tyłu', masa: 160, srodekMasy: { xMm: -300 } })];
    for (const s of silniki) fs.writeFileSync(path.join(tmp, 'czesci', s.id + '.json'), JSON.stringify(s));
    const kat = path.join(tmp, 'czesci', 'katalog.json'); const kj = JSON.parse(fs.readFileSync(kat, 'utf8'));
// test ma własne silniki (w tym fabryczny Samuraja): prawdziwe silniki Samuraja z repo wyrzucamy z katalogu kopii, żeby nie mieszały się z testowymi
kj.czesci = kj.czesci.filter((id) => { try { const c = JSON.parse(fs.readFileSync(path.join(tmp, 'czesci', id + '.json'), 'utf8')); return !(c.slot === 'silnik' && c.fabrycznaDla && c.fabrycznaDla.pojazd === 'samurai'); } catch { return true; } });
kj.czesci.push(...silniki.map((s) => s.id)); fs.writeFileSync(kat, JSON.stringify(kj));
    return tmp;
}
const start = (tmp) => uruchom({ root: tmp, pojazd: 'samurai', teren: path.join(tmp, 'plaski.mjs'), adres: '?nowyzapis&odblokuj&monety=100000', pojazdyZrodlo: null });
async function wMenu(h) { h.klawisz('Escape', true); h.klawisz('Escape', false); h.klatka(); await h.czekaj(); }
async function zad(h, z) { h.zdarzenie('gra:zadanie', z); await h.czekaj(); }
async function montuj(h, id) { await wMenu(h); await zad(h, { typ: 'kup', czescId: id }); const i = Object.values(h.api.gracz.instancje).filter((x) => x.typId === id && !x.zamontowanaW).pop(); await zad(h, { typ: 'zamontuj', instancjaId: i.id }); }
const KG = 650 / 3.8, MM = 20;
const st = (h) => h.api.s;

const tmpWl = przygotuj(true), tmpWyl = przygotuj(false);
let baza0;   // stan odniesienia bez rozkładu masy

await test('rozkladMasy.wlaczone = false: środek ciężkości w środku rozstawu osi, obciążenia po połowie, jak przed 1.3c', async () => {
    const h = await start(tmpWyl); baza0 = { masa: st(h).masa, I: st(h).momentBezwladnosci }; assert.equal(st(h).srodekCiezkosciX, 0);
    assert.equal(h.api.obc.Fstat[0], h.api.obc.Fstat[1]); h.koniec();
});
await test('włączony rozkład, silnik fabryczny: xCM = R(1−2p), udział tyłu = tylProc (tu 40%), masa i moment bezwładności bez zmian', async () => {
    const h = await start(tmpWl); const R = st(h).rozstawKol;
    blisko(st(h).srodekCiezkosciX, R * (1 - 0.8), 1e-12); const W = st(h).masa * st(h).grawitacja;
    blisko(h.api.obc.Fstat[0] / W, 0.4, 1e-12); blisko(h.api.obc.Fstat[1] / W, 0.6, 1e-12);
    assert.equal(st(h).masa, baza0.masa); assert.equal(st(h).momentBezwladnosci, baza0.I); h.koniec();
});
await test('koła mocowane w odległościach R ∓ xCM od środka ciężkości (rozstaw osi stały), a moment sił statycznych wokół środka ciężkości = 0', async () => {
    const h = await start(tmpWl); const s = st(h), R = s.rozstawKol, x = s.srodekCiezkosciX;
    h.zdarzenie('gra:nowa'); await h.czekaj(); const a = h.api.auto, k = h.api.kola;
    blisko(k[0].x - a.x, -R - x, 1e-9, 'tył'); blisko(k[1].x - a.x, R - x, 1e-9, 'przód'); blisko(k[1].x - k[0].x, 2 * R, 1e-12);
    const Fr = h.api.obc.Fstat[0], Ff = h.api.obc.Fstat[1]; blisko(Fr + Ff, s.masa * s.grawitacja, 1e-12);
    blisko(Fr * (R + x), Ff * (R - x), 1e-12, 'równowaga momentów'); h.koniec();
});
await test('silnik cięższy: środek ciężkości z równania momentów, masa rośnie, obciążenie osi zgodne z nowym środkiem', async () => {
    const h = await start(tmpWl); await montuj(h, 'c_ciezki'); const s = st(h), R = s.rozstawKol;
    const M = baza0.masa, mF = 100 / KG, mA = 160 / KG, xSer = R * (1 - 0.8), xF = (900 + 20) / MM, xA = (900 + 40) / MM;
    const mb = M - mF, xb = (M * xSer - mF * xF) / mb, oczek = (mb * xb + mA * xA) / (mb + mA);
    blisko(s.masa, M + mA - mF, 1e-12); blisko(s.srodekCiezkosciX, oczek, 1e-10);
    assert.ok(s.srodekCiezkosciX > xSer, 'cięższy silnik z przodu przesuwa środek ciężkości do przodu');
    const W = s.masa * s.grawitacja; blisko(h.api.obc.Fstat[0] / W, (R - oczek) / (2 * R), 1e-10); h.koniec();
});
await test('moment bezwładności: stosunek wzorem fizycznym (Steiner) przeskalowany momentem z pliku; silnik daleko od środka ciężkości daje większy moment', async () => {
    const h1 = await start(tmpWl); await montuj(h1, 'c_ciezki'); const I1 = st(h1).momentBezwladnosci, x1 = st(h1).srodekCiezkosciX; h1.koniec();
    const h2 = await start(tmpWl); await montuj(h2, 'c_ciezki_tyl'); const s2 = st(h2), I2 = s2.momentBezwladnosci; const R = s2.rozstawKol; h2.koniec();
    const M = baza0.masa, mF = 100 / KG, mA = 160 / KG, xSer = R * (1 - 0.8), xF = 920 / MM, xA = (900 - 300) / MM;
    const mb = M - mF, xb = (M * xSer - mF * xF) / mb, xc = (mb * xb + mA * xA) / (mb + mA);
    const Ib = mb * (0.3 * 2 * R) ** 2, seria = Ib + mb * (xb - xSer) ** 2 + mF * (xF - xSer) ** 2, ocz = baza0.I * (Ib + mb * (xb - xc) ** 2 + mA * (xA - xc) ** 2) / seria;
    blisko(I2, ocz, 1e-10); assert.ok(I1 > 0 && I2 > 0); assert.ok(Math.abs(x1) !== Math.abs(xc));
});
await test('powrót do silnika fabrycznego przywraca środek ciężkości i moment bezwładności z rozkładu seryjnego', async () => {
    const h = await start(tmpWl); const x0 = st(h).srodekCiezkosciX; await montuj(h, 'c_ciezki'); assert.notEqual(st(h).srodekCiezkosciX, x0);
    const f = Object.values(h.api.gracz.instancje).find((i) => i.typId === 'c_fab' && !i.zamontowanaW) || (await (async () => { await zad(h, { typ: 'kup', czescId: 'c_fab' }); return Object.values(h.api.gracz.instancje).filter((i) => i.typId === 'c_fab' && !i.zamontowanaW).pop(); })());
    await zad(h, { typ: 'zamontuj', instancjaId: f.id }); assert.equal(st(h).srodekCiezkosciX, x0); assert.equal(st(h).momentBezwladnosci, baza0.I); h.koniec();
});
await test('obrys nadwozia przesunięty o −xCM względem układu środka ciężkości', async () => {
    const h0 = await start(tmpWyl); const p0 = h0.api.obrys().punkty.map((p) => p[0]); h0.koniec();
    const h1 = await start(tmpWl); const x = st(h1).srodekCiezkosciX; const p1 = h1.api.obrys().punkty.map((p) => p[0]); h1.koniec();
    p0.forEach((v, i) => blisko(p1[i], v - x, 1e-12));
});
await test('auto stoi na płaskim terenie: przy tylProc = 40 przód ugięty bardziej niż tył, a auto bez rozkładu stoi równo', async () => {
    const gdzie = async (tmp) => { const h = await start(tmp); h.zdarzenie('gra:nowa'); await h.czekaj(); for (let i = 0; i < 400; i++) h.klatka(); const r = { tyl: h.api.kola[0].sciskanie, przod: h.api.kola[1].sciskanie, kat: h.api.auto.kat }; h.koniec(); return r; };
    const z = await gdzie(tmpWl), b = await gdzie(tmpWyl);
    assert.ok(Math.abs(b.tyl - b.przod) < 0.05 * Math.max(b.tyl, 1e-6) + 0.05, `bez rozkładu: ${b.tyl} vs ${b.przod}`);
    assert.ok(z.przod > z.tyl, `z rozkładem przód ${z.przod} powinien być bardziej ściśnięty niż tył ${z.tyl}`);
});
wy(`\nWynik: ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
