// stanGracza.js – stan gracza (monety, pojazdy, magazyn części, zamontowane części, zużycie) i katalog części.
// Moduł logiki bez DOM (poza podlaczDoOkna, które dostaje obiekt okna z zewnątrz). UI niczego tu nie zmienia samo:
// wysyła zamiar (zdarzenie 'gra:zadanie'), dostaje wynik ('gra:zadanie-wynik') i migawkę stanu ('gra:stan-gracza').
// Zużycie części jest nieprzezroczystym blokiem { zdrowie: 0..1, dane: dowolny JSON } dostarczanym przez model zniszczeń.

import { sprawdzLancuch, czyPasujeLancuch, opisRozmiaruLancucha } from './lancuchy.js';
import { znormalizujCzynnikiOpony, pomnozCzynnikiOpony, nazwaNawierzchni } from './nawierzchnie.js';
import { RODZAJE_PALIW, PALIWA_DOMYSLNE } from './paliwo.js';
import { sprawdzSilnikCzesci, czyPasujeSilnik, policzSrodekCiezkosci } from './silnik.js';
import { STYLE_BIEZNIKA, PARAMETRY_OPONY, sprawdzRozmiar, geometria, parametryOpony, czyPasuje } from './kola.js';

export const WERSJA_ZAPISU = 5;
export const KLUCZ_ZAPISU = 'autko.stanGracza';
export const KLUCZ_KOPII = 'autko.stanGracza.kopia';   // surowa kopia zapisu, którego nie dało się wczytać (zapis nie ginie po cichu)
export const FORMAT_EKSPORTU = 'autko-zapis';
const MAKS_ROZMIAR_IMPORTU = 5 * 1024 * 1024;           // znaków; zapis gry waży kilkadziesiąt KB
export const POJAZD_STARTOWY = 'Fiat126p';

// Sloty: klucze identyczne jak w daneUszkodzen (uszkodzenia.js). `parametry` = parametry, które część w danym slocie może mnożyć.
export const SLOTY = Object.freeze([
    { klucz: 'silnik',           etykieta: 'Silnik',            grupa: 'naped',       parametry: ['mocSilnika'] },
    { klucz: 'skrzynia',         etykieta: 'Skrzynia',          grupa: 'naped',       parametry: [] },
    { klucz: 'sprzeglo',         etykieta: 'Sprzęgło',          grupa: 'naped',       parametry: [] },
    { klucz: 'sprezynaPrzod',    etykieta: 'Sprężyna przód',    grupa: 'zawieszenie', parametry: ['sztywnoscSprezyny'] },
    { klucz: 'sprezynaTyl',      etykieta: 'Sprężyna tył',      grupa: 'zawieszenie', parametry: ['sztywnoscSprezyny'] },
    { klucz: 'amortyzatorPrzod', etykieta: 'Amortyzator przód', grupa: 'zawieszenie', parametry: ['tlumienieAmortyzatora'] },
    { klucz: 'amortyzatorTyl',   etykieta: 'Amortyzator tył',   grupa: 'zawieszenie', parametry: ['tlumienieAmortyzatora'] },
    { klucz: 'lift',             etykieta: 'Zestaw podnoszący', grupa: 'zawieszenie', parametry: [] },
    { klucz: 'oponaPrzod',       etykieta: 'Opona przód',       grupa: 'kola',        parametry: ['przyczepnosc', 'przyczepnoscSlizgowa', 'cisnienieOpony', 'oporToczeniaOpony'] },
    { klucz: 'oponaTyl',         etykieta: 'Opona tył',         grupa: 'kola',        parametry: ['przyczepnosc', 'przyczepnoscSlizgowa', 'cisnienieOpony', 'oporToczeniaOpony'] },
    { klucz: 'felgaPrzod',       etykieta: 'Felgi przód',       grupa: 'kola',        parametry: [] },
    { klucz: 'felgaTyl',         etykieta: 'Felgi tył',         grupa: 'kola',        parametry: [] },
    { klucz: 'lancuchPrzod',     etykieta: 'Łańcuch przód',     grupa: 'kola',        parametry: [] },
    { klucz: 'lancuchTyl',       etykieta: 'Łańcuch tył',       grupa: 'kola',        parametry: [] },
    { klucz: 'hamulecPrzod',     etykieta: 'Hamulce przód',     grupa: 'kola',        parametry: ['udzialHamowania'] },
    { klucz: 'hamulecTyl',       etykieta: 'Hamulce tył',       grupa: 'kola',        parametry: ['udzialHamowania'] },
    { klucz: 'hamulecPlyn',      etykieta: 'Płyn hamulcowy',    grupa: 'kola',        parametry: [] },
    { klucz: 'kierowca',         etykieta: 'Fotel i pasy',      grupa: 'kabina',      parametry: [] }
]);
// Części kół (opona, felga) są niezależne od osi: w pliku części "slot": "opona" / "felga" = komplet (na jedną oś), który można założyć na przód albo tył.
// Starsze pliki z konkretnym slotem (oponaPrzod, oponaTyl) działają jak dotąd, tylko na swojej osi.
export const OSIE = Object.freeze(['przod', 'tyl']);
export const RODZAJE_KOL = Object.freeze({
    opona: { przod: 'oponaPrzod', tyl: 'oponaTyl', etykieta: 'Opona' },
    felga: { przod: 'felgaPrzod', tyl: 'felgaTyl', etykieta: 'Felga' },
    lancuch: { przod: 'lancuchPrzod', tyl: 'lancuchTyl', etykieta: 'Łańcuch' }   // 1.4a: łańcuch na dowolną oś, dopasowany rozmiarem do zamontowanej opony (lancuchy.js)
});
function rodzajSlotu(klucz) {
    for (const [rodzaj, d] of Object.entries(RODZAJE_KOL)) for (const os of OSIE) if (d[os] === klucz) return { rodzaj, os };
    return null;
}
export const GRUPY = Object.freeze([
    { klucz: 'naped', etykieta: 'Napęd' }, { klucz: 'zawieszenie', etykieta: 'Zawieszenie' },
    { klucz: 'kola', etykieta: 'Opony i hamulce' }, { klucz: 'kabina', etykieta: 'Kabina' }
]);
export const KLASY = Object.freeze(['seria', 'sport', 'hd']);
export const ULEPSZENIA_DOZWOLONE = Object.freeze(['trwaloscKlockow', 'odpornoscPlynu']);
const NAZWY_PARAMETROW = {
    mocSilnika: 'Moc silnika', sztywnoscSprezyny: 'Sztywność sprężyny', tlumienieAmortyzatora: 'Tłumienie amortyzatora',
    przyczepnosc: 'Przyczepność', przyczepnoscSlizgowa: 'Przyczepność w poślizgu', cisnienieOpony: 'Sztywność opony',
    oporToczeniaOpony: 'Opór toczenia', udzialHamowania: 'Siła hamowania osi', trwaloscKlockow: 'Trwałość klocków', odpornoscPlynu: 'Odporność płynu na przegrzanie'
};

const slotInfo = (klucz) => SLOTY.find((s) => s.klucz === klucz) || null;
const jestLiczba = (x) => typeof x === 'number' && Number.isFinite(x);
const procent = (m) => { const p = Math.round((m - 1) * 100); return (p >= 0 ? '+' : '') + p + '%'; };

// ------------------------------------------------------------------ katalog części

