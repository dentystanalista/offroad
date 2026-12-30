// Przyczepa 1.5e: gra holuje przyczepę podpiętą w garażu, koło przyczepy z zamontowanych części. node tests/fizyka/przyczepa-garaz.test.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { uruchom } from './harness.mjs';
import * as SG from '../../stanGracza.js';
import { sprawdzPrzyczepe, domyslnaZabudowaKolPrzyczepy } from '../../przyczepy.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let ok = 0, zle = 0; const wyniki = [];
const test = async (n, f) => { try { await f(); ok++; wyniki.push('  ok   ' + n); } catch (e) { zle++; wyniki.push('  BŁĄD ' + n + '\n        ' + e.message.split('\n')[0]); } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'plaski-')); const PLASKI = path.join(tmp, 'plaski.mjs');
fs.writeFileSync(PLASKI, "export function wysokoscTerenu(x) { return 400; }\nexport function rodzajPodloza(x) { return 'gleba'; }\nexport const opisTerenu = { nazwa: 'plaski', opis: '', motyw: 'gleba', dlugoscM: 2000 };\n");
const wszystkoOk = () => ({ zgodnoscHolowania: () => ({ ok: true, powody: [], ostrzezenia: [] }) });
const slotyP = (a, m) => SG.slotyPrzyczepy(a.daneModeli.przyczepy[m]);
// kupuje przyczepę (wprost do stanu gracza z gry) i podpina do pojazdu; zwraca id przyczepy
function kup(a, model, pojazdId) {
    const w = SG.kupZGieldy(a.gracz, { rodzaj: 'przyczepa', modelId: model }, 0, slotyP(a, model)); assert.ok(w.ok, w.blad);
    if (pojazdId) { const s = SG.sprzegnij(a.gracz, w.id, pojazdId, wszystkoOk()); assert.ok(s.ok, s.blad); }
    return w.id;
}
const czekaj = (ms) => new Promise((r) => setTimeout(r, ms));

