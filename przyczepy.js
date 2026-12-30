// przyczepy.js – przyczepy i holowanie (1.5a): sprawdzanie danych przyczep i sekcji "holowanie" pojazdu oraz zgodność zaczepu i limitów. Logika bez DOM-u i bez fizyki.
//
// Układ współrzędnych (jak obrys i grafika aut): px gry (50 px = 1 m), oś x do przodu, oś y w dół; początek = ŚRODEK GEOMETRYCZNY
//   - pojazd: środek rozstawu osi (zaczep pojazdu to punkt względem niego; kod odejmuje potem przesunięcie środka ciężkości, tak jak dla obrysu),
//   - przyczepa: środek jej osi/osi (dla jednej osi = oś koła). Wszystkie punkty (zaczep, obrys, środek masy, środek ładunku) są względem tego początku.
//
// Sekcja "holowanie" w pojazd.json (opcjonalna; brak = pojazd nie holuje):
//   zaczep: { typ: "kulowy"|"rolniczy", punkt: {x, y}, maxObciazeniePionoweKg }
//   maxMasaBezHamulcowKg, maxMasaZHamulcamiKg  – limity holowania (przyczepa bez / z hamulcami); maxMasaZestawuKg? – limit INFORMACYJNY (ostrzeżenie)
//   dopuszczalneTypyZaczepu: ["kulowy", ...]   – które przyczepy może holować (typ zaczepu przyczepy musi być na liście)
//
// Plik przyczepy przyczepy/<id>/przyczepa.json: id, nazwa, opis, klasa, masaWlasnaKg, dmcKg, grafika {nadwozie, szerokosc, wysokosc, przesuniecieX, przesuniecieY},
//   srodekMasy {x, y} (pustej przyczepy), zaczep {typ, punkt, maxObciazeniePionoweKg, obciazeniePionoweProc}, osie [{x, y, rozmiarOpony, kolaPodwojne, opona}],
//   zawieszenie {typ: "resorowana"|"sztywna", czestoscWlasnaHz? (tylko resorowana)}, hamulce {obecne, skutecznosc}, naped {typ, napedzaneOsie},
//   obrys [{x, y}], przestrzenLadunkowa {...}, zaczepTyl (null), cena, zlom.
import { sprawdzRozmiar, geometria, sprawdzZabudoweKol } from './kola.js';

export const TYPY_ZACZEPU = Object.freeze(['kulowy', 'rolniczy']);
export const KLASY_PRZYCZEP = Object.freeze(['lekka', 'transportowa', 'rolnicza']);
export const TYPY_ZAWIESZENIA = Object.freeze(['resorowana', 'sztywna']);
export const TYPY_NAPEDU = Object.freeze(['brak', 'przekazywany_z_ciagnika']);
export const KG_NA_JEDNOSTKE_MASY = 650 / 3.8;   // jak w main.js (jedna jednostka masy gry)

// Zawieszenie "sztywne" przyczepy = jak tylna oś Ursusa C-330 (parametry osie.tyl w jego pojazd.json); używane dopiero przez fizykę przyczep.
export const SZTYWNA_JAK_C330 = Object.freeze({ sztywnoscSprezyny: 2.222872, skokSprezyny: 1, tlumienieAmortyzatora: 0.710773 });
// Domyślny względny współczynnik tłumienia resoru przyczepy (dla zawieszenia "resorowana", gdy plik go nie podaje) – do wyważenia w fizyce.
export const TLUMIENIE_RESORU_DOMYSLNE = 0.35;

const liczba = (x) => typeof x === 'number' && Number.isFinite(x);
const obiekt = (x) => x && typeof x === 'object' && !Array.isArray(x);
const tekst = (x) => typeof x === 'string' && x.trim() !== '';

function punkt(p, nazwa, bledy) {
    if (!obiekt(p) || !liczba(p.x) || !liczba(p.y)) { bledy.push(`${nazwa}: punkt {"x": liczba, "y": liczba} (px od środka geometrycznego)`); return null; }
    for (const k of Object.keys(p)) if (k !== 'x' && k !== 'y') bledy.push(`${nazwa}.${k}: nieznane pole (dozwolone: x, y)`);
    return { x: p.x, y: p.y };
}
function nieznane(o, dozwolone, nazwa, bledy) { for (const k of Object.keys(o)) if (!dozwolone.includes(k)) bledy.push(`${nazwa}.${k}: nieznane pole (dozwolone: ${dozwolone.join(', ')})`); }

