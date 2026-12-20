// Opony jako części z rozmiarem (krok 1.2a-2): node tests/fizyka/opony-czesci.test.mjs
// Sprawdza: (1) opona z jawnymi parametrami równymi fabrycznym daje identyczny przebieg bit w bit, (2) większa opona zmienia geometrię osi, prześwit i przyspieszenie zgodnie z fizyką,
// (3) niepasująca opona jest odrzucana przy montażu, (4) obrys nadwozia zostaje odniesiony do kół seryjnych.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { uruchom } from './harness.mjs';
import { geometria, PARAMETRY_OPONY } from '../../kola.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let ok = 0, zle = 0; const wy = (s) => process.stdout.write(s + '\n');   // harness wycisza console.* do końca przebiegu, więc piszemy wprost na stdout
const test = async (n, f) => { try { await f(); ok++; wy('  ok   ' + n); } catch (e) { zle++; wy('  BŁĄD ' + n + '\n        ' + e.message.split('\n')[0]); } };
const zabudowa = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'dane', 'kola-dane-pojazdow.json'), 'utf8')).samurai;
const R = (szerokoscMm, profilProc, felgaCale) => ({ szerokoscMm, profilProc, felgaCale });

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'autko-opony-'));
for (const f of fs.readdirSync(ROOT)) if (!['tests', 'tereny', '.git', 'docs'].includes(f)) fs.cpSync(path.join(ROOT, f), path.join(tmp, f), { recursive: true });
fs.cpSync(path.join(ROOT, 'tests', 'dane', 'pojazdy-1.0', 'samurai', 'pojazd.json'), path.join(tmp, 'pojazdy', 'samurai', 'pojazd.json'));
const pj = path.join(tmp, 'pojazdy', 'samurai', 'pojazd.json'); const jsonP = JSON.parse(fs.readFileSync(pj, 'utf8')); jsonP.zabudowaKol = zabudowa; fs.writeFileSync(pj, JSON.stringify(jsonP));
fs.copyFileSync(path.join(ROOT, 'tests', 'fizyka', 'plaski.mjs'), path.join(tmp, 'plaski.mjs'));
const katalogPlik = path.join(tmp, 'czesci', 'katalog.json'); const katalog = JSON.parse(fs.readFileSync(katalogPlik, 'utf8'));
function dodajCzesc(id, slot, extra) { fs.writeFileSync(path.join(tmp, 'czesci', id + '.json'), JSON.stringify({ id, slot, nazwa: id, klasa: 'seria', cena: 10, zlom: 1, pasuje: ['*'], ...extra })); katalog.czesci.push(id); }
const RODZINA = { rozmiarRef: R(205, 70, 15), przyczepnosc: 3, przyczepnoscSlizgowa: 3, oporToczeniaOpony: 0.005, cisnienieOpony: 2, wspSztywnosciOpony: 0.0056, wplywStykuNaPrzyczepnosc: 0.3, momentBezwladnosciKola: 26.444474, dlugoscStykuOdniesienia: 16, sztywnoscFelgi: 1.769507 };
const duza = R(215, 75, 15), zaDuza = R(235, 75, 15), nie15 = R(205, 70, 16);
for (const [nm, r] of [['duza', duza], ['zaduza', zaDuza], ['felga16', nie15]]) for (const [sl, n] of [['oponaTyl', 'tyl'], ['oponaPrzod', 'przod']]) dodajCzesc(`test_${nm}_${n}`, sl, { rozmiar: r, rodzina: RODZINA });
fs.writeFileSync(katalogPlik, JSON.stringify(katalog));
const PLASKI = path.join(tmp, 'plaski.mjs');

