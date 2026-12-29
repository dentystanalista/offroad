// Przyczepa 1.5c (prototyp): zaczep + koło przyczepy w pętli gry. node tests/fizyka/przyczepa-zaczep.test.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { uruchom } from './harness.mjs';
import { wzmocnieniaZaczepu, silaZaczepu, momentOgranicznikaZaczepu, KAT_ZACZEPU_MAX } from '../../przyczepy.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let ok = 0, zle = 0; const wyniki = [];
const test = async (n, f) => { try { await f(); ok++; wyniki.push('  ok   ' + n); } catch (e) { zle++; wyniki.push('  BŁĄD ' + n + '\n        ' + e.message.split('\n')[0]); } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'plaski-')); const PLASKI = path.join(tmp, 'plaski.mjs');
fs.writeFileSync(PLASKI, "export function wysokoscTerenu(x) { return 400; }\nexport function rodzajPodloza(x) { return 'gleba'; }\nexport const opisTerenu = { nazwa: 'plaski', opis: '', motyw: 'gleba', dlugoscM: 2000 };\n");

await test('wzmocnienia zaczepu: dodatnie, tłumienie krytyczne ≈ ζ=0,8 (c = 2ζ√(kμ))', () => {
    const w = wzmocnieniaZaczepu({ m: 4, I: 4 * 1500, rx: -50, ry: -5 }, { m: 1, I: 1 * 600, rx: 50, ry: -5 });
    for (const k of ['kx', 'cx', 'ky', 'cy']) assert.ok(w[k] > 0);
    assert.ok(Math.abs(w.cx / (2 * Math.sqrt(w.kx * (w.kx / 64))) - 0.8) < 1e-9);
    const o = silaZaczepu({ x: 0, y: 0, vx: 0, vy: 0 }, { x: 1, y: -2, vx: 0.1, vy: 0 }, w, { fx: 0, fy: 0 });
    assert.ok(o.fx < 0 && o.fy > 0);
});
await test('ogranicznik kąta zaczepu: zero w zakresie, poza limitem moment przywracający i tłumiący', () => {
    assert.equal(momentOgranicznikaZaczepu(0.3, 0.1, 100), 0);
    assert.ok(momentOgranicznikaZaczepu(KAT_ZACZEPU_MAX + 0.1, 0, 100) < 0);
    assert.ok(momentOgranicznikaZaczepu(-KAT_ZACZEPU_MAX - 0.1, 0, 100) > 0);
    assert.ok(momentOgranicznikaZaczepu(KAT_ZACZEPU_MAX + 0.1, 0.2, 100) < momentOgranicznikaZaczepu(KAT_ZACZEPU_MAX + 0.1, 0, 100));
});
for (const [pojazd, przyczepy] of [['Fiat126p', 1], ['samurai', 2], ['UrsusC330', 4]]) {
    await test(`${pojazd}: przyczepy dopuszczone przez dane jadą za autem (Fiat 1, Samurai 2, Ursus 4), zaczepy blisko siebie, bez wybuchu`, async () => {
        const h = await uruchom({ root: ROOT, pojazd, teren: PLASKI, pojazdyZrodlo: null });   // prawdziwe pliki pojazdów (z sekcją holowanie)
        try {
        h.klawisz('F6', true, true); await new Promise((r) => setTimeout(r, 50));
        const a = h.api; const wynik = [];
        for (let nr = 0; nr < przyczepy; nr++) {
            const T = a.przyczepa; assert.ok(T.aktywna, 'przyczepa nie włączona (nr ' + nr + ')');
            h.klawisz('ArrowRight', true);
            let maxOdl = 0, minY = 1e9, maxKat = 0;
            for (let i = 0; i < 900; i++) {
                h.klatka();
                const ho = a.opis().holowanie.zaczep.punkt, s = a.s, c = T.cialo;
                const pcx = a.auto.x + (ho.x - s.srodekCiezkosciX) * Math.cos(a.auto.kat) - ho.y * Math.sin(a.auto.kat), pcy = a.auto.y + (ho.x - s.srodekCiezkosciX) * Math.sin(a.auto.kat) + ho.y * Math.cos(a.auto.kat);
                const rx = T.hx - T.smx, ry = T.hy - T.smy;
                const ptx = c.x + rx * Math.cos(c.kat) - ry * Math.sin(c.kat), pty = c.y + rx * Math.sin(c.kat) + ry * Math.cos(c.kat);
                if (i > 200) maxOdl = Math.max(maxOdl, Math.hypot(ptx - pcx, pty - pcy));
                if (i > 300) maxKat = Math.max(maxKat, Math.abs(c.kat));   // pierwsze 300 klatek: spadanie ze startu (auto i przyczepa)
                assert.ok(Number.isFinite(c.x + c.y + c.kat) && Number.isFinite(a.auto.x + a.auto.y), 'NaN');
            }
            wynik.push({ id: T.dane.id, jechalo: a.auto.x, przyczepaX: T.cialo.x, maxOdl, maxKat, naZiemi: T.kola[0].naZiemi });
            assert.ok(T.cialo.x > 300, 'przyczepa nie jedzie: ' + JSON.stringify(wynik[nr]));
            assert.ok(maxOdl < 8, 'zaczep się rozjechał: ' + JSON.stringify(wynik[nr]));
            assert.ok(maxKat < 0.4, 'przyczepa się przewraca: ' + JSON.stringify(wynik[nr]));
            h.klawisz('ArrowRight', false);
            h.klawisz('F6', true, true); await new Promise((r) => setTimeout(r, 50));
        }
        } finally { h.koniec(); }
    });
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(wyniki.join('\n')); console.log(`\nPrzyczepa (1.5c): ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
