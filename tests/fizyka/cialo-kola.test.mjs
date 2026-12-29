// Uogólniony krok koła (1.5b): krokKola + calkujCialo działają dla DOWOLNEGO ciała z kołami (tu: syntetyczna "przyczepa" z dwoma kołami), niezależnie od auta.
//   1) przyczepa stojąca na płaskim terenie osiada: spoczynek, poziomo, wszystkie koła na ziemi, suma nacisków = ciężar
//   2) przyczepa toczy się z prędkością początkową i hamuje oporem (kształt zachowania jak auto bez napędu)
//   3) auto jedzie IDENTYCZNIE (bit w bit), gdy równolegle liczona jest druga bryła: brak wspólnego stanu
// node tests/fizyka/cialo-kola.test.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { uruchom } from './harness.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let ok = 0, zle = 0; const wyniki = [];
const test = async (n, f) => { try { await f(); ok++; wyniki.push('  ok   ' + n); } catch (e) { zle++; wyniki.push('  BŁĄD ' + n + '\n        ' + e.message.split('\n')[0]); } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'plaski-')); const PLASKI = path.join(tmp, 'plaski.mjs');
fs.writeFileSync(PLASKI, "export function wysokoscTerenu(x) { return 400; }\nexport function rodzajPodloza(x) { return 'gleba'; }\nexport const opisTerenu = { nazwa: 'plaski', opis: '', motyw: 'gleba', dlugoscM: 2000 };\n");
const SUBSTEPY = 24;

// Syntetyczna przyczepa: ciało + dwa koła (parametry koła z osi tylnej auta), osobny kontekst (nie dzieli nic z autem)
function nowaPrzyczepa(api, { x = 300, wysokosc = 360, vx = 0, rozstaw = 30 } = {}) {
    const s = api.s, wzor = api.kola[0];
    const cialo = { x, y: wysokosc, kat: 0, vx, vy: 0, omega: 0 };
    const kolaP = [-rozstaw, rozstaw].map((dx) => ({ strona: dx < 0 ? -1 : 1, offsetX: dx, ixOsi: 0, x: x + dx, y: wysokosc, d: wzor.p.dlugoscSprezyny, sciskanie: 0, naZiemi: false, omega: 0, obrot: 0, slizga: false, X: 0, delta: 0, p: wzor.p, pBaza: wzor.p }));
    const masa = 4, I = 4 * 900;
    const kk = { cialo, kola: kolaP, masa, rozstawKol: 0, srodekCM: 0, wplywStoku: s.wplywStoku, sila: 0, maxObwod: s.maxPredkoscObwoduKola, hamulec: false, silaHamowania: 0, cos: 1, sin: 0, cosOgr: 1,
        oponaNaw: [{}], lancuchNaw: [null], lancuchDane: [null], lancuchSprawnosc: [1], obc: null, rejestruj: false, Fx: 0, Fy: 0, M: 0, kolaNaZiemi: 0 };
    const krok = (dt) => {
        const cos = Math.cos(cialo.kat), sin = Math.sin(cialo.kat);
        kk.cos = cos; kk.sin = sin; kk.cosOgr = Math.max(cos, 0.7);
        kk.Fx = -s.opory * cialo.vx * masa; kk.Fy = masa * s.grawitacja; kk.M = 0; kk.kolaNaZiemi = 0;
        for (const k of kolaP) api.krokKola(k, kk, dt);
        api.calkujCialo(cialo, kk.Fx, kk.Fy, kk.M, masa, I, dt);
    };
    return { cialo, kola: kolaP, kk, masa, krok, klatka: () => { for (let i = 0; i < SUBSTEPY; i++) krok(1 / SUBSTEPY); } };
}

