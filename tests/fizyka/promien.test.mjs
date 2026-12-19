// Test promienia odniesienia (napęd i hamulce): node tests/fizyka/promien.test.mjs
// Kopia gry z Fiatem, którego promienOdniesienia = połowa promienKola (koło 2× większe od odniesienia), na płaskim terenie:
// siła ciągu na gruncie ma być ok. 2× mniejsza, obroty silnika przy tej samej prędkości ok. 2× niższe, a walidacja ma odrzucać złe wartości.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { uruchom } from './harness.mjs';
import { zbudujPojazd } from '../../pojazd.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const plaski = path.join(ROOT, 'tests', 'fizyka', 'plaski.mjs');
let ok = 0, zle = 0; const test = async (n, f) => { try { await f(); ok++; console.log('  ok  ', n); } catch (e) { zle++; console.log('  BŁĄD', n, '\n       ', e.message.split('\n')[0]); } };

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'autko-promien-'));
for (const f of fs.readdirSync(ROOT)) if (!['tests', 'tereny', '.git', 'docs'].includes(f)) fs.cpSync(path.join(ROOT, f), path.join(tmp, f), { recursive: true });
for (const id of fs.readdirSync(path.join(ROOT, 'tests', 'dane', 'pojazdy-1.0'))) fs.cpSync(path.join(ROOT, 'tests', 'dane', 'pojazdy-1.0', id, 'pojazd.json'), path.join(tmp, 'pojazdy', id, 'pojazd.json'));   // zamrożone pojazdy z 1.0: strojenie JSON-ów w grze nie wpływa na test
const plikPojazdu = path.join(tmp, 'pojazdy', 'Fiat126p', 'pojazd.json');
const oryginal = JSON.parse(fs.readFileSync(plikPojazdu, 'utf8'));
async function pomiar(zmien) {
    const d = JSON.parse(JSON.stringify(oryginal)); if (zmien) zmien(d); fs.writeFileSync(plikPojazdu, JSON.stringify(d));
    const h = await uruchom({ root: tmp, pojazd: 'Fiat126p', teren: plaski });
    h.klawisz('ArrowRight', true); h.klatka(180); const v3 = Math.abs(h.api.auto.vx) * 4.32;
    h.klatka(1500); const vmax = Math.abs(h.api.auto.vx) * 4.32, obroty = h.api.prz.obroty; h.koniec(); return { v3, vmax, obroty };
}
const baza = await pomiar(null);
const duze = await pomiar((d) => { d.kola.promienOdniesienia = d.kola.promienKola / 2; });
const rownyJawnie = await pomiar((d) => { d.kola.promienOdniesienia = d.kola.promienKola; });

await test('promienOdniesienia równy promieniowi koła = zachowanie bez parametru (bit w bit)', () => assert.deepEqual(rownyJawnie, baza));
await test('koło 2× większe od odniesienia: siła ciągu na gruncie ok. 2× mniejsza', () => { const q = duze.v3 / baza.v3; assert.ok(q > 0.42 && q < 0.58, 'stosunek prędkości po 3 s: ' + q.toFixed(3)); });
await test('koło 2× większe od odniesienia: prędkość maksymalna mniejsza (słabszy ciąg), obroty niższe', () => { assert.ok(duze.vmax < baza.vmax); assert.ok(duze.obroty < baza.obroty); });
await test('walidacja: zero, ujemna i nie-liczba odrzucone (pojazd i oś)', () => {
    const wczytaj = (zmien) => { const d = JSON.parse(JSON.stringify(oryginal)); zmien(d); return () => zbudujPojazd(d); };
    for (const w of [0, -3, 'x', null]) assert.throws(wczytaj((d) => { d.kola.promienOdniesienia = w; }), /promienOdniesienia|liczbą/);
    assert.throws(wczytaj((d) => { d.osie = { tyl: { promienOdniesienia: 0 } }; }), /promienOdniesienia/);
    assert.doesNotThrow(wczytaj((d) => { d.kola.promienOdniesienia = 10; }));
    assert.doesNotThrow(wczytaj(() => {}));
});
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\nWynik: ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
