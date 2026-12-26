// Łańcuchy: drgania / bicie koła (krok 1.4d): node tests/fizyka/lancuchy-drgania.test.mjs
// Prawdziwa gra na płaskim asfalcie i lodzie. Sprawdza: łańcuch zużywa się szybciej na asfalcie niż na lodzie, zużyty traci wpływ na przyczepność, szybka jazda po asfalcie zrywa łańcuch
// (komunikat, utrata części bez zwrotu do magazynu), zużycie zostaje w zapisie, bez łańcucha model zużycia się nie zmienia.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { uruchom } from './harness.mjs';
import { drganiaLancucha, amplitudaDrgan, DRGANIA_LANCUCHA } from '../../lancuchy.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let ok = 0, zle = 0; const wy = (s) => process.stdout.write(s + '\n');
const test = async (n, f) => { try { await f(); ok++; wy('  ok   ' + n); } catch (e) { zle++; wy('  BŁĄD ' + n + '\n        ' + e.message.split('\n')[0]); } };
const zabudowa = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'dane', 'kola-dane-pojazdow.json'), 'utf8')).samurai;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'autko-lancuchy-'));
for (const f of fs.readdirSync(ROOT)) if (!['tests', 'tereny', '.git', 'docs'].includes(f)) fs.cpSync(path.join(ROOT, f), path.join(tmp, f), { recursive: true });
fs.cpSync(path.join(ROOT, 'tests', 'dane', 'pojazdy-1.0', 'samurai', 'pojazd.json'), path.join(tmp, 'pojazdy', 'samurai', 'pojazd.json'));
const pj = path.join(tmp, 'pojazdy', 'samurai', 'pojazd.json'); const jsonP = JSON.parse(fs.readFileSync(pj, 'utf8')); jsonP.zabudowaKol = zabudowa; fs.writeFileSync(pj, JSON.stringify(jsonP));
fs.writeFileSync(path.join(tmp, 'asfalt.mjs'), `export const opisTerenu = { nazwa: 'Asfalt testowy', opis: '', motyw: 'asfalt', dlugoscM: 100000 };\nexport function wysokoscTerenu() { return 600; }\nexport function rodzajPodloza() { return 'asfalt'; }\n`);
fs.writeFileSync(path.join(tmp, 'lod.mjs'), `export const opisTerenu = { nazwa: 'Lód testowy', opis: '', motyw: 'lod', dlugoscM: 100000 };\nexport function wysokoscTerenu() { return 600; }\nexport function rodzajPodloza() { return 'lod'; }\n`);
fs.copyFileSync(path.join(ROOT, 'tests', 'fizyka', 'plaski.mjs'), path.join(tmp, 'plaski.mjs'));
const katalogPlik = path.join(tmp, 'czesci', 'katalog.json'); const katalog = JSON.parse(fs.readFileSync(katalogPlik, 'utf8'));
const ROZ = { felgaCale: [13, 14, 15, 16, 17], szerokoscMm: { min: 100, max: 400 } };
function lancuch(id, przyczepnosc) { fs.writeFileSync(path.join(tmp, 'czesci', id + '.json'), JSON.stringify({ id, slot: 'lancuch', nazwa: id, klasa: 'seria', cena: 10, zlom: 1, pasuje: ['*'], lancuch: { rozmiar: ROZ, przyczepnosc } })); katalog.czesci.push(id); }
const TAB = { lod: 1.65, asfalt: 0.78 };
function lancuchZ(id, extra) { fs.writeFileSync(path.join(tmp, 'czesci', id + '.json'), JSON.stringify({ id, slot: 'lancuch', nazwa: id, klasa: 'seria', cena: 10, zlom: 1, pasuje: ['*'], lancuch: { rozmiar: ROZ, przyczepnosc: TAB, zuzycie: { asfalt: 2, lod: 0.5 }, obciazenie: { asfalt: 2, lod: 0.3 }, ...extra } })); katalog.czesci.push(id); }
lancuchZ('lan_std', { drgania: { asfalt: 2, lod: 0.3 } });
fs.writeFileSync(katalogPlik, JSON.stringify(katalog));
const LOD = path.join(tmp, 'lod.mjs'), ASF = path.join(tmp, 'asfalt.mjs');

