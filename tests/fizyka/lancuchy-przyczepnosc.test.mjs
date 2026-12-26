// Łańcuchy: przyczepność (krok 1.4b): node tests/fizyka/lancuchy-przyczepnosc.test.mjs
// Prawdziwa gra na płaskim lodzie. Sprawdza: łańcuch z mnożnikiem > 1 poprawia rozbieg na lodzie, łańcuch bez wpisu dla danej nawierzchni (i na niej) jest dokładnie jak brak łańcucha (bit w bit),
// mnożnik tylko przedniej osi działa inaczej niż obu osi, wyłączone nawierzchnie (Shift+F9) wyłączają też łańcuch, łańcuch zostaje po wejściu do menu i nowej jeździe.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { uruchom } from './harness.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let ok = 0, zle = 0; const wy = (s) => process.stdout.write(s + '\n');
const test = async (n, f) => { try { await f(); ok++; wy('  ok   ' + n); } catch (e) { zle++; wy('  BŁĄD ' + n + '\n        ' + e.message.split('\n')[0]); } };
const zabudowa = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'dane', 'kola-dane-pojazdow.json'), 'utf8')).samurai;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'autko-lancuchy-'));
for (const f of fs.readdirSync(ROOT)) if (!['tests', 'tereny', '.git', 'docs'].includes(f)) fs.cpSync(path.join(ROOT, f), path.join(tmp, f), { recursive: true });
fs.cpSync(path.join(ROOT, 'tests', 'dane', 'pojazdy-1.0', 'samurai', 'pojazd.json'), path.join(tmp, 'pojazdy', 'samurai', 'pojazd.json'));
const pj = path.join(tmp, 'pojazdy', 'samurai', 'pojazd.json'); const jsonP = JSON.parse(fs.readFileSync(pj, 'utf8')); jsonP.zabudowaKol = zabudowa; fs.writeFileSync(pj, JSON.stringify(jsonP));
fs.writeFileSync(path.join(tmp, 'lod.mjs'), `export const opisTerenu = { nazwa: 'Lód testowy', opis: '', motyw: 'lod', dlugoscM: 100000 };\nexport function wysokoscTerenu() { return 600; }\nexport function rodzajPodloza() { return 'lod'; }\n`);
fs.copyFileSync(path.join(ROOT, 'tests', 'fizyka', 'plaski.mjs'), path.join(tmp, 'plaski.mjs'));
const katalogPlik = path.join(tmp, 'czesci', 'katalog.json'); const katalog = JSON.parse(fs.readFileSync(katalogPlik, 'utf8'));
const ROZ = { felgaCale: [13, 14, 15, 16, 17], szerokoscMm: { min: 100, max: 400 } };
function lancuch(id, przyczepnosc) { fs.writeFileSync(path.join(tmp, 'czesci', id + '.json'), JSON.stringify({ id, slot: 'lancuch', nazwa: id, klasa: 'seria', cena: 10, zlom: 1, pasuje: ['*'], lancuch: { rozmiar: ROZ, przyczepnosc } })); katalog.czesci.push(id); }
lancuch('lan_lod', { lod: 1.65, asfalt: 0.78 }); lancuch('lan_asfalt', { asfalt: 0.78 }); lancuch('lan_pusty', {});
fs.writeFileSync(katalogPlik, JSON.stringify(katalog));
const LOD = path.join(tmp, 'lod.mjs'), PLASKI = path.join(tmp, 'plaski.mjs');