// Sprawdza jeden opis części (zawartość pliku czesci/<id>.json). Zwraca { typ, bledy, ostrzezenia }; typ = null przy błędach.
// Domyślna ikona części bez własnego pola `grafika` (1.5k): opony wg stylu bieżnika, łańcuchy i lifty jedna ikona na slot. Brak pliku = UI pokazuje kod części.
export function grafikaDomyslnaCzesci(slot, bieznik) {
    if (slot === 'opona' && bieznik && bieznik.styl && bieznik.styl !== 'obraz') return `czesci/grafiki/opona_${bieznik.styl}.png`;
    if (slot === 'lancuch') return 'czesci/grafiki/lancuch.png';
    if (slot === 'lift') return 'czesci/grafiki/lift.png';
    return null;
}
export function walidujTypCzesci(o) {
    const bledy = [], ostrzezenia = [];
    if (!o || typeof o !== 'object' || Array.isArray(o)) return { typ: null, bledy: ['opis części musi być obiektem'], ostrzezenia };
    if (typeof o.id !== 'string' || !/^[a-z0-9_]+$/i.test(o.id)) bledy.push('id: tekst z liter, cyfr i _ (bez dwukropka i spacji)');
    const ogolny = Object.prototype.hasOwnProperty.call(RODZAJE_KOL, o.slot);   // "opona" / "felga": na dowolną oś
    const slot = slotInfo(o.slot) || (ogolny ? slotInfo(RODZAJE_KOL[o.slot].przod) : null);
    const rk = ogolny ? { rodzaj: o.slot, os: null } : rodzajSlotu(o.slot);
    const rodzaj = rk ? rk.rodzaj : null;
    if (!slot) bledy.push(`slot: nieznany "${o.slot}" (dozwolone: ${[...SLOTY.map((s) => s.klucz), ...Object.keys(RODZAJE_KOL)].join(', ')})`);
    if (typeof o.nazwa !== 'string' || !o.nazwa) bledy.push('nazwa: wymagany tekst');
    const klasa = o.klasa === undefined ? 'seria' : o.klasa;
    if (!KLASY.includes(klasa)) bledy.push(`klasa: dozwolone ${KLASY.join(', ')}`);
    if (!jestLiczba(o.cena) || o.cena < 0) bledy.push('cena: liczba >= 0');
    const zlom = o.zlom === undefined ? 0 : o.zlom;
    if (!jestLiczba(zlom) || zlom < 0) bledy.push('zlom: liczba >= 0');
    const pasuje = o.pasuje === undefined ? ['*'] : o.pasuje;
    if (!Array.isArray(pasuje) || pasuje.length === 0 || !pasuje.every((p) => typeof p === 'string' && p)) bledy.push('pasuje: niepusta lista id pojazdów (nazwy folderów) albo ["*"]');
    const ef = o.efekty === undefined ? {} : o.efekty;
    if (!ef || typeof ef !== 'object' || Array.isArray(ef)) bledy.push('efekty: obiekt');
    else {
        for (const k of Object.keys(ef)) if (!['wytrzymalosc', 'parametry', 'ulepszenia', 'paliwo', 'nawierzchnie'].includes(k)) bledy.push(`efekty.${k}: nieznane pole`);
        if (ef.wytrzymalosc !== undefined && (!jestLiczba(ef.wytrzymalosc) || ef.wytrzymalosc <= 0)) bledy.push('efekty.wytrzymalosc: liczba > 0 (1 = bazowo, 1.35 = o 35% dłużej)');
        for (const [nazwa, sekcja, dozwolone] of [['parametry', ef.parametry, slot ? slot.parametry : []], ['ulepszenia', ef.ulepszenia, ULEPSZENIA_DOZWOLONE]]) {
            if (sekcja === undefined) continue;
            if (!sekcja || typeof sekcja !== 'object' || Array.isArray(sekcja)) { bledy.push(`efekty.${nazwa}: obiekt`); continue; }
            for (const [k, v] of Object.entries(sekcja)) {
                if (!jestLiczba(v) || v <= 0) bledy.push(`efekty.${nazwa}.${k}: liczba > 0 (mnożnik)`);
                else if (!dozwolone.includes(k)) bledy.push(`efekty.${nazwa}.${k}: niedozwolone w tym slocie/sekcji (dozwolone: ${dozwolone.join(', ') || 'brak'})`);
            }
        }
    }
    if (ef && typeof ef === 'object' && !Array.isArray(ef) && ef.paliwo !== undefined) {
        const p = ef.paliwo;
        if (o.slot !== 'silnik') bledy.push('efekty.paliwo: tylko dla części w slocie "silnik"');
        else if (!p || typeof p !== 'object' || Array.isArray(p)) bledy.push('efekty.paliwo: obiekt { rodzaj?, mnoznikZuzycia? }');
        else {
            for (const k of Object.keys(p)) if (!['rodzaj', 'mnoznikZuzycia'].includes(k)) bledy.push(`efekty.paliwo.${k}: nieznane pole (dozwolone: rodzaj, mnoznikZuzycia)`);
            if (p.rodzaj !== undefined && !RODZAJE_PALIW.includes(p.rodzaj)) bledy.push(`efekty.paliwo.rodzaj: jedno z: ${RODZAJE_PALIW.join(', ')}`);
            if (p.mnoznikZuzycia !== undefined && (!jestLiczba(p.mnoznikZuzycia) || p.mnoznikZuzycia <= 0)) bledy.push('efekty.paliwo.mnoznikZuzycia: liczba > 0 (mnożnik, 0.8 = pali 20% mniej)');
        }
    }
    let bieznik = null, grafikaKola = null;   // wygląd koła w grze (1.2c): opona = styl bieżnika, felga = obrazek
    if (o.bieznik !== undefined) {
        const b = o.bieznik;
        if (rodzaj !== 'opona') bledy.push('bieznik: tylko dla opon');
        else if (!b || typeof b !== 'object' || Array.isArray(b)) bledy.push('bieznik: obiekt {"styl": ..., "grafika": ...}');
        else {
            if (!STYLE_BIEZNIKA.includes(b.styl)) bledy.push(`bieznik.styl: "${b.styl}" nieznany (dozwolone: ${STYLE_BIEZNIKA.join(', ')})`);
            else if (b.styl === 'obraz' && (typeof b.grafika !== 'string' || !b.grafika)) bledy.push('bieznik.grafika: styl "obraz" wymaga ścieżki do obrazka');
            else if (b.grafika !== undefined && typeof b.grafika !== 'string') bledy.push('bieznik.grafika: tekst (ścieżka)');
            else bieznik = { styl: b.styl, grafika: b.styl === 'obraz' ? b.grafika : null };
        }
    }
    if (o.grafikaKola !== undefined) {
        if (rodzaj !== 'felga') bledy.push('grafikaKola: tylko dla felg');
        else if (typeof o.grafikaKola !== 'string' || !o.grafikaKola) bledy.push('grafikaKola: ścieżka do obrazka felgi (tekst)');
        else grafikaKola = o.grafikaKola;
    }
    let masa = null, fabrycznaDla = null, lift = null;   // 1.2d: masa opony/felgi [kg], oznaczenie części fabrycznej pojazdu, zestaw podnoszący
    if (o.masa !== undefined) {
        if (rodzaj !== 'opona' && rodzaj !== 'felga' && o.slot !== 'silnik') bledy.push('masa: tylko dla opon, felg i silników');
        else if (!jestLiczba(o.masa) || o.masa <= 0) bledy.push('masa: liczba > 0 (kg, jedna sztuka)');
        else masa = o.masa;
    }
    if (o.fabrycznaDla !== undefined) {
        const f = o.fabrycznaDla;
        if (rodzaj !== 'opona' && rodzaj !== 'felga' && o.slot !== 'silnik') bledy.push('fabrycznaDla: tylko dla opon, felg i silników');
        else if (o.slot === 'silnik') {   // silnik nie ma osi: {"pojazd": "Folder"} (osie opcjonalne, puste)
            if (!f || typeof f !== 'object' || Array.isArray(f) || typeof f.pojazd !== 'string' || !f.pojazd || (f.osie !== undefined && !(Array.isArray(f.osie) && f.osie.length === 0))) bledy.push('fabrycznaDla (silnik): {"pojazd": "Folder", "osie": []}');
            else fabrycznaDla = { pojazd: f.pojazd, osie: [] };
        }
        else if (!f || typeof f !== 'object' || Array.isArray(f) || typeof f.pojazd !== 'string' || !f.pojazd || !Array.isArray(f.osie) || f.osie.length === 0 || !f.osie.every((x) => OSIE.includes(x))) bledy.push('fabrycznaDla: {"pojazd": "Folder", "osie": ["przod", "tyl"]}');
        else fabrycznaDla = { pojazd: f.pojazd, osie: [...f.osie] };
    }
    let silnik = null;   // 1.3a: dane silnika jako części (patrz silnik.js)
    if (o.slot === 'silnik') { const r = sprawdzSilnikCzesci(o); bledy.push(...r.bledy); silnik = r.dane; }
    else for (const p of ['wymiary', 'srodekMasy', 'mocowanie', 'rodzajPaliwa', 'silnik']) if (o[p] !== undefined) bledy.push(`${p}: tylko dla części w slocie "silnik"`);
    let lancuch = null;   // 1.4a: dane łańcucha (lancuchy.js)
    if (rodzaj === 'lancuch') { const r = sprawdzLancuch(o.lancuch); bledy.push(...r.bledy); lancuch = r.dane; if (lancuch && lancuch.masaKg !== null && o.masa !== undefined) bledy.push('masa: dla łańcucha użyj lancuch.masaKg'); }
    else if (o.lancuch !== undefined) bledy.push('lancuch: tylko dla części w slocie "lancuch"');
    if (o.slot === 'lift') {
        if (!o.lift || typeof o.lift !== 'object' || Array.isArray(o.lift) || !jestLiczba(o.lift.liftCm) || o.lift.liftCm <= 0) bledy.push('lift: zestaw podnoszący wymaga {"liftCm": liczba > 0}');
        else lift = { liftCm: o.lift.liftCm };
    } else if (o.lift !== undefined) bledy.push('lift: tylko dla części w slocie "lift"');
    if (o.wSklepie !== undefined && typeof o.wSklepie !== 'boolean') bledy.push('wSklepie: true albo false (false = część tylko dla starych zapisów, nie jest sprzedawana)');
    for (const pole of ['kod', 'opis', 'grafika']) if (o[pole] !== undefined && typeof o[pole] !== 'string') bledy.push(`${pole}: tekst`);
    let czynnikiNaw = {};
    if (ef && ef.nawierzchnie !== undefined) {
        if (rodzaj !== 'opona') bledy.push('efekty.nawierzchnie: tylko dla opon (slot "opona", oponaPrzod albo oponaTyl)');
        else { const r = znormalizujCzynnikiOpony(ef.nawierzchnie, 'efekty.nawierzchnie'); bledy.push(...r.bledy); czynnikiNaw = r.czynniki; }
    }
    // Opona z rozmiarem (krok 1.2a): rozmiar [+ rodzina albo jawne parametry] daje parametry ABSOLUTNE, niezależne od pojazdu (patrz kola.js).
    //   "rozmiar": {szerokoscMm, profilProc, felgaCale};  "rodzina": {rozmiarRef, przyczepnosc, ...} (skalowanie z rozmiarem);  "parametry": {promienKola, ...} (jawne, nadpisują wynik)
    let opona = null, felga = null;
    if (rodzaj === 'felga') {   // felga: tylko średnica w calach (krok 1.2b); pasuje do opony o tej samej średnicy osadzenia
        const rf = o.rozmiar;
        if (!rf || typeof rf !== 'object' || Array.isArray(rf)) bledy.push('rozmiar: felga wymaga obiektu {"felgaCale": liczba}');
        else {
            for (const k of Object.keys(rf)) if (k !== 'felgaCale') bledy.push(`rozmiar.${k}: felga ma tylko felgaCale (średnica w calach)`);
            if (!jestLiczba(rf.felgaCale) || rf.felgaCale < 8 || rf.felgaCale > 50) bledy.push('rozmiar.felgaCale: liczba 8–50 (cale)');
            else felga = { felgaCale: rf.felgaCale };
        }
        if (o.rodzina !== undefined || o.parametry !== undefined) bledy.push('rodzina/parametry: nie dotyczą felg (na razie felga ma tylko rozmiar)');
    } else if (o.rozmiar !== undefined || o.rodzina !== undefined || o.parametry !== undefined) {
        if (rodzaj !== 'opona') bledy.push('rozmiar/rodzina/parametry: tylko dla opon i felg (slot "opona", "felga", oponaPrzod, oponaTyl, felgaPrzod, felgaTyl)');
        else {
            try {
                if (o.rozmiar === undefined) throw new Error('rozmiar: wymagany, gdy część ma rodzinę lub jawne parametry');
                sprawdzRozmiar(o.rozmiar, 'rozmiar');
                let par;
                if (o.rodzina !== undefined) par = parametryOpony(o.rodzina, o.rozmiar);
                else { const g = geometria(o.rozmiar); par = { promienKola: g.promienKola, szerokoscOpony: g.szerokoscOpony, grubloscOpony: g.grubloscOpony }; }
                if (o.parametry !== undefined) {
                    if (!o.parametry || typeof o.parametry !== 'object' || Array.isArray(o.parametry)) throw new Error('parametry: obiekt');
                    for (const [k, v] of Object.entries(o.parametry)) {
                        if (!PARAMETRY_OPONY.includes(k)) throw new Error(`parametry.${k}: nieznany parametr opony (dozwolone: ${PARAMETRY_OPONY.join(', ')})`);
                        if (!jestLiczba(v) || v <= 0) throw new Error(`parametry.${k}: liczba > 0`);
                        par[k] = v;
                    }
                }
                opona = { rozmiar: { ...o.rozmiar }, parametry: par };
            } catch (e) { bledy.push(e.message); }
        }
    }
    if (bledy.length) return { typ: null, bledy, ostrzezenia };
    const typ = {
        id: o.id, kod: o.kod || o.id.toUpperCase(), slot: o.slot, nazwa: o.nazwa, klasa, cena: o.cena, zlom, pasuje: [...pasuje],
        opis: o.opis || '', grafika: o.grafika || grafikaDomyslnaCzesci(o.slot, bieznik), wSklepie: o.wSklepie !== false,
        efekty: { nawierzchnie: czynnikiNaw, wytrzymalosc: ef.wytrzymalosc === undefined ? 1 : ef.wytrzymalosc, parametry: { ...(ef.parametry || {}) }, ulepszenia: { ...(ef.ulepszenia || {}) },
            paliwo: { rodzaj: (ef.paliwo && ef.paliwo.rodzaj) || (silnik && silnik.rodzajPaliwa) || null, mnoznikZuzycia: (ef.paliwo && ef.paliwo.mnoznikZuzycia) || 1 } },
        opona, felga, bieznik, grafikaKola, masa, fabrycznaDla, lift, silnik, lancuch, rodzaj, sloty: ogolny ? OSIE.map((os) => RODZAJE_KOL[o.slot][os]) : [o.slot], osFabryczna: null, fabryczna: false
    };
    return { typ, bledy, ostrzezenia };
}

// Część fabryczna pojazdu (wirtualna, nie ma pliku): każdy pojazd startuje z kompletem takich części, a po wymianie trafiają do magazynu.
export function typFabryczny(slot, pojazdId) {
    const s = slotInfo(slot); if (!s) return null;
    return { id: `fabryczna:${pojazdId}:${slot}`, kod: 'STD', slot, nazwa: slot === 'lift' ? 'Bez zestawu podnoszącego' : (rodzajSlotu(slot) || {}).rodzaj === 'lancuch' ? 'Bez łańcucha' : `Fabryczna: ${s.etykieta.toLowerCase()}`, klasa: 'seria', cena: 0, zlom: 0, pasuje: [pojazdId],
        opis: 'Część dostarczona z pojazdem.', grafika: null, efekty: { nawierzchnie: {}, wytrzymalosc: 1, parametry: {}, ulepszenia: {}, paliwo: { rodzaj: null, mnoznikZuzycia: 1 } }, fabryczna: true, masa: null, fabrycznaDla: null, lift: null, silnik: null, lancuch: null,
        rodzaj: (rodzajSlotu(slot) || {}).rodzaj || null, sloty: [slot], felga: null, osFabryczna: (rodzajSlotu(slot) || {}).os || null };   // fabryczna opona/felga zostaje na swojej osi (jej parametry zna tylko plik pojazdu)
}

// katalog = { typy: Map(id → typ), bledy: [] }
export function utworzKatalog(lista) {
    const katalog = { typy: new Map(), bledy: [] };
    for (const o of lista || []) {
        const w = walidujTypCzesci(o);
        const id = o && o.id;
        if (!w.typ) { katalog.bledy.push(`${id || '(bez id)'}: ${w.bledy.join('; ')}`); continue; }
        if (katalog.typy.has(w.typ.id)) { katalog.bledy.push(`${w.typ.id}: zduplikowane id`); continue; }
        katalog.typy.set(w.typ.id, w.typ);
    }
    return katalog;
}

// Wczytuje czesci/katalog.json ({ "wersja": 1, "czesci": ["id1", "id2", ...] }) i czesci/<id>.json. Uszkodzony plik nie blokuje reszty.
export async function wczytajKatalog(fetchFn, baza = 'czesci/') {
    const lista = [], bledy = [];
    let idy = [];
    try {
        const r = await fetchFn(baza + 'katalog.json'); if (!r.ok) throw new Error('HTTP ' + r.status);
        const k = await r.json(); idy = Array.isArray(k.czesci) ? k.czesci : [];
    } catch (e) { bledy.push('katalog.json: ' + e.message); }
    await Promise.all(idy.map(async (id, i) => {
        try { const r = await fetchFn(`${baza}${id}.json`); if (!r.ok) throw new Error('HTTP ' + r.status); lista[i] = await r.json(); }
        catch (e) { bledy.push(`${id}.json: ${e.message}`); }
    }));
    const katalog = utworzKatalog(lista.filter(Boolean)); katalog.bledy.unshift(...bledy);
    return katalog;
}

