// obciazenia.js – tylko ODCZYT: zbiera obciążenia zawieszenia, opon, napędu i nadwozia na poziomie klatki (etap 1 systemu uszkodzeń).
// Nie zmienia fizyki: main.js wywołuje funkcje poniżej po obliczeniu wartości (bez losowości, bez zapisu do stanu auta).
// Podkroki fizyki (24 na klatkę) są agregowane do jednego wiersza na klatkę: szczyty, energie (siła·px) i czasy (w klatkach).
//   n = siła zawieszenia / obciążenie statyczne koła (1 = auto stoi spokojnie; "g na kole"); wartości energii są w jednostkach gry.
// Sam moduł nie ma DOM-u ani zależności, więc da się go testować w node. CSV: Shift+F4 w grze.

export const POJEMNOSC_KLATEK = 3600;      // ok. 60 s historii
const OKNO = 60;                            // okno "ostatniej sekundy" do panelu F3
const NAZWY_OSI = ['tyl', 'przod'];

const POLA_KOLA = ['nMax', 'nSr', 'vSciskMax', 'vRozMax', 'dobicieMax', 'dobicieCzas', 'E_odbojnik', 'E_tlumik', 'E_sprezynaMax',
    'felgaMax', 'nFelgaMax', 'deltaProcMax', 'poslizgMax', 'E_poslizg', 'E_hamulec', 'obwodMax', 'naZiemiCzas', 'powietrzeCzas', 'tarcieMax'];
const POLA_NADWOZIA = ['nzMax', 'nzMin', 'nxMax', 'nxMin', 'alfaMax', 'omegaMax'];
const POLA_NAPEDU = ['E_naped', 'E_sprzeglo', 'czasLimiter', 'czasWysokie', 'obrotyKolMax', 'E_poslizgSprz', 'L_sum', 'L_max', 'M_obr_sum', 'M_obr2_sum', 'czasNiskie'];
// Poślizg sprzęgła liczy się dopiero powyżej tej różnicy obrotów (silnik − koła, 0..1): pod gazem silnik ma podłogę obrotów, więc mała różnica to nie ślizganie.
export const PROG_POSLIZGU_SPRZEGLA = 0.15;
const POLA_KONTEKSTU = ['x', 'y', 'vx_kmh', 'vy', 'kat_deg', 'nachylenie_terenu', 'gaz', 'wsteczny', 'hamulec', 'bieg', 'reduktor', 'przerwa',
    'automat', 'obroty', 'rpm', 'moment', 'kola_na_ziemi', 'dach_licznik'];

function nazwaOsi(i, n) { return n === 2 ? NAZWY_OSI[i] : `kolo${i}`; }

export function nowyRejestrObciazen(liczbaKol, pojemnosc = POJEMNOSC_KLATEK) {
    const kolumny = ['t', 'dt'];
    for (const p of POLA_KONTEKSTU) kolumny.push(p);
    for (const p of POLA_NADWOZIA) kolumny.push(p);
    for (const p of POLA_NAPEDU) kolumny.push(p);
    kolumny.push('zmiana_z', 'zmiana_do', 'obroty_przed_zmiana', 'zmian_biegow_suma', 'zmian_reduktora_suma');
    for (let i = 0; i < liczbaKol; i++) for (const p of POLA_KOLA) kolumny.push(`${nazwaOsi(i, liczbaKol)}_${p}`);
    const ak = {
        liczbaKol, pojemnosc, kolumny, bufor: new Float64Array(pojemnosc * kolumny.length), zapis: 0, t: 0,
        Fstat: new Float64Array(liczbaKol).fill(1), hamulec: 0, hamulecSila: new Float64Array(liczbaKol),
        kola: Array.from({ length: liczbaKol }, () => ({ nMax: 0, nSum: 0, vSciskMax: 0, vRozMax: 0, dobicieMax: 0, dobicieCzas: 0, E_odbojnik: 0, E_tlumik: 0, E_sprezynaMax: 0,
            felgaMax: 0, nFelgaMax: 0, deltaProcMax: 0, poslizgMax: 0, E_poslizg: 0, E_hamulec: 0, obwodMax: 0, naZiemiCzas: 0, powietrzeCzas: 0, tarcieMax: 0,
            lan_zuz: 0, lan_obcMax: 0, lan_dt: 0 })),   // lan_*: łańcuch (1.4c), nie idą do CSV
        nadwozie: { nzMax: -1e9, nzMin: 1e9, nxMax: -1e9, nxMin: 1e9, alfaMax: 0, omegaMax: 0, nzSuma: 0, nxSuma: 0 },   // nzSuma/nxSuma = całka przeciążenia po czasie klatki (średnia klatki = suma / dtSuma), nie idą do CSV
        naped: { E_naped: 0, E_sprzeglo: 0, czasLimiter: 0, czasWysokie: 0, obrotyKolMax: 0, E_poslizgSprz: 0, L_sum: 0, L_max: 0, M_obr_sum: 0, M_obr2_sum: 0, czasNiskie: 0 },
        dtSuma: 0,
        poprzedniBieg: -1, poprzedniReduktor: false, poprzedniObroty: 0, zmianBiegowSuma: 0, zmianReduktoraSuma: 0,
        okno: Array.from({ length: liczbaKol }, () => ({ n: new Float64Array(OKNO), dob: new Float64Array(OKNO) })), oknoIdx: 0, oknoNzMax: new Float64Array(OKNO)
    };
    return ak;
}

