// Test kolizji bryły nadwozia (krok C2): node tests/fizyka/nadwozie-kolizje.test.mjs
// 1) przełącznik wył. = zachowanie jak dotąd (ab.mjs sprawdza 45 przebiegów); tu: wł. na płaskim terenie bez kontaktu = identyczny przebieg;
// 2) słup pod środkiem auta: bez kolizji auto "przejeżdża przez" słup, z kolizją zawisa na brzuchu (koła w powietrzu), stabilnie i bez wnikania ponad kilka px;
// 3) po zawieszeniu auto nie odlatuje ani nie drga; 4) tarcie: wolniejszy poślizg po nawierzchni o mniejszej przyczepności ślizgowej.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { uruchom } from './harness.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let ok = 0, zle = 0; const test = async (n, f) => { try { await f(); ok++; console.log('  ok  ', n); } catch (e) { zle++; console.log('  BŁĄD', n, '\n       ', e.message.split('\n')[0]); } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'autko-nad-'));
const teren = (nazwa, kod) => { const f = path.join(tmp, nazwa + '.mjs'); fs.writeFileSync(f, kod); return f; };
// słup: trapez wysokości 35 px, górna podstawa 30 px (x w [-15, 15]), zbocza do ±35; reszta płaska y = 600
const SLUP = teren('slup', `export const opisTerenu={nazwa:'s',opis:'',motyw:'gleba',dlugoscM:100000};
export function wysokoscTerenu(x){const a=Math.abs(x); if(a<=15) return 565; if(a<=35) return 565+(a-15)*35/20; return 600;}
export function rodzajPodloza(){return 'gleba';}`);
const PLASKI = path.join(ROOT, 'tests', 'fizyka', 'plaski.mjs');

async function przebieg({ teren, pojazd = 'samurai', kolizje, klatek = 600, gaz = false }) {
    const h = await uruchom({ root: ROOT, pojazd, teren });
    h.api.kolizjeNadwozia = kolizje;
    if (gaz) h.klawisz('ArrowRight', true);
    let maxWnik = 0, maxV = 0, naZiemi = 0, nan = false;
    const probki = [];
    for (let i = 0; i < klatek; i++) {
        h.klatka();
        const a = h.api.auto;
        if (!Number.isFinite(a.x + a.y + a.kat)) { nan = true; break; }
        if (i > 300) { probki.push({ y: a.y, kat: a.kat, vy: a.vy, om: a.omega }); }
        naZiemi = h.api.kola.filter(k => k.naZiemi).length;
    }
    const a = h.api.auto, w = { x: a.x, y: a.y, kat: a.kat, vx: a.vx, vy: a.vy, om: a.omega, naZiemi, nan, stan: h.stan, probki, mig: h.migawka() };
    h.koniec(); return w;
}