const start = (teren) => uruchom({ root: tmp, pojazd: 'samurai', teren, adres: '?nowyzapis&odblokuj&monety=100000' });
const wMenu = async (h) => { h.klawisz('Escape', true); h.klawisz('Escape', false); h.klatka(); await h.czekaj(); };
const nowaJazda = async (h) => { h.zdarzenie('gra:nowa'); await h.czekaj(); };
async function zalozLancuch(h, id, osie) {
    for (const os of osie) {
        h.zdarzenie('gra:zadanie', { typ: 'kup', czescId: id }); await h.czekaj();
        const inst = Object.values(h.api.gracz.instancje).filter((i) => i.typId === id && !i.zamontowanaW).pop(); assert.ok(inst, 'kupiony łańcuch');
        h.zdarzenie('gra:zadanie', { typ: 'zamontuj', instancjaId: inst.id, os }); await h.czekaj();
        assert.equal(inst.zamontowanaW, 'samurai', `łańcuch ${id} zamontowany na osi ${os}`);
    }
}
async function jazda(h, klatek) { h.klawisz('ArrowRight', true); for (let i = 0; i < klatek; i++) h.klatka(); return { x: h.api.auto.x, vx: h.api.auto.vx, mig: h.migawka() }; }
async function przebieg(teren, id = null, osie = ['przod', 'tyl'], klatek = 400) {
    const h = await start(teren); await wMenu(h); if (id) await zalozLancuch(h, id, osie); await nowaJazda(h); const w = await jazda(h, klatek); h.koniec(); return w;
}


async function sesja(teren, id, klatek, { osie = ['przod', 'tyl'], gaz = true, limitKmh = 35 } = {}) {   // limitKmh: gaz jest puszczany powyżej tej prędkości (jazda spokojna, bez zrywania łańcucha)
    const h = await start(teren); await wMenu(h); if (id) await zalozLancuch(h, id, osie); await nowaJazda(h);
    let wcisniety = false, predkoscMax = 0;
    for (let i = 0; i < klatek; i++) {
        const chce = gaz && Math.abs(h.api.auto.vx) * 4.32 < limitKmh; if (chce !== wcisniety) { h.klawisz('ArrowRight', chce); wcisniety = chce; }
        h.klatka(); const v = Math.abs(h.api.auto.vx); if (v > predkoscMax) predkoscMax = v;
    }
    const l = h.api.uszk.lancuchy; return { h, l, predkoscMax, kmh: predkoscMax * 4.32 };
}

// szorstkość = suma |druga różnica| wysokości auta (ruch pionowy "z drgań", nie z toru jazdy); teren płaski, więc bez łańcucha ≈ 0
async function szorstkosc(teren, id, klatek = 900, limitKmh = 35) {
    const h = await start(teren); await wMenu(h); if (id) await zalozLancuch(h, id, ['przod', 'tyl']); await nowaJazda(h);
    let wcisniety = false, y1 = null, y2 = null, d1 = null, d2 = null, sumaD = 0, sumaO = 0, o1 = 0, suma = 0, maxDr = 0, maxY = -1e9, minY = 1e9, n = 0;
    for (let i = 0; i < klatek; i++) {
        const chce = Math.abs(h.api.auto.vx) * 4.32 < limitKmh; if (chce !== wcisniety) { h.klawisz('ArrowRight', chce); wcisniety = chce; }
        h.klatka(); const y = h.api.auto.y;
        if (i > 300) { const d = h.api.kola[0].d; if (y1 !== null && y2 !== null) { suma += Math.abs(y - 2 * y1 + y2); sumaD += Math.abs(d - 2 * d1 + d2); sumaO += Math.abs(h.api.auto.omega - o1); n++; } maxY = Math.max(maxY, y); minY = Math.min(minY, y); for (const k of h.api.kola) maxDr = Math.max(maxDr, Math.abs(k.drganiaPx || 0)); }
        y2 = y1; y1 = y; d2 = d1; d1 = h.api.kola[0].d; o1 = h.api.auto.omega;
    }
    const uw = h.api.uszk; const w = { osie: JSON.stringify(uw.osie), szorstkosc: suma / n, szorstkoscD: sumaD / n, szorstkoscO: sumaO / n, maxDr, rozrzutY: maxY - minY, kat: h.api.auto.kat, kmh: Math.abs(h.api.auto.vx) * 4.32 }; h.koniec(); return w;
}