// Obciążenie statyczne koła = masa · grawitacja / liczba kół (symetryczny rozkład; pojazd o innym rozkładzie: ustaw udziały).
export function ustawObciazenieStatyczne(ak, masa, grawitacja, udzialy = null) {
    for (let i = 0; i < ak.liczbaKol; i++) ak.Fstat[i] = Math.max(1e-9, masa * grawitacja * (udzialy ? udzialy[i] : 1 / ak.liczbaKol));
}

export function resetujObciazenia(ak) {
    ak.zapis = 0; ak.t = 0; ak.dtSuma = 0; ak.oknoIdx = 0;
    ak.poprzedniBieg = -1; ak.poprzedniReduktor = false; ak.zmianBiegowSuma = 0; ak.zmianReduktoraSuma = 0;
    zerujAkumulatory(ak);
    for (const o of ak.okno) { o.n.fill(0); o.dob.fill(0); }
    ak.oknoNzMax.fill(0);
}

function zerujAkumulatory(ak) {
    for (const a of ak.kola) for (const k of Object.keys(a)) a[k] = 0;
    const n = ak.nadwozie; n.nzMax = -1e9; n.nzMin = 1e9; n.nxMax = -1e9; n.nxMin = 1e9; n.alfaMax = 0; n.omegaMax = 0; n.nzSuma = 0; n.nxSuma = 0;
    const p = ak.naped; for (const k of Object.keys(p)) p[k] = 0;
    ak.dtSuma = 0;
}

// Koło w powietrzu (zawieszenie rozprężone): tylko czas.
export function obserwujKoloPowietrze(ak, i, dt) { ak.kola[i].powietrzeCzas += dt; }

// Jeden podkrok jednego koła w kontakcie z terenem. k = stan koła (sciskanie, delta, omega, naZiemi), p = parametry koła,
// F = siła zawieszenia (po obcięciu do >= 0), v = prędkość ściskania zawieszenia, poslizg / tarcie z bloku przyczepności.
export function obserwujKolo(ak, i, k, p, F, v, poslizg, tarcie, dt) {
    const a = ak.kola[i], Fs = ak.Fstat[i];
    const sc = k.sciskanie, nad = Math.max(0, sc - p.skokSprezyny);
    const n = F / Fs;
    if (n > a.nMax) a.nMax = n;
    a.nSum += F * dt;
    if (v > a.vSciskMax) a.vSciskMax = v;
    if (-v > a.vRozMax) a.vRozMax = -v;
    if (nad > 0) {
        if (nad > a.dobicieMax) a.dobicieMax = nad;
        a.dobicieCzas += dt;
        if (v > 0) a.E_odbojnik += p.sztywnoscOdbojnika * nad * v * dt;     // praca odbojnika przy ściskaniu
    }
    const c = p.tlumienieAmortyzatora + (nad > 0 ? p.tlumienieOdbojnika * Math.min(1, nad / 3) : 0);
    a.E_tlumik += c * v * v * dt;                                            // energia rozproszona w tłumiku
    const Esp = 0.5 * p.sztywnoscSprezyny * sc * sc;
    if (Esp > a.E_sprezynaMax) a.E_sprezynaMax = Esp;
    const felga = Math.max(0, k.delta - p.grubloscOpony);                    // opona dobita do felgi
    if (felga > a.felgaMax) a.felgaMax = felga;
    const nF = p.sztywnoscFelgi * felga / Fs;
    if (nF > a.nFelgaMax) a.nFelgaMax = nF;
    const dp = k.delta / p.grubloscOpony;
    if (dp > a.deltaProcMax) a.deltaProcMax = dp;
    const poz = Math.abs(poslizg);
    if (poz > a.poslizgMax) a.poslizgMax = poz;
    a.E_poslizg += Math.abs(tarcie * poslizg) * dt;
    const om = Math.abs(k.omega) * p.promienKola;
    if (om > a.obwodMax) a.obwodMax = om;
    if (ak.hamulec) a.E_hamulec += ak.hamulecSila[i] * om * dt;              // przybliżenie: pełna siła hamulca · prędkość obwodowa
    const nT = Math.abs(tarcie) / Fs;                                        // siła tarcia / obciążenie statyczne: udar na napęd przy lądowaniu z kręcącymi się kołami
    if (nT > a.tarcieMax && !ak.hamulec) a.tarcieMax = nT;   // przy hamowaniu tarcie nie idzie przez napęd
    a.naZiemiCzas += dt;
}