export function pobierzTyp(katalog, typId) {
    if (katalog.typy.has(typId)) return katalog.typy.get(typId);
    const m = /^fabryczna:([^:]+):(.+)$/.exec(typId || '');
    return m ? typFabryczny(m[2], m[1]) : null;
}
export function zgodnaZPojazdem(typ, modelId) { return typ.pasuje.includes('*') || typ.pasuje.includes(modelId); }
// ---- egzemplarze (v5): klucz wpisu w stan.pojazdy = id EGZEMPLARZA (stan, garaż, części zamontowane); `modelId` = folder pojazdu/przyczepy (dane JSON, grafika, zgodność części,
// części fabryczne `fabryczna:<modelId>:<slot>`). Zapisy sprzed v5 miały klucz = model, więc dla pierwszego egzemplarza oba id są takie same.
export const modelPojazdu = (stan, id) => { const p = stan && stan.pojazdy && stan.pojazdy[id]; return (p && p.modelId) || id; };
export const rodzajPozycji = (stan, id) => { const p = stan.pojazdy[id]; return p ? (p.rodzaj === 'przyczepa' ? 'przyczepa' : 'pojazd') : null; };
export const slotyWpisu = (p) => (p && p.rodzaj === 'przyczepa' && Array.isArray(p.sloty)) ? SLOTY.filter((s) => p.sloty.includes(s.klucz)) : SLOTY;
// Sloty przyczepy jednoosiowej: koło (opona + felga) na tylnej osi; sprężyna i amortyzator tylko przy zawieszeniu resorowanym. Hamulców, napędu i silnika przyczepa nie ma (na razie).
export function slotyPrzyczepy(opis) {
    const w = ['oponaTyl', 'felgaTyl'];
    if (opis && opis.zawieszenie && opis.zawieszenie.typ === 'resorowana') w.push('sprezynaTyl', 'amortyzatorTyl');
    return w;
}
// ---- zgodność kół: opona + felga na osi
const ctxKol = (pojazdId, opcje) => { const c = opcje && opcje.kola ? opcje.kola(pojazdId) : null; return c && c.zabudowaKol ? c : null; };
// Rozmiar części kołowej: opona { szerokoscMm, profilProc, felgaCale }, felga { felgaCale }; null, gdy nieznany (część fabryczna bez danych pojazdu).
export function rozmiarCzesci(typ, pojazdId, opcje) {
    if (typ.rodzaj === 'opona' && typ.opona) return typ.opona.rozmiar;
    if (typ.rodzaj === 'felga' && typ.felga) return { felgaCale: typ.felga.felgaCale };
    if (typ.fabryczna && typ.osFabryczna) {
        const c = ctxKol(pojazdId, opcje), sr = c && c.zabudowaKol.seryjne && c.zabudowaKol.seryjne[typ.osFabryczna];
        if (sr) return typ.rodzaj === 'felga' ? { felgaCale: sr.felgaCale } : sr;
    }
    return null;
}
// Para opona + felga na osi `os`: tekst powodu niezgodności albo null. Opona albo felga może być null (wtedy sprawdzamy tylko to, co znamy).
function niezgodnoscPary(opona, felga, os, pojazdId, opcje, liftCm = 0) {
    const c = ctxKol(pojazdId, opcje), kola = c ? c.zabudowaKol : null;
    const ro = opona ? rozmiarCzesci(opona, pojazdId, opcje) : null, rf = felga ? rozmiarCzesci(felga, pojazdId, opcje) : null;
    if (ro && ro.szerokoscMm !== undefined) {
        const w = czyPasuje(ro, kola, os, { felgaCale: rf ? rf.felgaCale : ro.felgaCale, liftCm });
        return w.ok ? null : w.powody.join('; ');
    }
    const min = kola && kola.felgaMinCale && kola.felgaMinCale[os];
    if (rf && min !== undefined && min !== null && rf.felgaCale < min) return `felga ${rf.felgaCale}″ jest mniejsza niż najmniejsza dopuszczalna w tym pojeździe (${min}″)`;
    return null;
}
const typZamontowany = (stan, katalog, pojazdId, slot) => { const poj = stan.pojazdy[pojazdId]; const id = poj && poj.zamontowane[slot]; return id && stan.instancje[id] ? pobierzTyp(katalog, stan.instancje[id].typId) : null; };
// Czy część kołowa (opona/felga) pasuje na oś `os` pojazdu przy aktualnie zamontowanym drugim elemencie koła? `zastap` = { opona?, felga? } (typy) podmienia element do sprawdzenia.
export function niezgodnoscNaOsi(stan, katalog, pojazdId, typ, os, opcje, zastap = {}) {
    if (!typ || !typ.rodzaj || !stan.pojazdy[pojazdId]) return null;
    if (typ.rodzaj === 'lancuch') {   // łańcuch: rozmiar musi pasować do opony zamontowanej na tej osi (albo podanej w zastap.opona)
        const op = zastap.opona !== undefined ? zastap.opona : typZamontowany(stan, katalog, pojazdId, RODZAJE_KOL.opona[os]);
        return niezgodnoscLancuchaZOpona(typ, op, pojazdId, opcje);
    }
    const opona = zastap.opona !== undefined ? zastap.opona : (typ.rodzaj === 'opona' ? typ : typZamontowany(stan, katalog, pojazdId, RODZAJE_KOL.opona[os]));
    const felga = zastap.felga !== undefined ? zastap.felga : (typ.rodzaj === 'felga' ? typ : typZamontowany(stan, katalog, pojazdId, RODZAJE_KOL.felga[os]));
    return niezgodnoscPary(opona, felga, os, pojazdId, opcje, liftZamontowany(stan, katalog, pojazdId));
}
// Łańcuch a opona: tekst powodu niezgodności albo null. Łańcuch fabryczny („bez łańcucha”) pasuje zawsze.
function niezgodnoscLancuchaZOpona(lancuch, opona, pojazdId, opcje) {
    if (!lancuch || !lancuch.lancuch) return null;
    if (!opona) return 'na tej osi nie ma opony';
    const w = czyPasujeLancuch(lancuch.lancuch, rozmiarCzesci(opona, pojazdId, opcje));
    return w.ok ? null : w.powody.join('; ');
}
// Zmiana opony na osi, na której jest założony łańcuch: musi pasować do łańcucha (inaczej najpierw trzeba zdjąć łańcuch). Tekst powodu albo null.
function niezgodnoscOponyZLancuchem(stan, katalog, pojazdId, os, nowaOpona, opcje) {
    const l = typZamontowany(stan, katalog, pojazdId, RODZAJE_KOL.lancuch[os]);
    if (!l || !l.lancuch) return null;
    const n = niezgodnoscLancuchaZOpona(l, nowaOpona, pojazdId, opcje);
    return n ? `na tej osi jest założony łańcuch (${l.nazwa}), a nowa opona do niego nie pasuje: ${n}. Najpierw zdejmij łańcuch` : null;
}
// Czy silnik (część z danymi) mieści się w komorze aktywnego pojazdu? Tekst powodu albo null. Silnik fabryczny tego pojazdu pasuje zawsze;
// silnik bez danych (stary) i pojazd niewczytany (brak kontekstu) nie są sprawdzane.
export function niezgodnoscSilnika(typ, pojazdId, opcje, modelId = pojazdId) {
    if (!typ || typ.slot !== 'silnik' || !typ.silnik || typ.fabryczna) return null;
    if (typ.fabrycznaDla && typ.fabrycznaDla.pojazd === modelId) return null;
    const c = opcje && opcje.silnik ? opcje.silnik(pojazdId) : null;
    if (!c) return null;
    const w = czyPasujeSilnik(typ.silnik, c.komora || null);
    return w.ok ? null : w.powody.join('; ');
}
// Wysokość zamontowanego zestawu podnoszącego [cm] (0 = brak).
export function liftZamontowany(stan, katalog, pojazdId) { const t = typZamontowany(stan, katalog, pojazdId, 'lift'); return t && t.lift ? t.lift.liftCm : 0; }
// Czy po zamontowaniu zestawu `typ` (slot lift; typ fabryczny = bez zestawu) obie osie nadal mieszczą swoje opony? Tekst powodu albo null.
function niezgodnoscLiftu(stan, katalog, pojazdId, typ, opcje) {
    const cm = typ.lift ? typ.lift.liftCm : 0;
    for (const os of OSIE) {
        const op = typZamontowany(stan, katalog, pojazdId, RODZAJE_KOL.opona[os]), fe = typZamontowany(stan, katalog, pojazdId, RODZAJE_KOL.felga[os]);
        const n = niezgodnoscPary(op, fe, os, pojazdId, opcje, cm);
        if (n) return `${os === 'przod' ? 'przednie' : 'tylne'} koło się nie mieści: ${n}`;
    }
    return null;
}
// Osie, na które można założyć część (konkretny slot = jedna oś, część ogólna = obie).
export const osieCzesci = (typ) => !typ.rodzaj ? [] : OSIE.filter((os) => typ.sloty.includes(typ.rodzaj ? RODZAJE_KOL[typ.rodzaj][os] : typ.slot));
export function opisEfektow(typ) {
    const w = [], e = typ.efekty;
    if (e.wytrzymalosc !== 1) w.push(`Wytrzymałość ${Math.round(e.wytrzymalosc * 100)}%`);
    for (const [k, v] of Object.entries(e.parametry)) w.push(`${NAZWY_PARAMETROW[k] || k} ${procent(v)}`);
    for (const [k, v] of Object.entries(e.ulepszenia)) w.push(`${NAZWY_PARAMETROW[k] || k} ${procent(v)}`);
    for (const [id, c] of Object.entries(e.nawierzchnie || {})) {   // np. "Błoto: przyczepność +40%, opór toczenia -10%"
        const cz = [];
        if (c.przyczepnoscStatyczna === c.przyczepnoscSlizgowa) { if (c.przyczepnoscStatyczna !== 1) cz.push(`przyczepność ${procent(c.przyczepnoscStatyczna)}`); }
        else { if (c.przyczepnoscStatyczna !== 1) cz.push(`przyczepność ${procent(c.przyczepnoscStatyczna)}`); if (c.przyczepnoscSlizgowa !== 1) cz.push(`w poślizgu ${procent(c.przyczepnoscSlizgowa)}`); }
        if (c.sztywnoscPoslizgu !== 1) cz.push(`sztywność poślizgu ${procent(c.sztywnoscPoslizgu)}`);
        if (c.oporToczenia !== 1) cz.push(`opór toczenia ${procent(c.oporToczenia)}`);
        if (cz.length) w.push(`${nazwaNawierzchni(id)}: ${cz.join(', ')}`);
    }
    if (typ.lancuch) {   // łańcuch: wpływ na przyczepność na nawierzchniach (np. "Śnieg: przyczepność +38%") i zakres rozmiarów
        for (const [id, v] of Object.entries(typ.lancuch.przyczepnosc)) if (v !== 1) w.push(`${nazwaNawierzchni(id)}: przyczepność ${procent(v)}`);
        for (const [id, v] of Object.entries(typ.lancuch.oporToczenia)) if (v !== 1) w.push(`${nazwaNawierzchni(id)}: opór toczenia ${procent(v)}`);   // 1.4e
        w.push(`Pasuje na opony: ${opisRozmiaruLancucha(typ.lancuch)}`);
    }
    if (e.paliwo && e.paliwo.rodzaj) w.push(`Paliwo: ${(PALIWA_DOMYSLNE[e.paliwo.rodzaj] || {}).nazwa || e.paliwo.rodzaj}`);
    if (e.paliwo && e.paliwo.mnoznikZuzycia !== 1) w.push(`Zużycie paliwa ${procent(e.paliwo.mnoznikZuzycia)}`);
    return w.length ? w : ['Parametry bazowe'];
}
export function wartoscZlomu(typ /*, instancja */) { return typ.zlom; }   // haczyk na przyszłą ekonomię (np. zależność od zdrowia)

// ------------------------------------------------------------------ stan

export function nowyStanGracza({ monety = 0, pojazdStartowy = POJAZD_STARTOWY } = {}) {
    const stan = { wersja: WERSJA_ZAPISU, monety, aktywnyPojazd: null, pozycjaGarazu: null, nastepneId: 1, licznikiModeli: {}, pojazdy: {}, instancje: {}, trasy: {} };
    if (pojazdStartowy) { odblokujPojazd(stan, pojazdStartowy); stan.aktywnyPojazd = pojazdStartowy; }
    return stan;
}
const blad = (tekst) => ({ ok: false, blad: tekst });
function nowaInstancja(stan, typId) {
    const id = 'i' + stan.nastepneId++;
    const inst = { id, typId, zuzycie: null, zamontowanaW: null };
    stan.instancje[id] = inst; return inst;
}

// Nowy egzemplarz pojazdu albo przyczepy z kompletem części fabrycznych (wszystkie zamontowane). Klucz = modelId, gdy wolny (zgodnie z zapisami sprzed v5),
// inaczej nowy id ('v<n>' pojazd, 'p<n>' przyczepa). numer = kolejny egzemplarz tego modelu (nadawany raz, przy zakupie).
function dodajEgzemplarz(stan, modelId, rodzaj, sloty) {
    const klucz = stan.pojazdy[modelId] ? (rodzaj === 'przyczepa' ? 'p' : 'v') + (stan.nastepneId++) : modelId;
    if (!stan.licznikiModeli || typeof stan.licznikiModeli !== 'object') stan.licznikiModeli = {};
    const numer = (stan.licznikiModeli[modelId] || 0) + 1; stan.licznikiModeli[modelId] = numer;
    const lista = rodzaj === 'przyczepa' ? SLOTY.filter((x) => sloty.includes(x.klucz)) : SLOTY;
    const zam = {};
    for (const x of lista) { const inst = nowaInstancja(stan, `fabryczna:${modelId}:${x.klucz}`); inst.zamontowanaW = klucz; zam[x.klucz] = inst.id; }
    const wpis = { rodzaj, modelId, numer, zamontowane: zam };
    if (rodzaj === 'przyczepa') { wpis.sloty = lista.map((x) => x.klucz); wpis.sprzezonaZ = null; }
    else wpis.paliwo = { litry: null, rodzaj: null };   // litry null = pełny bak (pojemność zna dopiero rdzeń z JSON-a pojazdu)
    stan.pojazdy[klucz] = wpis;
    return klucz;
}
const maModel = (stan, modelId, rodzaj) => Object.values(stan.pojazdy).some((p) => p.modelId === modelId && (p.rodzaj === 'przyczepa') === (rodzaj === 'przyczepa'));
// Odblokowanie pojazdu (np. po zakupie w salonie): dostaje komplet części fabrycznych. Drugi egzemplarz tego samego modelu: kupZGieldy.
export function odblokujPojazd(stan, pojazdId) {
    if (typeof pojazdId !== 'string' || !pojazdId) return blad('Nieprawidłowy pojazd.');
    if (maModel(stan, pojazdId, 'pojazd')) return blad('Pojazd jest już odblokowany.');
    const id = dodajEgzemplarz(stan, pojazdId, 'pojazd');
    if (!stan.aktywnyPojazd) stan.aktywnyPojazd = id;
    return { ok: true, id };
}
// Zakup pojazdu w menu wyboru: pobiera cenę i odblokowuje pojazd (komplet części fabrycznych). Cena >= 0.
export function kupPojazd(stan, pojazdId, cena) {
    if (typeof pojazdId !== 'string' || !pojazdId) return blad('Nieprawidłowy pojazd.');
    if (!jestLiczba(cena) || cena < 0) return blad('Ten pojazd nie jest na sprzedaż.');
    if (maModel(stan, pojazdId, 'pojazd')) return blad('Ten pojazd już posiadasz.');
    if (stan.monety < cena) return { ...blad('Za mało środków: brakuje ' + Math.ceil(cena - stan.monety).toLocaleString('pl-PL') + ' zł.'), brakuje: Math.ceil(cena - stan.monety) };
    const w = odblokujPojazd(stan, pojazdId); if (!w.ok) return w;
    stan.monety -= cena;
    return { ok: true, pojazdId, id: w.id, cena };
}
// Giełda: zakup pojazdu albo przyczepy (także kolejnego egzemplarza tego samego modelu). oferta = { rodzaj: 'pojazd'|'przyczepa', modelId }, sloty = sloty przyczepy (slotyPrzyczepy).
export function kupZGieldy(stan, oferta, cena, sloty) {
    if (!oferta || typeof oferta.modelId !== 'string' || !oferta.modelId || !['pojazd', 'przyczepa'].includes(oferta.rodzaj)) return blad('Nieprawidłowa oferta.');
    if (!jestLiczba(cena) || cena < 0) return blad('Ta oferta jest już nieaktualna.');
    if (oferta.rodzaj === 'przyczepa' && (!Array.isArray(sloty) || !sloty.length || sloty.some((k) => !slotInfo(k)))) return blad('Brak danych tej przyczepy (nie da się jej kupić).');
    if (stan.monety < cena) return { ...blad('Za mało środków: brakuje ' + Math.ceil(cena - stan.monety).toLocaleString('pl-PL') + ' zł.'), brakuje: Math.ceil(cena - stan.monety) };
    const id = dodajEgzemplarz(stan, oferta.modelId, oferta.rodzaj, sloty);
    stan.monety -= cena;
    return { ok: true, id, rodzaj: oferta.rodzaj, modelId: oferta.modelId, numer: stan.pojazdy[id].numer, cena };
}
export function ustawAktywnyPojazd(stan, pojazdId) {
    if (!stan.pojazdy[pojazdId]) return blad('Pojazd nie jest odblokowany.');
    if (rodzajPozycji(stan, pojazdId) !== 'pojazd') return blad('Przyczepą nie da się jeździć. Podepnij ją do pojazdu.');
    stan.aktywnyPojazd = pojazdId; return { ok: true };
}
// Stanowisko garażu (1.5g): pozycja, nad którą pracujesz w garażu i sklepie. To albo przyczepa (wtedy niezależna od pojazdu do jazdy),
// albo pojazd do jazdy. Pojazd, który nie jest do jazdy, nie może być stanowiskiem: dane kół, silnika i paliwa ma tylko wczytany pojazd.
// Wybór innego pojazdu w garażu ustawia go więc jako pojazd do jazdy (pozycjaGarazu = null, a rdzeń gry wczytuje model).
export function ustawPozycjeGarazu(stan, id) {
    if (!stan.pojazdy[id]) return blad('Nie ma takiej pozycji w taborze.');
    if (rodzajPozycji(stan, id) === 'pojazd') { stan.aktywnyPojazd = id; stan.pozycjaGarazu = null; return { ok: true, id, rodzaj: 'pojazd' }; }
    stan.pozycjaGarazu = id; return { ok: true, id, rodzaj: 'przyczepa' };
}
export const pozycjaGarazuId = (stan) => (stan.pozycjaGarazu && stan.pojazdy[stan.pozycjaGarazu] && stan.pojazdy[stan.pozycjaGarazu].rodzaj === 'przyczepa') ? stan.pozycjaGarazu : stan.aktywnyPojazd;