async function start(opcje = {}) { return uruchom({ root: tmp, pojazd: 'samurai', teren: PLASKI, adres: '?nowyzapis&odblokuj&monety=100000', ...opcje }); }
async function wMenu(h) { h.klawisz('Escape', true); h.klawisz('Escape', false); h.klatka(); await h.czekaj(); }   // garaż i sklep działają tylko poza jazdą
async function nowaJazda(h) { h.zdarzenie('gra:nowa'); await h.czekaj(); }
async function zamontuj(h, id) {
    let wyn = null; const nas = (e) => { wyn = e.detail; }; h.okno.addEventListener('gra:zadanie-wynik', nas);
    h.zdarzenie('gra:zadanie', { typ: 'kup', czescId: id }); await h.czekaj(); h.okno.removeEventListener('gra:zadanie-wynik', nas);
    const inst = Object.values(h.api.gracz.instancje).filter((i) => i.typId === id && !i.zamontowanaW).pop(); assert.ok(inst, `kupiona część w magazynie: ${id} (wynik: ${JSON.stringify(wyn)}, monety ${h.api.gracz.monety})`);
    h.zdarzenie('gra:zadanie', { typ: 'zamontuj', instancjaId: inst.id }); await h.czekaj();
    return h.api.gracz.pojazdy.samurai.zamontowane[Object.keys(h.api.gracz.pojazdy.samurai.zamontowane).find((k) => h.api.gracz.pojazdy.samurai.zamontowane[k] === inst.id)] === inst.id || false;
}
async function jazda(h, klatek, gaz = true) { if (gaz) h.klawisz('ArrowRight', true); for (let i = 0; i < klatek; i++) h.klatka(); return { x: h.api.auto.x, vx: h.api.auto.vx, y: h.api.auto.y, mig: h.migawka() }; }