// Łańcuch na osi w jednym podkroku (1.4c): zuz = mnożnik zużycia nawierzchni pod kołem, obc = mnożnik obciążenia nawierzchni, dt = czas (klatki, ułamek przypadający na jeden styk).
export function obserwujLancuch(ak, i, zuz, obc, dt) { const a = ak.kola[i]; a.lan_zuz += zuz * dt; if (obc > a.lan_obcMax) a.lan_obcMax = obc; a.lan_dt += dt; }

// Zmiana prędkości nadwozia w jednym podkroku (px/klatkę), dt w klatkach, grawitacja w px/klatkę².
// nz = 1 − (przyspieszenie pionowe)/g: 1 = stoi, 0 = spadek swobodny, >1 = lądowanie; nx > 0 = przyspieszanie do przodu.
export function obserwujNadwozie(ak, dvx, dvy, domega, dt, grawitacja) {
    const b = ak.nadwozie;
    const nz = 1 - (dvy / dt) / grawitacja, nx = (dvx / dt) / grawitacja, al = Math.abs(domega / dt);
    if (nz > b.nzMax) b.nzMax = nz;
    if (nz < b.nzMin) b.nzMin = nz;
    if (nx > b.nxMax) b.nxMax = nx;
    if (nx < b.nxMin) b.nxMin = nx;
    if (al > b.alfaMax) b.alfaMax = al;
    b.nzSuma += nz * dt; b.nxSuma += nx * dt;
    ak.dtSuma += dt;
}
export function obserwujOmegeNadwozia(ak, omega) { const o = Math.abs(omega); if (o > ak.nadwozie.omegaMax) ak.nadwozie.omegaMax = o; }

// Napęd w jednym podkroku: sila = siła napędowa po przełożeniu (px-jednostki), obwod = średnia prędkość obwodowa kół napędzanych,
// obroty / obrotyKol 0..1, moment 0..1 (zob. skrzynia.js), L = obciążenie skrzyni = |sila| / mocSilnika (moment silnika razy przełożenie względne).
export function obserwujNaped(ak, sila, obwod, obroty, obrotyKol, moment, dt, L = 0) {
    const n = ak.naped;
    n.E_naped += Math.abs(sila * obwod) * dt;
    n.E_sprzeglo += Math.max(0, obroty - obrotyKol) * moment * dt;           // proxy poślizgu sprzęgła przy ruszaniu (bez progu)
    n.E_poslizgSprz += Math.max(0, obroty - obrotyKol - PROG_POSLIZGU_SPRZEGLA) * moment * dt;   // poślizg ponad próg: wchodzi do zużycia sprzęgła
    n.L_sum += L * dt; if (L > n.L_max) n.L_max = L;
    n.M_obr_sum += moment * obroty * dt;                                     // moc cieplna silnika (moment · obroty)
    n.M_obr2_sum += moment * obroty * obroty * dt;                           // zużycie mechaniczne silnika
    if (obroty < 0.3 && moment > 0.5) n.czasNiskie += dt;                    // jazda na zbyt niskich obrotach pod obciążeniem
    if (obroty > 0.97) n.czasLimiter += dt;
    if (obroty > 0.9) n.czasWysokie += dt;
    if (obrotyKol > n.obrotyKolMax) n.obrotyKolMax = obrotyKol;
}

