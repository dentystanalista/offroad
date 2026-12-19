// Test A/B fizyki: ten sam scenariusz (pojazd × trasa × skrypt wejść) musi dać identyczny przebieg co wersja odniesienia, bit w bit.
//   node tests/fizyka/ab.mjs                 porównanie z zapisanym odniesieniem (tests/dane/fizyka-odniesienie.json)
//   node tests/fizyka/ab.mjs --zapisz        zapisanie odniesienia z bieżącego kodu (uruchom na wersji, która ma być wzorcem, np. 1.0)
//   node tests/fizyka/ab.mjs --baza <folder> porównanie na żywo z inną kopią gry (np. folder 1.0)
// Odciski (skróty SHA-1 stanu fizyki) są liczone co KROK klatek i na końcu; pierwsza różnica jest raportowana z numerem klatki.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { uruchom } from './harness.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PLIK = path.join(ROOT, 'tests', 'dane', 'fizyka-odniesienie.json');
const KROK = 30;
const POJAZDY = ['Fiat126p', 'UrsusC330', 'samurai'];
const TERENY = ['teren.js', 'tereny/blotyTeren.js', 'tereny/gorskiPodjazd1.js'];

// Skrypty wejść: lista [klatka, klawisz, wciśnięty]. Wszystkie kończą się po DLUGOSC klatek lub końcu próby.
const SKRYPTY = {
    gaz: { dlugosc: 2400, wej: [[0, 'ArrowRight', true]] },
    biegi: { dlugosc: 3000, wej: [[0, 'ArrowRight', true], [60, 'T', true], [61, 'T', false], [200, 'e', true], [201, 'e', false], [420, 'e', true], [421, 'e', false],
        [900, 'q', true], [901, 'q', false], [1200, 'z', true], [1201, 'z', false], [1500, 'x', true], [1501, 'x', false], [1560, 'e', true], [1561, 'e', false],
        [2100, 'ArrowRight', false], [2300, 'ArrowRight', true]] },
    hamulec: { dlugosc: 2400, wej: [[0, 'ArrowRight', true], [600, 'ArrowRight', false], [610, ' ', true], [900, ' ', false], [1000, 'ArrowRight', true],
        [1400, ' ', true], [1500, ' ', false], [1700, 'ArrowDown', true], [1900, 'ArrowDown', false]] },
    wsteczny: { dlugosc: 2400, wej: [[0, 'ArrowRight', true], [400, 'ArrowRight', false], [500, 'ArrowLeft', true], [1100, 'ArrowLeft', false], [1200, 'ArrowRight', true]] },
    ogranicznik: { dlugosc: 2400, wej: [[0, '9', true], [1, '9', false], [2, 'ArrowRight', true], [1200, '8', true], [1201, '8', false], [1800, '0', true], [1801, '0', false]] }
};

async function scenariusz(root, pojazd, teren, skrypt) {
    const h = await uruchom({ root, pojazd, teren: teren === 'teren.js' ? null : path.join(root, teren) });
    const s = SKRYPTY[skrypt], wej = [...s.wej]; const odciski = [];
    let i = 0;
    const odcisk = () => crypto.createHash('sha1').update(h.migawka()).digest('hex').slice(0, 12);
    for (; i < s.dlugosc && h.stan === 'jazda'; i++) {
        while (wej.length && wej[0][0] === i) { const [, k, w] = wej.shift(); h.klawisz(k, w); }
        h.klatka();
        if (i % KROK === 0) odciski.push(odcisk());
    }
    odciski.push('koniec:' + i + ':' + h.stan + ':' + odcisk());
    h.koniec();
    return odciski;
}
async function wszystkie(root, log) {
    const wynik = {};
    for (const p of POJAZDY) for (const t of TERENY) for (const sk of Object.keys(SKRYPTY)) {
        const id = `${p}|${t}|${sk}`; wynik[id] = await scenariusz(root, p, t, sk);
        if (log) log(id, wynik[id].at(-1));
    }
    return wynik;
}
function porownaj(a, b) {
    const zle = [];
    for (const id of Object.keys(a)) {
        const x = a[id], y = b[id];
        if (!y) { zle.push(`${id}: brak w drugim zestawie`); continue; }
        const n = Math.max(x.length, y.length); let pierwsza = -1;
        for (let i = 0; i < n; i++) if (x[i] !== y[i]) { pierwsza = i; break; }
        if (pierwsza >= 0) zle.push(`${id}: różnica od odcisku nr ${pierwsza} (klatka ~${pierwsza * KROK}): ${x[pierwsza]} ≠ ${y[pierwsza]}`);
    }
    return zle;
}

const arg = process.argv.slice(2);
const log = (id, k) => console.log('  ', id.padEnd(48), k);
if (arg.includes('--zapisz')) {
    const w = await wszystkie(ROOT, log); fs.mkdirSync(path.dirname(PLIK), { recursive: true });
    fs.writeFileSync(PLIK, JSON.stringify({ krok: KROK, wynik: w })); console.log('Zapisano odniesienie:', PLIK, Object.keys(w).length, 'scenariuszy');
} else {
    let baza;
    const ib = arg.indexOf('--baza');
    if (ib >= 0) { console.log('Odniesienie: bieżący przebieg w', arg[ib + 1]); baza = await wszystkie(path.resolve(arg[ib + 1])); }
    else { baza = JSON.parse(fs.readFileSync(PLIK, 'utf8')).wynik; console.log('Odniesienie: zapisane w', path.relative(ROOT, PLIK)); }
    const nowy = await wszystkie(ROOT, log);
    const zle = porownaj(baza, nowy);
    console.log(zle.length ? `\nRÓŻNICE (${zle.length}):\n` + zle.join('\n') : `\nWynik: wszystkie ${Object.keys(nowy).length} scenariuszy identyczne bit w bit.`);
    process.exit(zle.length ? 1 : 0);
}
