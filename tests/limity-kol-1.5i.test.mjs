// Testy 1.5i: limity kół (zabudowaKol) w prawdziwych plikach pojazdów: wartości z tabeli ChatGPT i spójność z katalogiem opon. Uruchomienie: node tests/limity-kol-1.5i.test.mjs
import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { sprawdzZabudoweKol, czyPasuje } from '../kola.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const czytaj = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
let ok = 0, zle = 0; const test = (n, f) => { try { f(); ok++; console.log('  ok  ', n); } catch (e) { zle++; console.log('  BŁĄD', n, '\n       ', e.message.split('\n').slice(0, 6).join('\n        ')); } };
const zab = (m) => sprawdzZabudoweKol(czytaj(`pojazdy/${m}/pojazd.json`).zabudowaKol);
const opony = czytaj('czesci/katalog.json').czesci.map((id) => czytaj(`czesci/${id}.json`)).filter((t) => t.slot === 'opona' && t.rozmiar);
const najnizszyLift = (k, r, os) => { for (const lc of [0, 5, 8, 10]) if (czyPasuje(r, k, os, { lift: lc > 0, liftCm: lc }).ok) return lc; return null; };

test('wartości z tabeli: Fiat 530/145, Samurai 700/215, Ursus tył 1300/330', () => {
    for (const os of ['przod', 'tyl']) {
        assert.deepEqual(zab('Fiat126p').nadkole[os], { maxSrednicaMm: 530, maxSzerokoscMm: 145 });
        assert.deepEqual(zab('samurai').nadkole[os], { maxSrednicaMm: 700, maxSzerokoscMm: 215 });
    }
    assert.deepEqual(zab('UrsusC330').nadkole.tyl, { maxSrednicaMm: 1300, maxSzerokoscMm: 330 });
});
test('Ursus: przód ma osobny, mniejszy limit niż tył (opona tylna nie wejdzie na przód)', () => {
    const k = zab('UrsusC330'); assert.ok(k.nadkole.przod.maxSrednicaMm < 800);
    const tylna = opony.find((t) => t.id === 'opona_fabryczna_ursus_c330_tyl'); assert.equal(najnizszyLift(k, tylna.rozmiar, 'przod'), null);
});
test('opony fabryczne każdego pojazdu mieszczą się bez liftu', () => {
    for (const [m, ids] of Object.entries({ Fiat126p: ['opona_fabryczna_fiat126p'], samurai: ['opona_fabryczna_samurai'], UrsusC330: ['opona_fabryczna_ursus_c330_przod', 'opona_fabryczna_ursus_c330_tyl'] })) {
        const k = zab(m);
        for (const id of ids) { const t = opony.find((x) => x.id === id); const os = id.endsWith('przod') ? ['przod'] : id.endsWith('tyl') ? ['tyl'] : ['przod', 'tyl']; for (const o of os) assert.equal(najnizszyLift(k, t.rozmiar, o), 0, `${m}: ${id} na osi ${o}`); }
    }
});
test('Fiat i Samurai: każda opona katalogu da się założyć najpóźniej z liftem 5 cm', () => {
    for (const m of ['Fiat126p', 'samurai']) { const k = zab(m);
        for (const t of opony.filter((x) => x.pasuje.includes(m))) for (const os of ['przod', 'tyl']) { const l = najnizszyLift(k, t.rozmiar, os); assert.ok(l !== null && l <= 5, `${m}: ${t.id} (${os}) lift=${l}`); } }
});
test('Ursus: każda opona katalogu pasuje na swoją oś, poza znanym wyjątkiem 13.6-28 (345 mm > 330 mm)', () => {
    const k = zab('UrsusC330'), niepasujace = [];
    for (const t of opony.filter((x) => x.pasuje.includes('UrsusC330'))) {
        const os = t.id.includes('_przod') ? 'przod' : 'tyl'; if (najnizszyLift(k, t.rozmiar, os) === null) niepasujace.push(t.id);
    }
    assert.deepEqual(niepasujace, ['opona_ursus_tyl_136_28_jodelka']);
});
console.log(`\nLimity kół 1.5i: ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
