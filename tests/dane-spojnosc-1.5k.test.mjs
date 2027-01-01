// Spójność danych (1.5k): katalog części, duplikaty plików, odwołania do grafik, domyślne ikony. node tests/dane-spojnosc-1.5k.test.mjs
import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { grafikaDomyslnaCzesci } from '../stanGracza.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let ok = 0, zle = 0; const wyniki = [];
const test = (n, f) => { try { f(); ok++; wyniki.push('  ok   ' + n); } catch (e) { zle++; wyniki.push('  BŁĄD ' + n + '\n        ' + e.message.split('\n')[0]); } };
const J = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/^\uFEFF/, ''));
const pliki = fs.readdirSync(path.join(ROOT, 'czesci')).filter((f) => f.endsWith('.json') && !f.startsWith('_') && f !== 'katalog.json');
const czesci = pliki.map((f) => ({ plik: f, d: J('czesci/' + f) }));
const katalog = J('czesci/katalog.json').czesci;
test('każdy plik części nazywa się <id>.json (bez duplikatów o innych nazwach)', () => {
    const zle = czesci.filter((c) => c.plik !== c.d.id + '.json').map((c) => c.plik);
    assert.deepEqual(zle, [], 'pliki o nazwie innej niż id: ' + zle.join(', '));
});
test('katalog.json: każde id ma plik, każdy plik jest w katalogu, bez powtórzeń', () => {
    const ids = new Set(czesci.map((c) => c.d.id));
    assert.equal(new Set(katalog).size, katalog.length, 'powtórzenia w katalogu');
    assert.deepEqual(katalog.filter((i) => !ids.has(i)), [], 'w katalogu bez pliku');
    assert.deepEqual([...ids].filter((i) => !katalog.includes(i)), [], 'plik bez wpisu w katalogu');
});
test('grafiki wskazane wprost w częściach istnieją (albo w pliku są świadomie zgłoszone jako brakujące)', () => {
    const OCZEKIWANE_BRAKI = new Set(['czesci/grafiki/resor_przyczepy_hd.png', 'czesci/grafiki/amortyzator_przyczepy_gazowy.png']);   // do dostarczenia (Gemini); UI pokazuje wtedy kod części
    const braki = []; for (const { d } of czesci) for (const g of [d.grafika, d.grafikaKola]) if (typeof g === 'string' && !fs.existsSync(path.join(ROOT, g)) && !OCZEKIWANE_BRAKI.has(g)) braki.push(d.id + ' -> ' + g);
    assert.deepEqual(braki, []);
});
test('domyślne ikony: opona wg stylu bieżnika, łańcuch, lift; reszta bez ikony', () => {
    assert.equal(grafikaDomyslnaCzesci('opona', { styl: 'mt' }), 'czesci/grafiki/opona_mt.png');
    assert.equal(grafikaDomyslnaCzesci('opona', { styl: 'obraz', grafika: 'x.png' }), null);
    assert.equal(grafikaDomyslnaCzesci('lancuch', null), 'czesci/grafiki/lancuch.png');
    assert.equal(grafikaDomyslnaCzesci('lift', null), 'czesci/grafiki/lift.png');
    assert.equal(grafikaDomyslnaCzesci('silnik', null), null);
});
test('trasy: każdy teren z trasy.json i z menu (index.html) ma plik .js', () => {
    const z = J('trasy.json').kampania.map((t) => t.replace(/^\.\//, ''));
    const menu = [...fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/data-teren="\.\/(tereny\/[^"]+)"/g)].map((m) => m[1]);
    for (const t of [...z, ...menu]) assert.ok(fs.existsSync(path.join(ROOT, t)), 'brak ' + t);
});
console.log(wyniki.join('\n')); console.log(`\nSpójność danych (1.5k): ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