await test('przyczepa na płaskim terenie osiada: spoczynek, poziomo, koła na ziemi, suma nacisków = ciężar', async () => {
    const h = await uruchom({ root: ROOT, pojazd: 'Fiat126p', teren: PLASKI });
    const t = nowaPrzyczepa(h.api); let nacisk = 0;
    for (let i = 0; i < 480; i++) t.klatka();
    for (const k of t.kola) nacisk += k.debugNacisk;
    const ciezar = t.masa * h.api.s.grawitacja, res = { vx: t.cialo.vx, vy: t.cialo.vy, kat: t.cialo.kat, om: t.cialo.omega, nacisk, ciezar, naZiemi: t.kola.map((k) => k.naZiemi), y: t.cialo.y };
    h.koniec();
    assert.ok(Math.abs(res.vx) < 1e-3 && Math.abs(res.vy) < 5e-3 && Math.abs(res.om) < 1e-3, 'nie osiadła: ' + JSON.stringify(res));
    assert.ok(Math.abs(res.kat) < 0.01, 'przechył ' + res.kat);
    assert.deepEqual(res.naZiemi, [true, true]);
    assert.ok(Math.abs(res.nacisk / res.ciezar - 1) < 0.03, `nacisk ${res.nacisk} vs ciężar ${res.ciezar}`);
    assert.ok(res.y > 330 && res.y < 400, 'wysokość ' + res.y);
});
await test('przyczepa z prędkością początkową toczy się i zwalnia (opór), nie odbiega w pionie ani w kącie', async () => {
    const h = await uruchom({ root: ROOT, pojazd: 'Fiat126p', teren: PLASKI });
    const t = nowaPrzyczepa(h.api, { vx: 1.5 });
    for (let i = 0; i < 120; i++) t.klatka();   // osiadanie przy jednoczesnym toczeniu
    const x1 = t.cialo.x, v1 = t.cialo.vx;
    for (let i = 0; i < 240; i++) t.klatka();
    const res = { x1, v1, x2: t.cialo.x, v2: t.cialo.vx, kat: t.cialo.kat, vy: t.cialo.vy }; h.koniec();
    assert.ok(res.x2 > res.x1 + 20, 'nie jedzie: ' + JSON.stringify(res));
    assert.ok(res.v2 < res.v1 && res.v2 > 0, 'prędkość nie maleje monotonicznie: ' + JSON.stringify(res));
    assert.ok(Math.abs(res.kat) < 0.05 && Math.abs(res.vy) < 0.05, 'kołysze się: ' + JSON.stringify(res));
});
await test('przyczepa na wzniesieniu bez napędu i bez hamulca zjeżdża w dół stromego stoku (30%), nie pełza w górę', async () => {
    const h = await uruchom({ root: ROOT, pojazd: 'Fiat126p', teren: PLASKI });
    const stok = { wysokoscTerenu: (x) => 400 - 0.3 * (x - 300), rodzajPodloza: () => 'gleba' };   // 30% pod górę ku przodowi (przy 10% opór toczenia opon trzyma przyczepę w miejscu, jak auto) (y maleje)
    h.api.ustawTeren(stok);
    const t = nowaPrzyczepa(h.api, { x: 300, wysokosc: 340 });
    for (let i = 0; i < 600; i++) t.klatka();
    const res = { x: t.cialo.x, vx: t.cialo.vx, kat: t.cialo.kat }; h.koniec();
    assert.ok(res.vx < 0 && res.x < 300, 'powinna zjeżdżać do tyłu (w dół stoku): ' + JSON.stringify(res));
    assert.ok(Math.abs(res.kat + Math.atan(0.3)) < 0.08, 'kąt przyczepy ≈ nachylenie stoku: ' + res.kat);
});
await test('auto jedzie bit w bit tak samo, gdy równolegle liczona jest druga bryła (brak wspólnego stanu)', async () => {
    const migawki = [];
    for (const zPrzyczepa of [false, true]) {
        const h = await uruchom({ root: ROOT, pojazd: 'samurai', teren: PLASKI });
        const t = zPrzyczepa ? nowaPrzyczepa(h.api, { x: 100, vx: 0.8 }) : null; const m = [];
        h.klawisz('ArrowRight', true);
        for (let i = 0; i < 400; i++) { h.klatka(); if (t) t.klatka(); if (i % 40 === 0) m.push(h.migawka()); }
        m.push(h.migawka()); migawki.push(m); h.koniec();
    }
    assert.deepEqual(migawki[1], migawki[0]);
});
fs.rmSync(tmp, { recursive: true, force: true });
console.log(wyniki.join('\n')); console.log(`\nCiało + koła (1.5b): ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