// ===== Sekcja "holowanie" pojazdu =====
// Zwraca { bledy, dane }; dane = null przy błędach. undefined/null = pojazd bez zaczepu (dane = null, bez błędów).
export function sprawdzHolowanie(h) {
    if (h === undefined || h === null) return { bledy: [], dane: null };
    const bledy = [];
    if (!obiekt(h)) return { bledy: ['holowanie: wymagany obiekt { "zaczep": {...}, "maxMasaBezHamulcowKg": ..., ... }'], dane: null };
    nieznane(h, ['zaczep', 'maxMasaBezHamulcowKg', 'maxMasaZHamulcamiKg', 'maxMasaZestawuKg', 'dopuszczalneTypyZaczepu'], 'holowanie', bledy);
    let zaczep = null;
    if (!obiekt(h.zaczep)) bledy.push('holowanie.zaczep: wymagany obiekt { "typ", "punkt", "maxObciazeniePionoweKg" }');
    else {
        nieznane(h.zaczep, ['typ', 'punkt', 'maxObciazeniePionoweKg'], 'holowanie.zaczep', bledy);
        if (!TYPY_ZACZEPU.includes(h.zaczep.typ)) bledy.push(`holowanie.zaczep.typ: jeden z ${TYPY_ZACZEPU.join(', ')}`);
        const p = punkt(h.zaczep.punkt, 'holowanie.zaczep.punkt', bledy);
        if (!liczba(h.zaczep.maxObciazeniePionoweKg) || h.zaczep.maxObciazeniePionoweKg < 0) bledy.push('holowanie.zaczep.maxObciazeniePionoweKg: liczba >= 0 (kg)');
        if (!bledy.length) zaczep = { typ: h.zaczep.typ, punkt: p, maxObciazeniePionoweKg: h.zaczep.maxObciazeniePionoweKg };
    }
    for (const k of ['maxMasaBezHamulcowKg', 'maxMasaZHamulcamiKg']) if (!liczba(h[k]) || h[k] < 0) bledy.push(`holowanie.${k}: liczba >= 0 (kg)`);
    if (liczba(h.maxMasaBezHamulcowKg) && liczba(h.maxMasaZHamulcamiKg) && h.maxMasaZHamulcamiKg < h.maxMasaBezHamulcowKg) bledy.push('holowanie: maxMasaZHamulcamiKg nie może być mniejsze niż maxMasaBezHamulcowKg');
    if (h.maxMasaZestawuKg !== undefined && (!liczba(h.maxMasaZestawuKg) || h.maxMasaZestawuKg <= 0)) bledy.push('holowanie.maxMasaZestawuKg: liczba > 0 (kg) albo pomiń pole');
    if (!Array.isArray(h.dopuszczalneTypyZaczepu) || h.dopuszczalneTypyZaczepu.length === 0 || !h.dopuszczalneTypyZaczepu.every((t) => TYPY_ZACZEPU.includes(t))) bledy.push(`holowanie.dopuszczalneTypyZaczepu: niepusta lista typów z ${TYPY_ZACZEPU.join(', ')}`);
    else if (zaczep && !h.dopuszczalneTypyZaczepu.includes(zaczep.typ)) bledy.push('holowanie.dopuszczalneTypyZaczepu: musi zawierać typ własnego zaczepu pojazdu');
    if (bledy.length) return { bledy, dane: null };
    return { bledy, dane: { zaczep, maxMasaBezHamulcowKg: h.maxMasaBezHamulcowKg, maxMasaZHamulcamiKg: h.maxMasaZHamulcamiKg, maxMasaZestawuKg: h.maxMasaZestawuKg === undefined ? null : h.maxMasaZestawuKg, dopuszczalneTypyZaczepu: [...h.dopuszczalneTypyZaczepu] } };
}

