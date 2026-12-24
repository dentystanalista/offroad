// Silnik jako część (krok 1.3a), logika bez gry: node tests/silnik-1.3a.test.mjs
import assert from 'node:assert/strict';
import * as SG from '../stanGracza.js';
import { sprawdzKomoreSilnika, sprawdzRozkladMasy, czyPasujeSilnik, policzSrodekCiezkosci } from '../silnik.js';
import { zbudujPojazd } from '../pojazd.js';
let ok = 0, zle = 0; const test = (n, f) => { try { f(); ok++; console.log('  ok  ', n); } catch (e) { zle++; console.log('  BŁĄD', n, '\n       ', e.message.split('\n')[0]); } };

const krzywa = [[700, 0], [850, 70], [1500, 85], [3500, 100], [5000, 90], [6000, 81.2], [6500, 0]];
const silnikCz = (o = {}) => ({ id: 'e1', kod: 'E1', slot: 'silnik', nazwa: 'Silnik testowy', cena: 100, zlom: 10, masa: 92,
    wymiary: { dlugoscMm: 560, szerokoscMm: 600, wysokoscMm: 640 }, srodekMasy: { xMm: 20 }, mocowanie: 'samochodowe', rodzajPaliwa: 'benzyna',
    silnik: { obrotyMaxRpm: 6500, obrotyJaloweRpm: 850, momentSilnika: krzywa, hamowanieSilnikiem: 0.5, czasNarastaniaGazu: 1, czasOpadaniaGazu: 0.5, jalowyLNaH: 0.9 }, ...o });
const komora = { maxDlugoscMm: 600, maxSzerokoscMm: 650, maxWysokoscMm: 700, mocowanie: ['samochodowe'], polozenieXMm: -100 };
const katalogZ = (lista) => SG.utworzKatalog(lista);
const opcje = (k) => ({ silnik: (pid) => (pid === 'P1' ? { komora: k } : null) });