// ------------------------------------------------------------------ przyczepy: sprzęganie
// przyczepa.sprzezonaZ = id pojazdu (egzemplarza) albo null. Na razie jedna przyczepa na pojazd i jeden pojazd na przyczepę.
// opcje.zgodnoscHolowania(modelPojazdu, modelPrzyczepy) → { ok, powody, ostrzezenia } albo null (brak danych modelu): wtedy nie sprzęgamy.
export const przyczepaPojazdu = (stan, pojazdId) => Object.keys(stan.pojazdy).find((k) => stan.pojazdy[k].rodzaj === 'przyczepa' && stan.pojazdy[k].sprzezonaZ === pojazdId) || null;
export function sprzegnij(stan, przyczepaId, pojazdId, opcje = {}) {
    if (rodzajPozycji(stan, przyczepaId) !== 'przyczepa') return blad('To nie jest przyczepa.');
    if (rodzajPozycji(stan, pojazdId) !== 'pojazd') return blad('Przyczepę można podpiąć tylko do pojazdu.');
    const z = opcje.zgodnoscHolowania ? opcje.zgodnoscHolowania(modelPojazdu(stan, pojazdId), modelPojazdu(stan, przyczepaId)) : null;
    if (!z) return blad('Brak danych o zaczepie tego pojazdu lub przyczepy.');
    if (!z.ok) return { ...blad('Ta przyczepa nie pasuje do tego pojazdu: ' + z.powody.join('; ') + '.'), powody: z.powody };
    const zajeta = przyczepaPojazdu(stan, pojazdId);
    if (zajeta && zajeta !== przyczepaId) return blad('Ten pojazd ma już podpiętą przyczepę. Najpierw ją odepnij.');
    stan.pojazdy[przyczepaId].sprzezonaZ = pojazdId;
    return { ok: true, przyczepaId, pojazdId, ostrzezenia: z.ostrzezenia || [] };
}
export function odepnij(stan, przyczepaId) {
    if (rodzajPozycji(stan, przyczepaId) !== 'przyczepa') return blad('To nie jest przyczepa.');
    if (!stan.pojazdy[przyczepaId].sprzezonaZ) return blad('Ta przyczepa nie jest podpięta.');
    const od = stan.pojazdy[przyczepaId].sprzezonaZ; stan.pojazdy[przyczepaId].sprzezonaZ = null;
    return { ok: true, przyczepaId, pojazdId: od };
}
// ------------------------------------------------------------------ sprzedaż
// Cena sprzedaży = udział (domyślnie 50%) ceny zakupu modelu (ekonomia.json: cenyPojazdow / cenyPrzyczep). Model bez ceny zakupu (np. startowy Fiat) nie ma ceny sprzedaży.
export const UDZIAL_SPRZEDAZY = 0.5;
export function cenaSprzedazy(stan, id, opcje = {}) {
    const p = stan.pojazdy[id]; if (!p) return null;
    const tab = (p.rodzaj === 'przyczepa' ? opcje.cenyPrzyczep : opcje.cenyPojazdow) || {};
    const c = Object.prototype.hasOwnProperty.call(tab, p.modelId) ? tab[p.modelId] : null;
    if (!jestLiczba(c) || c <= 0) return null;
    return Math.round(c * (jestLiczba(opcje.udzialSprzedazy) ? opcje.udzialSprzedazy : UDZIAL_SPRZEDAZY));
}
export function powodBlokadySprzedazy(stan, id, opcje = {}) {
    const p = stan.pojazdy[id]; if (!p) return 'Nie ma takiej pozycji w taborze.';
    if (cenaSprzedazy(stan, id, opcje) === null) return 'Tego modelu nie da się sprzedać (brak ceny).';
    if (p.rodzaj !== 'przyczepa') {
        if (id === stan.aktywnyPojazd) return 'Nie sprzedasz pojazdu, którym jeździsz. Najpierw wybierz do jazdy inny.';
        if (Object.values(stan.pojazdy).filter((x) => x.rodzaj !== 'przyczepa').length < 2) return 'Nie można sprzedać ostatniego pojazdu.';
    }
    return null;
}
// Sprzedaż: części fabryczne znikają, pozostałe wracają do magazynu; przyczepa zostaje odpięta (sprzedaż pojazdu odpina jego przyczepę).
export function sprzedaj(stan, id, opcje = {}) {
    const powod = powodBlokadySprzedazy(stan, id, opcje); if (powod) return blad(powod);
    const p = stan.pojazdy[id], kwota = cenaSprzedazy(stan, id, opcje);
    const wrocilo = [];
    for (const iid of Object.values(p.zamontowane)) {
        const inst = stan.instancje[iid]; if (!inst) continue;
        if (inst.typId.startsWith('fabryczna:')) delete stan.instancje[iid]; else { inst.zamontowanaW = null; wrocilo.push(iid); }
    }
    for (const x of Object.values(stan.pojazdy)) if (x.rodzaj === 'przyczepa' && x.sprzezonaZ === id) x.sprzezonaZ = null;
    delete stan.pojazdy[id];
    if (stan.pozycjaGarazu === id) stan.pozycjaGarazu = null;
    stan.monety += kwota;
    return { ok: true, id, kwota, rodzaj: p.rodzaj === 'przyczepa' ? 'przyczepa' : 'pojazd', modelId: p.modelId, wrocilyDoMagazynu: wrocilo };
}

// ------------------------------------------------------------------ paliwo
// Stan baku pojazdu: { litry: liczba | null (null = pełny), rodzaj: 'benzyna' | 'diesel' | null (null = rodzaj silnika) }.
// Pojemność, rezerwę i rodzaj paliwa silnika zna rdzeń (JSON pojazdu + zamontowany silnik): dostarcza je funkcja opcje.paliwoPojazdu(pojazdId)
// → { pojemnoscL, rezerwaL, rodzaj } albo null (pojazd bez modelu paliwa / nie jest aktywny).
function wpisPaliwa(stan, pojazdId) {
    const p = stan.pojazdy[pojazdId]; if (!p) return null;
    if (!p.paliwo || typeof p.paliwo !== 'object') p.paliwo = { litry: null, rodzaj: null };
    return p.paliwo;
}
export function zapiszPaliwo(stan, pojazdId, litry, rodzaj) {
    const w = wpisPaliwa(stan, pojazdId); if (!w) return false;
    w.litry = jestLiczba(litry) ? Math.max(0, litry) : null; w.rodzaj = rodzaj || null; return true;
}
export function litryPaliwa(stan, pojazdId, ctx) {
    const w = wpisPaliwa(stan, pojazdId); if (!w || !ctx) return 0;
    return jestLiczba(w.litry) ? Math.min(ctx.pojemnoscL, Math.max(0, w.litry)) : ctx.pojemnoscL;
}
// zad: { rodzaj, kwota: liczba monet | 'pelny' }. „Do pełna” kupuje tyle, na ile stać gracza.
export function tankuj(stan, pojazdId, ctx, tabela, zad) {
    if (!ctx) return blad('Ten pojazd nie ma baku.');
    const rodzaj = zad && zad.rodzaj, pal = tabela && tabela[rodzaj];
    if (!pal) return blad('Nieznany rodzaj paliwa.');
    if (rodzaj !== ctx.rodzaj) return blad(`Silnik tego pojazdu nie pracuje na tym paliwie (${(tabela[ctx.rodzaj] || {}).nazwa || ctx.rodzaj}).`);
    const cena = pal.cenaZaLitr, litry = litryPaliwa(stan, pojazdId, ctx), wolne = ctx.pojemnoscL - litry;
    if (wolne <= 1e-9) return blad('Bak jest pełny.');
    const pelny = zad.kwota === 'pelny';
    if (!pelny && (!jestLiczba(zad.kwota) || zad.kwota <= 0)) return blad('Nieprawidłowa kwota.');
    if (!pelny && zad.kwota > stan.monety) return blad('Za mało monet.');
    const budzet = pelny ? stan.monety : zad.kwota;
    const dolano = cena > 0 ? Math.min(wolne, budzet / cena) : wolne;
    if (!(dolano > 1e-9)) return blad('Za mało monet na paliwo.');
    const koszt = cena > 0 ? (dolano >= wolne - 1e-9 ? Math.min(budzet, Math.ceil(wolne * cena - 1e-9)) : budzet) : 0;
    stan.monety -= koszt;
    const nowe = dolano >= wolne - 1e-9 ? ctx.pojemnoscL : litry + dolano;
    zapiszPaliwo(stan, pojazdId, nowe, rodzaj);
    return { ok: true, dolanoL: nowe - litry, koszt, litry: nowe, pojemnoscL: ctx.pojemnoscL, rodzaj, pelny: nowe >= ctx.pojemnoscL - 1e-9 };
}

export function dodajMonety(stan, ile) {
    if (!jestLiczba(ile)) return blad('Nieprawidłowa kwota.');
    if (stan.monety + ile < 0) return blad('Za mało środków.');
    stan.monety += ile; return { ok: true };
}
export function kup(stan, katalog, typId) {
    const typ = katalog.typy.get(typId);
    if (!typ) return blad('Nie ma takiej części w sklepie.');
    if (stan.monety < typ.cena) return blad('Za mało środków na zakup tej części.');
    stan.monety -= typ.cena;
    const inst = nowaInstancja(stan, typId);
    return { ok: true, instancjaId: inst.id };
}
// Zamontowanie części z magazynu: dotychczasowa część ze slotu wraca do magazynu razem ze swoim zużyciem.
// Zużycie zamontowanych części trzeba wcześniej zapisać (zapiszZuzycie), robi to rdzeń przed każdą operacją garażu.
// Slot docelowy części: konkretny slot (stare pliki, części fabryczne) albo, dla części ogólnej (opona/felga), slot osi `os` ("przod" | "tyl").
function slotDocelowy(typ, os) {
    if (typ.sloty.length === 1) {
        if (os !== undefined && os !== null && typ.rodzaj && RODZAJE_KOL[typ.rodzaj][os] !== typ.sloty[0]) return { blad: 'Ta część pasuje tylko na swoją oś (' + slotInfo(typ.sloty[0]).etykieta.toLowerCase() + ').' };
        return { slot: typ.sloty[0] };
    }
    if (!OSIE.includes(os)) return { blad: 'Podaj oś, na której zamontować tę część (os: "przod" albo "tyl").' };
    return { slot: RODZAJE_KOL[typ.rodzaj][os] };
}
const osSlotu = (slot) => (rodzajSlotu(slot) || {}).os || null;
// Zamontowanie części z magazynu: dotychczasowa część ze slotu wraca do magazynu razem ze swoim zużyciem.
// Zużycie zamontowanych części trzeba wcześniej zapisać (zapiszZuzycie), robi to rdzeń przed każdą operacją garażu.
// Opona i felga muszą mieć tę samą średnicę osadzenia i mieścić się w limitach pojazdu; felgę o innej średnicy niż założona opona montuje się razem z oponą (zamontujKolo).
// opcje.os: oś dla części ogólnej (opona/felga).
export function zamontuj(stan, katalog, pojazdId, instancjaId, opcje = {}) {
    const poj = stan.pojazdy[pojazdId]; if (!poj) return blad('Pojazd nie jest odblokowany.');
    const inst = stan.instancje[instancjaId]; if (!inst) return blad('Nie ma takiej części w magazynie.');
    if (inst.zamontowanaW) return blad('Ta część jest już zamontowana.');
    const typ = pobierzTyp(katalog, inst.typId); if (!typ) return blad('Nieznany typ części.');
    if (!zgodnaZPojazdem(typ, modelPojazdu(stan, pojazdId))) return blad('Ta część nie pasuje do tego pojazdu.');
    const cel = slotDocelowy(typ, opcje.os); if (cel.blad) return blad(cel.blad);
    if (!slotyWpisu(poj).some((x) => x.klucz === cel.slot)) return blad('Ta część nie pasuje do tego rodzaju pojazdu (przyczepa ma tylko koła i zawieszenie).');
    const os = osSlotu(cel.slot);
    if (cel.slot === 'lift') { const n = niezgodnoscLiftu(stan, katalog, pojazdId, typ, opcje); if (n) return blad(`Nie da się zmienić zestawu podnoszącego: ${n}.`); }
    if (os) {
        const niezg = niezgodnoscNaOsi(stan, katalog, pojazdId, typ, os, opcje);
        if (niezg) return blad(typ.rodzaj === 'felga' ? `Ta felga nie pasuje: ${niezg}. Zamontuj ją razem z pasującą oponą.` : typ.rodzaj === 'lancuch' ? `Ten łańcuch nie pasuje: ${niezg}.` : `Ta opona nie pasuje: ${niezg}.`);
        if (typ.rodzaj === 'opona') { const nl = niezgodnoscOponyZLancuchem(stan, katalog, pojazdId, os, typ, opcje); if (nl) return blad(`Nie da się zmienić opony: ${nl}.`); }
    }
    if (cel.slot === 'silnik') { const n = niezgodnoscSilnika(typ, pojazdId, opcje, modelPojazdu(stan, pojazdId)); if (n) return blad(`Ten silnik nie pasuje: ${n}.`); }
    const staraId = poj.zamontowane[cel.slot];
    if (staraId) stan.instancje[staraId].zamontowanaW = null;
    poj.zamontowane[cel.slot] = inst.id; inst.zamontowanaW = pojazdId;
    return { ok: true, zdjetaInstancjaId: staraId || null, slot: cel.slot, os };
}
// Zamontowanie felgi i opony naraz na osi `os` (jedna operacja: albo obie, albo nic). Stary komplet wraca do magazynu.
export function zamontujKolo(stan, katalog, pojazdId, felgaInstId, oponaInstId, os, opcje = {}) {
    const poj = stan.pojazdy[pojazdId]; if (!poj) return blad('Pojazd nie jest odblokowany.');
    if (!OSIE.includes(os)) return blad('Podaj oś (os: "przod" albo "tyl").');
    const el = {};
    for (const [rodzaj, iid] of [['felga', felgaInstId], ['opona', oponaInstId]]) {
        const inst = stan.instancje[iid]; const nazwa = rodzaj === 'felga' ? 'felgi' : 'opony';
        if (!inst) return blad(`Nie ma takiej ${rodzaj === 'felga' ? 'felgi' : 'opony'} w magazynie.`);
        if (inst.zamontowanaW) return blad(`Ta część (${nazwa}) jest już zamontowana.`);
        const typ = pobierzTyp(katalog, inst.typId); if (!typ) return blad('Nieznany typ części.');
        if (typ.rodzaj !== rodzaj) return blad(`To nie są ${nazwa}.`);
        if (!zgodnaZPojazdem(typ, modelPojazdu(stan, pojazdId))) return blad(`Te ${nazwa} nie pasują do tego pojazdu.`);
        if (!typ.sloty.includes(RODZAJE_KOL[rodzaj][os])) return blad(`Te ${nazwa} pasują tylko na drugą oś.`);
        if (!slotyWpisu(poj).some((x) => x.klucz === RODZAJE_KOL[rodzaj][os])) return blad('Ten pojazd nie ma takiej osi.');
        el[rodzaj] = { inst, typ };
    }
    const niezg = niezgodnoscNaOsi(stan, katalog, pojazdId, el.opona.typ, os, opcje, { opona: el.opona.typ, felga: el.felga.typ });
    if (niezg) return blad('Ten komplet nie pasuje: ' + niezg + '.');
    const nl = niezgodnoscOponyZLancuchem(stan, katalog, pojazdId, os, el.opona.typ, opcje); if (nl) return blad(`Nie da się zmienić opony: ${nl}.`);
    const zdjete = {};
    for (const rodzaj of ['felga', 'opona']) {
        const slot = RODZAJE_KOL[rodzaj][os], staraId = poj.zamontowane[slot];
        if (staraId) stan.instancje[staraId].zamontowanaW = null;
        poj.zamontowane[slot] = el[rodzaj].inst.id; el[rodzaj].inst.zamontowanaW = pojazdId;
        zdjete[rodzaj] = staraId || null;
    }
    return { ok: true, os, zdjetaFelgaId: zdjete.felga, zdjetaOponaId: zdjete.opona };
}
// Złomowanie części z magazynu (zamontowanej nie można). Przychód wg wartoscZlomu.
export function zlomuj(stan, katalog, instancjaId) {
    const inst = stan.instancje[instancjaId]; if (!inst) return blad('Nie ma takiej części.');
    if (inst.zamontowanaW) return blad('Zamontowanej części nie można złomować.');
    const typ = pobierzTyp(katalog, inst.typId);
    const kwota = typ ? wartoscZlomu(typ, inst) : 0;
    delete stan.instancje[instancjaId]; stan.monety += kwota;
    return { ok: true, kwota };
}
// Zapis zużycia zamontowanych części po przejeździe (mapa slot → { zdrowie, dane } albo null = nowa).
export function zapiszZuzycie(stan, pojazdId, mapa) {
    const poj = stan.pojazdy[pojazdId]; if (!poj) return blad('Pojazd nie jest odblokowany.');
    for (const [slot, blok] of Object.entries(mapa || {})) {
        const id = poj.zamontowane[slot]; if (!id) continue;
        if (blok === null) { stan.instancje[id].zuzycie = null; continue; }
        if (!blok || !jestLiczba(blok.zdrowie) || blok.zdrowie < 0 || blok.zdrowie > 1) return blad(`Zużycie slotu ${slot}: wymagane { zdrowie: 0..1, dane }`);
        stan.instancje[id].zuzycie = { zdrowie: blok.zdrowie, dane: blok.dane === undefined ? null : blok.dane };
    }
    return { ok: true };
}
// Zerwany łańcuch (1.4c): część jest utracona (nie wraca do magazynu, nie da się jej naprawić), slot dostaje nowe fabryczne „bez łańcucha”.
export function zerwijLancuch(stan, pojazdId, slot) {
    const poj = stan.pojazdy[pojazdId]; if (!poj) return blad('Pojazd nie jest odblokowany.');
    const r = rodzajSlotu(slot); if (!r || r.rodzaj !== 'lancuch') return blad('To nie jest slot łańcucha.');
    const id = poj.zamontowane[slot]; const inst = id && stan.instancje[id];
    if (!inst || inst.typId.startsWith('fabryczna:')) return blad('Na tej osi nie ma założonego łańcucha.');
    const nowe = 'i' + stan.nastepneId++;
    stan.instancje[nowe] = { id: nowe, typId: `fabryczna:${modelPojazdu(stan, pojazdId)}:${slot}`, zuzycie: null, zamontowanaW: pojazdId };
    poj.zamontowane[slot] = nowe;
    delete stan.instancje[id];
    return { ok: true, slot, utraconyTypId: inst.typId };
}
export function zuzycieSlotu(stan, pojazdId, slot) {
    const poj = stan.pojazdy[pojazdId]; const id = poj && poj.zamontowane[slot];
    return id ? stan.instancje[id].zuzycie : null;
}
export function zdrowieInstancji(inst) { return inst.zuzycie ? inst.zuzycie.zdrowie : 1; }