// ===== Przyczepa =====
// Zwraca { bledy, dane }; dane = null przy błędach. Dane znormalizowane + liczone: osie[].opona {srednicaMm, promienPx}, naciskPionowyKg (przy DMC), masaZaladowanaKg = dmcKg.
export function sprawdzPrzyczepe(p) {
    const bledy = [];
    if (!obiekt(p)) return { bledy: ['przyczepa: wymagany obiekt'], dane: null };
    nieznane(p, ['id', 'nazwa', 'opis', 'klasa', 'masaWlasnaKg', 'dmcKg', 'grafika', 'srodekMasy', 'zaczep', 'osie', 'zawieszenie', 'hamulce', 'naped', 'obrys', 'przestrzenLadunkowa', 'zaczepTyl', 'cena', 'zlom', 'zabudowaKol'], 'przyczepa', bledy);
    if (!tekst(p.id) || !/^[A-Za-z0-9_\-]+$/.test(p.id)) bledy.push('id: niepusty tekst (litery, cyfry, _ i -; równy nazwie folderu)');
    if (!tekst(p.nazwa)) bledy.push('nazwa: niepusty tekst');
    if (p.opis !== undefined && typeof p.opis !== 'string') bledy.push('opis: tekst');
    if (!KLASY_PRZYCZEP.includes(p.klasa)) bledy.push(`klasa: jedna z ${KLASY_PRZYCZEP.join(', ')}`);
    if (!liczba(p.masaWlasnaKg) || p.masaWlasnaKg <= 0) bledy.push('masaWlasnaKg: liczba > 0 (kg)');
    if (!liczba(p.dmcKg) || p.dmcKg <= 0) bledy.push('dmcKg: liczba > 0 (kg; dopuszczalna masa całkowita)');
    if (liczba(p.masaWlasnaKg) && liczba(p.dmcKg) && p.dmcKg <= p.masaWlasnaKg) bledy.push('dmcKg: musi być większe niż masaWlasnaKg');
    // grafika
    let grafika = null;
    if (!obiekt(p.grafika)) bledy.push('grafika: obiekt { "nadwozie": "plik.png", "szerokosc", "wysokosc", "przesuniecieX", "przesuniecieY" }');
    else {
        nieznane(p.grafika, ['nadwozie', 'szerokosc', 'wysokosc', 'przesuniecieX', 'przesuniecieY'], 'grafika', bledy);
        if (!tekst(p.grafika.nadwozie)) bledy.push('grafika.nadwozie: nazwa pliku PNG w folderze przyczepy');
        for (const k of ['szerokosc', 'wysokosc']) if (!liczba(p.grafika[k]) || p.grafika[k] <= 0) bledy.push(`grafika.${k}: liczba > 0 (px gry)`);
        for (const k of ['przesuniecieX', 'przesuniecieY']) if (!liczba(p.grafika[k])) bledy.push(`grafika.${k}: liczba (px gry)`);
        grafika = { ...p.grafika };
    }
    const srodekMasy = obiekt(p.srodekMasy) ? punkt(p.srodekMasy, 'srodekMasy', bledy) : (bledy.push('srodekMasy: punkt {"x", "y"} środka masy pustej przyczepy'), null);
    // zaczep
    let zaczep = null;
    if (!obiekt(p.zaczep)) bledy.push('zaczep: wymagany obiekt { "typ", "punkt", "maxObciazeniePionoweKg", "obciazeniePionoweProc" }');
    else {
        nieznane(p.zaczep, ['typ', 'punkt', 'maxObciazeniePionoweKg', 'obciazeniePionoweProc'], 'zaczep', bledy);
        if (!TYPY_ZACZEPU.includes(p.zaczep.typ)) bledy.push(`zaczep.typ: jeden z ${TYPY_ZACZEPU.join(', ')}`);
        const pt = punkt(p.zaczep.punkt, 'zaczep.punkt', bledy);
        if (!liczba(p.zaczep.maxObciazeniePionoweKg) || p.zaczep.maxObciazeniePionoweKg < 0) bledy.push('zaczep.maxObciazeniePionoweKg: liczba >= 0 (kg)');
        if (!liczba(p.zaczep.obciazeniePionoweProc) || p.zaczep.obciazeniePionoweProc < 0 || p.zaczep.obciazeniePionoweProc > 30) bledy.push('zaczep.obciazeniePionoweProc: liczba 0–30 (% masy przyczepy na zaczepie)');
        if (pt) zaczep = { typ: p.zaczep.typ, punkt: pt, maxObciazeniePionoweKg: p.zaczep.maxObciazeniePionoweKg, obciazeniePionoweProc: p.zaczep.obciazeniePionoweProc };
    }
    // osie
    const osie = [];
    if (!Array.isArray(p.osie) || p.osie.length === 0) bledy.push('osie: niepusta lista osi [{x, y, rozmiarOpony, kolaPodwojne, opona}]');
    else p.osie.forEach((o, i) => {
        const n = `osie[${i}]`;
        if (!obiekt(o)) { bledy.push(`${n}: obiekt`); return; }
        nieznane(o, ['x', 'y', 'rozmiarOpony', 'kolaPodwojne', 'opona', 'felga'], n, bledy);
        if (o.felga !== undefined && !tekst(o.felga)) bledy.push(`${n}.felga: ścieżka do obrazka felgi (np. "czesci/grafiki/felga_stalowa.png") albo pominięte`);
        if (!liczba(o.x) || !liczba(o.y)) bledy.push(`${n}: x i y (px od środka geometrycznego) to liczby`);
        if (typeof o.kolaPodwojne !== 'boolean') bledy.push(`${n}.kolaPodwojne: true albo false`);
        if (o.opona !== 'seryjna') bledy.push(`${n}.opona: na razie tylko "seryjna" (opona o parametrach z rozmiaru)`);
        let geo = null;
        try { sprawdzRozmiar(o.rozmiarOpony, `${n}.rozmiarOpony`); if (!Number.isInteger(o.rozmiarOpony.felgaCale)) throw new Error(`${n}.rozmiarOpony.felgaCale: pełne cale (np. 15, nie 15,3)`); geo = geometria(o.rozmiarOpony); } catch (e) { bledy.push(e.message); }
        if (geo && liczba(o.x) && liczba(o.y)) osie.push({ x: o.x, y: o.y, rozmiarOpony: { ...o.rozmiarOpony }, kolaPodwojne: o.kolaPodwojne, opona: o.opona, felga: tekst(o.felga) ? o.felga : null, srednicaMm: geo.srednicaMm, promienPx: geo.promienKola });
    });
    // zawieszenie
    let zawieszenie = null;
    if (!obiekt(p.zawieszenie)) bledy.push('zawieszenie: obiekt { "typ": "resorowana"|"sztywna", ... }');
    else {
        nieznane(p.zawieszenie, ['typ', 'czestoscWlasnaHz', 'wspolczynnikTlumienia'], 'zawieszenie', bledy);
        if (!TYPY_ZAWIESZENIA.includes(p.zawieszenie.typ)) bledy.push(`zawieszenie.typ: jeden z ${TYPY_ZAWIESZENIA.join(', ')}`);
        else if (p.zawieszenie.typ === 'resorowana') {
            if (!liczba(p.zawieszenie.czestoscWlasnaHz) || p.zawieszenie.czestoscWlasnaHz < 0.5 || p.zawieszenie.czestoscWlasnaHz > 6) bledy.push('zawieszenie.czestoscWlasnaHz: liczba 0,5–6 (Hz) dla zawieszenia resorowanego');
            if (p.zawieszenie.wspolczynnikTlumienia !== undefined && (!liczba(p.zawieszenie.wspolczynnikTlumienia) || p.zawieszenie.wspolczynnikTlumienia <= 0 || p.zawieszenie.wspolczynnikTlumienia > 1.5)) bledy.push('zawieszenie.wspolczynnikTlumienia: liczba 0–1,5 albo pomiń pole');
        } else if (p.zawieszenie.czestoscWlasnaHz !== undefined || p.zawieszenie.wspolczynnikTlumienia !== undefined) bledy.push('zawieszenie: zawieszenie "sztywna" nie ma częstotliwości ani tłumienia (parametry jak tylna oś Ursusa C-330)');
        if (!bledy.some((b) => b.startsWith('zawieszenie'))) zawieszenie = { typ: p.zawieszenie.typ, czestoscWlasnaHz: p.zawieszenie.czestoscWlasnaHz === undefined ? null : p.zawieszenie.czestoscWlasnaHz, wspolczynnikTlumienia: p.zawieszenie.wspolczynnikTlumienia === undefined ? TLUMIENIE_RESORU_DOMYSLNE : p.zawieszenie.wspolczynnikTlumienia };
    }
    // hamulce, napęd
    let hamulce = null;
    if (!obiekt(p.hamulce)) bledy.push('hamulce: obiekt { "obecne": true|false, "skutecznosc": 0–1 }');
    else {
        nieznane(p.hamulce, ['obecne', 'skutecznosc'], 'hamulce', bledy);
        if (typeof p.hamulce.obecne !== 'boolean') bledy.push('hamulce.obecne: true albo false');
        if (!liczba(p.hamulce.skutecznosc) || p.hamulce.skutecznosc < 0 || p.hamulce.skutecznosc > 1) bledy.push('hamulce.skutecznosc: liczba 0–1');
        else if (p.hamulce.obecne === false && p.hamulce.skutecznosc !== 0) bledy.push('hamulce: bez hamulców (obecne: false) skutecznosc musi być 0');
        else if (p.hamulce.obecne === true && p.hamulce.skutecznosc <= 0) bledy.push('hamulce: z hamulcami skutecznosc musi być > 0');
        if (!bledy.some((b) => b.startsWith('hamulce'))) hamulce = { obecne: p.hamulce.obecne, skutecznosc: p.hamulce.skutecznosc };
    }
    let naped = null;
    if (!obiekt(p.naped)) bledy.push('naped: obiekt { "typ": "brak"|"przekazywany_z_ciagnika", "napedzaneOsie": [indeksy osi] }');
    else {
        nieznane(p.naped, ['typ', 'napedzaneOsie'], 'naped', bledy);
        if (!TYPY_NAPEDU.includes(p.naped.typ)) bledy.push(`naped.typ: jeden z ${TYPY_NAPEDU.join(', ')}`);
        const lo = Array.isArray(p.naped.napedzaneOsie) ? p.naped.napedzaneOsie : null;
        if (!lo || !lo.every((i) => Number.isInteger(i) && i >= 0 && i < (Array.isArray(p.osie) ? p.osie.length : 0))) bledy.push('naped.napedzaneOsie: lista indeksów istniejących osi (od 0)');
        else if (p.naped.typ === 'brak' && lo.length) bledy.push('naped: przy typie "brak" lista napedzaneOsie musi być pusta');
        else if (p.naped.typ !== 'brak' && !lo.length) bledy.push('naped: przy napędzie z ciągnika podaj napędzane osie');
        if (!bledy.some((b) => b.startsWith('naped'))) naped = { typ: p.naped.typ, napedzaneOsie: [...lo] };
    }
    // obrys
    let obrys = null;
    if (!Array.isArray(p.obrys) || p.obrys.length < 3) bledy.push('obrys: lista co najmniej 3 punktów [{x, y}] (px od środka geometrycznego)');
    else { const lista = p.obrys.map((q, i) => punkt(q, `obrys[${i}]`, bledy)); if (lista.every(Boolean)) obrys = lista; }
    // przestrzeń ładunkowa, zaczepTyl
    let przestrzen = null;
    if (!obiekt(p.przestrzenLadunkowa)) bledy.push('przestrzenLadunkowa: obiekt');
    else {
        const q = p.przestrzenLadunkowa;
        nieznane(q, ['przygotowanaNaLadunki', 'dlugoscMm', 'szerokoscMm', 'srodekLadunku'], 'przestrzenLadunkowa', bledy);
        if (typeof q.przygotowanaNaLadunki !== 'boolean') bledy.push('przestrzenLadunkowa.przygotowanaNaLadunki: true albo false');
        for (const k of ['dlugoscMm', 'szerokoscMm']) if (!liczba(q[k]) || q[k] <= 0) bledy.push(`przestrzenLadunkowa.${k}: liczba > 0 (mm)`);
        const sl = punkt(q.srodekLadunku, 'przestrzenLadunkowa.srodekLadunku', bledy);
        if (sl && !bledy.some((b) => b.startsWith('przestrzenLadunkowa'))) przestrzen = { przygotowanaNaLadunki: q.przygotowanaNaLadunki, dlugoscMm: q.dlugoscMm, szerokoscMm: q.szerokoscMm, srodekLadunku: sl };
    }
    if (p.zaczepTyl !== null) bledy.push('zaczepTyl: na razie musi być null (druga przyczepa – później)');
    for (const k of ['cena', 'zlom']) if (!liczba(p[k]) || p[k] < 0) bledy.push(`${k}: liczba >= 0 (monety)`);
    // spójność
    if (zaczep && liczba(p.dmcKg) && liczba(zaczep.obciazeniePionoweProc)) {
        const nacisk = p.dmcKg * zaczep.obciazeniePionoweProc / 100;
        if (nacisk > zaczep.maxObciazeniePionoweKg + 1e-9) bledy.push(`zaczep: nacisk pionowy przy DMC (${nacisk} kg) przekracza maxObciazeniePionoweKg (${zaczep.maxObciazeniePionoweKg} kg)`);
    }
    // zabudowa kół (limity nadkola dla opon i felg zamontowanych jako części): z pliku albo wygenerowana z seryjnego rozmiaru
    let zabudowaKol = null;
    if (osie.length) {
        try { zabudowaKol = p.zabudowaKol !== undefined ? sprawdzZabudoweKol(p.zabudowaKol) : domyslnaZabudowaKolPrzyczepy(osie[0]); }
        catch (e) { bledy.push('zabudowaKol: ' + e.message); }
    }
    if (bledy.length) return { bledy, dane: null };
    return { bledy, dane: {
        zabudowaKol, id: p.id, nazwa: p.nazwa, opis: p.opis || '', klasa: p.klasa, masaWlasnaKg: p.masaWlasnaKg, dmcKg: p.dmcKg, grafika, srodekMasy, zaczep, osie, zawieszenie, hamulce, naped, obrys, przestrzenLadunkowa: przestrzen,
        cena: p.cena, zlom: p.zlom, naciskPionowyKg: p.dmcKg * zaczep.obciazeniePionoweProc / 100, ladownoscKg: p.dmcKg - p.masaWlasnaKg
    } };
}