test('poprawny silnik wczytuje się; rodzaj paliwa trafia do efektów części; krzywa jest przygotowana (szczyt Nm)', () => {
    const w = SG.walidujTypCzesci(silnikCz()); assert.deepEqual(w.bledy, []);
    assert.equal(w.typ.silnik.masaKg, 92); assert.equal(w.typ.silnik.moment.szczytNm, 100); assert.equal(w.typ.efekty.paliwo.rodzaj, 'benzyna');
});
test('walidacja: brakujące pola, zły rodzaj paliwa, zły wymiar, zła krzywa, pola silnikowe poza slotem silnik', () => {
    const e = (o) => SG.walidujTypCzesci(silnikCz(o)).bledy.join(' | ');
    assert.match(e({ wymiary: undefined }), /wymiary/); assert.match(e({ masa: undefined }), /masa/);
    assert.match(e({ rodzajPaliwa: 'wodor' }), /rodzajPaliwa/); assert.match(e({ mocowanie: 'kosmiczne' }), /mocowanie/);
    assert.match(e({ wymiary: { dlugoscMm: -1, szerokoscMm: 1, wysokoscMm: 1 } }), /dlugoscMm/);
    assert.match(e({ silnik: { ...silnikCz().silnik, momentSilnika: [[100, 5]] } }), /silnik:/);
    assert.match(e({ silnik: { ...silnikCz().silnik, bonus: 1 } }), /bonus/);
    assert.match(SG.walidujTypCzesci({ id: 'x', nazwa: 'x', cena: 1, slot: 'sprzeglo', mocowanie: 'samochodowe' }).bledy.join(), /tylko dla części w slocie "silnik"/);
});
test('stary silnik (bez danych) nadal działa; masa bez reszty danych to błąd', () => {
    assert.ok(SG.walidujTypCzesci({ id: 'stary', nazwa: 'S', cena: 1, slot: 'silnik', efekty: { wytrzymalosc: 1.2 } }).typ);
    assert.match(SG.walidujTypCzesci({ id: 'stary', nazwa: 'S', cena: 1, slot: 'silnik', masa: 5 }).bledy.join(), /masa/);
});
test('fabrycznaDla dla silnika: {pojazd, osie: []}; z osiami = błąd', () => {
    assert.ok(SG.walidujTypCzesci(silnikCz({ fabrycznaDla: { pojazd: 'P1', osie: [] } })).typ);
    assert.ok(SG.walidujTypCzesci(silnikCz({ fabrycznaDla: { pojazd: 'P1' } })).typ);
    assert.match(SG.walidujTypCzesci(silnikCz({ fabrycznaDla: { pojazd: 'P1', osie: ['tyl'] } })).bledy.join(), /fabrycznaDla/);
});
test('komoraSilnika i rozkladMasy: poprawne, błędne i brak sekcji; zbudujPojazd je przenosi', () => {
    assert.deepEqual(sprawdzKomoreSilnika(komora), komora); assert.equal(sprawdzKomoreSilnika(undefined), null);
    assert.throws(() => sprawdzKomoreSilnika({ ...komora, maxDlugoscMm: 0 }), /maxDlugoscMm/);
    assert.throws(() => sprawdzKomoreSilnika({ ...komora, mocowanie: [] }), /mocowanie/);
    assert.throws(() => sprawdzKomoreSilnika({ ...komora, kolor: 1 }), /kolor/);
    assert.deepEqual(sprawdzRozkladMasy({ tylProc: 60 }), { tylProc: 60, wlaczone: false }); assert.deepEqual(sprawdzRozkladMasy({ tylProc: 60, wlaczone: true }), { tylProc: 60, wlaczone: true }); assert.throws(() => sprawdzRozkladMasy({ tylProc: 60, wlaczone: 'tak' }), /wlaczone/); assert.throws(() => sprawdzRozkladMasy({ tylProc: 120 }), /tylProc/);
});
test('czyPasujeSilnik: wymiary i mocowanie, polskie powody; brak komory = tylko fabryczny', () => {
    const d = SG.walidujTypCzesci(silnikCz()).typ.silnik;
    assert.equal(czyPasujeSilnik(d, komora).ok, true);
    const w = czyPasujeSilnik({ ...d, wymiary: { dlugoscMm: 640, szerokoscMm: 600, wysokoscMm: 800 }, mocowanie: 'ciagnikowe' }, komora);
    assert.equal(w.ok, false); assert.equal(w.powody.length, 3); assert.match(w.powody[0], /długość 640 mm > 600 mm/);
    assert.equal(czyPasujeSilnik(d, null).ok, false);
});
test('montaż: za duży silnik odrzucony z komunikatem; pasujący założony; fabryczny pojazdu pasuje zawsze; pojazd bez komory przyjmuje tylko fabryczny', () => {
    const k = katalogZ([silnikCz(), silnikCz({ id: 'duzy', wymiary: { dlugoscMm: 700, szerokoscMm: 600, wysokoscMm: 640 } }),
        silnikCz({ id: 'fab', fabrycznaDla: { pojazd: 'P1', osie: [] }, wymiary: { dlugoscMm: 900, szerokoscMm: 900, wysokoscMm: 900 } })]);
    assert.deepEqual(k.bledy, []);
    const s = SG.nowyStanGracza({ monety: 1e6, pojazdStartowy: 'P1' });
    const kup = (id) => SG.kup(s, k, id).instancjaId;
    const w1 = SG.zamontuj(s, k, 'P1', kup('duzy'), opcje(komora)); assert.equal(w1.ok, false); assert.match(w1.blad, /Ten silnik nie pasuje: długość 700 mm > 600 mm/);
    assert.equal(SG.zamontuj(s, k, 'P1', kup('e1'), opcje(komora)).ok, true);
    assert.equal(SG.zamontuj(s, k, 'P1', kup('fab'), opcje(komora)).ok, true);          // fabryczny pojazdu nie podlega sprawdzeniu wymiarów
    assert.match(SG.zamontuj(s, k, 'P1', kup('e1'), opcje(null)).blad, /tylko swój fabryczny silnik/);
});
test('efekty: silnik z części podaje dane; fabryczny (wirtualny i część fabrycznaDla) = null', () => {
    const k = katalogZ([silnikCz(), silnikCz({ id: 'fab', fabrycznaDla: { pojazd: 'P1', osie: [] } })]);
    const s = SG.nowyStanGracza({ monety: 1e6, pojazdStartowy: 'P1' });
    assert.equal(SG.efekty(s, k, 'P1').silnik, null);
    assert.ok(SG.zamontuj(s, k, 'P1', SG.kup(s, k, 'fab').instancjaId, opcje(komora)).ok); assert.equal(SG.efekty(s, k, 'P1').silnik, null);
    assert.ok(SG.zamontuj(s, k, 'P1', SG.kup(s, k, 'e1').instancjaId, opcje(komora)).ok); assert.equal(SG.efekty(s, k, 'P1').silnik.masaKg, 92);
});
test('efekty: masa silnika fabrycznego z katalogu (null, gdy pojazd nie ma takiej części)', () => {
    const k = katalogZ([silnikCz({ id: 'fab', masa: 80, fabrycznaDla: { pojazd: 'P1', osie: [] } }), silnikCz()]);
    const s = SG.nowyStanGracza({ monety: 1e6, pojazdStartowy: 'P1' });
    assert.equal(SG.efekty(s, k, 'P1').silnikMasaFabrycznaKg, 80);
    assert.equal(SG.efekty(SG.nowyStanGracza({ monety: 1, pojazdStartowy: 'P2' }), k, 'P2').silnikMasaFabrycznaKg, null);
});
test('migawka dla UI: powód niezgodności, ostrzeżenie o zmianie paliwa i skrót silnika', () => {
    const k = katalogZ([silnikCz({ id: 'diesel', rodzajPaliwa: 'diesel' }), silnikCz({ id: 'duzy', wymiary: { dlugoscMm: 700, szerokoscMm: 600, wysokoscMm: 640 } })]);
    const s = SG.nowyStanGracza({ monety: 1e6, pojazdStartowy: 'P1' });
    const o = { ...opcje(komora), paliwoPojazdu: () => ({ pojemnoscL: 40, rezerwaL: 5, rodzaj: 'benzyna' }) };
    const m = SG.migawka ? SG.migawka(s, k, o) : null; if (!m) return;
    const sk = Object.fromEntries(m.sklep.map((t) => [t.id, t]));
    assert.match(sk.diesel.ostrzezenie, /bak zostanie opróżniony/); assert.equal(sk.diesel.silnik.szczytNm, 100); assert.equal(sk.diesel.pasujeDoAktywnego, true);
    assert.equal(sk.duzy.pasujeDoAktywnego, false); assert.match(sk.duzy.powodNiezgodnosci, /Ten silnik nie pasuje: długość 700 mm > 600 mm/);
});
test('policzSrodekCiezkosci: seria z tylProc; silnik przed osią przesuwa środek do przodu; zgodność mas i momentów; suma udziałów', () => {
    const wej = { R: 46, M: 3.8, I: 500, tylProc: 60, fab: { masa: 0.36, x: -50 } };
    const s0 = policzSrodekCiezkosci({ ...wej, akt: null }); assert.ok(Math.abs(s0.xCM - 46 * (1 - 1.2)) < 1e-12); assert.equal(s0.I, 500); assert.equal(s0.masa, 3.8);
    const s1 = policzSrodekCiezkosci({ ...wej, akt: { masa: 0.48, x: -50 } }); assert.ok(s1.xCM < s0.xCM, 'cięższy silnik z tyłu: środek ciężkości dalej do tyłu'); assert.ok(s1.tylProc > 60);
    assert.ok(Math.abs(s1.masa - 3.92) < 1e-12);
    const s2 = policzSrodekCiezkosci({ ...wej, akt: { masa: 0.36, x: -50 } }); assert.ok(Math.abs(s2.xCM - s0.xCM) < 1e-12 && Math.abs(s2.I - 500) < 1e-9, 'ten sam silnik w tym samym miejscu = bez zmian');
});
test('migawka: rozkład masy przed → po wymianie silnika (tylko przy włączonym rozkładzie i silniku fabrycznym w katalogu)', () => {
    const k = katalogZ([silnikCz({ id: 'fab', masa: 80, srodekMasy: { xMm: 0 }, fabrycznaDla: { pojazd: 'P1', osie: [] } }), silnikCz({ id: 'ciezki', masa: 160, srodekMasy: { xMm: -300 } })]);
    const s = SG.nowyStanGracza({ monety: 1e6, pojazdStartowy: 'P1' });
    const ctxSil = (wl) => ({ komora, rozkladMasy: { tylProc: 40, wlaczone: wl }, R: 46, M: 3.8, I: 500, kgNaJednostke: 650 / 3.8, mmNaPx: 20 });
    const m = (wl) => SG.migawka(s, k, { silnik: (pid) => (pid === 'P1' ? ctxSil(wl) : null), paliwoPojazdu: () => ({ pojemnoscL: 40, rezerwaL: 5, rodzaj: 'benzyna' }) }).sklep.find((t) => t.id === 'ciezki');
    const r = m(true).rozkladMasy; assert.equal(r.przedTylProc, 40); assert.ok(r.poTylProc > 40, `po: ${r.poTylProc}`); assert.ok(r.masaPoKg > r.masaPrzedKg);
    assert.equal(m(false).rozkladMasy, null);
});
test('zmiana silnika na inny rodzaj paliwa opróżnia bak (istniejący mechanizm, z polami dla UI)', () => {
    const k = katalogZ([silnikCz({ id: 'diesel', rodzajPaliwa: 'diesel' })]);
    const s = SG.nowyStanGracza({ monety: 1e6, pojazdStartowy: 'P1' });
    const ktx = { rodzaj: 'benzyna' }; const o = { ...opcje(komora), paliwoPojazdu: () => ({ pojemnoscL: 40, rezerwaL: 5, rodzaj: ktx.rodzaj }),
        po: () => {}, przed: () => {} };
    const iid = SG.kup(s, k, 'diesel').instancjaId;
    const w = SG.obsluzZadanie(s, k, { typ: 'zamontuj', instancjaId: iid }, { ...o, paliwoPojazdu: () => { const r = { pojemnoscL: 40, rezerwaL: 5, rodzaj: ktx.rodzaj }; ktx.rodzaj = 'diesel'; return r; } });
    assert.equal(w.ok, true); assert.equal(w.nowyRodzajPaliwa, 'diesel'); assert.ok(w.spuszczonoL >= 0);
});
console.log(`\nWynik: ${ok} ok, ${zle} błędów`); process.exit(zle ? 1 : 0);
