// Rozmiar ekranu: node tests/ekran.test.mjs
// Pilnuje, że index.html i ekran.js mają ten sam rozmiar canvasa i że nikt nie wpisał na sztywno pozycji auta na ekranie (400) w kodzie rysowania.
import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { EKRAN_SZEROKOSC, EKRAN_WYSOKOSC, AUTO_EKRAN_X, WIDOK_PRZED_AUTEM } from '../ekran.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let ok = 0, zle = 0; const test = (n, f) => { try { f(); ok++; console.log('  ok  ', n); } catch (e) { zle++; console.log('  BŁĄD', n, '\n       ', e.message.split('\n')[0]); } };
const czytaj = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
test('index.html: canvas ma rozmiar z ekran.js', () => {
    const m = czytaj('index.html').match(/<canvas id="gra" width="(\d+)" height="(\d+)"/); assert.ok(m, 'brak <canvas id="gra">');
    assert.equal(+m[1], EKRAN_SZEROKOSC); assert.equal(+m[2], EKRAN_WYSOKOSC);
});
test('stałe są spójne, auto mieści się na ekranie z zapasem na trasę przed nim', () => {
    assert.equal(WIDOK_PRZED_AUTEM, EKRAN_SZEROKOSC - AUTO_EKRAN_X); assert.ok(AUTO_EKRAN_X > 200 && AUTO_EKRAN_X < EKRAN_SZEROKOSC / 2 + 100); assert.ok(WIDOK_PRZED_AUTEM >= 500);
});
test('kod rysowania nie używa na sztywno pozycji auta 400 ani szerokości 800', () => {
    for (const p of ['main.js', 'render/auto.js', 'render/kolo.js', 'render/teren.js', 'interface.js']) {
        const kod = czytaj(p).split('\n').map((l) => l.replace(/\/\/.*$/, ''));
        kod.forEach((l, i) => { if (/(translate\(\s*400\b|\b400\s*\+\s*\(|auto\.x\s*-\s*400\b|=\s*400\s*\+)/.test(l)) assert.fail(`${p}:${i + 1}: pozycja auta na ekranie wpisana na sztywno: ${l.trim()}`); if (/\b800\b/.test(l) && /canvas|szerokosc|width/i.test(l)) assert.fail(`${p}:${i + 1}: szerokość 800 wpisana na sztywno: ${l.trim()}`); });
    }
});
console.log(`\nWynik: ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
