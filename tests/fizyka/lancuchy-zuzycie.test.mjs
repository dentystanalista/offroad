// Łańcuchy: zużycie i zerwanie (krok 1.4c): node tests/fizyka/lancuchy-zuzycie.test.mjs
// Prawdziwa gra na płaskim asfalcie i lodzie. Sprawdza: łańcuch zużywa się szybciej na asfalcie niż na lodzie, zużyty traci wpływ na przyczepność, szybka jazda po asfalcie zrywa łańcuch
// (komunikat, utrata części bez zwrotu do magazynu), zużycie zostaje w zapisie, bez łańcucha model zużycia się nie zmienia.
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
fs.writeFileSync(path.join(tmp, 'asfalt.mjs'), `export const opisTerenu = { nazwa: 'Asfalt testowy', opis: '', motyw: 'asfalt', dlugoscM: 100000 };\nexport function wysokoscTerenu() { return 600; }\nexport function rodzajPodloza() { return 'asfalt'; }\n`);
fs.writeFileSync(path.join(tmp, 'lod.mjs'), `export const opisTerenu = { nazwa: 'Lód testowy', opis: '', motyw: 'lod', dlugoscM: 100000 };\nexport function wysokoscTerenu() { return 600; }\nexport function rodzajPodloza() { return 'lod'; }\n`);
fs.copyFileSync(path.join(ROOT, 'tests', 'fizyka', 'plaski.mjs'), path.join(tmp, 'plaski.mjs'));
const katalogPlik = path.join(tmp, 'czesci', 'katalog.json'); const katalog = JSON.parse(fs.readFileSync(katalogPlik, 'utf8'));
const ROZ = { felgaCale: [13, 14, 15, 16, 17], szerokoscMm: { min: 100, max: 400 } };
function lancuch(id, przyczepnosc) { fs.writeFileSync(path.join(tmp, 'czesci', id + '.json'), JSON.stringify({ id, slot: 'lancuch', nazwa: id, klasa: 'seria', cena: 10, zlom: 1, pasuje: ['*'], lancuch: { rozmiar: ROZ, przyczepnosc } })); katalog.czesci.push(id); }
const TAB = { lod: 1.65, asfalt: 0.78 };
function lancuchZ(id, extra) { fs.writeFileSync(path.join(tmp, 'czesci', id + '.json'), JSON.stringify({ id, slot: 'lancuch', nazwa: id, klasa: 'seria', cena: 10, zlom: 1, pasuje: ['*'], lancuch: { rozmiar: ROZ, przyczepnosc: TAB, zuzycie: { asfalt: 2, lod: 0.5 }, obciazenie: { asfalt: 2, lod: 0.3 }, ...extra } })); katalog.czesci.push(id); }
lancuchZ('lan_std', {});
fs.writeFileSync(katalogPlik, JSON.stringify(katalog));
const LOD = path.join(tmp, 'lod.mjs'), ASF = path.join(tmp, 'asfalt.mjs');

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