// ------------------------------------------------------------------ zatarcie silnika i druciarska naprawa (0.46)
// Silnik zużyty w 100% jest zatarty (zdrowie 0): próba się kończy, a kolejna nie ruszy, dopóki silnik nie zostanie naprawiony awaryjnie
// albo wymieniony (zatarty silnik zdjęty z pojazdu trafia do magazynu, gdzie można go zezłomować).
// Druciarska naprawa podnosi zdrowie zatartego silnika do konf.zdrowie (domyślnie 20%). Jedna naprawa na silnik; wyjątek (siatka bezpieczeństwa,
// żeby gracz bez grosza nie utknął): kto ma mniej monet niż cena, może naprawić ponownie. Płaci min(cena, monety), więc nie wchodzi na minus.
// konf: { cena, zdrowie, dane?: (zdrowie) => blok "dane" zużycia w formacie modelu zniszczeń } – dostarcza rdzeń (ekonomia.json + uszkodzenia.js).
export const NAPRAWA_SILNIKA_DOMYSLNA = Object.freeze({ cena: 100, zdrowie: 0.2 });
export function czescZatarta(inst) { return !!inst && !!inst.zuzycie && inst.zuzycie.zdrowie <= 1e-9; }
export function opisNaprawySilnika(stan, pojazdId, konf = NAPRAWA_SILNIKA_DOMYSLNA) {
    const poj = stan.pojazdy[pojazdId]; const inst = poj && stan.instancje[poj.zamontowane.silnik];
    if (!inst) return null;
    const cena = konf.cena, zatarty = czescZatarta(inst), naprawy = inst.naprawy || 0, brakuje = stan.monety < cena;
    const mozliwa = zatarty && (naprawy === 0 || brakuje);
    const koszt = mozliwa ? Math.min(cena, Math.max(0, stan.monety)) : 0;
    const powod = !zatarty ? 'Silnik nie jest zatarty.' : (mozliwa ? '' : 'Ten silnik był już naprawiany awaryjnie. Trzeba go wymienić.');
    return { instancjaId: inst.id, zatarty, naprawy, mozliwa, cena, koszt, darmowa: mozliwa && koszt === 0, zdrowiePoNaprawie: konf.zdrowie, powod };
}
export function naprawSilnik(stan, pojazdId, konf = NAPRAWA_SILNIKA_DOMYSLNA) {
    const o = opisNaprawySilnika(stan, pojazdId, konf); if (!o) return blad('Ten pojazd nie ma silnika.');
    if (!o.mozliwa) return blad(o.powod);
    const inst = stan.instancje[o.instancjaId];
    stan.monety -= o.koszt;
    inst.zuzycie = { zdrowie: konf.zdrowie, dane: konf.dane ? konf.dane(konf.zdrowie) : inst.zuzycie.dane };
    inst.naprawy = o.naprawy + 1;
    return { ok: true, instancjaId: inst.id, koszt: o.koszt, darmowa: o.koszt === 0, zdrowie: konf.zdrowie, zdrowieProcent: Math.round(konf.zdrowie * 100), naprawy: inst.naprawy };
}

