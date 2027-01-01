// Napęd przyczepy 1.5j: rolnicza 3500 dostaje część siły napędowej ciągnika, klawisz N włącza/wyłącza. node tests/fizyka/przyczepa-naped.test.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { uruchom } from './harness.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let ok = 0, zle = 0; const wyniki = [];
const test = async (n, f) => { try { await f(); ok++; wyniki.push('  ok   ' + n); } catch (e) { zle++; wyniki.push('  BŁĄD ' + n + '\n        ' + e.message.split('\n')[0]); } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'plaski-')); const PLASKI = path.join(tmp, 'plaski.mjs');
fs.writeFileSync(PLASKI, "export function wysokoscTerenu(x) { return 400; }\nexport function rodzajPodloza(x) { return 'gleba'; }\nexport const opisTerenu = { nazwa: 'plaski', opis: '', motyw: 'gleba', dlugoscM: 4000 };\n");
async function jazda(pojazd, przyczepaId, naped, klatki = 900) {
    const h = await uruchom({ root: ROOT, pojazd, teren: PLASKI, pojazdyZrodlo: null });
    try {
        const a = h.api, T = a.przyczepa; let g = 0;
        while (g++ < 8 && !(T.aktywna && T.dane && T.dane.id === przyczepaId)) await a.przelaczPrzyczepe();
        assert.equal(T.dane.id, przyczepaId);
        h.klatka(120);   // upadek na teren
        if (T.napedWlaczony !== naped) h.klawisz('n', true);
        assert.equal(T.napedWlaczony, naped);
        const x0 = a.auto.x; h.klawisz('ArrowRight', true);
        let maxSila = 0, maxOmega = 0;
        for (let i = 0; i < klatki; i++) { h.klatka(); maxSila = Math.max(maxSila, Math.abs(T.kk.sila)); maxOmega = Math.max(maxOmega, Math.abs(T.kola[0].omega)); assert.ok(Number.isFinite(T.cialo.x + a.auto.x), 'NaN'); }
        return { droga: a.auto.x - x0, maxSila, maxOmega, przyczepaX: T.cialo.x, autoX: a.auto.x };
    } finally { h.koniec(); }
}
await test('Ursus + rolnicza 3500: napęd włączony daje siłę na kole przyczepy, wyłączony (N) zero', async () => {
    const z = await jazda('UrsusC330', 'przyczepa_rolnicza_napedzana_3500', true), w = await jazda('UrsusC330', 'przyczepa_rolnicza_napedzana_3500', false);
    assert.ok(z.maxSila > 0, 'brak siły napędu przyczepy'); assert.equal(w.maxSila, 0);
    assert.ok(z.przyczepaX > 300 && w.przyczepaX > 300, 'przyczepa nie jedzie');
    assert.ok(z.droga > w.droga * 1.02, `z napędem ${z.droga.toFixed(0)} px, bez ${w.droga.toFixed(0)} px (napęd powinien pomagać)`);
});
await test('przyczepa bez napędu w danych: N nie włącza siły, napęd zawsze 0', async () => {
    const h = await uruchom({ root: ROOT, pojazd: 'UrsusC330', teren: PLASKI, pojazdyZrodlo: null });
    try {
        const a = h.api, T = a.przyczepa; let g = 0;
        while (g++ < 8 && !(T.aktywna && T.dane && T.dane.id === 'przyczepa_transportowa_1500')) await a.przelaczPrzyczepe();
        h.klatka(100); h.klawisz('n', true); h.klawisz('ArrowRight', true); h.klatka(200);
        assert.equal(T.napedMozliwy, false); assert.equal(T.kk.sila, 0); assert.equal(T.kola[0].p.udzialNapedu, 0);
    } finally { h.koniec(); }
});
fs.rmSync(tmp, { recursive: true, force: true });
console.log(wyniki.join('\n')); console.log(`\nNapęd przyczepy (1.5j): ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
