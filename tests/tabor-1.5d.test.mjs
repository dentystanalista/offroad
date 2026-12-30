// Testy 1.5d: egzemplarze pojazdów, przyczepy w stanie gracza, sprzęganie, giełda, sprzedaż, migracja v4 → v5. Uruchomienie: node tests/tabor-1.5d.test.mjs
import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import * as SG from '../stanGracza.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const czytaj = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
let ok = 0, zle = 0; const test = (n, f) => { try { f(); ok++; console.log('  ok  ', n); } catch (e) { zle++; console.log('  BŁĄD', n, '\n       ', e.message.split('\n').slice(0, 6).join('\n        ')); } };
const kopia = (x) => JSON.parse(JSON.stringify(x));
const lista = JSON.parse(czytaj('czesci/katalog.json')).czesci.map((id) => JSON.parse(czytaj(`czesci/${id}.json`)));
const katalog = SG.utworzKatalog(lista);
const pamiec = () => ({ t: null, getItem() { return this.t; }, setItem(k, v) { this.t = v; } });
// przyczepy: resorowana 400 i sztywna rolnicza; zgodność jak z czyMoznaHolowac (tu uproszczona tablicą)
const MOZNA = { 'Fiat126p|przyczepa_lekka_400': true, 'samurai|przyczepa_lekka_400': true, 'samurai|przyczepa_lekka_750': true, 'UrsusC330|przyczepa_lekka_400': true };
const OPISY = { przyczepa_lekka_400: { zawieszenie: { typ: 'resorowana' } }, przyczepa_rolnicza_napedzana_3500: { zawieszenie: { typ: 'sztywna' } }, przyczepa_lekka_750: { zawieszenie: { typ: 'resorowana' } } };
const opcje = {
    nazwy: { Fiat126p: 'Fiat 126p', samurai: 'Suzuki Samurai', UrsusC330: 'Ursus C-330', przyczepa_lekka_400: 'Lekka 400', przyczepa_lekka_750: 'Lekka 750', przyczepa_rolnicza_napedzana_3500: 'Rolnicza' },
    cenyPojazdow: { samurai: 12000, UrsusC330: 8000 }, cenyPrzyczep: { przyczepa_lekka_400: 1200, przyczepa_lekka_750: 2200, przyczepa_rolnicza_napedzana_3500: 6500 },
    zgodnoscHolowania: (p, t) => (MOZNA[p + '|' + t] ? { ok: true, powody: [], ostrzezenia: [] } : { ok: false, powody: ['za ciężka'], ostrzezenia: [] }),
    slotyPrzyczepy: (m) => (OPISY[m] ? SG.slotyPrzyczepy(OPISY[m]) : null), paliwoPojazdu: () => null
};
const nowy = (monety = 100000) => SG.nowyStanGracza({ monety });
const zad = (s, z) => SG.obsluzZadanie(s, katalog, z, opcje);
const spojnyPoZapisie = (s) => { const m = pamiec(); assert.ok(SG.zapisz(s, m)); const w = SG.wczytaj(m); assert.ok(w, 'zapis nie wczytał się (niespójny)'); return w; };