// Efekty zamontowanych części pojazdu dla rdzenia: mnożniki wytrzymałości per slot, mnożniki parametrów per slot, ulepszenia hamulców.
// ------------------------------------------------------------------ trasy (kampania i postęp)
// Identyfikator trasy = nazwa pliku terenu bez katalogu i rozszerzenia: './tereny/blotyTeren.js' → 'blotyTeren'.
export function idTrasy(sciezka) {
    if (typeof sciezka !== 'string') return null;
    const nazwa = sciezka.split(/[?#]/)[0].split('/').pop().replace(/\.js$/i, '');
    return nazwa && /^[\w.-]+$/.test(nazwa) ? nazwa : null;
}
// trasy.json: { "kampania": ["tereny/a.js", "tereny/b.js", ...] }. Kolejność = kolejność odblokowywania (pierwsza trasa jest otwarta od początku,
// każda następna po ukończeniu poprzedniej). Trasy spoza listy (testowe) są zawsze dostępne. Zwraca { ids, pliki: { id: plik }, bledy }.
export function utworzKampanie(surowe) {
    const ids = [], pliki = {}, bledy = [];
    const lista = surowe && typeof surowe === 'object' ? surowe.kampania : undefined;
    if (lista !== undefined && !Array.isArray(lista)) bledy.push('kampania: oczekiwano listy plików terenów, kampania wyłączona');
    else for (const p of (lista || [])) {
        const id = typeof p === 'string' && /^[\w./-]+\.js$/i.test(p) && !p.includes('..') ? idTrasy(p) : null;
        if (!id) { bledy.push(`kampania: pominięto nieprawidłowy wpis ${JSON.stringify(p)}`); continue; }
        if (pliki[id]) { bledy.push(`kampania: trasa ${id} występuje dwa razy, pominięto drugi wpis`); continue; }
        ids.push(id); pliki[id] = p.replace(/^\.\//, '');
    }
    return { ids, pliki, bledy };
}
// Postęp trasy z zapisu: { ukonczona, najlepszyM (najdalszy przejechany odcinek w metrach), ukonczenia (ile razy dojechano do mety) }. Brak wpisu = zera.
export function postepTrasy(stan, id) {
    const t = stan && stan.trasy && typeof stan.trasy === 'object' ? stan.trasy[id] : null;
    return {
        ukonczona: !!(t && t.ukonczona),
        najlepszyM: t && jestLiczba(t.najlepszyM) && t.najlepszyM > 0 ? t.najlepszyM : 0,
        ukonczenia: t && Number.isInteger(t.ukonczenia) && t.ukonczenia > 0 ? t.ukonczenia : 0
    };
}
export function trasaWymagana(ids, id) { const i = ids.indexOf(id); return i > 0 ? ids[i - 1] : null; }   // poprzednia trasa kampanii albo null (pierwsza lub trasa spoza kampanii)
export function trasaOdblokowana(stan, ids, id, wszystkieOtwarte = false) {
    if (wszystkieOtwarte) return true;
    const w = trasaWymagana(ids, id);
    return !w || postepTrasy(stan, w).ukonczona;
}
// Zapis wyniku próby na trasie z metą. Zwraca { pierwszeUkonczenie, nowyRekord }. Nic nie zmienia, gdy próba nie dała ani ukończenia, ani lepszego dystansu.
export function zapiszWynikTrasy(stan, id, dystansM, ukonczona) {
    const wynik = { pierwszeUkonczenie: false, nowyRekord: false };
    if (!id) return wynik;
    const p = postepTrasy(stan, id);
    const d = jestLiczba(dystansM) && dystansM > 0 ? dystansM : 0;
    wynik.nowyRekord = d > p.najlepszyM + 1e-9;
    wynik.pierwszeUkonczenie = !!ukonczona && !p.ukonczona;
    if (!ukonczona && !wynik.nowyRekord) return wynik;
    if (!stan.trasy || typeof stan.trasy !== 'object' || Array.isArray(stan.trasy)) stan.trasy = {};
    stan.trasy[id] = { ukonczona: p.ukonczona || !!ukonczona, najlepszyM: wynik.nowyRekord ? d : p.najlepszyM, ukonczenia: p.ukonczenia + (ukonczona ? 1 : 0) };
    return wynik;
}

// ------------------------------------------------------------------ masa kół i części fabryczne (1.2d)
const czescFabrycznaOsi = (t, pojazdId, os) => !!t.fabrycznaDla && t.fabrycznaDla.pojazd === pojazdId && t.fabrycznaDla.osie.includes(os);
// Fabryczna opona i felga osi pojazdu z katalogu (oznaczone `fabrycznaDla`); { opona, felga } (każda może być null).
export function czesciFabryczneOsi(katalog, pojazdId, os) {
    const w = { opona: null, felga: null };
    for (const t of katalog.typy.values()) if (t.rodzaj && czescFabrycznaOsi(t, pojazdId, os) && !w[t.rodzaj]) w[t.rodzaj] = t;
    return w;
}
// Mnożnik momentu bezwładności koła osi względem koła fabrycznego: (masa·promień²) zamontowanego koła / (masa·promień²) fabrycznego.
// Koło fabryczne (części wirtualne, części fabrycznaDla albo brak danych o masie) = dokładnie 1 (fizyka jak dotąd). Opona bez masy/rozmiaru liczy się jak fabryczna.
function mnoznikMomentuKola(katalog, pojazdId, os, op, fe) {
    const fab = czesciFabryczneOsi(katalog, pojazdId, os);
    if (!fab.opona || !fab.felga || !(fab.opona.masa > 0) || !(fab.felga.masa > 0) || !fab.opona.opona) return 1;
    const wlasna = (t) => t && !t.fabryczna && !czescFabrycznaOsi(t, pojazdId, os);
    const opW = wlasna(op), feW = wlasna(fe);
    if (!opW && !feW) return 1;
    const mOp = opW && op.masa > 0 ? op.masa : fab.opona.masa, mFe = feW && fe.masa > 0 ? fe.masa : fab.felga.masa;
    const r = opW && op.opona ? op.opona.parametry.promienKola : fab.opona.opona.parametry.promienKola, rF = fab.opona.opona.parametry.promienKola;
    const m = ((mOp + mFe) * r * r) / ((fab.opona.masa + fab.felga.masa) * rF * rF);
    return Math.min(5, Math.max(0.2, m));
}

export function efekty(stan, katalog, pojazdId) {
    const poj = stan.pojazdy[pojazdId]; if (!poj) return null;
    const modId = modelPojazdu(stan, pojazdId);   // części fabryczne i zgodność liczone wg modelu, zamontowane części wg egzemplarza
    const wynik = { nawierzchnie: {}, wytrzymalosc: {}, parametry: {}, ulepszenia: {}, opony: { oponaPrzod: null, oponaTyl: null }, kola: { przod: null, tyl: null }, paliwo: { rodzaj: null, mnoznikZuzycia: 1 }, lancuch: { przod: null, tyl: null } };   // lancuch: dane założonego łańcucha na osi (1.4b) albo null
    for (const s of SLOTY) {
        const id = poj.zamontowane[s.klucz]; const typ = id && pobierzTyp(katalog, stan.instancje[id].typId);
        wynik.wytrzymalosc[s.klucz] = typ ? typ.efekty.wytrzymalosc : 1;
        wynik.parametry[s.klucz] = typ ? { ...typ.efekty.parametry } : {};
        wynik.nawierzchnie[s.klucz] = typ && typ.efekty.nawierzchnie ? typ.efekty.nawierzchnie : {};
        if (typ && typ.lancuch) { const os = s.klucz === RODZAJE_KOL.lancuch.przod ? 'przod' : (s.klucz === RODZAJE_KOL.lancuch.tyl ? 'tyl' : null); if (os) wynik.lancuch[os] = typ.lancuch; }
        if (typ && typ.opona && s.klucz in wynik.opony) wynik.opony[s.klucz] = { ...typ.opona.parametry };   // parametry bezwzględne opony: nadpisują wartości osi z pliku pojazdu
        if (typ) for (const [k, v] of Object.entries(typ.efekty.ulepszenia)) wynik.ulepszenia[k] = (wynik.ulepszenia[k] || 1) * v;
        if (typ && s.klucz === 'silnik' && typ.efekty.paliwo) wynik.paliwo = { rodzaj: typ.efekty.paliwo.rodzaj, mnoznikZuzycia: typ.efekty.paliwo.mnoznikZuzycia };
    }
    // Wygląd kół (1.2c): oś jest "zmieniona", gdy opona albo felga nie jest fabryczna; wtedy koło rysuje się ze składników (render/opona.js).
    // 1.2d: część fabryczna to też część katalogowa oznaczona `fabrycznaDla` (pojazd + osie); koło z takich części wygląda jak seryjne (kola.png).
    for (const os of OSIE) {
        const op = typZamontowany(stan, katalog, pojazdId, RODZAJE_KOL.opona[os]), fe = typZamontowany(stan, katalog, pojazdId, RODZAJE_KOL.felga[os]);
        const oryg = (t) => !t || t.fabryczna || czescFabrycznaOsi(t, modId, os);
        const opZm = !oryg(op), feZm = !oryg(fe);
        wynik.kola[os] = { zmienione: opZm || feZm, bieznik: opZm && op.bieznik ? { ...op.bieznik } : null, felgaGrafika: feZm ? fe.grafikaKola : null,
            felgaCale: fe && fe.felga ? fe.felga.felgaCale : (op && op.opona ? op.opona.rozmiar.felgaCale : null),
            momentMnoznik: mnoznikMomentuKola(katalog, modId, os, op, fe) };
    }
    wynik.lift = { liftCm: liftZamontowany(stan, katalog, pojazdId) };
    // Silnik (1.3a): dane silnika z części; null = silnik fabryczny (wirtualny albo część `fabrycznaDla` tego pojazdu) albo stary silnik bez danych → rdzeń zostaje przy danych z pliku pojazdu.
    const sil = typZamontowany(stan, katalog, pojazdId, 'silnik');
    wynik.silnik = sil && sil.silnik && !sil.fabryczna && !(sil.fabrycznaDla && sil.fabrycznaDla.pojazd === modId) ? sil.silnik : null;
    // masa silnika fabrycznego (do wyznaczenia różnicy masy względem fabrycznej konfiguracji; null = brak takiej części w katalogu → masa silnika nie zmienia masy pojazdu)
    let masaFab = null, xFab = null;
    for (const t of katalog.typy.values()) if (t.slot === 'silnik' && t.silnik && t.fabrycznaDla && t.fabrycznaDla.pojazd === modId) { masaFab = t.silnik.masaKg; xFab = t.silnik.srodekMasyXMm; break; }
    wynik.silnikMasaFabrycznaKg = masaFab;
    wynik.silnikFabrycznyXMm = xFab;     // środek masy silnika fabrycznego względem punktu mocowania [mm] (do środka ciężkości, 1.3c)
    return wynik;
}

// ------------------------------------------------------------------ migawka dla UI (czysty JSON, bez referencji do stanu)

// Podgląd rozkładu masy po wymianie silnika (dla UI, 1.3c): { przedTylProc, poTylProc, masaPrzedKg, masaPoKg } albo null, gdy pojazd nie ma włączonego rozkładu masy,
// komory silnika albo silnika fabrycznego w katalogu. Procenty to udział masy na tylnej osi (przód = 100 − tył).
function podgladRozkladuMasy(typ, aktywny, opcje, ctx) {
    if (!ctx || !ctx.stan || typ.slot !== 'silnik' || !typ.silnik || !opcje || !opcje.silnik) return null;
    const c = opcje.silnik(aktywny);
    if (!c || !c.komora || !c.rozkladMasy || !c.rozkladMasy.wlaczone) return null;
    let fab = null; const modAkt = modelPojazdu(ctx.stan, aktywny);   // część fabryczna wg modelu, nie egzemplarza
    for (const t of ctx.katalog.typy.values()) if (t.slot === 'silnik' && t.silnik && t.fabrycznaDla && t.fabrycznaDla.pojazd === modAkt) { fab = t; break; }
    if (!fab) return null;
    const akt = (t) => (!t || !t.silnik || t.fabryczna || (t.fabrycznaDla && t.fabrycznaDla.pojazd === modAkt)) ? null
        : { masa: t.silnik.masaKg / c.kgNaJednostke, x: (c.komora.polozenieXMm + t.silnik.srodekMasyXMm) / c.mmNaPx };
    const wejscie = { R: c.R, M: c.M, I: c.I, tylProc: c.rozkladMasy.tylProc, fab: { masa: fab.silnik.masaKg / c.kgNaJednostke, x: (c.komora.polozenieXMm + fab.silnik.srodekMasyXMm) / c.mmNaPx } };
    const przed = policzSrodekCiezkosci({ ...wejscie, akt: akt(typZamontowany(ctx.stan, ctx.katalog, aktywny, 'silnik')) });
    const po = policzSrodekCiezkosci({ ...wejscie, akt: akt(typ) });
    const r1 = (v) => Math.round(v * 10) / 10;
    return { przedTylProc: r1(przed.tylProc), poTylProc: r1(po.tylProc), masaPrzedKg: r1(przed.masa * c.kgNaJednostke), masaPoKg: r1(po.masa * c.kgNaJednostke) };
}

// ctx = { stan, katalog } (potrzebne do sprawdzenia pary opona + felga na osiach aktywnego pojazdu).
// Tabela do pokazania w UI (1.4f): po jednym wierszu na nawierzchnię, z mnożnikami (1 = bez zmian) i opisem procentowym; kolejność: korzyści najpierw (śnieg, lód, błoto…), asfalt na końcu.
const KOLEJNOSC_TABELI_LANCUCHA = ['snieg', 'lod', 'blotko', 'gleba', 'piasek', 'zwir', 'skala', 'asfalt'];
function tabelaNawierzchniLancucha(l) {
    const ids = [...new Set([...KOLEJNOSC_TABELI_LANCUCHA, ...Object.keys(l.przyczepnosc), ...Object.keys(l.oporToczenia)])];
    return ids.map((id) => { const p = l.przyczepnosc[id] === undefined ? 1 : l.przyczepnosc[id], o = l.oporToczenia[id] === undefined ? 1 : l.oporToczenia[id];
        return { id, nazwa: nazwaNawierzchni(id), przyczepnosc: p, przyczepnoscOpis: procent(p), oporToczenia: o, oporToczeniaOpis: procent(o) }; });
}
function widokTypu(typ, aktywny, opcje, ctx) {
    const s = slotInfo(typ.slot) || slotInfo(RODZAJE_KOL[typ.rodzaj] ? RODZAJE_KOL[typ.rodzaj].przod : typ.slot);
    const modAkt = aktywny && ctx && ctx.stan ? modelPojazdu(ctx.stan, aktywny) : aktywny;
    // przyczepa ma tylko część slotów (koła, ewentualnie resor i amortyzator): część „dla wszystkich” bez takiego slotu (silnik, skrzynia…) do niej nie pasuje
    const wpisSt = aktywny && ctx && ctx.stan ? ctx.stan.pojazdy[aktywny] : null;
    const slotyPrzyczepySt = wpisSt && wpisSt.rodzaj === 'przyczepa' ? new Set(slotyWpisu(wpisSt).map((x) => x.klucz)) : null;
    const zgodny = !!aktywny && zgodnaZPojazdem(typ, modAkt) && (!slotyPrzyczepySt || typ.sloty.some((k) => slotyPrzyczepySt.has(k)));
    const osie = osieCzesci(typ);
    // pasujeNaOsi = da się założyć od razu (przy aktualnie założonym drugim elemencie koła); powodyNaOsi = dlaczego nie.
    // pasujeDoPojazduNaOsi = mieści się w limitach pojazdu (nadkole, najmniejsza felga), niezależnie od tego, co jest teraz założone;
    // wymagaKompletu = pasuje do pojazdu, ale nie do aktualnego drugiego elementu koła (wtedy montaż przez zadanie 'zamontuj-kolo').
    const pasujeNaOsi = { przod: false, tyl: false }, powodyNaOsi = { przod: null, tyl: null };
    const pasujeDoPojazduNaOsi = { przod: false, tyl: false }, wymagaKompletu = { przod: false, tyl: false }; let powodLimitow = null;
    if (typ.rodzaj && zgodny) for (const os of osie) {
        if (ctx && typ.rodzaj === 'lancuch') {   // łańcuch: pasowanie sprawdzane tylko z oponą założoną na osi; sklep pokazuje łańcuch zawsze, gdy pasuje do pojazdu
            const n = niezgodnoscNaOsi(ctx.stan, ctx.katalog, aktywny, typ, os, opcje); powodyNaOsi[os] = n; pasujeNaOsi[os] = !n; pasujeDoPojazduNaOsi[os] = true;
            if (n && !powodLimitow) powodLimitow = n;
            continue;
        }
        if (ctx) {
            const n = niezgodnoscNaOsi(ctx.stan, ctx.katalog, aktywny, typ, os, opcje); powodyNaOsi[os] = n; pasujeNaOsi[os] = !n;
            const l = niezgodnoscNaOsi(ctx.stan, ctx.katalog, aktywny, typ, os, opcje, typ.rodzaj === 'opona' ? { felga: null } : { opona: null });
            pasujeDoPojazduNaOsi[os] = !l; if (l && !powodLimitow) powodLimitow = l;
        } else { pasujeNaOsi[os] = true; pasujeDoPojazduNaOsi[os] = true; }
        wymagaKompletu[os] = pasujeDoPojazduNaOsi[os] && !pasujeNaOsi[os];
    }
    const kolo = !!typ.rodzaj;
    const niezgSilnika = zgodny ? niezgodnoscSilnika(typ, aktywny, opcje, modAkt) : null;
    const niezg = kolo && zgodny && (typ.rodzaj === 'lancuch' ? !osie.some((os) => pasujeNaOsi[os]) : !osie.some((os) => pasujeDoPojazduNaOsi[os])) ? powodLimitow : (niezgSilnika ? `Ten silnik nie pasuje: ${niezgSilnika}` : null);
    // ostrzeżenie przed zmianą rodzaju paliwa: bak zostanie opróżniony (patrz obsluzZadanie 'zamontuj')
    let ostrzezenie = null;
    if (typ.slot === 'silnik' && typ.efekty.paliwo.rodzaj && zgodny && !niezgSilnika && opcje && opcje.paliwoPojazdu) {
        const pal = opcje.paliwoPojazdu(aktywny);
        if (pal && pal.rodzaj && pal.rodzaj !== typ.efekty.paliwo.rodzaj) ostrzezenie = `Ten silnik jedzie na innym paliwie (${(PALIWA_DOMYSLNE[typ.efekty.paliwo.rodzaj] || {}).nazwa || typ.efekty.paliwo.rodzaj}). Po montażu bak zostanie opróżniony.`;
    }
    return { id: typ.id, kod: typ.kod, nazwa: typ.nazwa, klasa: typ.klasa, cena: typ.cena, zlom: typ.zlom, opis: typ.opis, grafika: typ.grafika,
        slot: typ.slot, slotEtykieta: typ.sloty.length > 1 && RODZAJE_KOL[typ.rodzaj] ? RODZAJE_KOL[typ.rodzaj].etykieta : s.etykieta, grupa: s.grupa,
        rodzaj: typ.rodzaj, sloty: [...typ.sloty], osie,   // sloty = konkretne sloty, w które część da się włożyć (część ogólna: oba slotu osi); rodzaj = 'opona' | 'felga' | null
        pasujeNaOsi, powodyNaOsi, pasujeDoPojazduNaOsi, wymagaKompletu,
        efektyOpis: opisEfektow(typ), pasuje: [...typ.pasuje], fabryczna: typ.fabryczna,
        pasujeDoAktywnego: kolo ? zgodny && osie.some((os) => pasujeDoPojazduNaOsi[os]) : (zgodny && !niezgSilnika), powodNiezgodnosci: niezg, ostrzezenie,
        rozkladMasy: podgladRozkladuMasy(typ, aktywny, opcje, ctx),
        silnik: typ.silnik ? { masaKg: typ.silnik.masaKg, wymiary: { ...typ.silnik.wymiary }, mocowanie: typ.silnik.mocowanie, rodzajPaliwa: typ.silnik.rodzajPaliwa, obrotyMaxRpm: typ.silnik.obrotyMaxRpm, szczytNm: typ.silnik.moment.szczytNm } : null,
        masa: typ.masa || null, liftCm: typ.lift ? typ.lift.liftCm : null, fabrycznaDla: typ.fabrycznaDla ? { pojazd: typ.fabrycznaDla.pojazd, osie: [...typ.fabrycznaDla.osie] } : null,
        rozmiar: typ.opona ? { ...typ.opona.rozmiar } : (typ.felga ? { felgaCale: typ.felga.felgaCale } : null),
        lancuch: typ.lancuch ? { srednicaMm: typ.lancuch.rozmiar.srednicaMm ? { ...typ.lancuch.rozmiar.srednicaMm } : null, felgaCale: typ.lancuch.rozmiar.felgaCale ? [...typ.lancuch.rozmiar.felgaCale] : null, szerokoscMm: typ.lancuch.rozmiar.szerokoscMm ? { ...typ.lancuch.rozmiar.szerokoscMm } : null, profilProc: typ.lancuch.rozmiar.profilDowolny ? null : { ...typ.lancuch.rozmiar.profilProc },
            opisRozmiaru: opisRozmiaruLancucha(typ.lancuch), masaKg: typ.lancuch.masaKg, wytrzymalosc: typ.lancuch.wytrzymalosc,
            tabela: tabelaNawierzchniLancucha(typ.lancuch) } : null,
        paliwoRodzaj: (typ.efekty.paliwo && typ.efekty.paliwo.rodzaj) || null };   // tylko silniki: rodzaj paliwa narzucany przez część (null = bez zmiany)
}
function widokInstancji(inst, typ, aktywny, opcje, ctx) {
    const zdr = zdrowieInstancji(inst);
    const w = { instancjaId: inst.id, ...widokTypu(typ, aktywny, opcje, ctx), zdrowie: zdr, zdrowieProcent: Math.round(zdr * 100), zamontowanaW: inst.zamontowanaW,
        zatarta: typ.slot === 'silnik' && czescZatarta(inst), naprawy: inst.naprawy || 0 };
    // partnerzy: dla opony/felgi w magazynie, instancje drugiego elementu koła z magazynu, z którymi tworzy poprawny komplet na danej osi (do zadania 'zamontuj-kolo')
    w.partnerzy = { przod: [], tyl: [] };
    if (typ.rodzaj && typ.rodzaj !== 'lancuch' && !inst.zamontowanaW && aktywny && ctx && zgodnaZPojazdem(typ, modelPojazdu(ctx.stan, aktywny))) {
        const inny = typ.rodzaj === 'opona' ? 'felga' : 'opona';
        for (const i2 of Object.values(ctx.stan.instancje)) {
            if (i2.zamontowanaW) continue;
            const t2 = pobierzTyp(ctx.katalog, i2.typId); if (!t2 || t2.rodzaj !== inny || !zgodnaZPojazdem(t2, modelPojazdu(ctx.stan, aktywny))) continue;
            for (const os of osieCzesci(typ)) {
                if (!osieCzesci(t2).includes(os)) continue;
                const o = typ.rodzaj === 'opona' ? typ : t2, f = typ.rodzaj === 'felga' ? typ : t2;
                if (!niezgodnoscNaOsi(ctx.stan, ctx.katalog, aktywny, o, os, opcje, { opona: o, felga: f })) w.partnerzy[os].push(i2.id);
            }
        }
    }
    return w;
}
// opcje.nazwy: obiekt { idPojazdu: 'Nazwa' } albo funkcja (id) => nazwa (rdzeń zna nazwy z JSON-ów pojazdów); brak = nazwa równa id.
export function migawka(stan, katalog, opcje = {}) {
    const akt = stan.aktywnyPojazd, stanowisko = pozycjaGarazuId(stan);   // akt = pojazd do jazdy (paliwo, naprawa silnika); stanowisko = pozycja w garażu (magazyn, sklep)
    const nazwaPojazdu = (id) => { const n = typeof opcje.nazwy === 'function' ? opcje.nazwy(id) : (opcje.nazwy || {})[id]; return typeof n === 'string' && n ? n : id; };
    const widokWpisu = (id) => {
        const w = stan.pojazdy[id], przyczepa = w.rodzaj === 'przyczepa';
        const wid = { id, modelId: modelPojazdu(stan, id), rodzaj: przyczepa ? 'przyczepa' : 'pojazd', numer: w.numer || 1, nazwa: nazwaPojazdu(modelPojazdu(stan, id)), aktywny: id === akt, czesci: slotyWpisu(w).map((s) => {
            const iid = w.zamontowane[s.klucz]; const inst = stan.instancje[iid]; const typ = pobierzTyp(katalog, inst.typId);
            return { slot: s.klucz, slotEtykieta: s.etykieta, grupa: s.grupa, os: osSlotu(s.klucz), rodzaj: (rodzajSlotu(s.klucz) || {}).rodzaj || null, instancja: widokInstancji(inst, typ, id, opcje, { stan, katalog }) };
        }) };
        const cena = cenaSprzedazy(stan, id, opcje), powod = powodBlokadySprzedazy(stan, id, opcje);
        wid.cenaSprzedazy = cena; wid.mozeSprzedac = !powod; wid.powodBlokadySprzedazy = powod;
        if (przyczepa) {
            wid.sprzezonaZ = w.sprzezonaZ || null;
            // zgodność z każdym posiadanym pojazdem (dla listy „Podepnij do…”): ok = można podpiąć teraz; powody = dlaczego nie
            wid.zgodnosc = Object.keys(stan.pojazdy).filter((k) => stan.pojazdy[k].rodzaj !== 'przyczepa').map((k) => {
                const z = opcje.zgodnoscHolowania ? opcje.zgodnoscHolowania(modelPojazdu(stan, k), wid.modelId) : null;
                const zajeta = przyczepaPojazdu(stan, k);
                const powody = z ? [...z.powody] : ['brak danych o zaczepie'];
                if (z && z.ok && zajeta && zajeta !== id) powody.push('pojazd ma już podpiętą przyczepę');
                return { pojazdId: k, ok: !!z && z.ok && !(zajeta && zajeta !== id), powody, ostrzezenia: z ? [...(z.ostrzezenia || [])] : [] };
            });
        } else { wid.przyczepaId = przyczepaPojazdu(stan, id); }
        return wid;
    };
    const widokPojazdu = widokWpisu;
    const magazyn = Object.values(stan.instancje).filter((i) => !i.zamontowanaW).map((i) => ({ i, typ: pobierzTyp(katalog, i.typId) })).filter((x) => x.typ)
        .map(({ i, typ }) => widokInstancji(i, typ, stanowisko, opcje, { stan, katalog }));
    const ctxPal = akt && opcje.paliwoPojazdu ? opcje.paliwoPojazdu(akt) : null;
    const tabelaPal = opcje.paliwa || PALIWA_DOMYSLNE;
    let paliwo = null;
    if (ctxPal) {
        const litry = litryPaliwa(stan, akt, ctxPal);
        paliwo = { rodzaj: ctxPal.rodzaj, nazwaRodzaju: (tabelaPal[ctxPal.rodzaj] || {}).nazwa || ctxPal.rodzaj, litry, pojemnoscL: ctxPal.pojemnoscL, wolneL: ctxPal.pojemnoscL - litry,
            procent: litry / ctxPal.pojemnoscL, rezerwaL: ctxPal.rezerwaL, rezerwa: litry <= ctxPal.rezerwaL, pusty: litry <= 0 };
    }
    const kamp = opcje.kampania && Array.isArray(opcje.kampania.ids) ? opcje.kampania : { ids: [], wszystkieOtwarte: false };
    const lista = {};
    for (const id of new Set([...kamp.ids, ...Object.keys(stan.trasy && typeof stan.trasy === 'object' ? stan.trasy : {})])) {
        const o = opcje.opisTras ? opcje.opisTras(id) : null; const wym = trasaWymagana(kamp.ids, id); const ow = wym && opcje.opisTras ? opcje.opisTras(wym) : null;
        lista[id] = { id, wKampanii: kamp.ids.includes(id), kolejnosc: kamp.ids.indexOf(id) + 1 || null, odblokowana: trasaOdblokowana(stan, kamp.ids, id, !!kamp.wszystkieOtwarte),
            wymagana: wym, wymaganaNazwa: ow && ow.nazwa ? ow.nazwa : wym, ...postepTrasy(stan, id), nazwa: o && o.nazwa ? o.nazwa : null, dlugoscM: o && o.dlugoscM > 0 ? o.dlugoscM : null };
    }
    const naprawa = akt ? opisNaprawySilnika(stan, akt, opcje.naprawaSilnika ? opcje.naprawaSilnika() : NAPRAWA_SILNIKA_DOMYSLNA) : null;   // null = brak pojazdu
    return {
        paliwo, naprawaSilnika: naprawa, trasy: { kampania: [...kamp.ids], wszystkieOtwarte: !!kamp.wszystkieOtwarte, lista },
        paliwa: RODZAJE_PALIW.map((r) => ({ rodzaj: r, nazwa: (tabelaPal[r] || {}).nazwa || r, cenaZaLitr: (tabelaPal[r] || {}).cenaZaLitr || 0, pasujeDoSilnika: !!ctxPal && ctxPal.rodzaj === r })),
        kwotyTankowania: Array.isArray(opcje.kwotyTankowania) ? [...opcje.kwotyTankowania] : [50, 100, 200],
        salon: Object.keys(opcje.cenyPojazdow || {}).map((id) => ({ id, nazwa: nazwaPojazdu(id), cena: opcje.cenyPojazdow[id], kupiony: Object.values(stan.pojazdy).some((x) => x.rodzaj !== 'przyczepa' && x.modelId === id) })),
        wersja: stan.wersja, monety: stan.monety, aktywnyPojazd: akt, sloty: SLOTY.map((s) => ({ ...s })), grupy: GRUPY.map((g) => ({ ...g })),
        pojazdy: Object.keys(stan.pojazdy).filter((k) => stan.pojazdy[k].rodzaj !== 'przyczepa').map(widokPojazdu),   // tylko pojazdy (jak dotąd); przyczepy w `przyczepy`
        przyczepy: Object.keys(stan.pojazdy).filter((k) => stan.pojazdy[k].rodzaj === 'przyczepa').map(widokWpisu),
        pozycjaGarazu: stanowisko,
        stanowisko: stanowisko ? { id: stanowisko, modelId: modelPojazdu(stan, stanowisko), rodzaj: rodzajPozycji(stan, stanowisko), numer: stan.pojazdy[stanowisko].numer || 1, nazwa: nazwaPojazdu(modelPojazdu(stan, stanowisko)) } : null,
        tabor: Object.keys(stan.pojazdy).map((k) => { const w = stan.pojazdy[k], przy = w.rodzaj === 'przyczepa';
            return { id: k, modelId: modelPojazdu(stan, k), rodzaj: przy ? 'przyczepa' : 'pojazd', numer: w.numer || 1, nazwa: nazwaPojazdu(modelPojazdu(stan, k)), aktywny: k === akt, wGarazu: k === stanowisko,
                sprzezonaZ: przy ? (w.sprzezonaZ || null) : undefined, przyczepaId: przy ? undefined : przyczepaPojazdu(stan, k), cenaSprzedazy: cenaSprzedazy(stan, k, opcje), powodBlokadySprzedazy: powodBlokadySprzedazy(stan, k, opcje) }; }),
        gielda: { oferty: [
            ...Object.keys(opcje.cenyPojazdow || {}).map((m) => ({ ofertaId: 'pojazd:' + m, rodzaj: 'pojazd', modelId: m, nazwa: nazwaPojazdu(m), cena: opcje.cenyPojazdow[m], posiadane: Object.values(stan.pojazdy).filter((x) => x.rodzaj !== 'przyczepa' && x.modelId === m).length })),
            ...Object.keys(opcje.cenyPrzyczep || {}).map((m) => ({ ofertaId: 'przyczepa:' + m, rodzaj: 'przyczepa', modelId: m, nazwa: nazwaPojazdu(m), cena: opcje.cenyPrzyczep[m], posiadane: Object.values(stan.pojazdy).filter((x) => x.rodzaj === 'przyczepa' && x.modelId === m).length }))] },
        magazyn,
        sklep: [...katalog.typy.values()].filter((t) => t.wSklepie).map((t) => widokTypu(t, stanowisko, opcje, { stan, katalog })),
        bledyKatalogu: [...katalog.bledy]
    };
}

// ------------------------------------------------------------------ zamiary z UI

// zad: { typ: 'kup', czescId } | { typ: 'zamontuj', instancjaId, pojazdId?, os? ("przod"|"tyl", wymagane dla opony/felgi ogólnej) } | { typ: 'zamontuj-kolo', felgaInstancjaId, oponaInstancjaId, os, pojazdId? } | { typ: 'zlomuj', instancjaId } | { typ: 'ustaw-pojazd', pojazdId } | { typ: 'kup-pojazd', pojazdId } | { typ: 'tankuj', rodzaj, kwota: monety | 'pelny' } | { typ: 'napraw-silnik', pojazdId? }
// opcje.zablokowane(zad): zwraca tekst powodu, gdy operacja jest chwilowo niedozwolona (albo null).
// opcje.przed(): wywoływane przed operacją (rdzeń zapisuje zużycie zamontowanych części); opcje.po(wynik): po udanej zmianie (rdzeń przelicza model).
export function obsluzZadanie(stan, katalog, zad, opcje = {}) {
    if (!zad || typeof zad.typ !== 'string') return { ...blad('Nieprawidłowe żądanie.'), typ: null };
    if (opcje.zablokowane) { const powod = opcje.zablokowane(zad); if (powod) return { ...blad(String(powod)), typ: zad.typ }; }   // np. garaż zamknięty podczas jazdy
    if (opcje.przed) opcje.przed();
    let w;
    switch (zad.typ) {
        case 'kup': w = kup(stan, katalog, zad.czescId); break;
        case 'zamontuj': {
            const pid = zad.pojazdId || pozycjaGarazuId(stan);
            const przedPal = opcje.paliwoPojazdu ? opcje.paliwoPojazdu(pid) : null;
            w = zamontuj(stan, katalog, pid, zad.instancjaId, { ...opcje, os: zad.os });
            // wymiana silnika na inny rodzaj paliwa: bak jest spuszczany (paliwo przepada)
            const poPal = w.ok && przedPal && opcje.paliwoPojazdu ? opcje.paliwoPojazdu(pid) : null;
            if (poPal && poPal.rodzaj !== przedPal.rodzaj) {
                const stare = litryPaliwa(stan, pid, przedPal);
                zapiszPaliwo(stan, pid, 0, poPal.rodzaj);
                w.spuszczonoL = stare; w.nowyRodzajPaliwa = poPal.rodzaj;
            }
            break;
        }
        case 'zamontuj-kolo': w = zamontujKolo(stan, katalog, zad.pojazdId || pozycjaGarazuId(stan), zad.felgaInstancjaId, zad.oponaInstancjaId, zad.os, opcje); break;
        case 'tankuj': w = tankuj(stan, stan.aktywnyPojazd, opcje.paliwoPojazdu ? opcje.paliwoPojazdu(stan.aktywnyPojazd) : null, opcje.paliwa || PALIWA_DOMYSLNE, zad); break;
        case 'zlomuj': w = zlomuj(stan, katalog, zad.instancjaId); break;
        case 'napraw-silnik': w = rodzajPozycji(stan, zad.pojazdId || stan.aktywnyPojazd) === 'przyczepa' ? blad('Przyczepa nie ma silnika.') : naprawSilnik(stan, zad.pojazdId || stan.aktywnyPojazd, opcje.naprawaSilnika ? opcje.naprawaSilnika() : NAPRAWA_SILNIKA_DOMYSLNA); break;
        case 'ustaw-pojazd': w = ustawAktywnyPojazd(stan, zad.pojazdId); break;
        case 'ustaw-pozycje-garazu': w = ustawPozycjeGarazu(stan, zad.id); break;
        case 'sprzegnij': w = sprzegnij(stan, zad.przyczepaId, zad.pojazdId, opcje); break;
        case 'odepnij': w = odepnij(stan, zad.przyczepaId); break;
        case 'sprzedaj': {
            w = sprzedaj(stan, zad.id, opcje);
            if (w.ok) { const n = typeof opcje.nazwy === 'function' ? opcje.nazwy(w.modelId) : (opcje.nazwy || {})[w.modelId]; w.nazwa = typeof n === 'string' && n ? n : w.modelId; }
            break;
        }
        case 'kup-z-gieldy': {
            const m = /^(pojazd|przyczepa):(.+)$/.exec(typeof zad.ofertaId === 'string' ? zad.ofertaId : '');
            const tab = m ? (m[1] === 'przyczepa' ? opcje.cenyPrzyczep : opcje.cenyPojazdow) || {} : {};
            if (!m || !Object.prototype.hasOwnProperty.call(tab, m[2])) { w = blad('Tej oferty nie ma na giełdzie.'); break; }
            const sl = m[1] === 'przyczepa' ? (opcje.slotyPrzyczepy ? opcje.slotyPrzyczepy(m[2]) : null) : null;
            w = kupZGieldy(stan, { rodzaj: m[1], modelId: m[2] }, tab[m[2]], sl);
            if (w.ok) { const n = typeof opcje.nazwy === 'function' ? opcje.nazwy(m[2]) : (opcje.nazwy || {})[m[2]]; w.nazwa = typeof n === 'string' && n ? n : m[2]; }
            break;
        }
        case 'kup-pojazd': {
            const ceny = opcje.cenyPojazdow || {};
            w = Object.prototype.hasOwnProperty.call(ceny, zad.pojazdId) ? kupPojazd(stan, zad.pojazdId, ceny[zad.pojazdId]) : blad('Ten pojazd nie jest na sprzedaż.');
            if (w.ok) { const n = typeof opcje.nazwy === 'function' ? opcje.nazwy(zad.pojazdId) : (opcje.nazwy || {})[zad.pojazdId]; w.nazwa = typeof n === 'string' && n ? n : zad.pojazdId; }
            break;
        }
        default: w = blad('Nieznany typ żądania: ' + zad.typ);
    }
    w = { ...w, typ: zad.typ };
    // Pola pomocnicze dla UI (komunikaty): co kupiono, co zdjęto z pojazdu.
    const opisInst = (iid) => { const i = stan.instancje[iid]; const t = i && pobierzTyp(katalog, i.typId); return i && t ? { instancjaId: iid, czescId: t.id, nazwa: t.nazwa, zdrowie: zdrowieInstancji(i), zdrowieProcent: Math.round(zdrowieInstancji(i) * 100) } : null; };
    if (w.ok && zad.typ === 'kup') { const o = opisInst(w.instancjaId); if (o) { w.czescId = o.czescId; w.nazwa = o.nazwa; } }
    if (w.ok && zad.typ === 'zamontuj') {
        const nowa = opisInst(zad.instancjaId); if (nowa) { w.czescId = nowa.czescId; w.nazwa = nowa.nazwa; }
        w.zdjeta = w.zdjetaInstancjaId ? opisInst(w.zdjetaInstancjaId) : null; w.zdjetaCzesc = w.zdjeta;
    }
    if (w.ok && zad.typ === 'zamontuj-kolo') {
        const f = opisInst(zad.felgaInstancjaId), o = opisInst(zad.oponaInstancjaId);
        w.felga = f; w.opona = o; w.nazwa = [f && f.nazwa, o && o.nazwa].filter(Boolean).join(' + ');
        w.zdjeteFelga = w.zdjetaFelgaId ? opisInst(w.zdjetaFelgaId) : null; w.zdjetaOpona = w.zdjetaOponaId ? opisInst(w.zdjetaOponaId) : null;
    }
    if (w.ok && opcje.po) opcje.po(w);
    return w;
}

// ------------------------------------------------------------------ zapis

// Migracje zapisu: MIGRACJE[N] zmienia zapis w wersji N na wersję N+1 (funkcja dostaje kopię, zwraca zapis; wersję podnosi migruj).
// Przy każdej zmianie struktury zapisu: podnieś WERSJA_ZAPISU i dopisz tu migrację z poprzedniej wersji. Brak migracji = zapis odrzucony.
export const MIGRACJE = {
    // v1 → v2 (1.2b): każdy pojazd dostaje fabryczne felgi (sloty felgaPrzod, felgaTyl); opony i reszta bez zmian.
    1: (s) => {
        for (const [pid, p] of Object.entries(s.pojazdy || {})) {
            if (!p || !p.zamontowane) continue;
            for (const sl of ['felgaPrzod', 'felgaTyl']) {
                if (p.zamontowane[sl]) continue;
                const id = 'i' + s.nastepneId++;
                s.instancje[id] = { id, typId: `fabryczna:${pid}:${sl}`, zuzycie: null, zamontowanaW: pid };
                p.zamontowane[sl] = id;
            }
        }
        return s;
    },
    // v2 → v3 (1.2d): nowy slot "lift" (zestaw podnoszący); każdy pojazd dostaje fabryczne „bez zestawu”.
    2: (s) => {
        for (const [pid, p] of Object.entries(s.pojazdy || {})) {
            if (!p || !p.zamontowane || p.zamontowane.lift) continue;
            const id = 'i' + s.nastepneId++;
            s.instancje[id] = { id, typId: `fabryczna:${pid}:lift`, zuzycie: null, zamontowanaW: pid };
            p.zamontowane.lift = id;
        }
        return s;
    },
    // v3 → v4 (1.4a): nowe sloty łańcuchów (lancuchPrzod, lancuchTyl); każdy pojazd dostaje fabryczne „bez łańcucha”.
    3: (s) => {
        for (const [pid, p] of Object.entries(s.pojazdy || {})) {
            if (!p || !p.zamontowane) continue;
            for (const sl of ['lancuchPrzod', 'lancuchTyl']) {
                if (p.zamontowane[sl]) continue;
                const id = 'i' + s.nastepneId++;
                s.instancje[id] = { id, typId: `fabryczna:${pid}:${sl}`, zuzycie: null, zamontowanaW: pid };
                p.zamontowane[sl] = id;
            }
        }
        return s;
    },
    // v4 → v5 (1.5d): egzemplarze i przyczepy. Każdy dotychczasowy pojazd dostaje modelId (= dotychczasowy klucz), rodzaj, numer 1; liczniki modeli; wskaźnik pozycji w garażu.
    4: (s) => {
        s.licznikiModeli = {};
        for (const [pid, p] of Object.entries(s.pojazdy || {})) {
            if (!p) continue;
            p.modelId = p.modelId || pid; p.rodzaj = 'pojazd'; p.numer = 1; s.licznikiModeli[p.modelId] = 1;
        }
        s.pozycjaGarazu = null;
        return s;
    }
};
export function migruj(s, doWersji = WERSJA_ZAPISU, migracje = MIGRACJE) {
    if (!s || typeof s !== 'object' || !Number.isInteger(s.wersja) || s.wersja < 1) return { ok: false, blad: 'Zapis nie ma poprawnej wersji.' };
    if (s.wersja > doWersji) return { ok: false, nowszy: true, blad: `Zapis pochodzi z nowszej wersji gry (zapis v${s.wersja}, ta gra obsługuje v${doWersji}).` };
    let cur = JSON.parse(JSON.stringify(s));
    while (cur.wersja < doWersji) {
        const z = cur.wersja, f = migracje[z];
        if (typeof f !== 'function') return { ok: false, blad: `Brak migracji zapisu z wersji ${z}.` };
        let nast; try { nast = f(cur); } catch (e) { return { ok: false, blad: `Migracja zapisu z wersji ${z} nie powiodła się: ${e.message}` }; }
        if (!nast || typeof nast !== 'object') return { ok: false, blad: `Migracja zapisu z wersji ${z} nie zwróciła zapisu.` };
        nast.wersja = z + 1;   // wersję podnosi migruj, nie funkcja migrująca
        cur = nast;
    }
    return { ok: true, stan: cur };
}

export function zapisz(stan, storage) {
    try { storage.setItem(KLUCZ_ZAPISU, JSON.stringify(stan)); return true; } catch (e) { return false; }
}
function spojny(s) {
    if (!s || typeof s !== 'object' || s.wersja !== WERSJA_ZAPISU || !jestLiczba(s.monety) || !jestLiczba(s.nastepneId)) return false;
    if (!s.pojazdy || typeof s.pojazdy !== 'object' || !s.instancje || typeof s.instancje !== 'object') return false;
    for (const [pid, p] of Object.entries(s.pojazdy)) {
        if (!p || !p.zamontowane || typeof p.modelId !== 'string' || !p.modelId || (p.rodzaj !== 'pojazd' && p.rodzaj !== 'przyczepa')) return false;
        if (p.rodzaj === 'przyczepa') {
            if (!Array.isArray(p.sloty) || !p.sloty.length || p.sloty.some((k) => !slotInfo(k))) return false;
            if (p.sprzezonaZ === undefined) p.sprzezonaZ = null;
            if (p.sprzezonaZ !== null && !(s.pojazdy[p.sprzezonaZ] && s.pojazdy[p.sprzezonaZ].rodzaj === 'pojazd')) return false;
        }
        for (const sl of slotyWpisu(p)) { const iid = p.zamontowane[sl.klucz]; const i = s.instancje[iid]; if (!i || i.zamontowanaW !== pid) return false; }
    }
    for (const i of Object.values(s.instancje)) { if (typeof i.typId !== 'string') return false; if (i.zamontowanaW && !s.pojazdy[i.zamontowanaW]) return false; }
    if (s.pozycjaGarazu && !s.pojazdy[s.pozycjaGarazu]) s.pozycjaGarazu = null;
    if (!s.licznikiModeli || typeof s.licznikiModeli !== 'object') s.licznikiModeli = {};
    return !s.aktywnyPojazd || (!!s.pojazdy[s.aktywnyPojazd] && s.pojazdy[s.aktywnyPojazd].rodzaj === 'pojazd');
}
// Wspólna ścieżka wczytania: migracja → spójność → uzupełnienia. Zwraca { ok, stan } albo { ok:false, blad, nowszy? }.
function przygotujZapis(surowy) {
    const m = migruj(surowy); if (!m.ok) return m;
    const s = m.stan;
    if (!spojny(s)) return { ok: false, blad: 'Zapis jest uszkodzony lub niekompletny.' };
    if (!s.trasy || typeof s.trasy !== 'object' || Array.isArray(s.trasy)) s.trasy = {};   // zapisy sprzed 0.47 nie mają postępu tras
    return { ok: true, stan: s };
}
export function wczytaj(storage) {
    try {
        const t = storage.getItem(KLUCZ_ZAPISU); if (!t) return null;
        const w = przygotujZapis(JSON.parse(t)); if (!w.ok) { console.warn('Zapis gry odrzucony:', w.blad); return null; }
        return w.stan;
    } catch (e) { return null; }
}
export function wczytajLubNowy(storage, opcje) {
    const s = wczytaj(storage); if (s) return s;
    // Zapis istniał, ale się nie wczytał (uszkodzony lub z nowszej wersji): nowy stan go później nadpisze, więc najpierw kopia.
    try { const t = storage && storage.getItem(KLUCZ_ZAPISU); if (t) { storage.setItem(KLUCZ_KOPII, t); console.warn('Nie wczytano zapisu; zachowano jego kopię pod kluczem', KLUCZ_KOPII); } } catch (e) { /* kopia jest najlepszym wysiłkiem */ }
    return nowyStanGracza(opcje);
}

// Eksport i import zapisu (plik JSON). Eksport = koperta { format, wersjaZapisu, data, stan }. Import przyjmuje kopertę albo surowy zapis,
// przechodzi tę samą migrację i walidację co zwykłe wczytanie i niczego nie zmienia w grze: zwraca nowy stan do podstawienia przez wołającego.
export function eksportujZapis(stan, teraz = new Date()) {
    return JSON.stringify({ format: FORMAT_EKSPORTU, wersjaZapisu: stan.wersja, data: teraz.toISOString(), stan }, null, 1);
}
export function importujZapis(tekst, katalog) {
    if (typeof tekst !== 'string' || !tekst.trim()) return blad('Plik jest pusty.');
    if (tekst.length > MAKS_ROZMIAR_IMPORTU) return blad('Plik jest zbyt duży na zapis gry.');
    let obj; try { obj = JSON.parse(tekst); } catch (e) { return blad('To nie jest poprawny plik JSON.'); }
    if (!obj || typeof obj !== 'object') return blad('Nieprawidłowa zawartość pliku.');
    const surowy = obj.format === FORMAT_EKSPORTU ? obj.stan : (obj.wersja !== undefined && obj.pojazdy ? obj : null);
    if (!surowy) return blad('To nie jest plik zapisu tej gry.');
    const w = przygotujZapis(surowy); if (!w.ok) return w;
    if (w.stan.monety < 0 || w.stan.nastepneId < 1) return blad('Zapis zawiera niepoprawne wartości.');
    const ostrzezenia = [];
    if (katalog) {
        const nieznane = Object.values(w.stan.instancje).filter((i) => !pobierzTyp(katalog, i.typId)).length;
        if (nieznane) ostrzezenia.push(`${nieznane} części w zapisie nie ma w tej wersji katalogu (zostaną w magazynie, ale nie da się ich użyć).`);
    }
    return { ok: true, stan: w.stan, ostrzezenia, pojazdy: Object.keys(w.stan.pojazdy).length, monety: w.stan.monety };
}

// ------------------------------------------------------------------ zdarzenia okna
// Zdarzenia: UI → 'gra:zadanie' {typ,...}; 'gra:pytanie-stan' (UI prosi o aktualną migawkę).
// Rdzeń → 'gra:zadanie-wynik' {typ, ok, blad?, ...}; 'gra:stan-gracza' (migawka).
export function podlaczDoOkna(stan, katalog, okno, opcje = {}) {
    const wyslijStan = () => okno.dispatchEvent(new CustomEvent('gra:stan-gracza', { detail: migawka(stan, katalog, opcje) }));
    const naPytanie = () => { if (opcje.przed) opcje.przed(); wyslijStan(); };   // świeże zużycie przed odpowiedzią (garaż pokazuje aktualne zdrowie)
    const naZadanie = (e) => {
        const wynik = obsluzZadanie(stan, katalog, e.detail, opcje);
        if (wynik.ok && opcje.storage) zapisz(stan, opcje.storage);
        okno.dispatchEvent(new CustomEvent('gra:zadanie-wynik', { detail: wynik }));
        wyslijStan();
    };
    okno.addEventListener('gra:zadanie', naZadanie);
    okno.addEventListener('gra:pytanie-stan', naPytanie);
    return { wyslijStan, odlacz() { okno.removeEventListener('gra:zadanie', naZadanie); okno.removeEventListener('gra:pytanie-stan', naPytanie); } };
}