// Zamyka klatkę: zapisuje wiersz do bufora kołowego i zeruje akumulatory. ctx: patrz POLA_KONTEKSTU (+ bieg, reduktor, obroty).
export function zamknijKlatke(ak, ctx) {
    if (!(ak.dtSuma > 0)) { zerujAkumulatory(ak); return; }
    ak.t += ak.dtSuma;
    // zdarzenia skrzyni: zmiana biegu / reduktora zauważona między klatkami
    let zZ = -1, zDo = -1, obrPrzed = 0;
    if (ak.poprzedniBieg !== -1 && ctx.bieg !== ak.poprzedniBieg) { zZ = ak.poprzedniBieg; zDo = ctx.bieg; obrPrzed = ak.poprzedniObroty; ak.zmianBiegowSuma++; }
    if (ak.poprzedniBieg !== -1 && (ctx.reduktor ? 1 : 0) !== (ak.poprzedniReduktor ? 1 : 0)) ak.zmianReduktoraSuma++;
    ak.poprzedniBieg = ctx.bieg; ak.poprzedniReduktor = ctx.reduktor; ak.poprzedniObroty = ctx.obroty;

    const baza = (ak.zapis % ak.pojemnosc) * ak.kolumny.length;
    const B = ak.bufor;
    let j = baza;
    B[j++] = ak.t; B[j++] = ak.dtSuma;
    for (const p of POLA_KONTEKSTU) B[j++] = +ctx[p] || 0;
    const b = ak.nadwozie;
    B[j++] = b.nzMax; B[j++] = b.nzMin; B[j++] = b.nxMax; B[j++] = b.nxMin; B[j++] = b.alfaMax; B[j++] = b.omegaMax;
    const n = ak.naped;
    B[j++] = n.E_naped; B[j++] = n.E_sprzeglo; B[j++] = n.czasLimiter; B[j++] = n.czasWysokie; B[j++] = n.obrotyKolMax; B[j++] = n.E_poslizgSprz; B[j++] = n.L_sum; B[j++] = n.L_max; B[j++] = n.M_obr_sum; B[j++] = n.M_obr2_sum; B[j++] = n.czasNiskie;
    B[j++] = zZ; B[j++] = zDo; B[j++] = obrPrzed; B[j++] = ak.zmianBiegowSuma; B[j++] = ak.zmianReduktoraSuma;
    const idx = ak.oknoIdx;
    for (let i = 0; i < ak.liczbaKol; i++) {
        const a = ak.kola[i], Fs = ak.Fstat[i];
        const czasKontaktu = a.naZiemiCzas;
        B[j++] = a.nMax; B[j++] = czasKontaktu > 0 ? a.nSum / Fs / czasKontaktu : 0; B[j++] = a.vSciskMax; B[j++] = a.vRozMax;
        B[j++] = a.dobicieMax; B[j++] = a.dobicieCzas; B[j++] = a.E_odbojnik; B[j++] = a.E_tlumik; B[j++] = a.E_sprezynaMax;
        B[j++] = a.felgaMax; B[j++] = a.nFelgaMax; B[j++] = a.deltaProcMax; B[j++] = a.poslizgMax; B[j++] = a.E_poslizg; B[j++] = a.E_hamulec;
        B[j++] = a.obwodMax; B[j++] = a.naZiemiCzas; B[j++] = a.powietrzeCzas; B[j++] = a.tarcieMax;
        ak.okno[i].n[idx] = a.nMax; ak.okno[i].dob[idx] = a.dobicieMax;
    }
    ak.oknoNzMax[idx] = b.nzMax;
    ak.oknoIdx = (idx + 1) % OKNO;
    ak.zapis++;
    zerujAkumulatory(ak);
}

// Maksima z ostatniej sekundy (panel F3).
export function maksima1s(ak, i) {
    let n = 0, d = 0;
    const o = ak.okno[i];
    for (let k = 0; k < OKNO; k++) { if (o.n[k] > n) n = o.n[k]; if (o.dob[k] > d) d = o.dob[k]; }
    return { n, dobicie: d };
}
export function nzMax1s(ak) { let m = 0; for (let k = 0; k < OKNO; k++) if (ak.oknoNzMax[k] > m) m = ak.oknoNzMax[k]; return m; }

// CSV: nagłówek z metadanymi (wiersze zaczynające się od '#'), potem kolumny. meta = { klucz: wartość }.
export function obciazeniaCSV(ak, meta = {}) {
    const wiersze = [];
    for (const k of Object.keys(meta)) wiersze.push(`# ${k}: ${meta[k]}`);
    wiersze.push(`# obciazenie_statyczne_koła: ${Array.from(ak.Fstat, x => x.toFixed(5)).join(' ')}`);
    wiersze.push(ak.kolumny.join(','));
    const n = Math.min(ak.zapis, ak.pojemnosc), start = ak.zapis - n, nk = ak.kolumny.length;
    for (let r = start; r < ak.zapis; r++) {
        const baza = (r % ak.pojemnosc) * nk, c = new Array(nk);
        for (let i = 0; i < nk; i++) c[i] = +ak.bufor[baza + i].toFixed(5);
        wiersze.push(c.join(','));
    }
    return wiersze.join('\n');
}
// Wiersz o numerze r (0 = najstarszy zachowany) jako obiekt {kolumna: wartość}: do testów.
export function wierszObciazen(ak, r) {
    const n = Math.min(ak.zapis, ak.pojemnosc), start = ak.zapis - n, nk = ak.kolumny.length;
    const baza = ((start + r) % ak.pojemnosc) * nk, o = {};
    for (let i = 0; i < nk; i++) o[ak.kolumny[i]] = ak.bufor[baza + i];
    return o;
}
