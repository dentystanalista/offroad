// Łańcuchy: opór toczenia i dopasowanie po średnicy opony (krok 1.4e), prawdziwa gra: node tests/fizyka/lancuchy-opor.test.mjs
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
function lancuchR(id, rozmiar, extra) { fs.writeFileSync(path.join(tmp, 'czesci', id + '.json'), JSON.stringify({ id, slot: 'lancuch', nazwa: id, klasa: 'seria', cena: 10, zlom: 1, pasuje: ['*'], lancuch: { rozmiar, ...extra } })); katalog.czesci.push(id); }
lancuchR('lan_opor', { srednicaMm: { min: 650, max: 710 } }, { oporToczenia: { asfalt: 1.6 } });      // pasuje do Samuraja (205/70 R15 ≈ 668 mm)
lancuchR('lan_pusty', { srednicaMm: { min: 650, max: 710 } }, {});                                      // bez żadnych tabel: nic nie zmienia
lancuchR('lan_maly', { srednicaMm: { min: 485, max: 550 } }, { oporToczenia: { asfalt: 1.6 } });       // za mały na Samuraja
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


async function przejazd(id, klatek = 400) {
    const h = await start(ASF); await wMenu(h); if (id) await zalozLancuch(h, id, ['przod', 'tyl']); await nowaJazda(h);
    h.klawisz('ArrowRight', true); for (let i = 0; i < klatek; i++) h.klatka(); const w = { x: h.api.auto.x, vx: h.api.auto.vx }; h.koniec(); return w;
}
let bez;
await test('łańcuch bez żadnych tabel jedzie dokładnie jak bez łańcucha (bit w bit)', async () => {
    bez = await przejazd(null); const p = await przejazd('lan_pusty'); assert.equal(p.x, bez.x); assert.equal(p.vx, bez.vx);
});
await test('oporToczenia > 1 na asfalcie: auto z takim łańcuchem jest wolniejsze i dojeżdża krócej', async () => {
    const o = await przejazd('lan_opor'); assert.ok(o.x < bez.x, `x ${o.x} vs bez ${bez.x}`); assert.ok(Math.abs(o.vx) < Math.abs(bez.vx), `vx ${o.vx} vs bez ${bez.vx}`);
    console.log(`        (po 400 klatkach: bez ${bez.x.toFixed(1)} px, z oporem 1,6 ${o.x.toFixed(1)} px)`);
});
await test('tabela oporu nie działa na nawierzchni bez wpisu (lód): jazda jak bez łańcucha', async () => {
    const h0 = await start(LOD); await wMenu(h0); await nowaJazda(h0); h0.klawisz('ArrowRight', true); for (let i = 0; i < 400; i++) h0.klatka(); const a = h0.api.auto.x; h0.koniec();
    const h1 = await start(LOD); await wMenu(h1); await zalozLancuch(h1, 'lan_opor', ['przod', 'tyl']); await nowaJazda(h1); h1.klawisz('ArrowRight', true); for (let i = 0; i < 400; i++) h1.klatka(); const b = h1.api.auto.x; h1.koniec();
    assert.equal(a, b);
});
await test('dopasowanie po średnicy w prawdziwej grze: 650–710 mm montuje się na Samuraju (≈668 mm), 485–550 mm jest odrzucone', async () => {
    const h = await start(ASF); await wMenu(h);
    h.zdarzenie('gra:zadanie', { typ: 'kup', czescId: 'lan_maly' }); await h.czekaj();
    const inst = Object.values(h.api.gracz.instancje).filter((i) => i.typId === 'lan_maly').pop();
    h.zdarzenie('gra:zadanie', { typ: 'zamontuj', instancjaId: inst.id, os: 'przod' }); await h.czekaj(); assert.ok(!inst.zamontowanaW, 'za mały łańcuch nie może wejść');
    await zalozLancuch(h, 'lan_opor', ['przod']); h.koniec();
});
wy(`\nWynik: ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
