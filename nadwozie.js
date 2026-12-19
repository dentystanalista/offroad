// nadwozie.js – bryła nadwozia (krok 1.1 C): obrys i prześwit. Czyste funkcje, bez dostępu do stanu gry.
//
// Układ współrzędnych jest taki sam jak w reszcie fizyki: lx do przodu, ly W DÓŁ od środka masy (px; 50 px = 1 m).
// W pliku pojazdu (sekcja "nadwozie") punkty obrysu podaje się wygodniej: [lx, hy], gdzie hy to wysokość NAD
// najniższym punktem nadwozia (hy rośnie w górę, najniższy punkt ma hy = 0 – przesuwamy go automatycznie).
// Pionowe położenie obrysu ustala jedyny parametr "przeswit": odległość najniższego punktu nadwozia od ziemi,
// gdy auto stoi na płaskim, poziomym terenie (px). Kształt (punkty) i wysokość nad ziemią (przeswit) są więc niezależne.

// Co ile px (maksymalnie) leżą punkty kontaktu na krawędziach obrysu. Gęściej = mniejsza szansa, że wąski garb terenu "przeskoczy" między punktami.
export const ODSTEP_PROBEK = 8;

// Wierzchołki + punkty pośrednie na każdej krawędzi zamkniętego wielokąta (odstęp nie większy niż `odstep`).
export function zageszcz(punkty, odstep) {
    const wynik = [];
    for (let i = 0; i < punkty.length; i++) {
        const a = punkty[i], b = punkty[(i + 1) % punkty.length];
        const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / odstep));
        for (let j = 0; j < n; j++) wynik.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]);
    }
    return wynik;
}

// Domyślny prześwit, gdy pojazd go nie podaje: 0,6 × średni promień kół.
export const DOMYSLNY_PRZESWIT_PROMIEN = 0.6;

// Ile pikseli pod środkiem masy leży płaska ziemia, gdy auto stoi (ugięcie sprężyny i opony pod ciężarem pół auta na koło).
// p = efektywne parametry osi (jak k.p w main.js). Wartość przybliżona; faktyczną odległość pokazuje panel F3.
export function poziomZiemiSpoczynek(masa, grawitacja, p) {
    const sila = masa * grawitacja / 2;                                   // nacisk jednego koła (rozstaw taki sam z obu stron)
    const ugSprezyny = Math.min(sila / p.sztywnoscSprezyny, p.skokSprezyny);
    const sztywnoscOpony = p.cisnienieOpony * p.szerokoscOpony * p.wspSztywnosciOpony;
    const ugOpony = Math.min(sila / sztywnoscOpony, p.grubloscOpony);
    return p.dlugoscSprezyny - ugSprezyny + p.promienKola - ugOpony;
}

// Sprawdza sekcję "nadwozie" z pliku pojazdu. Zwraca { przeswit: liczba|null, obrys: [[lx, hy], ...]|null } albo rzuca Error(tekst).
export function sprawdzNadwozie(dane) {
    if (dane === undefined) return { przeswit: null, obrys: null };
    if (!dane || typeof dane !== 'object' || Array.isArray(dane)) throw new Error('sekcja "nadwozie" powinna być obiektem');
    for (const klucz of Object.keys(dane)) if (klucz !== 'przeswit' && klucz !== 'obrys') throw new Error(`nadwozie.${klucz}: nieznany parametr (dozwolone: przeswit, obrys)`);
    let przeswit = null;
    if (dane.przeswit !== undefined) {
        if (typeof dane.przeswit !== 'number' || !Number.isFinite(dane.przeswit) || dane.przeswit < 0) throw new Error('nadwozie.przeswit musi być liczbą nie mniejszą od 0 (px)');
        przeswit = dane.przeswit;
    }
    let obrys = null;
    if (dane.obrys !== undefined) {
        if (!Array.isArray(dane.obrys) || dane.obrys.length < 3) throw new Error('nadwozie.obrys musi być listą co najmniej 3 punktów [lx, hy]');
        obrys = dane.obrys.map((pt, i) => {
            if (!Array.isArray(pt) || pt.length !== 2 || !pt.every(v => typeof v === 'number' && Number.isFinite(v))) throw new Error(`nadwozie.obrys[${i}] musi być parą liczb [lx, hy]`);
            return [pt[0], pt[1]];
        });
    }
    return { przeswit, obrys };
}

// Buduje obrys w układzie auta (lx, ly w dół od środka masy).
//   nadwozie – wynik sprawdzNadwozie (z pliku pojazdu), s – statystykiAuta, osie – [p tyłu, p przodu], grafika – {szerokosc, przesuniecieX}
// Zwraca { punkty: [[lx, ly], ...], probki (punkty kontaktu), przeswit, ziemiaLy, domyslny } – ziemiaLy = ly płaskiej ziemi w spoczynku.
export function zbudujObrys(nadwozie, s, osie, grafika) {
    const nad = nadwozie || { przeswit: null, obrys: null };
    const ziemiaLy = (poziomZiemiSpoczynek(s.masa, s.grawitacja, osie[0]) + poziomZiemiSpoczynek(s.masa, s.grawitacja, osie[1])) / 2;
    const sredniPromien = (osie[0].promienKola + osie[1].promienKola) / 2;
    const przeswit = nad.przeswit !== null ? nad.przeswit : DOMYSLNY_PRZESWIT_PROMIEN * sredniPromien;
    let hy;
    const domyslny = !nad.obrys;
    if (domyslny) {
        // prosty prostokąt: między kołami, od spodu do dachu
        const gora = (ziemiaLy - przeswit) + s.dachWysokosc;           // wysokość dachu nad najniższym punktem
        const pol = s.rozstawKol;
        hy = [[-pol, 0], [pol, 0], [pol, gora], [-pol, gora]];
    } else {
        const minHy = Math.min(...nad.obrys.map(p => p[1]));
        hy = nad.obrys.map(p => [p[0], p[1] - minHy]);
    }
    const punkty = hy.map(([lx, h]) => [lx, ziemiaLy - przeswit - h]);
    return { punkty, probki: zageszcz(punkty, ODSTEP_PROBEK), przeswit, ziemiaLy, domyslny };
}
