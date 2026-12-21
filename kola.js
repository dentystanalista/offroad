// kola.js – rozmiary opon i felg (krok 1.2a). Czyste funkcje, bez dostępu do stanu gry.
//
// Opona ma trzy parametry rozmiaru jak w realu: szerokość [mm], profil [% szerokości] i średnicę osadzenia = średnicę felgi [cale],
// np. 205/70 R15 = { szerokoscMm: 205, profilProc: 70, felgaCale: 15 }. Z nich WYNIKA geometria (jedna, wspólna dla wszystkich pojazdów):
//   średnica = felga·25,4 + 2·szerokość·profil/100,  promień = średnica/2,  grubość boku = szerokość·profil/100,  1 px = 20 mm (50 px = 1 m).
// Parametry zależne od rozmiaru (masa/moment bezwładności, długość styku, przyczepność i opór toczenia przez szerokość) skalują się z rozmiarem
// względem rozmiaru odniesienia RODZINY opon (ta sama rodzina = ten sam bieżnik i ta sama przyczepność, różne rozmiary).
// Ta sama opona (rodzina + rozmiar) ma więc te same parametry w każdym pojeździe; pojazd określa tylko, co do niego pasuje.

// Style bieżnika opony rysowanej kodem (render/opona.js); 'obraz' = opona jako obrazek (bieznik.grafika)
export const STYLE_BIEZNIKA = Object.freeze(['seria', 'mt', 'jodelka', 'zima', 'piasek', 'obraz']);
export const MM_NA_PX = 20;
export const CAL_MM = 25.4;
export const TOLERANCJA_MM = 1;          // zapas przy porównaniu z limitami nadkola (dane limitów są szacunkowe)

// Domyślne wykładniki wpływu szerokości względem szerokości odniesienia rodziny (przyczepność ~ szerokość^a, opór toczenia ~ szerokość^b).
// Rodzina może podać własne w polu "wykladniki". Wartości startowe do strojenia, 0 wyłącza wpływ.
// Parametry osi, które zamontowana opona (część z rozmiarem) nadaje osi zamiast wartości z pliku pojazdu.
export const PARAMETRY_OPONY = Object.freeze(['promienKola', 'szerokoscOpony', 'grubloscOpony', 'momentBezwladnosciKola', 'dlugoscStykuOdniesienia', 'przyczepnosc',
    'przyczepnoscSlizgowa', 'oporToczeniaOpony', 'cisnienieOpony', 'wspSztywnosciOpony', 'wplywStykuNaPrzyczepnosc', 'sztywnoscFelgi']);

export const DOMYSLNE_WYKLADNIKI = Object.freeze({ przyczepnosc: 0.25, oporToczenia: 0.5 });

const liczba = (v) => typeof v === 'number' && Number.isFinite(v);

// Sprawdza rozmiar opony; rzuca Error z opisem (etykieta = skąd pochodzi, np. "opona X").
export function sprawdzRozmiar(r, etykieta = 'rozmiar') {
    if (!r || typeof r !== 'object' || Array.isArray(r)) throw new Error(`${etykieta}: rozmiar powinien być obiektem {szerokoscMm, profilProc, felgaCale}`);
    for (const k of Object.keys(r)) if (!['szerokoscMm', 'profilProc', 'felgaCale'].includes(k)) throw new Error(`${etykieta}: nieznany parametr rozmiaru "${k}" (dozwolone: szerokoscMm, profilProc, felgaCale)`);
    const zakresy = { szerokoscMm: [30, 1000], profilProc: [20, 120], felgaCale: [8, 50] };
    for (const [k, [min, max]] of Object.entries(zakresy)) {
        if (!liczba(r[k])) throw new Error(`${etykieta}: ${k} musi być liczbą`);
        if (r[k] < min || r[k] > max) throw new Error(`${etykieta}: ${k} = ${r[k]} poza zakresem ${min}–${max}`);
    }
    return r;
}