// Domyślna zabudowa kół przyczepy jednoosiowej, gdy plik jej nie podaje: seryjny rozmiar na obu „osiach” (przyczepa ma jedną, tylną), najmniejsza felga = seryjna,
// nadkole = seryjna średnica +8% i seryjna szerokość +30 mm (do strojenia w pliku: sekcja "zabudowaKol" jak w pojazd.json).
export function domyslnaZabudowaKolPrzyczepy(os) {
    const r = os.rozmiarOpony, g = geometria(r);
    return sprawdzZabudoweKol({ seryjne: { przod: r, tyl: r }, felgaMinCale: r.felgaCale, nadkole: { maxSrednicaMm: Math.ceil(g.srednicaMm * 1.08), maxSzerokoscMm: r.szerokoscMm + 30 } });
}
// ===== Zgodność pojazd ↔ przyczepa =====
// holowanie = dane z sprawdzHolowanie, przyczepa = dane z sprawdzPrzyczepe.
// opcje: { masaPrzyczepyKg = DMC (przyczepa załadowana do DMC), masaPojazduKg (opcjonalnie: do ostrzeżenia o masie zestawu) }.
// Zwraca { ok, powody: [tekst], ostrzezenia: [tekst], dane: {...liczby użyte w sprawdzeniu} }.
// Blokują: typ zaczepu, limit masy (bez hamulców / z hamulcami wg przyczepy), nacisk pionowy (limit zaczepu pojazdu i przyczepy). Masa zestawu = tylko ostrzeżenie.
export function czyMoznaHolowac(holowanie, przyczepa, opcje = {}) {
    if (!holowanie) return { ok: false, powody: ['pojazd nie ma zaczepu holowniczego'], ostrzezenia: [], dane: null };
    const powody = [], ostrzezenia = [];
    const masa = opcje.masaPrzyczepyKg === undefined ? przyczepa.dmcKg : opcje.masaPrzyczepyKg;
    if (!holowanie.dopuszczalneTypyZaczepu.includes(przyczepa.zaczep.typ)) powody.push(`typ zaczepu przyczepy (${przyczepa.zaczep.typ}) nie pasuje do pojazdu (dopuszcza: ${holowanie.dopuszczalneTypyZaczepu.join(', ')})`);
    const hamulce = przyczepa.hamulce.obecne;
    const limit = hamulce ? holowanie.maxMasaZHamulcamiKg : holowanie.maxMasaBezHamulcowKg;
    if (masa > limit) powody.push(`masa przyczepy ${masa} kg przekracza limit ${limit} kg (${hamulce ? 'z hamulcami' : 'przyczepa bez hamulców'})`);
    const nacisk = masa * przyczepa.zaczep.obciazeniePionoweProc / 100;
    const limitNacisku = Math.min(holowanie.zaczep.maxObciazeniePionoweKg, przyczepa.zaczep.maxObciazeniePionoweKg);
    if (nacisk > limitNacisku + 1e-9) powody.push(`nacisk pionowy na zaczep ${Math.round(nacisk * 10) / 10} kg przekracza limit ${limitNacisku} kg`);
    let zestaw = null;
    if (opcje.masaPojazduKg !== undefined) {
        zestaw = opcje.masaPojazduKg + masa;
        if (holowanie.maxMasaZestawuKg !== null && zestaw > holowanie.maxMasaZestawuKg) ostrzezenia.push(`masa zestawu ${Math.round(zestaw)} kg przekracza zalecany limit ${holowanie.maxMasaZestawuKg} kg`);
    }
    return { ok: powody.length === 0, powody, ostrzezenia, dane: { masaPrzyczepyKg: masa, limitMasyKg: limit, naciskPionowyKg: nacisk, limitNaciskuKg: limitNacisku, masaZestawuKg: zestaw } };
}

