// nawierzchnie.js – fizyczne właściwości podłoża (autko 0.43)
// Każdy materiał to cztery MNOŻNIKI istniejących wartości z pojazdu/opony/części (1.00 = bez zmian):
//   przyczepnoscStatyczna  – limit tarcia przed zerwaniem przyczepności  (mnoży p.przyczepnosc)
//   przyczepnoscSlizgowa   – limit tarcia w poślizgu                      (mnoży p.przyczepnoscSlizgowa)
//   sztywnoscPoslizgu      – narastanie siły tarcia z poślizgiem          (mnoży sztywność poślizgu)
//   oporToczenia           – moment oporu obracającego się koła           (mnoży p.oporToczeniaOpony)
// Klucze materiałów są identyczne jak identyfikatory motywów z render/teren.js (rodzajPodloza(x) zwraca ten sam id,
// którego używa renderer), więc wygląd i fizyka podłoża nie mogą się rozjechać.
// Plik terenu może opcjonalnie wyeksportować:
//   nawierzchnie = { blotko: { przyczepnoscStatyczna: 0.5 }, ... }   – nadpisania tabeli dla tego terenu (brakujące pola = z tabeli domyślnej)
//   parametryNawierzchni(x) -> { przyczepnoscStatyczna, ... }          – pełne przejęcie dla wyjątków (musi być czystą funkcją x)

export const POLA_NAWIERZCHNI = ['przyczepnoscStatyczna', 'przyczepnoscSlizgowa', 'sztywnoscPoslizgu', 'oporToczenia'];
export const ZAKRES_MNOZNIKA = { min: 0.1, max: 5 };

// Wartości robocze do strojenia (gleba = materiał referencyjny; piasek, błoto, skała z koncepcji; żwir, śnieg, lód: propozycje robocze)
const TABELA_DOMYSLNA = {
    gleba:  { przyczepnoscStatyczna: 1.00, przyczepnoscSlizgowa: 1.00, sztywnoscPoslizgu: 1.00, oporToczenia: 1.00 },
    piasek: { przyczepnoscStatyczna: 0.80, przyczepnoscSlizgowa: 0.75, sztywnoscPoslizgu: 0.75, oporToczenia: 2.50 },
    blotko: { przyczepnoscStatyczna: 0.55, przyczepnoscSlizgowa: 0.45, sztywnoscPoslizgu: 0.60, oporToczenia: 2.00 },
    skala:  { przyczepnoscStatyczna: 1.25, przyczepnoscSlizgowa: 1.15, sztywnoscPoslizgu: 1.20, oporToczenia: 0.80 },
    zwir:   { przyczepnoscStatyczna: 0.90, przyczepnoscSlizgowa: 0.85, sztywnoscPoslizgu: 0.90, oporToczenia: 1.40 },
    snieg:  { przyczepnoscStatyczna: 0.45, przyczepnoscSlizgowa: 0.35, sztywnoscPoslizgu: 0.50, oporToczenia: 1.80 },
    lod:    { przyczepnoscStatyczna: 0.15, przyczepnoscSlizgowa: 0.10, sztywnoscPoslizgu: 0.35, oporToczenia: 0.60 },
    asfalt: { przyczepnoscStatyczna: 1.30, przyczepnoscSlizgowa: 1.20, sztywnoscPoslizgu: 1.15, oporToczenia: 0.85 }
};
export const IDENTYFIKATORY_NAWIERZCHNI = Object.keys(TABELA_DOMYSLNA);

function zamroz(id, o) {
    return Object.freeze({ id, przyczepnoscStatyczna: o.przyczepnoscStatyczna, przyczepnoscSlizgowa: o.przyczepnoscSlizgowa, sztywnoscPoslizgu: o.sztywnoscPoslizgu, oporToczenia: o.oporToczenia });
}
// Materiał referencyjny: same jedynki, używany gdy nawierzchnie są wyłączone (Shift+F9) – wyniki dokładnie jak przed 0.43
export const NAWIERZCHNIA_REF = zamroz('gleba', TABELA_DOMYSLNA.gleba);