// Geometria z rozmiaru, w px (i mm). Nie zależy od pojazdu.
export function geometria(r) {
    sprawdzRozmiar(r);
    const bokMm = r.szerokoscMm * r.profilProc / 100;
    const felgaMm = r.felgaCale * CAL_MM;
    const srednicaMm = felgaMm + 2 * bokMm;
    return {
        srednicaMm, bokMm,
        promienKola: srednicaMm / 2 / MM_NA_PX,
        szerokoscOpony: r.szerokoscMm / MM_NA_PX,
        grubloscOpony: bokMm / MM_NA_PX,
        promienFelgi: felgaMm / 2 / MM_NA_PX
    };
}

export const etykietaRozmiaru = (r) => `${r.szerokoscMm}/${r.profilProc} R${r.felgaCale}`;

// Parametry fizyczne opony danej rodziny w danym rozmiarze.
// rodzina: { rozmiarRef, przyczepnosc?, przyczepnoscSlizgowa?, oporToczeniaOpony?, cisnienieOpony?, wspSztywnosciOpony?, wplywStykuNaPrzyczepnosc?,
//            momentBezwladnosciKola?, dlugoscStykuOdniesienia?, sztywnoscFelgi?, wykladniki? }
// Wynik zawiera geometrię (zawsze) i tylko te pola fizyczne, które rodzina podaje (brakujące zostają po stronie pojazdu).
export function parametryOpony(rodzina, rozmiar) {
    if (!rodzina || typeof rodzina !== 'object') throw new Error('rodzina opon: brak danych');
    sprawdzRozmiar(rodzina.rozmiarRef, 'rodzina.rozmiarRef');
    sprawdzRozmiar(rozmiar, 'rozmiar opony');
    const g = geometria(rozmiar), g0 = geometria(rodzina.rozmiarRef);
    const w = Object.assign({}, DOMYSLNE_WYKLADNIKI, rodzina.wykladniki || {});
    const sz = g.szerokoscOpony / g0.szerokoscOpony, pr = g.promienKola / g0.promienKola;
    const wynik = { promienKola: g.promienKola, szerokoscOpony: g.szerokoscOpony, grubloscOpony: g.grubloscOpony };
    const ma = (k) => liczba(rodzina[k]);
    if (ma('momentBezwladnosciKola')) wynik.momentBezwladnosciKola = rodzina.momentBezwladnosciKola * sz * pr ** 3;   // masa ~ szerokość·promień, moment = masa·promień²
    if (ma('dlugoscStykuOdniesienia')) wynik.dlugoscStykuOdniesienia = rodzina.dlugoscStykuOdniesienia * pr;
    if (ma('przyczepnosc')) wynik.przyczepnosc = rodzina.przyczepnosc * sz ** w.przyczepnosc;
    if (ma('przyczepnoscSlizgowa')) wynik.przyczepnoscSlizgowa = rodzina.przyczepnoscSlizgowa * sz ** w.przyczepnosc;
    if (ma('oporToczeniaOpony')) wynik.oporToczeniaOpony = rodzina.oporToczeniaOpony * sz ** w.oporToczenia;
    for (const k of ['cisnienieOpony', 'wspSztywnosciOpony', 'wplywStykuNaPrzyczepnosc', 'sztywnoscFelgi']) if (ma(k)) wynik[k] = rodzina[k];
    return wynik;
}

// ---------------------------------------------------------------------------------------------------------------------------
// Sekcja "zabudowaKol" pliku pojazdu (uwaga: istniejąca sekcja "kola" to parametry fizyczne kół, to jest osobna):
//   "zabudowaKol": {
//     "seryjne":     { "przod": {rozmiar}, "tyl": {rozmiar} },              // opcjonalnie: seryjny rozmiar opon (kontrola spójności)
//     "felgaMinCale": 12,   albo   { "przod": 16, "tyl": 28 },              // najmniejsza felga, jaka mieści się na hamulcach
//     "nadkole":      { "maxSrednicaMm": 550, "maxSzerokoscMm": 165 },  albo { "przod": {...}, "tyl": {...} },   (maxSzerokoscMm można pominąć = bez limitu szerokości, np. ciągnik)
//     "nadkoleZLiftem": [ { "liftCm": 5, "maxSrednicaMm": 733, "maxSzerokoscMm": 235 }, { "liftCm": 8, ... } ]   // opcjonalnie: stopnie zestawu podnoszącego (1.2d); może być też pojedynczy obiekt
//   }
// Zwraca postać znormalizowaną: wszystko rozbite na osie "przod" i "tyl".
const OSIE = ['przod', 'tyl'];