// Wysokość zaczepu nad ziemią [px] na płaskim terenie: pojazd (punkt y względem środka geometrycznego, promień koła tylnej osi) i przyczepa (punkt y względem osi, promień opony).
export const wysokoscZaczepuPx = (punktY, promienKolaPx) => promienKolaPx - punktY;

// ===== Fizyka przyczepy (1.5c, prototyp) – część czysta, bez zależności od main.js =====
// Zaczep = sprężyna z tłumieniem między punktem zaczepu pojazdu i przyczepy (długość spoczynkowa 0). Dostrojona przez masy efektywne w punkcie zaczepu:
// K = ω²·M_red, C = 2·ζ·ω·M_red (M_red = zredukowana macierz mas obu ciał w punkcie zaczepu), ω [rad/klatkę], ζ bezwymiarowe. Wymaga 24 podkroków na klatkę (stabilny do ω = 16, rozbiega się od 24).
export const ZACZEP_OMEGA = 8;
export const ZACZEP_ZETA = 0.8;
// Odwrotność macierzy mas ciała (m, I) w punkcie o ramieniu (rx, ry) od środka masy (osie świata): [[1/m + ry²/I, −rx·ry/I], [−rx·ry/I, 1/m + rx²/I]].
// Pełna macierz (z wyrazami pozadiagonalnymi), bo siła w jednej osi obraca ciało i zmienia prędkość punktu w drugiej osi; same przekątne dawały zaczep niestabilny dla ciężkich przyczep z długim dyszlem.
export const odwrotnoscMasyPunktu = (m, I, rx, ry) => ({ a: 1 / m + ry * ry / I, b: -rx * ry / I, d: 1 / m + rx * rx / I });
// Wzmocnienia zaczepu z pełnych macierzy: M_red = (M⁻¹_pojazd + M⁻¹_przyczepa)⁻¹, K = ω²·M_red, C = 2ζω·M_red, więc WSZYSTKIE tryby drgań zaczepu mają dokładnie ω i ζ.
// pojazd, przyczepa = { m, I, rx, ry } (ramiona w osiach świata). Zwraca { kxx, kxy, kyy, cxx, cxy, cyy }. Wołane co podkrok (ramiona zależą od kątów).
export function wzmocnieniaZaczepu(pojazd, przyczepa, omega = ZACZEP_OMEGA, zeta = ZACZEP_ZETA) {
    const p = odwrotnoscMasyPunktu(pojazd.m, pojazd.I, pojazd.rx, pojazd.ry), t = odwrotnoscMasyPunktu(przyczepa.m, przyczepa.I, przyczepa.rx, przyczepa.ry);
    const a = p.a + t.a, b = p.b + t.b, d = p.d + t.d, det = a * d - b * b;
    const mxx = d / det, mxy = -b / det, myy = a / det;
    const k = omega * omega, c = 2 * zeta * omega;
    return { kxx: k * mxx, kxy: k * mxy, kyy: k * myy, cxx: c * mxx, cxy: c * mxy, cyy: c * myy };
}
// Siła zaczepu działająca NA PRZYCZEPĘ (na pojazd działa przeciwna). pc, pt = { x, y, vx, vy } punktów zaczepu w świecie. Wynik zapisywany do out = { fx, fy }.
export function silaZaczepu(pc, pt, w, out) {
    const dx = pt.x - pc.x, dy = pt.y - pc.y, dvx = pt.vx - pc.vx, dvy = pt.vy - pc.vy;
    out.fx = -(w.kxx * dx + w.kxy * dy) - (w.cxx * dvx + w.cxy * dvy);
    out.fy = -(w.kxy * dx + w.kyy * dy) - (w.cxy * dvx + w.cyy * dvy);
    return out;
}
// Parametry koła przyczepy z parametrów bazowych koła pojazdu (pBaza), geometrii opony (kola.js: geometria) i zawieszenia przyczepy.
// masaKolaJ = masa przypadająca na to koło [jedn. masy gry], g = grawitacja, spadekMocowania = pionowa odległość od mocowania zawieszenia (środek masy) do osi [px].
// Zwraca zamrożony obiekt p dla krokKola. Długość sprężyny dobrana tak, by przy statycznym obciążeniu oś była dokładnie w miejscu z danych (grafika zgodna).
export function parametryKolaPrzyczepy(pBaza, geom, zawieszenie, masaKolaJ, g, spadekMocowania, masaOsiBazowejJ = masaKolaJ, montaz = {}) {   // montaz: { sprezyna, tlumik } = mnożniki zamontowanych części (1.5e)
    const f = masaKolaJ / masaOsiBazowejJ;   // odbojnik, felga i tłumienie opony skalują się z masą na oś (parametry bazowe są dobrane do osi pojazdu)
    const kOpony = pBaza.cisnienieOpony * geom.szerokoscOpony * pBaza.wspSztywnosciOpony;
    const F = masaKolaJ * g;
    let k, skok, zeta;
    if (zawieszenie.typ === 'sztywna') { k = F / 0.3 * (montaz.sprezyna || 1); skok = SZTYWNA_JAK_C330.skokSprezyny; zeta = 0.28; }
    else { const w = 2 * Math.PI * zawieszenie.czestoscWlasnaHz / 60; k = masaKolaJ * w * w * (montaz.sprezyna || 1); skok = Math.max(3, 2 * F / k); zeta = TLUMIENIE_RESORU_DOMYSLNE; }
    const c = 2 * zeta * Math.sqrt(k * masaKolaJ) * (montaz.tlumik || 1);
    const sc = F / k, delta = F / kOpony;
    return Object.freeze({ ...pBaza,
        promienKola: geom.promienKola, promienOdniesienia: geom.promienKola, szerokoscOpony: geom.szerokoscOpony, grubloscOpony: geom.grubloscOpony,
        momentBezwladnosciKola: 0.035 * geom.promienKola * geom.promienKola, dlugoscStykuOdniesienia: pBaza.dlugoscStykuOdniesienia * geom.promienKola / pBaza.promienKola,
        sztywnoscSprezyny: k, tlumienieAmortyzatora: c, skokSprezyny: skok, dlugoscSprezyny: spadekMocowania + sc + delta,
        sztywnoscOdbojnika: pBaza.sztywnoscOdbojnika * f, tlumienieOdbojnika: pBaza.tlumienieOdbojnika * f, sztywnoscFelgi: pBaza.sztywnoscFelgi * f, tlumienieOpony: pBaza.tlumienieOpony * f,
        udzialNapedu: 0, udzialHamowania: 0 });
}

// Ogranicznik kąta zaczepu (prototyp 1.5c): zaczep kulowy/dyszel nie pozwala przyczepie obrócić się względem pojazdu o więcej niż KAT_ZACZEPU_MAX (dyszel opiera się o pojazd).
// Moment sprężysto-tłumiący na kącie względnym, tylko poza limitem. rel = kąt przyczepy − kąt pojazdu, wrel = różnica prędkości kątowych, Ired = zredukowany moment bezwładności.
// Zwraca moment działający NA PRZYCZEPĘ (na pojazd działa przeciwny); 0 w zakresie dozwolonym.
export const KAT_ZACZEPU_MAX = 0.52;       // ≈ 30°
export const ZACZEP_OMEGA_KAT = 6;
export function momentOgranicznikaZaczepu(rel, wrel, Ired, limit = KAT_ZACZEPU_MAX, omega = ZACZEP_OMEGA_KAT, zeta = ZACZEP_ZETA) {
    const nadmiar = Math.abs(rel) > limit ? rel - Math.sign(rel) * limit : 0;
    if (nadmiar === 0) return 0;
    return -Ired * omega * omega * nadmiar - 2 * zeta * Ired * omega * wrel;
}