const start = (teren) => uruchom({ root: tmp, pojazd: 'samurai', teren, adres: '?nowyzapis&odblokuj&monety=100000' });
const wMenu = async (h) => { h.klawisz('Escape', true); h.klawisz('Escape', false); h.klatka(); await h.czekaj(); };
const nowaJazda = async (h) => { h.zdarzenie('gra:nowa'); await h.czekaj(); };
async function zalozLancuch(h, id, osie) {
    for (const os of osie) {
        h.zdarzenie('gra:zadanie', { typ: 'kup', czescId: id }); await h.czekaj();
        const inst = Object.values(h.api.gracz.instancje).filter((i) => i.typId === id && !i.zamontowanaW).pop(); assert.ok(inst, 'kupiony łańcuch');
        h.zdarzenie('gra:zadanie', { typ: 'zamontuj', instancjaId: inst.id, os }); await h.czekaj();
        assert.equal(inst.zamontowanaW, 'samurai', `łańcuch ${id} zamontowany na osi ${os}`);
    }
}
async function jazda(h, klatek) { h.klawisz('ArrowRight', true); for (let i = 0; i < klatek; i++) h.klatka(); return { x: h.api.auto.x, vx: h.api.auto.vx, mig: h.migawka() }; }
async function przebieg(teren, id = null, osie = ['przod', 'tyl'], klatek = 400) {
    const h = await start(teren); await wMenu(h); if (id) await zalozLancuch(h, id, osie); await nowaJazda(h); const w = await jazda(h, klatek); h.koniec(); return w;
}

let bez, zLan;
await test('na lodzie łańcuch (×1,65) na obu osiach poprawia rozbieg względem jazdy bez łańcucha', async () => {
    bez = await przebieg(LOD); zLan = await przebieg(LOD, 'lan_lod');
    assert.ok(zLan.x > bez.x * 1.02, `bez łańcucha x=${bez.x.toFixed(1)}, z łańcuchem x=${zLan.x.toFixed(1)}`);
});
await test('łańcuch bez wpisu dla nawierzchni (lub z pustą tabelą) = dokładnie jak brak łańcucha (bit w bit)', async () => {
    const a = await przebieg(LOD, 'lan_asfalt'); const b = await przebieg(LOD, 'lan_pusty');
    assert.equal(a.mig, bez.mig); assert.equal(b.mig, bez.mig);
});
await test('na glebie łańcuch z wpisem tylko dla lodu i asfaltu nie zmienia jazdy (bit w bit)', async () => {
    const a = await przebieg(PLASKI), b = await przebieg(PLASKI, 'lan_lod'); assert.equal(a.mig, b.mig);
});
await test('łańcuch tylko na jednej osi działa słabiej niż na obu i inaczej niż brak', async () => {
    const przod = await przebieg(LOD, 'lan_lod', ['przod']), tyl = await przebieg(LOD, 'lan_lod', ['tyl']);
    assert.notEqual(przod.mig, bez.mig); assert.notEqual(tyl.mig, bez.mig);
    assert.ok(zLan.x >= Math.max(przod.x, tyl.x) - 1e-6, `oba ${zLan.x.toFixed(1)}, przód ${przod.x.toFixed(1)}, tył ${tyl.x.toFixed(1)}`);
});
await test('łańcuch zostaje po wyjściu do menu i nowej jeździe: nadal poprawia rozbieg (porównanie tą samą drogą przez menu)', async () => {
    const dwie = async (id) => { const h = await start(LOD); await wMenu(h); if (id) await zalozLancuch(h, id, ['przod', 'tyl']); await nowaJazda(h); await jazda(h, 50); await wMenu(h); await nowaJazda(h); const w = await jazda(h, 400); h.koniec(); return w; };
    const a = await dwie(null), b = await dwie('lan_lod'); assert.ok(b.x > a.x * 1.02, `bez ${a.x.toFixed(1)}, z łańcuchem ${b.x.toFixed(1)}`);
});
await test('wyłączone nawierzchnie (Shift+F9) wyłączają też łańcuch: jazda jak bez łańcucha', async () => {
    const jazdaF9 = async (id) => { const h = await start(LOD); await wMenu(h); if (id) await zalozLancuch(h, id, ['przod', 'tyl']); await nowaJazda(h); h.klawisz('F9', true, true); h.klawisz('F9', false, true); const w = await jazda(h, 400); h.koniec(); return w; };
    const a = await jazdaF9(null), b = await jazdaF9('lan_lod'); assert.equal(a.mig, b.mig);
});
fs.rmSync(tmp, { recursive: true, force: true });
wy(`\nWynik: ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