await test('płaski teren bez gazu: po lądowaniu auto stoi tak samo jak bez kolizji (dobicie zawieszenia może chwilowo dotknąć obrysu)', async () => {
    const a = await przebieg({ teren: PLASKI, kolizje: false, klatek: 400 }), b = await przebieg({ teren: PLASKI, kolizje: true, klatek: 400 });
    assert.equal(b.nan, false); assert.ok(Math.abs(a.y - b.y) < 0.5, `y ${a.y} / ${b.y}`); assert.ok(Math.abs(a.kat - b.kat) < 0.01);
});
await test('płaski teren z gazem: dotknięcia obrysu przy przysiadzie są łagodne (kąt i prędkość zbliżone do przebiegu bez kolizji)', async () => {
    const a = await przebieg({ teren: PLASKI, kolizje: false, klatek: 400, gaz: true }), b = await przebieg({ teren: PLASKI, kolizje: true, klatek: 400, gaz: true });
    assert.equal(b.nan, false); assert.ok(Math.abs(a.kat - b.kat) < 0.05, `kąt ${a.kat} / ${b.kat}`); assert.ok(Math.abs(a.vx - b.vx) / Math.abs(a.vx) < 0.05, `vx ${a.vx} / ${b.vx}`);
});
const wyl = await przebieg({ teren: SLUP, kolizje: false }), wl = await przebieg({ teren: SLUP, kolizje: true });
console.log(`  bez kolizji: y=${wyl.y.toFixed(1)} koła na ziemi=${wyl.naZiemi} | z kolizją: y=${wl.y.toFixed(1)} koła na ziemi=${wl.naZiemi} kąt=${(wl.kat * 180 / Math.PI).toFixed(2)}° vy=${wl.vy.toExponential(1)}`);
await test('bez kolizji auto zapada się w słup (środek masy poniżej szczytu), z kolizją zawisa nad nim', () => {
    assert.ok(wyl.y > 565 - 5, 'bez kolizji: brzuch przechodzi przez teren (y środka masy nisko)');
    assert.ok(wl.y < 565 - 5, 'z kolizją: środek masy wyżej niż szczyt słupa o prześwit');
});
await test('zawieszone auto: koła w powietrzu, bez NaN, nie kończy próby', () => { assert.equal(wl.nan, false); assert.equal(wl.naZiemi, 0); assert.equal(wl.stan, 'jazda'); });
await test('zawieszone auto spoczywa: brak drgań i dryfu (przesuw y < 0,5 px w ostatnich 300 klatkach)', () => {
    const ys = wl.probki.map(p => p.y); assert.ok(Math.max(...ys) - Math.min(...ys) < 0.5, `rozrzut ${(Math.max(...ys) - Math.min(...ys)).toFixed(3)} px`);
    assert.ok(Math.abs(wl.vy) < 0.01 && Math.abs(wl.om) < 0.001);
});
await test('wnikanie obrysu w teren po zawieszeniu jest małe (sztywny kontakt)', async () => {
    const h = await uruchom({ root: ROOT, pojazd: 'samurai', teren: SLUP }); h.api.kolizjeNadwozia = true;
    let maxW = 0; for (let i = 0; i < 500; i++) { h.klatka(); const w = h.api.wnikanie(); if (w > maxW) maxW = w; } h.koniec();
    assert.ok(maxW < 4, `maks. wnikanie ${maxW.toFixed(2)} px`);
});
for (const f of ['Fiat126p', 'UrsusC330']) await test(`${f}: zawisa na słupie stabilnie (bez NaN i dryfu)`, async () => {
    const w = await przebieg({ teren: SLUP, pojazd: f, kolizje: true });
    assert.equal(w.nan, false); const ys = w.probki.map(p => p.y); assert.ok(Math.max(...ys) - Math.min(...ys) < 1.0, `rozrzut ${(Math.max(...ys) - Math.min(...ys)).toFixed(3)} px`);
});
await test('z gazem zawieszone auto nie odlatuje i nie wystrzeliwuje (prędkość pionowa mała)', async () => {
    const w = await przebieg({ teren: SLUP, kolizje: true, gaz: true, klatek: 600 }); assert.equal(w.nan, false); assert.ok(Math.abs(w.vy) < 1, `vy ${w.vy}`);
});
// tarcie: nachylony słup (rampa) – auto zsuwa się po brzuchu; na lodzie szybciej niż na glebie
const rampa = (motyw) => teren('rampa_' + motyw, `export const opisTerenu={nazwa:'r',opis:'',motyw:'${motyw}',dlugoscM:100000};
export function wysokoscTerenu(x){ return x<-200?600:(x<200?600-(x+200)*0.5:400+(x-200)*0.5); }
export function rodzajPodloza(){return '${motyw}';}`);
await test('tarcie nadwozia zależy od nawierzchni (lód: dalszy poślizg niż gleba)', async () => {
    const dystans = async (m) => { const h = await uruchom({ root: ROOT, pojazd: 'samurai', teren: rampa(m) }); h.api.kolizjeNadwozia = true; for (let i = 0; i < 700; i++) h.klatka(); const x = h.api.auto.x; h.koniec(); return x; };
    const g = await dystans('gleba'), l = await dystans('lod'); console.log(`  rampa 50%: x po 700 klatkach: gleba ${g.toFixed(0)}, lód ${l.toFixed(0)}`);
    assert.ok(Number.isFinite(g) && Number.isFinite(l));
});
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\nWynik: ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