test('nowy stan v5: pojazd ma modelId, rodzaj, numer; klucz = model (zgodnie z zapisami sprzed v5)', () => {
    const s = nowy(); assert.equal(s.wersja, 5); const p = s.pojazdy.Fiat126p;
    assert.equal(p.modelId, 'Fiat126p'); assert.equal(p.rodzaj, 'pojazd'); assert.equal(p.numer, 1); assert.equal(s.licznikiModeli.Fiat126p, 1); assert.equal(s.aktywnyPojazd, 'Fiat126p');
    assert.equal(SG.modelPojazdu(s, 'Fiat126p'), 'Fiat126p'); assert.equal(SG.modelPojazdu(s, 'nieistniejacy'), 'nieistniejacy');
});
test('migracja v4 → v5: pojazdy dostają modelId = dotychczasowy klucz, rodzaj, numer 1; reszta bez zmian', () => {
    const s = nowy(); SG.odblokujPojazd(s, 'samurai');
    const stary = kopia(s); stary.wersja = 4; delete stary.licznikiModeli; delete stary.pozycjaGarazu; for (const p of Object.values(stary.pojazdy)) { delete p.modelId; delete p.rodzaj; delete p.numer; }
    const m = SG.migruj(stary); assert.ok(m.ok, m.blad); assert.equal(m.stan.wersja, 5);
    assert.deepEqual(m.stan, s);   // migracja odtwarza dokładnie stan nowej gry
    const w = spojnyPoZapisie(m.stan); assert.equal(w.pojazdy.samurai.modelId, 'samurai');
});
test('giełda: drugi egzemplarz tego samego modelu dostaje nowy klucz, numer 2 i własny komplet części fabrycznych', () => {
    const s = nowy(); const w = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'pojazd:samurai' }); assert.ok(w.ok, w.blad); assert.equal(w.id, 'samurai');
    const w2 = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'pojazd:samurai' }); assert.ok(w2.ok, w2.blad);
    assert.notEqual(w2.id, 'samurai'); assert.match(w2.id, /^v\d+$/); assert.equal(s.pojazdy[w2.id].numer, 2); assert.equal(s.pojazdy[w2.id].modelId, 'samurai'); assert.equal(s.monety, 100000 - 24000);
    for (const sl of SG.SLOTY) { const i = s.instancje[s.pojazdy[w2.id].zamontowane[sl.klucz]]; assert.equal(i.typId, `fabryczna:samurai:${sl.klucz}`); assert.equal(i.zamontowanaW, w2.id); }
    spojnyPoZapisie(s);
});
test('efekty egzemplarza liczone wg modelu: drugi egzemplarz = pierwszy; część dla modelu pasuje do obu', () => {
    const s = nowy(); zad(s, { typ: 'kup-z-gieldy', ofertaId: 'pojazd:samurai' }); const id2 = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'pojazd:samurai' }).id;
    assert.deepEqual(SG.efekty(s, katalog, id2), SG.efekty(s, katalog, 'samurai'));
    const k = zad(s, { typ: 'kup', czescId: 'amortyzator_tyl_offroad' }); assert.ok(k.ok);
    const m = zad(s, { typ: 'zamontuj', instancjaId: k.instancjaId, pojazdId: id2 }); assert.ok(m.ok, m.blad); assert.equal(s.pojazdy[id2].zamontowane.amortyzatorTyl, k.instancjaId); assert.notEqual(s.pojazdy.samurai.zamontowane.amortyzatorTyl, k.instancjaId);
    const op = zad(s, { typ: 'kup', czescId: 'opona_samurai_195_80_r15_seria' }).instancjaId;
    assert.equal(zad(s, { typ: 'zamontuj', instancjaId: op, pojazdId: 'Fiat126p', os: 'tyl' }).ok, false, 'opona Samuraja nie pasuje do Fiata');
    assert.ok(zad(s, { typ: 'zamontuj', instancjaId: op, pojazdId: id2, os: 'tyl' }).ok);
});
test('giełda: błędy – nieznana oferta, brak środków, brak ceny, przyczepa bez danych', () => {
    const s = nowy(50);
    assert.equal(zad(s, { typ: 'kup-z-gieldy', ofertaId: 'pojazd:Fiat126p' }).ok, false);
    assert.equal(zad(s, { typ: 'kup-z-gieldy', ofertaId: 'smiec' }).ok, false); assert.equal(zad(s, { typ: 'kup-z-gieldy', ofertaId: 'przyczepa:nie_ma' }).ok, false);
    const w = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'pojazd:samurai' }); assert.equal(w.ok, false); assert.ok(w.brakuje > 0); assert.equal(s.monety, 50);
    const bezDanych = SG.obsluzZadanie(nowy(), katalog, { typ: 'kup-z-gieldy', ofertaId: 'przyczepa:przyczepa_lekka_400' }, { ...opcje, slotyPrzyczepy: () => null }); assert.equal(bezDanych.ok, false);
});
test('przyczepa: kupno daje wpis z rodzajem, slotami wg zawieszenia i fabrycznymi częściami; zapis jest spójny', () => {
    const s = nowy(); const a = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'przyczepa:przyczepa_lekka_400' }); assert.ok(a.ok, a.blad); assert.equal(a.id, 'przyczepa_lekka_400');
    const t = s.pojazdy[a.id]; assert.equal(t.rodzaj, 'przyczepa'); assert.deepEqual(t.sloty, ['sprezynaTyl', 'amortyzatorTyl', 'oponaTyl', 'felgaTyl'].sort((x, y) => SG.SLOTY.findIndex((q) => q.klucz === x) - SG.SLOTY.findIndex((q) => q.klucz === y)));
    assert.equal(t.sprzezonaZ, null); assert.equal(Object.keys(t.zamontowane).length, 4); assert.equal(s.instancje[t.zamontowane.oponaTyl].typId, 'fabryczna:przyczepa_lekka_400:oponaTyl');
    const b = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'przyczepa:przyczepa_rolnicza_napedzana_3500' }); assert.deepEqual(s.pojazdy[b.id].sloty, ['oponaTyl', 'felgaTyl']);
    const c = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'przyczepa:przyczepa_lekka_400' }); assert.ok(c.ok); assert.match(c.id, /^p\d+$/); assert.equal(s.pojazdy[c.id].numer, 2);   // druga taka sama przyczepa jest możliwa
    const w = spojnyPoZapisie(s); assert.equal(w.pojazdy[a.id].sloty.length, 4);
});
test('przyczepa nie jest pojazdem: nie da się jej wybrać do jazdy, nie ma silnika ani paliwa', () => {
    const s = nowy(); const a = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'przyczepa:przyczepa_lekka_400' });
    assert.equal(zad(s, { typ: 'ustaw-pojazd', pojazdId: a.id }).ok, false); assert.equal(s.aktywnyPojazd, 'Fiat126p');
    assert.equal(zad(s, { typ: 'napraw-silnik', pojazdId: a.id }).ok, false);
    assert.equal(s.pojazdy[a.id].paliwo, undefined);
    const silnik = lista.find((t) => t.slot === 'silnik' && (t.pasuje || []).includes('*')) || lista.find((t) => t.slot === 'silnik');
    const k = zad(s, { typ: 'kup', czescId: silnik.id }); const m = zad(s, { typ: 'zamontuj', instancjaId: k.instancjaId, pojazdId: a.id }); assert.equal(m.ok, false);
});
test('przyczepa: koło na tylnej osi można wymienić, przedniej osi nie ma', () => {
    const s = nowy(); const a = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'przyczepa:przyczepa_rolnicza_napedzana_3500' });
    const op = lista.find((t) => t.slot === 'opona' && (t.pasuje || []).includes('*')); assert.ok(op, 'brak ogólnej opony pasującej do wszystkiego');
    const k = zad(s, { typ: 'kup', czescId: op.id }).instancjaId;
    assert.equal(zad(s, { typ: 'zamontuj', instancjaId: k, pojazdId: a.id, os: 'przod' }).ok, false);
    const w = zad(s, { typ: 'zamontuj', instancjaId: k, pojazdId: a.id, os: 'tyl' }); assert.ok(w.ok, w.blad);
    assert.equal(s.pojazdy[a.id].zamontowane.oponaTyl, k); assert.ok(w.zdjetaInstancjaId); assert.equal(s.instancje[w.zdjetaInstancjaId].zamontowanaW, null);
    spojnyPoZapisie(s);
});
test('sprzęganie: tylko zgodna przyczepa, jedna na pojazd; odpinanie; zgodność w migawce', () => {
    const s = nowy(); const a = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'przyczepa:przyczepa_lekka_400' }).id, b = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'przyczepa:przyczepa_lekka_750' }).id;
    zad(s, { typ: 'kup-z-gieldy', ofertaId: 'pojazd:samurai' });
    assert.equal(zad(s, { typ: 'sprzegnij', przyczepaId: b, pojazdId: 'Fiat126p' }).ok, false, '750 za ciężka dla Fiata');
    assert.equal(zad(s, { typ: 'sprzegnij', przyczepaId: a, pojazdId: a }).ok, false); assert.equal(zad(s, { typ: 'sprzegnij', przyczepaId: 'Fiat126p', pojazdId: 'samurai' }).ok, false);
    assert.ok(zad(s, { typ: 'sprzegnij', przyczepaId: a, pojazdId: 'Fiat126p' }).ok); assert.equal(s.pojazdy[a].sprzezonaZ, 'Fiat126p'); assert.equal(SG.przyczepaPojazdu(s, 'Fiat126p'), a);
    const dwa = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'przyczepa:przyczepa_lekka_400' }).id;
    assert.equal(zad(s, { typ: 'sprzegnij', przyczepaId: dwa, pojazdId: 'Fiat126p' }).ok, false, 'Fiat ma już przyczepę');
    const m = SG.migawka(s, katalog, opcje); const pa = m.przyczepy.find((x) => x.id === dwa);
    assert.equal(pa.zgodnosc.find((z) => z.pojazdId === 'Fiat126p').ok, false); assert.ok(pa.zgodnosc.find((z) => z.pojazdId === 'samurai').ok);
    assert.ok(zad(s, { typ: 'sprzegnij', przyczepaId: a, pojazdId: 'samurai' }).ok); assert.equal(SG.przyczepaPojazdu(s, 'Fiat126p'), null);   // przepięcie
    assert.ok(zad(s, { typ: 'odepnij', przyczepaId: a }).ok); assert.equal(s.pojazdy[a].sprzezonaZ, null); assert.equal(zad(s, { typ: 'odepnij', przyczepaId: a }).ok, false);
    assert.equal(SG.sprzegnij(s, a, 'samurai', {}).ok, false, 'bez danych zaczepu nie sprzęgamy');
    spojnyPoZapisie(s);
});
test('sprzedaż: 50% ceny zakupu; części fabryczne znikają, własne wracają do magazynu; sprzedaż pojazdu odpina przyczepę', () => {
    const s = nowy(); const sam = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'pojazd:samurai' }).id; const przy = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'przyczepa:przyczepa_lekka_400' }).id;
    zad(s, { typ: 'sprzegnij', przyczepaId: przy, pojazdId: sam });
    const lift = lista.find((t) => t.slot === 'lift' && (t.pasuje || []).includes('samurai')); let kupiona = null;
    if (lift) { const k = zad(s, { typ: 'kup', czescId: lift.id }); const m = zad(s, { typ: 'zamontuj', instancjaId: k.instancjaId, pojazdId: sam }); if (m.ok) kupiona = k.instancjaId; }
    const monety = s.monety, liczbaInst = Object.keys(s.instancje).length;
    const w = zad(s, { typ: 'sprzedaj', id: sam }); assert.ok(w.ok, w.blad); assert.equal(w.kwota, 6000); assert.equal(s.monety, monety + 6000); assert.equal(s.pojazdy[sam], undefined);
    assert.equal(s.pojazdy[przy].sprzezonaZ, null);
    if (kupiona) { assert.ok(s.instancje[kupiona]); assert.equal(s.instancje[kupiona].zamontowanaW, null); }
    assert.ok(!Object.values(s.instancje).some((i) => i.zamontowanaW === sam)); assert.ok(Object.keys(s.instancje).length < liczbaInst);
    const wp = zad(s, { typ: 'sprzedaj', id: przy }); assert.ok(wp.ok); assert.equal(wp.kwota, 600);
    spojnyPoZapisie(s);
});
test('sprzedaż: zakazana dla pojazdu do jazdy, ostatniego pojazdu i modelu bez ceny', () => {
    const s = nowy(); assert.equal(zad(s, { typ: 'sprzedaj', id: 'Fiat126p' }).ok, false);
    const sam = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'pojazd:samurai' }).id; zad(s, { typ: 'ustaw-pojazd', pojazdId: sam });
    assert.equal(zad(s, { typ: 'sprzedaj', id: sam }).ok, false, 'pojazd do jazdy'); assert.equal(zad(s, { typ: 'sprzedaj', id: 'Fiat126p' }).ok, false, 'Fiat nie ma ceny');
    zad(s, { typ: 'ustaw-pojazd', pojazdId: 'Fiat126p' }); assert.ok(zad(s, { typ: 'sprzedaj', id: sam }).ok);
    assert.equal(zad(s, { typ: 'sprzedaj', id: 'nie-ma' }).ok, false);
    const t = nowy(); const u = zad(t, { typ: 'kup-z-gieldy', ofertaId: 'pojazd:UrsusC330' }).id; zad(t, { typ: 'ustaw-pojazd', pojazdId: u }); t.pojazdy.Fiat126p.rodzaj = 'przyczepa'; t.pojazdy.Fiat126p.sloty = ['oponaTyl'];
    assert.equal(SG.powodBlokadySprzedazy(t, u, opcje), 'Nie sprzedasz pojazdu, którym jeździsz. Najpierw wybierz do jazdy inny.');
});
test('pozycja w garażu to osobny wskaźnik; po sprzedaży wraca do pojazdu do jazdy', () => {
    const s = nowy(); const p = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'przyczepa:przyczepa_lekka_400' }).id;
    assert.equal(SG.pozycjaGarazuId(s), 'Fiat126p'); assert.ok(zad(s, { typ: 'ustaw-pozycje-garazu', id: p }).ok); assert.equal(SG.migawka(s, katalog, opcje).pozycjaGarazu, p); assert.equal(s.aktywnyPojazd, 'Fiat126p');
    assert.equal(zad(s, { typ: 'ustaw-pozycje-garazu', id: 'x' }).ok, false);
    assert.equal(spojnyPoZapisie(s).pozycjaGarazu, p);
    zad(s, { typ: 'sprzedaj', id: p }); assert.equal(s.pozycjaGarazu, null); assert.equal(SG.pozycjaGarazuId(s), 'Fiat126p');
});
test('migawka: pojazdy tylko pojazdy (jak dotąd), przyczepy osobno, tabor i giełda', () => {
    const s = nowy(); zad(s, { typ: 'kup-z-gieldy', ofertaId: 'pojazd:samurai' }); const sam2 = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'pojazd:samurai' }).id; const p = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'przyczepa:przyczepa_lekka_400' }).id;
    zad(s, { typ: 'sprzegnij', przyczepaId: p, pojazdId: 'samurai' });
    const m = SG.migawka(s, katalog, opcje);
    assert.deepEqual(m.pojazdy.map((x) => x.id), ['Fiat126p', 'samurai', sam2]); assert.ok(m.pojazdy.every((x) => x.rodzaj === 'pojazd' && x.modelId && x.czesci.length === SG.SLOTY.length));
    assert.equal(m.pojazdy.find((x) => x.id === 'samurai').przyczepaId, p); assert.equal(m.przyczepy.length, 1); assert.equal(m.przyczepy[0].czesci.length, 4); assert.equal(m.przyczepy[0].sprzezonaZ, 'samurai');
    assert.deepEqual(m.tabor.map((x) => x.id), ['Fiat126p', 'samurai', sam2, p]); assert.equal(m.tabor.find((x) => x.id === sam2).numer, 2); assert.equal(m.tabor.find((x) => x.id === sam2).cenaSprzedazy, 6000);
    const of = Object.fromEntries(m.gielda.oferty.map((o) => [o.ofertaId, o])); assert.equal(of['pojazd:samurai'].posiadane, 2); assert.equal(of['przyczepa:przyczepa_lekka_400'].posiadane, 1); assert.equal(of['przyczepa:przyczepa_lekka_400'].cena, 1200);
    assert.equal(m.salon.find((x) => x.id === 'samurai').kupiony, true);
    for (const w of m.przyczepy[0].czesci) assert.equal(w.instancja.zamontowanaW, p);
});
test('eksport → import zachowuje egzemplarze, przyczepy i sprzęgnięcie', () => {
    const s = nowy(); zad(s, { typ: 'kup-z-gieldy', ofertaId: 'pojazd:samurai' }); const sam2 = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'pojazd:samurai' }).id; const p = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'przyczepa:przyczepa_lekka_400' }).id;
    zad(s, { typ: 'sprzegnij', przyczepaId: p, pojazdId: sam2 });
    const w = SG.importujZapis(SG.eksportujZapis(s)); assert.ok(w.ok, w.blad); assert.deepEqual(w.stan, s); assert.equal(w.pojazdy, 4);
});
test('spójność: zapis z uszkodzonym wpisem przyczepy albo sprzęgnięciem z nieistniejącym pojazdem jest odrzucany', () => {
    const s = nowy(); const p = zad(s, { typ: 'kup-z-gieldy', ofertaId: 'przyczepa:przyczepa_lekka_400' }).id;
    const a = kopia(s); a.pojazdy[p].sprzezonaZ = 'duch'; assert.equal(SG.importujZapis(JSON.stringify(a)).ok, false);
    const b = kopia(s); b.pojazdy[p].sloty = ['silnik']; assert.equal(SG.importujZapis(JSON.stringify(b)).ok, false);
    const c = kopia(s); delete c.pojazdy[p].zamontowane.oponaTyl; assert.equal(SG.importujZapis(JSON.stringify(c)).ok, false);
    const d = kopia(s); d.aktywnyPojazd = p; assert.equal(SG.importujZapis(JSON.stringify(d)).ok, false, 'przyczepa nie może być pojazdem do jazdy');
    const e = kopia(s); e.pojazdy.Fiat126p.rodzaj = 'ciezarowka'; assert.equal(SG.importujZapis(JSON.stringify(e)).ok, false);
    assert.ok(SG.importujZapis(JSON.stringify(s)).ok);
});
test('stary kupPojazd (salon) dalej blokuje duplikat modelu; odblokujPojazd zwraca id', () => {
    const s = nowy(); assert.equal(SG.kupPojazd(s, 'Fiat126p', 0).ok, false); const w = SG.kupPojazd(s, 'samurai', 100); assert.ok(w.ok); assert.equal(w.id, 'samurai'); assert.equal(SG.kupPojazd(s, 'samurai', 100).ok, false);
    assert.equal(SG.odblokujPojazd(s, 'UrsusC330').id, 'UrsusC330');
});
console.log(`\nTabor 1.5d: ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
