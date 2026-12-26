// Łańcuchy (krok 1.4f): dane 6 części z katalogu. node tests/lancuchy-1.4f.test.mjs
// Katalog wczytuje się bez błędów, rozmiary S/M/L/XL pasują do opon z gry, montaż na Samuraju (205/70 R15 ≈ 668 mm) działa tylko dla XL.
import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import * as SG from '../stanGracza.js';
import { sprawdzZabudoweKol } from '../kola.js';
import { czyPasujeLancuch } from '../lancuchy.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let ok = 0, zle = 0; const test = (n, f) => { try { f(); ok++; console.log('  ok  ', n); } catch (e) { zle++; console.log('  BŁĄD', n, '\n       ', e.message.split('\n')[0]); } };
const ids = JSON.parse(fs.readFileSync(path.join(ROOT, 'czesci', 'katalog.json'), 'utf8')).czesci;
const katalog = SG.utworzKatalog(ids.map((id) => JSON.parse(fs.readFileSync(path.join(ROOT, 'czesci', id + '.json'), 'utf8'))));
const bloki = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'dane', 'zabudowa-1.2d.json'), 'utf8'));
const zab = Object.fromEntries(Object.entries(bloki).map(([k, v]) => [k, sprawdzZabudoweKol(v)]));
const opcje = { kola: (pid) => (zab[pid] ? { zabudowaKol: zab[pid], felgaCale: null } : null) };
const LAN = ['chain_s', 'chain_m', 'chain_l', 'chain_xl', 'chain_terenowe_l', 'chain_terenowe_xl'];
const typ = (id) => katalog.typy.get(id);

test('wszystkie 6 łańcuchów jest w katalogu, bez błędów, ze wszystkimi tabelami po 8 nawierzchni', () => {
    assert.deepEqual(katalog.bledy, []);
    for (const id of LAN) { const t = typ(id); assert.ok(t && t.rodzaj === 'lancuch', id); assert.ok(t.wSklepie, id + ' w sklepie');
        for (const tab of ['przyczepnosc', 'oporToczenia', 'drgania', 'zuzycie', 'obciazenie']) assert.equal(Object.keys(t.lancuch[tab]).length, 8, `${id}.${tab}`);
        assert.ok(t.lancuch.masaKg > 0 && t.lancuch.wytrzymalosc > 0 && t.cena > 0, id); }
});
test('klasy i wytrzymałość: terenowe są wytrzymalsze od lekkich i mają większy opór oraz drgania na asfalcie', () => {
    const l = typ('chain_l').lancuch, t = typ('chain_terenowe_l').lancuch;
    assert.ok(t.wytrzymalosc > l.wytrzymalosc); assert.ok(t.oporToczenia.asfalt > l.oporToczenia.asfalt); assert.ok(t.drgania.asfalt > l.drgania.asfalt);
    assert.ok(t.przyczepnosc.lod > l.przyczepnosc.lod && t.przyczepnosc.asfalt < l.przyczepnosc.asfalt);
    assert.ok(Math.max(...LAN.map((id) => Math.max(...Object.values(typ(id).lancuch.drgania)))) <= 1.5, 'drgania mieszczą się w limicie amplitudy (px)');
});
test('pokrycie (informacyjnie): wypisuje opony z katalogu, na które nie pasuje żaden lekki łańcuch', () => {
    const bez = [];
    for (const t of katalog.typy.values()) if (t.rodzaj === 'opona' && t.opona && t.opona.rozmiar) {
        const r = t.opona.rozmiar; const p = LAN.filter((id) => !id.includes('teren') && czyPasujeLancuch(typ(id).lancuch, r).ok);
        if (!p.length) bez.push(`${t.id} ${r.szerokoscMm}/${r.profilProc} R${r.felgaCale}`);
    }
    if (bez.length) console.log('        opony bez łańcucha:', bez.join('; '));
});
test('Samuraj (205/70 R15): montaż XL i terenowego XL działa, S/M/L i terenowy L są odrzucone z powodem w mm', () => {
    const s = SG.nowyStanGracza({ monety: 1e6, pojazdStartowy: 'samurai' });
    for (const id of LAN) {
        const k = SG.kup(s, katalog, id); assert.ok(k.ok, k.blad);
        const w = SG.zamontuj(s, katalog, 'samurai', k.instancjaId, { ...opcje, os: 'przod' });
        if (id.endsWith('xl')) { assert.ok(w.ok, id + ': ' + w.blad); SG.zamontuj(s, katalog, 'samurai', SG.kup(s, katalog, 'chain_xl').instancjaId, { ...opcje, os: 'tyl' }); }
        else { assert.ok(!w.ok, id + ' nie powinien pasować'); assert.match(w.blad, /średnica opony 668 mm/); }
    }
});
console.log(`\nWynik: ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