// Szybkie sprawdzenie obiektu zwróconego przez parametryNawierzchni(x) (bez alokacji; wołane w pętli fizyki)
export function nawierzchniaPoprawna(o) {
    if (!o || typeof o !== 'object') return false;
    const min = ZAKRES_MNOZNIKA.min, max = ZAKRES_MNOZNIKA.max;
    return o.przyczepnoscStatyczna >= min && o.przyczepnoscStatyczna <= max
        && o.przyczepnoscSlizgowa >= min && o.przyczepnoscSlizgowa <= max
        && o.sztywnoscPoslizgu >= min && o.sztywnoscPoslizgu <= max
        && o.oporToczenia >= min && o.oporToczenia <= max;   // NaN i undefined nie przechodzą porównań
}

// Tabela materiałów dla terenu: domyślna + nadpisania z pliku terenu. Błędne wartości są pomijane z ostrzeżeniem (zostaje domyślna).
export function utworzTabeleNawierzchni(nadpisania, ostrzez) {
    const ost = typeof ostrzez === 'function' ? ostrzez : () => {};
    const tabela = {};
    for (const id of IDENTYFIKATORY_NAWIERZCHNI) {
        const wynik = { ...TABELA_DOMYSLNA[id] };
        const nad = nadpisania && typeof nadpisania === 'object' ? nadpisania[id] : undefined;
        if (nad !== undefined) {
            if (!nad || typeof nad !== 'object') ost(`nawierzchnie.${id}: oczekiwano obiektu, użyto wartości domyślnych`);
            else for (const pole of POLA_NAWIERZCHNI) {
                if (nad[pole] === undefined) continue;
                const v = Number(nad[pole]);
                if (Number.isFinite(v) && v >= ZAKRES_MNOZNIKA.min && v <= ZAKRES_MNOZNIKA.max) wynik[pole] = v;
                else ost(`nawierzchnie.${id}.${pole}: ${nad[pole]} poza zakresem ${ZAKRES_MNOZNIKA.min}–${ZAKRES_MNOZNIKA.max}, użyto ${wynik[pole]}`);
            }
        }
        if (wynik.przyczepnoscSlizgowa > wynik.przyczepnoscStatyczna) ost(`nawierzchnie.${id}: przyczepność ślizgowa większa od statycznej (${wynik.przyczepnoscSlizgowa} > ${wynik.przyczepnoscStatyczna}) – histereza poślizgu może działać dziwnie`);
        tabela[id] = zamroz(id, wynik);
    }
    if (nadpisania && typeof nadpisania === 'object') {
        for (const id of Object.keys(nadpisania)) if (!(id in TABELA_DOMYSLNA)) ost(`nawierzchnie.${id}: nieznany materiał (dozwolone: ${IDENTYFIKATORY_NAWIERZCHNI.join(', ')}), pominięto`);
    }
    return Object.freeze(tabela);
}

// ------------------------------------------------------------------ OPONY A NAWIERZCHNIE (0.48)
// Każda opona (bieżnik) może mieć własne mnożniki dla wybranych nawierzchni, nakładane NA mnożniki samej nawierzchni:
//   { blotko: { przyczepnosc: 1.5, sztywnoscPoslizgu: 1.3, oporToczenia: 0.8 }, piasek: { ... } }
// Pola: przyczepnosc (skrót: ustawia statyczną i ślizgową naraz), przyczepnoscStatyczna, przyczepnoscSlizgowa (konkretne pola wygrywają ze skrótem),
//       sztywnoscPoslizgu, oporToczenia. Brak pola = 1 (bez zmiany), brak nawierzchni = opona zachowuje się jak dotąd.
// Źródła: plik pojazdu (nawierzchnieOpon = obie osie, osie.tyl.nawierzchnie / osie.przod.nawierzchnie = nadpisanie osi)
//         oraz zamontowana część w slocie opony (efekty.nawierzchnie) – mnożone przez wartości z pojazdu.
const POLA_CZYNNIKA = ['przyczepnosc', ...POLA_NAWIERZCHNI];
export const CZYNNIK_JEDYNKI = Object.freeze({ przyczepnoscStatyczna: 1, przyczepnoscSlizgowa: 1, sztywnoscPoslizgu: 1, oporToczenia: 1 });

