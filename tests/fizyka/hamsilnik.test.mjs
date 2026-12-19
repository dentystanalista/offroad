// Test hamowania silnikiem: node tests/fizyka/hamsilnik.test.mjs
// Zjazd (pochyły teren) bez gazu na biegu: z hamowaniem silnikiem auto ma toczyć się wolniej, a obroty niższe niż bez; w luzie nic się nie zmienia;
// w pojeździe bez parametru (0) wynik jest identyczny jak z jawnym 0 (reszta bit w bit sprawdza ab.mjs).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { uruchom } from './harness.mjs';
import { zbudujPojazd } from '../../pojazd.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let ok = 0, zle = 0; const test = async (n, f) => { try { await f(); ok++; console.log('  ok  ', n); } catch (e) { zle++; console.log('  BŁĄD', n, '\n       ', e.message.split('\n')[0]); } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'autko-ham-'));
for (const f of fs.readdirSync(ROOT)) if (!['tests', 'tereny', '.git', 'docs'].includes(f)) fs.cpSync(path.join(ROOT, f), path.join(tmp, f), { recursive: true });
for (const id of fs.readdirSync(path.join(ROOT, 'tests', 'dane', 'pojazdy-1.0'))) fs.cpSync(path.join(ROOT, 'tests', 'dane', 'pojazdy-1.0', id, 'pojazd.json'), path.join(tmp, 'pojazdy', id, 'pojazd.json'));   // zamrożone pojazdy z 1.0: strojenie JSON-ów w grze nie wpływa na test
fs.writeFileSync(path.join(tmp, 'zjazd.mjs'), `export const opisTerenu={nazwa:'z',opis:'',motyw:'gleba',dlugoscM:100000}; export function wysokoscTerenu(x){return 300+Math.max(0,x-200)*0.12;} export function rodzajPodloza(){return 'gleba';}`);
const plik = path.join(tmp, 'pojazdy', 'samurai', 'pojazd.json'); const oryg = JSON.parse(fs.readFileSync(plik, 'utf8'));
async function zjazd({ hs, luz = false }) {
    const d = JSON.parse(JSON.stringify(oryg)); if (hs !== undefined) d.silnik.hamowanieSilnikiem = hs; fs.writeFileSync(plik, JSON.stringify(d));
    const h = await uruchom({ root: tmp, pojazd: 'samurai', teren: path.join(tmp, 'zjazd.mjs') });
    h.klawisz('t', true); h.klawisz('t', false);                                   // skrzynia ręczna, bieg 1
    if (luz) { h.klawisz('x', true); h.klawisz('x', false); }
    else { h.klawisz('z', true); h.klawisz('z', false); }                          // reduktor (tylko na biegu)
    h.api.auto.vx = 3;                                                             // lekki rozpęd, potem zjazd bez gazu (siła ciężkości); mierzymy prędkość maksymalną i obroty
    let vmax = 0, omax = 0; for (let i = 0; i < 1500 && h.stan === 'jazda'; i++) { h.klatka(); vmax = Math.max(vmax, Math.abs(h.api.auto.vx) * 4.32); omax = Math.max(omax, h.api.prz.obroty); }
    const w = { vmax, omax, bieg: h.api.prz.bieg }; h.koniec(); return w;
}
const bez = await zjazd({}), zero = await zjazd({ hs: 0 }), z02 = await zjazd({ hs: 0.2 }), z04 = await zjazd({ hs: 0.4 });
console.log('  bez/0:', JSON.stringify(bez), '\n  0,2  :', JSON.stringify(z02), '\n  0,4  :', JSON.stringify(z04));
const luzBez = await zjazd({ luz: true }), luz02 = await zjazd({ hs: 0.4, luz: true });
console.log('  luz  :', JSON.stringify(luzBez));
await test('brak parametru = jawne 0 (identyczny przebieg)', () => assert.deepEqual(bez, zero));
await test('hamowanie silnikiem zmniejsza prędkość zjazdu, tym mocniej im większy parametr', () => { assert.ok(z02.vmax < bez.vmax); assert.ok(z04.vmax < z02.vmax); });
await test('obroty na zjeździe z hamowaniem są niższe niż bez (silnik trzyma auto)', () => assert.ok(z04.omax < bez.omax));
await test('w luzie parametr nie działa', () => assert.deepEqual(luz02, luzBez));
await test('walidacja parametru', () => {
    const w = (v) => () => { const d = JSON.parse(JSON.stringify(oryg)); d.silnik.hamowanieSilnikiem = v; zbudujPojazd(d); };
    for (const v of [-0.1, 2, 'a', null]) assert.throws(w(v));
    assert.doesNotThrow(w(0)); assert.doesNotThrow(w(0.25));
});
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\nWynik: ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
