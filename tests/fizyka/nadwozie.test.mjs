// Test bryły nadwozia, krok C1: node tests/fizyka/nadwozie.test.mjs
// Sprawdza: walidację sekcji "nadwozie", obrys domyślny i własny, zgodność prześwitu nominalnego ze zmierzonym (auto stojące na płaskim).
import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { uruchom } from './harness.mjs';
import { zbudujPojazd } from '../../pojazd.js';
import { sprawdzNadwozie, zbudujObrys } from '../../nadwozie.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let ok = 0, zle = 0; const test = async (n, f) => { try { await f(); ok++; console.log('  ok  ', n); } catch (e) { zle++; console.log('  BŁĄD', n, '\n       ', e.message.split('\n')[0]); } };
const wczytaj = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'pojazdy', f, 'pojazd.json'), 'utf8'));
const PLASKI = path.join(ROOT, 'tests', 'fizyka', 'plaski.mjs');

await test('walidacja: brak sekcji = null/null, poprawna sekcja przechodzi', () => {
    assert.deepEqual(sprawdzNadwozie(undefined), { przeswit: null, obrys: null });
    assert.deepEqual(sprawdzNadwozie({ przeswit: 10, obrys: [[0, 0], [10, 0], [5, 8]] }).przeswit, 10);
});
await test('walidacja: błędy są odrzucane z czytelnym komunikatem', () => {
    for (const z of [[], 5, { przeswit: -1 }, { przeswit: 'a' }, { obrys: [[0, 0], [1, 1]] }, { obrys: [[0, 0], [1, 1], [2, 'x']] }, { obrys: [[0, 0], [1, 1], [2]] }, { literowka: 1 }]) assert.throws(() => sprawdzNadwozie(z), /nadwozie/);
    const d = wczytaj('samurai'); d.nadwozie = { przeswit: -3 };
    assert.throws(() => zbudujPojazd(d), /Pojazd .*nadwozie\.przeswit/);
});
await test('pojazdy bez sekcji "nadwozie" wczytują się jak dotąd (obrys domyślny)', () => {
    for (const f of ['Fiat126p', 'UrsusC330', 'samurai']) { const d = wczytaj(f); delete d.nadwozie; const p = zbudujPojazd(d); assert.deepEqual(p.nadwozie, { przeswit: null, obrys: null }); }
});
await test('obrys własny: najniższy punkt ma prześwit, kształt jest przesuwany (hy najmniejsze = 0)', () => {
    const p = { sztywnoscSprezyny: 0.1, skokSprezyny: 8, cisnienieOpony: 2, szerokoscOpony: 10, wspSztywnosciOpony: 0.0056, grubloscOpony: 7, dlugoscSprezyny: 12, promienKola: 15 };
    const s = { masa: 5, grawitacja: 0.15, rozstawKol: 50, dachWysokosc: 40 };
    const n = sprawdzNadwozie({ przeswit: 12, obrys: [[-30, 5], [30, 5], [30, 30], [-30, 30]] });
    const o = zbudujObrys(n, s, [p, p], null);
    const ly = o.punkty.map(q => q[1]);
    assert.ok(Math.abs((o.ziemiaLy - Math.max(...ly)) - 12) < 1e-9, 'najniższy punkt = ziemia − prześwit');
    assert.ok(Math.abs((Math.max(...ly) - Math.min(...ly)) - 25) < 1e-9, 'wysokość obrysu bez zmian');
    assert.equal(o.domyslny, false);
});
for (const f of ['Fiat126p', 'UrsusC330', 'samurai']) {
    await test(`${f}: prześwit zmierzony na stojącym aucie ≈ nominalny (płaski teren)`, async () => {
        const h = await uruchom({ root: ROOT, pojazd: f, teren: PLASKI });
        for (let i = 0; i < 400; i++) h.klatka();
        const nom = h.api.obrys().przeswit, mierz = h.api.przeswit();
        const kat = (h.api.auto.kat * 180 / Math.PI).toFixed(1), dom = h.api.obrys().domyslny;
        h.koniec();
        console.log(`        ${f}: nominalny ${nom.toFixed(1)} px, zmierzony ${mierz.toFixed(1)} px, kąt ${kat}°, domyślny obrys: ${dom}`);
        assert.ok(Math.abs(mierz - nom) < 4, `różnica ${(mierz - nom).toFixed(1)} px`);
    });
}
console.log(`\nWynik: ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