// Sprawdza surowe dane i zwraca { czynniki: { id: {cztery pola} }, bledy: [tekst] }. Bez wyjątków; błędny wpis jest pomijany i zgłaszany.
export function znormalizujCzynnikiOpony(surowe, etykieta) {
    const bledy = [], czynniki = {};
    const et = etykieta || 'nawierzchnie';
    if (surowe === undefined || surowe === null) return { czynniki, bledy };
    if (typeof surowe !== 'object' || Array.isArray(surowe)) return { czynniki, bledy: [`${et}: oczekiwano obiektu { nawierzchnia: { pole: mnożnik } }`] };
    for (const id of Object.keys(surowe)) {
        if (!(id in TABELA_DOMYSLNA)) { bledy.push(`${et}.${id}: nieznana nawierzchnia (dozwolone: ${IDENTYFIKATORY_NAWIERZCHNI.join(', ')})`); continue; }
        const wpis = surowe[id];
        if (!wpis || typeof wpis !== 'object' || Array.isArray(wpis)) { bledy.push(`${et}.${id}: oczekiwano obiektu z mnożnikami`); continue; }
        const w = { ...CZYNNIK_JEDYNKI };
        let poprawny = true;
        for (const pole of Object.keys(wpis)) {
            if (!POLA_CZYNNIKA.includes(pole)) { bledy.push(`${et}.${id}.${pole}: nieznane pole (dozwolone: ${POLA_CZYNNIKA.join(', ')})`); poprawny = false; continue; }
            const v = wpis[pole];
            if (typeof v !== 'number' || !Number.isFinite(v) || v < ZAKRES_MNOZNIKA.min || v > ZAKRES_MNOZNIKA.max) { bledy.push(`${et}.${id}.${pole}: liczba ${ZAKRES_MNOZNIKA.min}–${ZAKRES_MNOZNIKA.max} (mnożnik, 1 = bez zmiany)`); poprawny = false; }
        }
        if (!poprawny) continue;
        if (wpis.przyczepnosc !== undefined) { w.przyczepnoscStatyczna = wpis.przyczepnosc; w.przyczepnoscSlizgowa = wpis.przyczepnosc; }
        for (const pole of POLA_NAWIERZCHNI) if (wpis[pole] !== undefined) w[pole] = wpis[pole];
        czynniki[id] = Object.freeze(w);
    }
    return { czynniki, bledy };
}

// Iloczyn dwóch zestawów (nawierzchnia po nawierzchni; brak wpisu = 1). Wynik zamrożony; null/undefined traktowane jak pusty zestaw.
export function pomnozCzynnikiOpony(a, b) {
    const wynik = {};
    for (const id of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) {
        const x = (a && a[id]) || CZYNNIK_JEDYNKI, y = (b && b[id]) || CZYNNIK_JEDYNKI, w = {};
        for (const pole of POLA_NAWIERZCHNI) w[pole] = x[pole] * y[pole];
        wynik[id] = Object.freeze(w);
    }
    return Object.freeze(wynik);
}

const NAZWY_NAWIERZCHNI = { gleba: 'Gleba', piasek: 'Piasek', blotko: 'Błoto', skala: 'Skała', zwir: 'Żwir', snieg: 'Śnieg', lod: 'Lód', asfalt: 'Asfalt' };
export function nazwaNawierzchni(id) { return NAZWY_NAWIERZCHNI[id] || id; }
