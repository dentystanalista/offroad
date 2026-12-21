// Zestaw podnoszący i masa kół w prawdziwej grze (krok 1.2d): node tests/fizyka/lift-masa.test.mjs
// (1) lift 5/8/10 cm podnosi obrys nadwozia o liftCm/2 px, zawieszenie i wysokość środka masy bez zmian, (2) masa koła skaluje moment bezwładności osi, koło fabryczne zostaje bez zmian.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { uruchom } from './harness.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let ok = 0, zle = 0; const wy = (s) => process.stdout.write(s + '\n');
const test = async (n, f) => { try { await f(); ok++; wy('  ok   ' + n); } catch (e) { zle++; wy('  BŁĄD ' + n + '\n        ' + e.message.split('\n')[0]); } };
const zab = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'dane', 'zabudowa-1.2d.json'), 'utf8'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'autko-lift-'));
for (const f of fs.readdirSync(ROOT)) if (!['tests', 'tereny', '.git', 'docs'].includes(f)) fs.cpSync(path.join(ROOT, f), path.join(tmp, f), { recursive: true });
for (const p of ['samurai']) { const pj = path.join(tmp, 'pojazdy', p, 'pojazd.json'); const j = JSON.parse(fs.readFileSync(pj, 'utf8')); j.zabudowaKol = zab[p]; fs.writeFileSync(pj, JSON.stringify(j)); }
fs.copyFileSync(path.join(ROOT, 'tests', 'fizyka', 'plaski.mjs'), path.join(tmp, 'plaski.mjs'));
const PLASKI = path.join(tmp, 'plaski.mjs');
const start = () => uruchom({ root: tmp, pojazd: 'samurai', teren: PLASKI, adres: '?nowyzapis&odblokuj&monety=100000' });
async function wMenu(h) { h.klawisz('Escape', true); h.klawisz('Escape', false); h.klatka(); await h.czekaj(); }
async function nowaJazda(h) { h.zdarzenie('gra:nowa'); await h.czekaj(); }
async function kup(h, id) { h.zdarzenie('gra:zadanie', { typ: 'kup', czescId: id }); await h.czekaj(); return Object.values(h.api.gracz.instancje).filter((i) => i.typId === id && !i.zamontowanaW).pop().id; }
async function zad(h, z) { let w = null; const n = (e) => { w = e.detail; }; h.okno.addEventListener('gra:zadanie-wynik', n); h.zdarzenie('gra:zadanie', z); await h.czekaj(); h.okno.removeEventListener('gra:zadanie-wynik', n); return w; }
const spoczynek = async (h) => { for (let i = 0; i < 400; i++) h.klatka(); return { przes: h.api.obrys().przeswit, mierz: h.api.przeswit(), y: h.api.auto.y, d: h.api.kola[0].p.dlugoscSprezyny, I: [h.api.kola[0].p.momentBezwladnosciKola, h.api.kola[1].p.momentBezwladnosciKola] }; };

let baza;
await test('bez zestawu: stan odniesienia (prześwit, wysokość środka masy)', async () => { const h = await start(); baza = await spoczynek(h); h.koniec(); assert.ok(baza.przes > 0); });
for (const cm of [5, 8, 10]) await test(`lift ${cm} cm: obrys i prześwit +${cm / 2} px, zawieszenie i środek masy bez zmian`, async () => {
    const h = await start(); await wMenu(h);
    const id = await kup(h, `lift_${cm}cm`); const w = await zad(h, { typ: 'zamontuj', instancjaId: id }); assert.ok(w.ok, JSON.stringify(w));
    await nowaJazda(h); const l = await spoczynek(h); h.koniec();
    assert.ok(Math.abs(l.przes - (baza.przes + cm / 2)) < 1e-9, `przeswit ${l.przes} vs ${baza.przes + cm / 2}`);
    assert.ok(Math.abs(l.mierz - (baza.mierz + cm / 2)) < 0.4, `zmierzony ${l.mierz} vs ${baza.mierz + cm / 2}`);
    assert.ok(Math.abs(l.y - baza.y) < 1e-6, `środek masy ${l.y} vs ${baza.y}`); assert.equal(l.d, baza.d);
});
await test('masa koła: lekka felga alu (tył) zmniejsza moment bezwładności tylnej osi, przód bez zmian; komplet fabryczny nie zmienia niczego', async () => {
    const h = await start(); await wMenu(h);
    const op = await kup(h, 'opona_samurai_205_70_r15_mt'), fe = await kup(h, 'felga_alu_15');
    const w = await zad(h, { typ: 'zamontuj-kolo', felgaInstancjaId: fe, oponaInstancjaId: op, os: 'tyl' }); assert.ok(w.ok, JSON.stringify(w));
    await nowaJazda(h); const l = await spoczynek(h); h.koniec();
    assert.ok(l.I[0] < baza.I[0] && l.I[0] > 0.5 * baza.I[0], `tył ${l.I[0]} vs ${baza.I[0]}`); assert.equal(l.I[1], baza.I[1]);
});
await test('nie da się zdjąć liftu, gdy zamontowana opona wymaga większego nadkola (komunikat po polsku)', async () => {
    const h = await start(); await wMenu(h);
    const l5 = await kup(h, 'lift_5cm'); const w0 = await zad(h, { typ: 'zamontuj', instancjaId: l5 }); assert.ok(w0.ok);
    const op = await kup(h, 'opona_samurai_235_75_r15_mt'), fe = await kup(h, 'felga_stalowa_15');
    assert.ok((await zad(h, { typ: 'zamontuj-kolo', felgaInstancjaId: fe, oponaInstancjaId: op, os: 'przod' })).ok);
    const zdjety = Object.values(h.api.gracz.instancje).find((i) => i.typId === 'fabryczna:samurai:lift' && !i.zamontowanaW);
    const w = await zad(h, { typ: 'zamontuj', instancjaId: zdjety.id }); h.koniec();
    assert.equal(w.ok, false); assert.match(w.blad, /zestawu podnoszącego/);
});
wy(`\nWynik: ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
