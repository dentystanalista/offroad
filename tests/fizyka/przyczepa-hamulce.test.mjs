// Hamulce przyczepy 1.5j: przyczepa z hamulcami hamuje razem z autem, bez hamulców toczy się swobodnie. node tests/fizyka/przyczepa-hamulce.test.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { uruchom } from './harness.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let ok = 0, zle = 0; const wyniki = [];
const test = async (n, f) => { try { await f(); ok++; wyniki.push('  ok   ' + n); } catch (e) { zle++; wyniki.push('  BŁĄD ' + n + '\n        ' + e.message.split('\n')[0]); } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'plaski-')); const PLASKI = path.join(tmp, 'plaski.mjs');
fs.writeFileSync(PLASKI, "export function wysokoscTerenu(x) { return 400; }\nexport function rodzajPodloza(x) { return 'gleba'; }\nexport const opisTerenu = { nazwa: 'plaski', opis: '', motyw: 'gleba', dlugoscM: 4000 };\n");
// jazda do prędkości, potem hamowanie; zwraca drogę hamowania auta i przyczepy oraz zapis zaczepu
async function hamowanie(pojazd, przyczepaId, hamulce) {
    const h = await uruchom({ root: ROOT, pojazd, teren: PLASKI, pojazdyZrodlo: null });
    try {
        const a = h.api, T = a.przyczepa;
        const dane = await a.wczytajDanePrzyczepy(przyczepaId); dane.hamulce = { ...dane.hamulce, obecne: hamulce, skutecznosc: 0.68 };   // te same dane (pamięć podręczna) trafiają do przyczepy
        let g = 0; while (g++ < 8 && !(T.aktywna && T.dane && T.dane.id === przyczepaId)) await a.przelaczPrzyczepe();
        assert.equal(T.dane.id, przyczepaId); assert.equal(T.dane.hamulce.obecne, hamulce);
        h.klawisz('ArrowRight', true); h.klatka(400);
        h.klawisz('ArrowRight', false); h.klawisz(' ', true);
        const x0 = T.cialo.x, xa0 = a.auto.x, v0 = Math.hypot(a.auto.vx, a.auto.vy);
        let i = 0; for (; i < 1200 && Math.hypot(T.cialo.vx, T.cialo.vy) > 0.02; i++) h.klatka();
        h.klawisz(' ', false);
        return { v0, klatki: i, drogaPrz: T.cialo.x - x0, drogaAuta: a.auto.x - xa0, brak: T.kk.silaHamowania };
    } finally { h.koniec(); }
}
await test('Ursus + transportowa 1500: przyczepa z hamulcami zatrzymuje zestaw krócej niż ta sama bez hamulców', async () => {
    const z = await hamowanie('UrsusC330', 'przyczepa_transportowa_1500', true), b = await hamowanie('UrsusC330', 'przyczepa_transportowa_1500', false);
    assert.ok(z.brak > 0 && b.brak === 0, JSON.stringify({ z: z.brak, b: b.brak }));
    assert.ok(z.drogaPrz < b.drogaPrz * 0.97, `z hamulcami ${z.drogaPrz.toFixed(0)} px, bez ${b.drogaPrz.toFixed(0)} px`);
});
await test('przyczepa bez hamulców w danych (lekka 750): siła hamowania 0, hamulec nie włącza się', async () => {
    const h = await uruchom({ root: ROOT, pojazd: 'samurai', teren: PLASKI, pojazdyZrodlo: null });
    try {
        const a = h.api, T = a.przyczepa; let g = 0; while (g++ < 8 && !(T.aktywna && T.dane && T.dane.id === 'przyczepa_lekka_750')) await a.przelaczPrzyczepe();
        assert.equal(T.dane.id, 'przyczepa_lekka_750'); h.klawisz(' ', true); h.klatka(30);
        assert.equal(T.kk.silaHamowania, 0); assert.equal(T.kk.hamulec, false); assert.equal(T.kola[0].p.udzialHamowania, 0);
    } finally { h.koniec(); }
});
fs.rmSync(tmp, { recursive: true, force: true });
console.log(wyniki.join('\n')); console.log(`\nHamulce przyczepy (1.5j): ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