function limit(l, etykieta) {
    if (!l || typeof l !== 'object' || Array.isArray(l)) throw new Error(`${etykieta}: limit powinien być obiektem {maxSrednicaMm, maxSzerokoscMm}`);
    for (const k of Object.keys(l)) if (!['maxSrednicaMm', 'maxSzerokoscMm', 'liftCm'].includes(k)) throw new Error(`${etykieta}: nieznany parametr "${k}"`);
    if (!liczba(l.maxSrednicaMm) || l.maxSrednicaMm <= 0) throw new Error(`${etykieta}.maxSrednicaMm musi być liczbą większą od 0`);
    if (l.maxSzerokoscMm !== undefined && (!liczba(l.maxSzerokoscMm) || l.maxSzerokoscMm <= 0)) throw new Error(`${etykieta}.maxSzerokoscMm musi być liczbą większą od 0 (albo pominięte = bez limitu szerokości, np. ciągnik z odwróconą felgą)`);
    return { maxSrednicaMm: l.maxSrednicaMm, maxSzerokoscMm: l.maxSzerokoscMm === undefined ? null : l.maxSzerokoscMm };
}
function poOsiach(v, fn, etykieta) {            // wartość wspólna dla osi albo {przod, tyl}
    if (v && typeof v === 'object' && !Array.isArray(v) && ('przod' in v || 'tyl' in v)) {
        for (const k of Object.keys(v)) if (!OSIE.includes(k)) throw new Error(`${etykieta}: nieznana oś "${k}" (dozwolone: przod, tyl)`);
        for (const o of OSIE) if (!(o in v)) throw new Error(`${etykieta}: brak osi "${o}"`);
        return { przod: fn(v.przod, `${etykieta}.przod`), tyl: fn(v.tyl, `${etykieta}.tyl`) };
    }
    const x = fn(v, etykieta); return { przod: x, tyl: x };
}