await test('funkcja: zero poniżej ~10 km/h, brak wpisu = 0, limit amplitudy, mean zero', () => {
    const P = DRGANIA_LANCUCHA;
    assert.equal(amplitudaDrgan(0, 1), 0); assert.equal(amplitudaDrgan(P.predkoscMin, 1), 0);
    assert.ok(Math.abs(amplitudaDrgan(P.predkoscRef, 1) - P.amplitudaBazowa) < 1e-12, 'przy prędkości odniesienia i wpisie 1 = amplituda bazowa');
    assert.equal(amplitudaDrgan(P.predkoscRef, undefined), 0, 'brak wpisu w tabeli = brak drgań');
    assert.equal(amplitudaDrgan(P.predkoscRef, 0), 0);
    assert.equal(amplitudaDrgan(1000, 5), P.amplitudaMax, 'twardy limit');
    assert.ok(amplitudaDrgan(P.predkoscRef * 1.5, 1) > amplitudaDrgan(P.predkoscRef, 1), 'rośnie z prędkością');
    assert.equal(amplitudaDrgan(-P.predkoscRef, 1), amplitudaDrgan(P.predkoscRef, 1), 'kierunek jazdy bez znaczenia');
    let mn = 1e9, mx = -1e9; for (let i = 0; i < 3600; i++) { const d = drganiaLancucha(i * 0.01, 20, 3); mn = Math.min(mn, d); mx = Math.max(mx, d); }
    assert.ok(mx <= P.amplitudaMax + 1e-12 && mn >= -P.amplitudaMax - 1e-12 && mx > 0 && mn < 0);
    assert.equal(drganiaLancucha(0, 20, 3), 0, 'sin(0) = 0');
});
let bez, asf, lod;
await test('bez łańcucha: dokładnie zero drgań i gładki przejazd po płaskim terenie', async () => {
    bez = await szorstkosc(ASF, null); assert.equal(bez.maxDr, 0); assert.ok(bez.szorstkosc < 0.01, `szorstkość ${bez.szorstkosc}`);
});
await test('łańcuch na asfalcie trzęsie autem, na lodzie wyraźnie mniej', async () => {
    asf = await szorstkosc(ASF, 'lan_std'); lod = await szorstkosc(LOD, 'lan_std');
    assert.ok(asf.maxDr > 0.5 && asf.maxDr <= DRGANIA_LANCUCHA.amplitudaMax + 1e-9, `amplituda asfalt ${asf.maxDr}`);
    assert.ok(asf.szorstkosc > bez.szorstkosc * 5, `asfalt ${asf.szorstkosc} vs bez ${bez.szorstkosc}`);
    assert.ok(lod.maxDr < asf.maxDr * 0.5, `lód ${lod.maxDr} vs asfalt ${asf.maxDr}`);
    assert.ok(lod.szorstkosc < asf.szorstkosc, `lód ${lod.szorstkosc} < asfalt ${asf.szorstkosc}`);
    console.log(`        (zawieszenie tył: bez ${bez.szorstkoscD.toExponential(2)}, asfalt ${asf.szorstkoscD.toExponential(2)}, lód ${lod.szorstkoscD.toExponential(2)}; omega: ${bez.szorstkoscO.toExponential(2)} / ${asf.szorstkoscO.toExponential(2)} / ${lod.szorstkoscO.toExponential(2)})`);
        console.log(`        (szorstkość: bez ${bez.szorstkosc.toFixed(4)}, asfalt ${asf.szorstkosc.toFixed(4)}, lód ${lod.szorstkosc.toFixed(4)}; rozrzut y asfalt ${asf.rozrzutY.toFixed(2)} px)`);
});
await test('drgania przekładają się na zużycie tłumika (istniejący model, bez nowych wzorów)', () => {
    const dt = (w) => JSON.parse(w.osie).reduce((a, o) => a + o.Dt, 0);
    assert.ok(dt(asf) > dt(bez) * 10, `Dt asfalt ${dt(asf)} vs bez ${dt(bez)}`); assert.ok(dt(lod) < dt(asf), 'na lodzie mniej niż na asfalcie');
});
await test('drgania nie wyrzucają auta: rozrzut wysokości mały i auto stoi prosto', async () => {
    assert.ok(asf.rozrzutY < 6, `rozrzut ${asf.rozrzutY}`); assert.ok(Math.abs(asf.kat) < 0.1, `kąt ${asf.kat}`);
});
await test('pełny gaz po asfalcie (≈110 km/h): brak niestabilności, wartości skończone', async () => {
    const w = await szorstkosc(ASF, 'lan_std', 700, 400);
    assert.ok(Number.isFinite(w.szorstkosc) && w.kmh > 60, `prędkość ${w.kmh}`); assert.ok(w.maxDr <= DRGANIA_LANCUCHA.amplitudaMax + 1e-9);
    assert.ok(w.rozrzutY < 8, `rozrzut ${w.rozrzutY}`); assert.ok(Math.abs(w.kat) < 0.2, `kąt ${w.kat}`);
});
await test('wyłączone nawierzchnie (Shift+F9) wyłączają też drgania', async () => {
    const h = await start(ASF); await wMenu(h); await zalozLancuch(h, 'lan_std', ['przod', 'tyl']); await nowaJazda(h);
    h.klawisz('F9', true, { shiftKey: true }); h.klawisz('F9', false);
    h.klawisz('ArrowRight', true); let m = 0; for (let i = 0; i < 500; i++) { h.klatka(); for (const k of h.api.kola) m = Math.max(m, Math.abs(k.drganiaPx || 0)); }
    h.koniec(); assert.equal(m, 0);
});
wy(`\nWynik: ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