await test('opona z jawnymi parametrami równymi fabrycznym = identyczny przebieg jak opona fabryczna (bit w bit)', async () => {
    const h0 = await start(); const fabr = { tyl: h0.api.kola[0].p, przod: h0.api.kola[1].p }; await wMenu(h0); await nowaJazda(h0);   // ta sama droga przez menu co w przebiegu z częściami
    const a = await jazda(h0, 500); h0.koniec();
    const par = (p) => Object.fromEntries(PARAMETRY_OPONY.filter((k) => Number.isFinite(p[k])).map((k) => [k, p[k]]));
    dodajCzesc('test_jawna_tyl', 'oponaTyl', { rozmiar: R(205, 70, 15), parametry: par(fabr.tyl) }); dodajCzesc('test_jawna_przod', 'oponaPrzod', { rozmiar: R(205, 70, 15), parametry: par(fabr.przod) });
    fs.writeFileSync(katalogPlik, JSON.stringify(katalog));
    const h1 = await start(); await wMenu(h1); await zamontuj(h1, 'test_jawna_tyl'); await zamontuj(h1, 'test_jawna_przod'); await nowaJazda(h1);
    assert.ok(h1.api.gracz.pojazdy.samurai.zamontowane.oponaTyl && h1.api.gracz.instancje[h1.api.gracz.pojazdy.samurai.zamontowane.oponaTyl].typId === 'test_jawna_tyl', 'część zamontowana');
    const b = await jazda(h1, 500); h1.koniec();
    assert.equal(a.mig, b.mig);
});
let stock, duzaWynik;
await test('większa opona (215/75 R15): promień osi z rozmiaru, obrys odniesiony do kół seryjnych, auto stoi wyżej o różnicę promieni', async () => {
    const h0 = await start(); await jazda(h0, 400, false);
    stock = { r: h0.api.kola[0].p.promienKola, przes: h0.api.obrys().przeswit, mierz: h0.api.przeswit(), y: h0.api.auto.y }; h0.koniec();
    const h = await start(); await wMenu(h); await zamontuj(h, 'test_duza_tyl'); await zamontuj(h, 'test_duza_przod'); await nowaJazda(h); await jazda(h, 400, false);
    const g = geometria(duza);
    duzaWynik = { r: h.api.kola[0].p.promienKola, rp: h.api.kola[1].p.promienKola, przes: h.api.obrys().przeswit, mierz: h.api.przeswit(), y: h.api.auto.y };
    h.koniec();
    assert.ok(Math.abs(duzaWynik.r - g.promienKola) < 1e-9 && Math.abs(duzaWynik.rp - g.promienKola) < 1e-9, `promień osi ${duzaWynik.r} vs ${g.promienKola}`);
    assert.equal(duzaWynik.przes, stock.przes, 'prześwit nominalny (obrys) bez zmian: liczony dla kół seryjnych');
    const dr = g.promienKola - stock.r; const wzrost = duzaWynik.mierz - stock.mierz;
    assert.ok(Math.abs(wzrost - dr) < 1.5, `zmierzony prześwit rośnie o ${wzrost.toFixed(2)} px, a promień o ${dr.toFixed(2)} px`);
});
await test('większa opona = wyższe przełożenie: wolniejszy rozbieg (siła na gruncie ~ 1/promień), ta sama maks. prędkość obrotowa silnika', async () => {
    const h0 = await start(); const a = await jazda(h0, 150); h0.koniec();
    const h = await start(); await wMenu(h); await zamontuj(h, 'test_duza_tyl'); await zamontuj(h, 'test_duza_przod'); await nowaJazda(h); const b = await jazda(h, 150); h.koniec();
    assert.ok(b.vx < a.vx, `po 150 klatkach: seryjna ${a.vx.toFixed(3)}, większa ${b.vx.toFixed(3)}`);
});
await test('opona za duża (235/75 R15) i opona na inną felgę (205/70 R16) są odrzucane przy montażu, auto zostaje na seryjnych', async () => {
    const h = await start(); await wMenu(h);
    const przed = JSON.stringify(h.api.gracz.pojazdy.samurai.zamontowane);
    for (const id of ['test_zaduza_tyl', 'test_felga16_tyl', 'test_zaduza_przod']) {
        h.zdarzenie('gra:zadanie', { typ: 'kup', czescId: id }); await h.czekaj();
        const inst = Object.values(h.api.gracz.instancje).filter((i) => i.typId === id).pop();
        h.zdarzenie('gra:zadanie', { typ: 'zamontuj', instancjaId: inst.id }); await h.czekaj();
        assert.equal(inst.zamontowanaW, null, id + ' nie powinna się zamontować');
    }
    assert.equal(JSON.stringify(h.api.gracz.pojazdy.samurai.zamontowane), przed);
    const r = h.api.kola[0].p.promienKola; h.koniec(); assert.equal(r, stock.r);
});
await test('1.2b: komplet felga + opona 16″ (części ogólne) założony na przód zmienia geometrię tylko przedniej osi', async () => {
    dodajCzesc('test_g_op16', 'opona', { rozmiar: R(205, 70, 16), rodzina: RODZINA });
    dodajCzesc('test_g_fe16', 'felga', { rozmiar: { felgaCale: 16 } });
    fs.writeFileSync(katalogPlik, JSON.stringify(katalog));
    const h = await start(); await wMenu(h);
    const kup = async (id) => { h.zdarzenie('gra:zadanie', { typ: 'kup', czescId: id }); await h.czekaj(); return Object.values(h.api.gracz.instancje).filter((i) => i.typId === id).pop().id; };
    const o = await kup('test_g_op16'), f = await kup('test_g_fe16');
    let wyn = null; const nas = (e) => { wyn = e.detail; }; h.okno.addEventListener('gra:zadanie-wynik', nas);
    h.zdarzenie('gra:zadanie', { typ: 'zamontuj', instancjaId: f, os: 'przod' }); await h.czekaj();
    assert.equal(wyn.ok, false, 'sama felga 16″ na oponę 15″ nie przechodzi');
    h.zdarzenie('gra:zadanie', { typ: 'zamontuj-kolo', felgaInstancjaId: f, oponaInstancjaId: o, os: 'przod' }); await h.czekaj(); h.okno.removeEventListener('gra:zadanie-wynik', nas);
    assert.equal(wyn.ok, true, JSON.stringify(wyn));
    await nowaJazda(h); h.klatka(3);
    const g = geometria(R(205, 70, 16));
    const rP = h.api.kola[1].p.promienKola, rT = h.api.kola[0].p.promienKola; h.koniec();
    assert.ok(Math.abs(rP - g.promienKola) < 1e-9, `przód ${rP} vs ${g.promienKola}`); assert.equal(rT, stock.r, 'tył bez zmian');
});
fs.rmSync(tmp, { recursive: true, force: true });
wy(`\nWynik: ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