export function sprawdzZabudoweKol(dane) {
    if (dane === undefined) return null;
    if (!dane || typeof dane !== 'object' || Array.isArray(dane)) throw new Error('sekcja "zabudowaKol" powinna być obiektem');
    for (const k of Object.keys(dane)) if (!['seryjne', 'felgaMinCale', 'nadkole', 'nadkoleZLiftem'].includes(k)) throw new Error(`zabudowaKol.${k}: nieznany parametr (dozwolone: seryjne, felgaMinCale, nadkole, nadkoleZLiftem)`);
    const wynik = { seryjne: null, felgaMinCale: null, nadkole: null, nadkoleZLiftem: null };
    if (dane.seryjne !== undefined) {
        const s = dane.seryjne;
        if (!s || typeof s !== 'object' || !('przod' in s) || !('tyl' in s)) throw new Error('zabudowaKol.seryjne powinno mieć osie {przod, tyl}');
        wynik.seryjne = { przod: sprawdzRozmiar(s.przod, 'zabudowaKol.seryjne.przod'), tyl: sprawdzRozmiar(s.tyl, 'zabudowaKol.seryjne.tyl') };
    }
    if (dane.felgaMinCale !== undefined) {
        wynik.felgaMinCale = poOsiach(dane.felgaMinCale, (v, e) => { if (!liczba(v) || v < 8 || v > 50) throw new Error(`${e} musi być liczbą 8–50 (cale)`); return v; }, 'zabudowaKol.felgaMinCale');
    }
    if (dane.nadkole !== undefined) wynik.nadkole = poOsiach(dane.nadkole, limit, 'zabudowaKol.nadkole');
    if (dane.nadkoleZLiftem !== undefined) {   // jeden obiekt (stary zapis) albo tablica stopni zestawu podnoszącego: [{liftCm, przod/tyl albo maxSrednicaMm...}, ...]
        const lista = Array.isArray(dane.nadkoleZLiftem) ? dane.nadkoleZLiftem : [dane.nadkoleZLiftem];
        if (lista.length === 0) throw new Error('zabudowaKol.nadkoleZLiftem: pusta lista stopni');
        const etapy = lista.map((l, i) => {
            const et = Array.isArray(dane.nadkoleZLiftem) ? `zabudowaKol.nadkoleZLiftem[${i}]` : 'zabudowaKol.nadkoleZLiftem';
            if (!l || typeof l !== 'object' || Array.isArray(l)) throw new Error(`${et} powinno być obiektem`);
            const { liftCm, ...reszta } = l;
            if (liftCm !== undefined && (!liczba(liftCm) || liftCm < 0)) throw new Error(`${et}.liftCm musi być liczbą nie mniejszą od 0`);
            if (Array.isArray(dane.nadkoleZLiftem) && (!liczba(liftCm) || liftCm <= 0)) throw new Error(`${et}.liftCm: w tablicy każdy stopień musi mieć liftCm > 0`);
            return Object.assign({ liftCm: liftCm === undefined ? null : liftCm }, poOsiach(reszta, limit, et));
        });
        const cm = etapy.map((e) => e.liftCm).filter((x) => x !== null);
        if (new Set(cm).size !== cm.length) throw new Error('zabudowaKol.nadkoleZLiftem: powtórzony liftCm');
        wynik.nadkoleZLiftem = Object.assign({}, etapy[0], { etapy: etapy.map((e) => ({ ...e })) });   // pola pierwszego stopnia na wierzchu (zgodność wstecz) + wszystkie stopnie w `etapy`
    }
    // spójność: seryjne opony muszą mieścić się w nadkolach i na minimalnej feldze (inaczej to błąd danych, nie gry)
    if (wynik.seryjne) for (const o of OSIE) {
        const p = czyPasuje(wynik.seryjne[o], wynik, o);
        if (!p.ok) throw new Error(`zabudowaKol.seryjne.${o} (${etykietaRozmiaru(wynik.seryjne[o])}) nie pasuje do własnych limitów pojazdu: ${p.powody.join('; ')}`);
    }
    return wynik;
}

// Stopień limitów nadkola dla zamontowanego zestawu liftCm: dokładnie ten stopień, a gdy go nie ma, najwyższy niższy; brak (lift 0 albo za niski) = zwykłe nadkole.
// `lift: true` (stary zapis) = pierwszy podany stopień.
function etapLiftu(kola, lift, liftCm) {
    const z = kola && kola.nadkoleZLiftem; if (!z) return null;
    if (liftCm > 0) {
        const e = z.etapy || [z];
        const dokladny = e.find((x) => x.liftCm === liftCm); if (dokladny) return dokladny;
        const nizsze = e.filter((x) => x.liftCm !== null && x.liftCm < liftCm).sort((a, b) => b.liftCm - a.liftCm);
        return nizsze[0] || null;
    }
    return lift ? z : null;
}