async function sesja(teren, id, klatek, { osie = ['przod', 'tyl'], gaz = true, limitKmh = 35 } = {}) {   // limitKmh: gaz jest puszczany powyżej tej prędkości (jazda spokojna, bez zrywania łańcucha)
    const h = await start(teren); await wMenu(h); if (id) await zalozLancuch(h, id, osie); await nowaJazda(h);
    let wcisniety = false, predkoscMax = 0;
    for (let i = 0; i < klatek; i++) {
        const chce = gaz && Math.abs(h.api.auto.vx) * 4.32 < limitKmh; if (chce !== wcisniety) { h.klawisz('ArrowRight', chce); wcisniety = chce; }
        h.klatka(); const v = Math.abs(h.api.auto.vx); if (v > predkoscMax) predkoscMax = v;
    }
    const l = h.api.uszk.lancuchy; return { h, l, predkoscMax, kmh: predkoscMax * 4.32 };
}
let asfalt;
await test('wolna jazda po asfalcie zużywa łańcuch (bez zerwania); bez łańcucha model łańcuchów milczy', async () => {
    asfalt = await sesja(ASF, 'lan_std', 1500);
    assert.ok(asfalt.l.Dz[0] > 0 && asfalt.l.Dz[1] > 0, `zużycie ${asfalt.l.Dz}`); assert.deepEqual(asfalt.l.zerwany, [false, false]); assert.ok(asfalt.kmh > 20 && asfalt.kmh < 45, `prędkość ${asfalt.kmh.toFixed(0)} km/h`);
    asfalt.h.koniec();
    const b = await sesja(ASF, null, 600); assert.deepEqual(b.l.aktywny, [false, false]); assert.deepEqual(b.l.Dz, [0, 0]); b.h.koniec();
});
await test('na lodzie ten sam łańcuch zużywa się wielokrotnie wolniej niż na asfalcie', async () => {
    const l = await sesja(LOD, 'lan_std', 1500); const dl = l.l.Dz[0]; const da = asfalt.l.Dz[0]; l.h.koniec();
    assert.ok(dl > 0 && dl < da * 0.6, `lód ${dl.toFixed(5)} (v=${l.kmh.toFixed(0)}), asfalt ${da.toFixed(5)} (v=${asfalt.kmh.toFixed(0)})`);
});
const instancjeLancuchow = (h) => Object.values(h.api.gracz.instancje).filter((x) => x.typId === 'lan_std');
await test('szybka jazda po asfalcie zrywa łańcuch: komunikat, utrata części bez zwrotu do magazynu', async () => {
    const h = await start(ASF); await wMenu(h); await zalozLancuch(h, 'lan_std', ['przod', 'tyl']); await nowaJazda(h); h.klawisz('ArrowRight', true);
    let komunikat = '', klatek = 0; for (; klatek < 6000 && !(h.api.uszk.lancuchy.zerwany[0] || h.api.uszk.lancuchy.zerwany[1]); klatek++) { h.klatka(); if (/zerwany/.test(h.api.uszk.komunikat)) komunikat = h.api.uszk.komunikat; }
    const l = h.api.uszk.lancuchy; const os = l.zerwany[0] ? 0 : 1;
    assert.ok(l.zerwany[os], `łańcuch nie pękł w ${klatek} klatek (Pz ${l.Pz}, Dz ${l.Dz}, v ${(Math.abs(h.api.auto.vx) * 4.32).toFixed(0)} km/h)`);
    assert.match(komunikat || h.api.uszk.komunikat, /Łańcuch (tył|przód): zerwany!/);
    for (let i = 0; i < 5; i++) h.klatka();
    assert.equal(h.api.uszk.komunikat.includes('zerwany'), true);
    const zerwane = l.zerwany.filter(Boolean).length;
    await wMenu(h);   // koniec próby: stan zapisany, zerwany łańcuch usunięty
    const slotZ = os === 0 ? 'lancuchTyl' : 'lancuchPrzod', slotD = os === 0 ? 'lancuchPrzod' : 'lancuchTyl';
    const zam = h.api.gracz.pojazdy.samurai.zamontowane;
    assert.equal(h.api.gracz.instancje[zam[slotZ]].typId, 'fabryczna:samurai:' + slotZ, 'oś po zerwaniu ma „bez łańcucha”');
    assert.equal(instancjeLancuchow(h).length, 2 - zerwane, 'zerwane łańcuchy zniknęły (nie wróciły do magazynu), reszta jest nadal');
    assert.ok(instancjeLancuchow(h).every((x) => x.zamontowanaW === 'samurai'), 'żaden łańcuch nie leży w magazynie');
    if (zerwane === 1) assert.equal(h.api.gracz.instancje[zam[slotD]].typId, 'lan_std');
    h.koniec();
});
await test('zużycie łańcucha zostaje w zapisie i wraca po nowej jeździe; nowy łańcuch jest nowy', async () => {
    const h = await start(ASF); await wMenu(h); await zalozLancuch(h, 'lan_std', ['przod']); await nowaJazda(h); h.klawisz('ArrowRight', true); for (let i = 0; i < 1200; i++) h.klatka();
    const dz = h.api.uszk.lancuchy.Dz[1]; assert.ok(dz > 0 && h.api.uszk.lancuchy.zerwany[1] === false, `zużycie ${dz}`);
    await wMenu(h);
    const id = h.api.gracz.pojazdy.samurai.zamontowane.lancuchPrzod; const z = h.api.gracz.instancje[id].zuzycie;
    assert.ok(z && Math.abs(z.dane.Dz - dz) < 1e-9 && Math.abs(z.zdrowie - (1 - dz)) < 1e-9, JSON.stringify(z));
    await nowaJazda(h); assert.ok(Math.abs(h.api.uszk.lancuchy.Dz[1] - dz) < 1e-9, 'po nowej jeździe zużycie zostaje'); assert.equal(h.api.uszk.lancuchy.Dz[0], 0);
    h.koniec();
});
await test('zużyty łańcuch (zużycie 1) nie poprawia przyczepności na lodzie: jazda jak bez łańcucha', async () => {
    const a = await sesja(LOD, null, 400); const ma = a.h.migawka(); a.h.koniec();
    const h = await start(LOD); await wMenu(h); await zalozLancuch(h, 'lan_std', ['przod', 'tyl']); await nowaJazda(h);
    h.api.uszk.lancuchy.Dz[0] = 1; h.api.uszk.lancuchy.Dz[1] = 1; h.klawisz('ArrowRight', true); for (let i = 0; i < 400; i++) h.klatka();
    const x1 = h.api.auto.x; h.koniec();
    const jedna = JSON.parse(ma).a.x; assert.ok(Math.abs(x1 - jedna) / jedna < 0.02, `zużyty ${x1.toFixed(1)}, bez łańcucha ${jedna.toFixed(1)}`);
});
fs.rmSync(tmp, { recursive: true, force: true });
wy(`\nWynik: ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
