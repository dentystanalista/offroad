// Przyczepa 1.5c (prototyp): zaczep + koło przyczepy w pętli gry. node tests/fizyka/przyczepa-zaczep.test.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { uruchom } from './harness.mjs';
import { wzmocnieniaZaczepu, odwrotnoscMasyPunktu, silaZaczepu, momentOgranicznikaZaczepu, KAT_ZACZEPU_MAX } from '../../przyczepy.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let ok = 0, zle = 0; const wyniki = [];
const test = async (n, f) => { try { await f(); ok++; wyniki.push('  ok   ' + n); } catch (e) { zle++; wyniki.push('  BŁĄD ' + n + '\n        ' + e.message.split('\n')[0]); } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'plaski-')); const PLASKI = path.join(tmp, 'plaski.mjs');
fs.writeFileSync(PLASKI, "export function wysokoscTerenu(x) { return 400; }\nexport function rodzajPodloza(x) { return 'gleba'; }\nexport const opisTerenu = { nazwa: 'plaski', opis: '', motyw: 'gleba', dlugoscM: 2000 };\n");

await test('wzmocnienia zaczepu: pełna macierz daje dokładnie ω i ζ we wszystkich trybach (M_red⁻¹·K = ω²·I)', () => {
    const P = { m: 9, I: 1300, rx: -34, ry: 1 }, R = { m: 6.8, I: 20240, rx: 127, ry: -5 };
    const w = wzmocnieniaZaczepu(P, R, 8, 0.8);
    const p = odwrotnoscMasyPunktu(P.m, P.I, P.rx, P.ry), r = odwrotnoscMasyPunktu(R.m, R.I, R.rx, R.ry);
    const a = p.a + r.a, b = p.b + r.b, d = p.d + r.d;   // M_red⁻¹ = [[a,b],[b,d]]
    assert.ok(Math.abs(a * w.kxx + b * w.kxy - 64) < 1e-9 && Math.abs(b * w.kxx + d * w.kxy) < 1e-9 && Math.abs(b * w.kxy + d * w.kyy - 64) < 1e-9);
    assert.ok(Math.abs(w.cxx / w.kxx - 2 * 0.8 / 8) < 1e-12 && Math.abs(w.cyy / w.kyy - 2 * 0.8 / 8) < 1e-12);
    const o = silaZaczepu({ x: 0, y: 0, vx: 0, vy: 0 }, { x: 1, y: -2, vx: 0.1, vy: 0 }, w, { fx: 0, fy: 0 });
    assert.ok(Number.isFinite(o.fx + o.fy) && o.fx < 0);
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
// regresja 1.5c-3: przyczepa włączona jeszcze w locie (spadanie ze startu) nie może rozbiegać fizyki, także ciężka rolnicza z długim dyszlem
await test('Ursus: każda z 4 przyczep włączona w locie (klatka 0 i 60) po upadku jedzie stabilnie', async () => {
    for (let nr = 0; nr < 4; nr++) for (const wlacz of [0, 60]) {
        const h = await uruchom({ root: ROOT, pojazd: 'UrsusC330', teren: PLASKI, pojazdyZrodlo: null });
        try {
            const a = h.api; h.klawisz('ArrowRight', true); let T = a.przyczepa, zle = -1;
            for (let i = 0; i < 900; i++) {
                if (i === wlacz) for (let j = 0; j <= nr; j++) await a.przelaczPrzyczepe();
                h.klatka();
                if (i >= wlacz && !(Math.abs(T.cialo.kat) + Math.abs(a.auto.kat) < 40 && Number.isFinite(T.cialo.x + T.cialo.y))) { zle = i; break; }
            }
            assert.equal(zle, -1, `${T.komunikat}, włączona w klatce ${wlacz}: rozbieżność w klatce ${zle}`);
            assert.ok(Math.abs(T.cialo.kat) < 0.4, 'kąt przyczepy po ustaniu ' + T.cialo.kat);
        } finally { h.koniec(); }
    }
});
fs.rmSync(tmp, { recursive: true, force: true });
console.log(wyniki.join('\n')); console.log(`\nPrzyczepa (1.5c): ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
