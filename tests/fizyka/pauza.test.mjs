// Test pauzy (klawisz P): node tests/fizyka/pauza.test.mjs
import path from 'node:path'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { uruchom } from './harness.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const plaski = path.join(ROOT, 'tests', 'fizyka', 'plaski.mjs');
let ok = 0, zle = 0; const test = async (n, f) => { try { await f(); ok++; process.stdout.write('  ok   ' + n + '\n'); } catch (e) { zle++; process.stdout.write('  BŁĄD ' + n + '\n       ' + e.message + '\n'); } };
const h = await uruchom({ root: ROOT, pojazd: 'Fiat126p', teren: plaski });
h.klawisz('ArrowRight', true); h.klatka(60);
await test('P zatrzymuje fizykę (stan identyczny po 120 klatkach), gra nadal w trybie jazdy', () => {
    h.klawisz('p', true); h.klawisz('p', false);
    const m = h.migawka(); h.klatka(120);
    assert.equal(h.migawka(), m); assert.equal(h.stan, 'jazda');
});
await test('drugie P wznawia jazdę', () => {
    h.klawisz('p', true); h.klawisz('p', false);
    const x = h.api.auto.x; h.klatka(60); assert.ok(h.api.auto.x > x + 1);
});
await test('Esc w pauzie wraca do menu, a następny start nie jest spauzowany', async () => {
    h.klawisz('p', true); h.klawisz('p', false); h.klawisz('Escape', true); h.klawisz('Escape', false); h.klatka(2);
    assert.equal(h.stan, 'menu');
    h.zdarzenie('gra:nowa'); await h.czekaj(); h.klawisz('ArrowRight', true);
    const x = h.api.auto.x; h.klatka(60); assert.ok(h.api.auto.x !== x);
});
await test('P w menu nic nie robi', async () => {
    h.klawisz('Escape', true); h.klawisz('Escape', false); h.klatka(2);
    h.klawisz('p', true); h.klawisz('p', false);
    h.zdarzenie('gra:nowa'); await h.czekaj(); h.klawisz('ArrowRight', true);
    const x = h.api.auto.x; h.klatka(60); assert.ok(h.api.auto.x !== x);
});
h.koniec(); process.stdout.write(`${ok} ok, ${zle} błędów\n`); process.exit(zle ? 1 : 0);