// Czy opona (rozmiar) z felgą o średnicy felgaCale pasuje na oś pojazdu o znormalizowanej sekcji `zabudowaKol`?
// Opcje: { liftCm: 5 } używa stopnia nadkoleZLiftem dla zamontowanego zestawu o tej wysokości; { lift: true } (stare) = pierwszy stopień. Zwraca { ok, powody: [tekst] }.
export function czyPasuje(rozmiar, kola, os, { felgaCale = rozmiar.felgaCale, lift = false, liftCm = 0 } = {}) {
    const powody = [];
    if (Math.abs(rozmiar.felgaCale - felgaCale) > 1e-9) powody.push(`opona wymaga felgi ${rozmiar.felgaCale}″, a zamontowana felga ma ${felgaCale}″`);
    const min = kola && kola.felgaMinCale && kola.felgaMinCale[os];
    if (min !== undefined && min !== null && felgaCale < min) powody.push(`felga ${felgaCale}″ jest mniejsza niż najmniejsza dopuszczalna w tym pojeździe (${min}″)`);
    const lim = kola && ((etapLiftu(kola, lift, liftCm) && etapLiftu(kola, lift, liftCm)[os]) || (kola.nadkole && kola.nadkole[os]));
    if (lim) {
        const g = geometria(rozmiar);
        if (g.srednicaMm > lim.maxSrednicaMm + TOLERANCJA_MM) powody.push(`koło za duże: średnica ${g.srednicaMm.toFixed(0)} mm, nadkole pozwala na ${lim.maxSrednicaMm} mm`);
        if (lim.maxSzerokoscMm !== null && lim.maxSzerokoscMm !== undefined && rozmiar.szerokoscMm > lim.maxSzerokoscMm + TOLERANCJA_MM) powody.push(`opona za szeroka: ${rozmiar.szerokoscMm} mm, nadkole pozwala na ${lim.maxSzerokoscMm} mm`);
    }
    return { ok: powody.length === 0, powody };
}

// ---------------------------------------------------------------------------------------------------------------------------
// SERIA opon: jeden opis rodziny + lista rozmiarów = osobne części katalogu (ten sam bieżnik, te same mnożniki per nawierzchnia).
//   { seria, kod, nazwa, klasa, cenaRef, zlomProc?, pasuje, opis, efekty, grafika?, rodzina: {rozmiarRef, ...}, rozmiary: [{szerokoscMm, profilProc, felgaCale, cena?, zlom?}] }
// Cena domyślna rośnie z szerokością i średnicą (ilość materiału), zaokrąglona do 5; złom = zlomProc (domyślnie 10%) ceny.
export function rozwinSerie(seria) {
    if (!seria || typeof seria !== 'object') throw new Error('seria opon: brak danych');
    for (const k of ['seria', 'nazwa', 'klasa', 'rodzina', 'rozmiary']) if (seria[k] === undefined) throw new Error(`seria opon: brak pola "${k}"`);
    if (!Array.isArray(seria.rozmiary) || seria.rozmiary.length === 0) throw new Error(`seria ${seria.seria}: "rozmiary" powinno być niepustą listą`);
    if (!liczba(seria.cenaRef) && seria.rozmiary.some((r) => r.cena === undefined)) throw new Error(`seria ${seria.seria}: podaj cenaRef albo cenę w każdym rozmiarze`);
    const g0 = geometria(seria.rodzina.rozmiarRef);
    const ids = new Set();
    return seria.rozmiary.map((wpis) => {
        const { cena, zlom, ...rozmiar } = wpis;
        sprawdzRozmiar(rozmiar, `seria ${seria.seria}`);
        const id = `${seria.seria}_${rozmiar.szerokoscMm}_${rozmiar.profilProc}_r${rozmiar.felgaCale}`;
        if (ids.has(id)) throw new Error(`seria ${seria.seria}: powtórzony rozmiar ${etykietaRozmiaru(rozmiar)}`);
        ids.add(id);
        const g = geometria(rozmiar);
        const c = cena !== undefined ? cena : Math.round(seria.cenaRef * (g.srednicaMm / g0.srednicaMm) * (rozmiar.szerokoscMm / seria.rodzina.rozmiarRef.szerokoscMm) / 5) * 5;
        const z = zlom !== undefined ? zlom : Math.round(c * (liczba(seria.zlomProc) ? seria.zlomProc : 0.1));
        const czesc = { id, kod: `${seria.kod || seria.seria}-${rozmiar.felgaCale}`, typ: 'opona', seria: seria.seria, nazwa: `${seria.nazwa} ${etykietaRozmiaru(rozmiar)}`, klasa: seria.klasa, cena: c, zlom: z,
            pasuje: seria.pasuje || ['*'], opis: seria.opis || '', efekty: seria.efekty || {}, rozmiar, parametry: parametryOpony(seria.rodzina, rozmiar) };
        if (seria.grafika) czesc.grafika = seria.grafika;
        return czesc;
    });
}