await test('dane przyczep mają zabudowę kół (wygenerowaną z seryjnego rozmiaru) i można ją nadpisać w pliku', () => {
    for (const id of ['przyczepa_lekka_400', 'przyczepa_lekka_750', 'przyczepa_transportowa_1500', 'przyczepa_rolnicza_napedzana_3500']) {
        const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'przyczepy', id, 'przyczepa.json'), 'utf8')); const w = sprawdzPrzyczepe(raw); assert.ok(w.dane, id + ': ' + w.bledy.join('; '));
        assert.deepEqual(w.dane.zabudowaKol.seryjne.tyl, raw.osie[0].rozmiarOpony); assert.equal(w.dane.zabudowaKol.felgaMinCale.tyl, raw.osie[0].rozmiarOpony.felgaCale);
        const wlasne = sprawdzPrzyczepe({ ...raw, zabudowaKol: { seryjne: { przod: raw.osie[0].rozmiarOpony, tyl: raw.osie[0].rozmiarOpony }, nadkole: { maxSrednicaMm: 2000 }, felgaMinCale: 8 } });
        assert.equal(wlasne.dane.zabudowaKol.nadkole.tyl.maxSrednicaMm, 2000);
        assert.ok(sprawdzPrzyczepe({ ...raw, zabudowaKol: { nadkole: { maxSrednicaMm: -1 } } }).bledy.some((b) => b.startsWith('zabudowaKol')));
    }
    assert.ok(domyslnaZabudowaKolPrzyczepy({ rozmiarOpony: { szerokoscMm: 155, profilProc: 70, felgaCale: 13 } }).nadkole.tyl.maxSrednicaMm > 547);
});
await test('bez podpiętej przyczepy gra jedzie sama; przyczepa podpięta do INNEGO pojazdu jej nie holuje', async () => {
    const h = await uruchom({ root: ROOT, pojazd: 'samurai', teren: PLASKI, pojazdyZrodlo: null });
    try {
        const a = h.api; a.restart(); assert.equal(a.przyczepa.aktywna, false);
        const fiat = Object.keys(a.gracz.pojazdy).find((k) => a.gracz.pojazdy[k].modelId === 'Fiat126p');
        if (fiat) { kup(a, 'przyczepa_lekka_400', fiat); a.restart(); assert.equal(a.przyczepa.aktywna, false); }
    } finally { h.koniec(); }
});
await test('Samurai + przyczepa z garażu: jedzie za autem (wyglądem i fizyką), zaczepy blisko siebie, bez wybuchu; odpięcie = jazda bez przyczepy', async () => {
    const h = await uruchom({ root: ROOT, pojazd: 'samurai', teren: PLASKI, pojazdyZrodlo: null });
    try {
        const a = h.api, sam = Object.keys(a.gracz.pojazdy).find((k) => a.gracz.pojazdy[k].modelId === 'samurai'); const pid = kup(a, 'przyczepa_lekka_750', sam); a.restart();
        const T = a.przyczepa; assert.ok(T.aktywna && !T.reczna); assert.equal(T.instancja, pid); assert.equal(T.dane.id, 'przyczepa_lekka_750');
        h.klawisz('ArrowRight', true);
        let maxOdl = 0; for (let i = 0; i < 700; i++) { h.klatka(); assert.ok(Number.isFinite(T.cialo.x + T.cialo.y + T.cialo.kat + a.auto.x), 'NaN'); if (i > 250) { const c = T.cialo; maxOdl = Math.max(maxOdl, Math.abs(c.kat)); } }
        assert.ok(a.auto.x > 100, 'auto nie pojechało'); assert.ok(Math.abs(T.cialo.x - a.auto.x) < 300, 'przyczepa została daleko'); assert.ok(maxOdl < 0.6);
        SG.odepnij(a.gracz, pid); a.restart(); assert.equal(a.przyczepa.aktywna, false);
    } finally { h.koniec(); }
});
await test('koło przyczepy z części: większa opona zmienia promień, a resor i amortyzator mnożą sztywność i tłumienie', async () => {
    const h = await uruchom({ root: ROOT, pojazd: 'samurai', teren: PLASKI, pojazdyZrodlo: null });
    try {
        const a = h.api; a.gracz.monety = 1e6; const sam = Object.keys(a.gracz.pojazdy).find((k) => a.gracz.pojazdy[k].modelId === 'samurai'); const pid = kup(a, 'przyczepa_lekka_750', sam); a.restart();
        const T = a.przyczepa, p0 = T.kola[0].p, kat = a.katalogCzesci; assert.ok(kat, 'brak katalogu części w grze');
        const kupMontuj = (czesc) => { const k = SG.kup(a.gracz, kat, czesc); assert.ok(k.ok, k.blad); const m = SG.zamontuj(a.gracz, kat, pid, k.instancjaId, { os: 'tyl', ...wszystkoOk() }); assert.ok(m.ok, m.blad); };
        kupMontuj('resor_przyczepy_hd'); kupMontuj('amortyzator_przyczepy_gazowy'); a.gracz.monety = 1e6;
        a.restart(); const p1 = a.przyczepa.kola[0].p;
        assert.ok(Math.abs(p1.sztywnoscSprezyny / p0.sztywnoscSprezyny - 1.2) < 1e-9, 'sztywność ×1,2: ' + p1.sztywnoscSprezyny / p0.sztywnoscSprezyny);
        const wsp = Math.sqrt(1.2) * 1.35; assert.ok(Math.abs(p1.tlumienieAmortyzatora / p0.tlumienieAmortyzatora - wsp) < 1e-9, 'tłumienie ×' + wsp);
        assert.equal(p1.promienKola, p0.promienKola);
        // opona 165/70 R13 zamiast seryjnej 155/70 R13
        const o = SG.kup(a.gracz, kat, 'opona_przyczepy_165_70_r13'); assert.ok(o.ok, o.blad); const m = SG.zamontuj(a.gracz, kat, pid, o.instancjaId, { os: 'tyl', ...wszystkoOk(), kola: () => null });
        assert.ok(m.ok, m.blad); a.restart(); const p2 = a.przyczepa.kola[0].p;
        assert.ok(p2.promienKola > p0.promienKola && p2.szerokoscOpony > p0.szerokoscOpony, 'większa opona = większy promień i szerokość');
        h.klawisz('ArrowRight', true); for (let i = 0; i < 500; i++) { h.klatka(); assert.ok(Number.isFinite(a.przyczepa.cialo.y + a.auto.y)); }
    } finally { h.koniec(); }
});
await test('wygląd koła przyczepy: felga stalowa (rolnicza: czerwona, gdy plik jest) i rozmiar felgi z opony', async () => {
    const h = await uruchom({ root: ROOT, pojazd: 'UrsusC330', teren: PLASKI, pojazdyZrodlo: null });
    try {
        const a = h.api, urs = Object.keys(a.gracz.pojazdy).find((k) => a.gracz.pojazdy[k].modelId === 'UrsusC330'); const pid = kup(a, 'przyczepa_rolnicza_napedzana_3500', urs); a.restart();
        const T = a.przyczepa; assert.ok(T.aktywna); assert.equal(T.wyglad.felgaCale, 15); assert.match(T.wyglad.felga.grafika, /^czesci\/grafiki\/felga_(stalowa|rolnicza_czerwona)\.png$/);
        assert.equal(a.daneModeli.felgi.przyczepa_lekka_400, 'czesci/grafiki/felga_stalowa.png');
    } finally { h.koniec(); }
});
await test('Shift+F6 (test) ignoruje garaż; po cyklu wraca przyczepa z garażu', async () => {
    const h = await uruchom({ root: ROOT, pojazd: 'samurai', teren: PLASKI, pojazdyZrodlo: null });
    try {
        const a = h.api, sam = Object.keys(a.gracz.pojazdy).find((k) => a.gracz.pojazdy[k].modelId === 'samurai'); const pid = kup(a, 'przyczepa_lekka_750', sam); a.restart();
        assert.equal(a.przyczepa.instancja, pid);
        h.klawisz('F6', true, true); await czekaj(50); assert.ok(a.przyczepa.reczna && a.przyczepa.instancja === null && a.przyczepa.aktywna);
        for (let i = 0; i < 4 && a.przyczepa.reczna; i++) { h.klawisz('F6', true, true); await czekaj(50); }
        assert.ok(!a.przyczepa.reczna && a.przyczepa.instancja === pid && a.przyczepa.aktywna, 'po cyklu testowym wraca przyczepa z garażu');
    } finally { h.koniec(); }
});
await test('limity kół przyczepy w garażu (kontekstKol z gry): opona na 13″ nie wejdzie na przyczepę z felgą 12″, wejdzie na przyczepę z felgą 13″', async () => {
    const h = await uruchom({ root: ROOT, pojazd: 'samurai', teren: PLASKI, pojazdyZrodlo: null });
    try {
        const a = h.api; a.gracz.monety = 1e6; const kat = a.katalogCzesci;
        const p400 = kup(a, 'przyczepa_lekka_400'), p750 = kup(a, 'przyczepa_lekka_750');
        const c = a.kontekstKol(p400); assert.ok(c && c.zabudowaKol && c.felgaCale.tyl === 12, 'kontekst przyczepy 400');
        const o = SG.kup(a.gracz, kat, 'opona_przyczepy_165_70_r13'); assert.ok(o.ok, o.blad);
        const zle = SG.zamontuj(a.gracz, kat, p400, o.instancjaId, { os: 'tyl', kola: a.kontekstKol }); assert.equal(zle.ok, false, 'opona 13″ na felgę 12″');
        const dobrze = SG.zamontuj(a.gracz, kat, p750, o.instancjaId, { os: 'tyl', kola: a.kontekstKol }); assert.ok(dobrze.ok, dobrze.blad);
        assert.equal(a.kontekstKol('nie-ma'), null);
    } finally { h.koniec(); }
});
console.log(wyniki.join('\n')); console.log(`\nPrzyczepa z garażu 1.5e: ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
