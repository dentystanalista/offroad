// Sprawdzian stabilności bryły nadwozia na prawdziwych trasach: node tests/fizyka/nadwozie-trasy.mjs
// Dla 3 pojazdów × 3 tras przejazd z gazem (2400 klatek) bez i z kolizjami nadwozia. Raportuje: koniec próby, dystans, klatki z kontaktem, maks. wnikanie, NaN.
// Nie porównuje bit w bit (włączona bryła zmienia fizykę tam, gdzie spód dotyka terenu); pilnuje, żeby nic nie "wybuchało".
import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { uruchom } from './harness.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const TERENY = ['teren.js', 'tereny/blotyTeren.js', 'tereny/gorskiPodjazd1.js'];
let zle = 0;
async function bieg(pojazd, teren, kolizje) {
    const h = await uruchom({ root: ROOT, pojazd, teren: teren === 'teren.js' ? null : path.join(ROOT, teren) });
    h.api.kolizjeNadwozia = kolizje; h.klawisz('ArrowRight', true);
    let styk = 0, maxW = 0, nan = false, maxOm = 0, i = 0;
    for (; i < 2400 && h.stan === 'jazda'; i++) {
        h.klatka(); const a = h.api.auto;
        if (!Number.isFinite(a.x + a.y + a.kat)) { nan = true; break; }
        const w = h.api.wnikanie(); if (w > 0) { styk++; if (w > maxW) maxW = w; }
        maxOm = Math.max(maxOm, Math.abs(a.omega));
    }
    const r = { klatek: i, stan: h.stan, powod: h.api.powod(), x: Math.round(h.api.auto.x), styk, maxW, nan, maxOm }; h.koniec(); return r;
}
for (const pojazd of ['Fiat126p', 'UrsusC330', 'samurai']) for (const teren of TERENY) {
    const a = await bieg(pojazd, teren, false), b = await bieg(pojazd, teren, true);
    const flaga = b.nan || b.maxW > 6 || b.maxOm > 3 ? '  <-- PODEJRZANE' : '';
    if (flaga) zle++;
    console.log(`${pojazd.padEnd(10)} ${teren.padEnd(26)} bez: x=${a.x} ${a.stan}/${a.klatek}${a.powod ? ' (' + a.powod + ')' : ''} | z: x=${b.x} ${b.stan}/${b.klatek}${b.powod ? ' (' + b.powod + ')' : ''}, klatek z kontaktem ${b.styk}, maks. wnikanie ${b.maxW.toFixed(2)} px, maks. ω ${b.maxOm.toFixed(2)}${flaga}`);
}
console.log(zle ? `\nPodejrzane przebiegi: ${zle}` : '\nWszystkie przebiegi bez zastrzeżeń'); process.exit(zle ? 1 : 0);
