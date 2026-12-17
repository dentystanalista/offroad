// dzwiek.js – synteza dźwięku gry „autko” w czasie rzeczywistym (Web Audio API).
// Brak plików audio i zewnętrznych zależności. Dane wejściowe wyłącznie przez obiekt `stan`.

// ============================================================================
// KONFIGURACJA GŁÓWNA I OBROTY (do strojenia w jednym miejscu)
// ============================================================================
const KONFIG_OGOLNA = {
    glosnoscDomyslna: 0.30,      // 0..1: bezpieczny poziom startowy, żeby nie ogłuszyć
    czasWyciszenia: 0.25,        // s: płynne wyciszanie przy zatrzymajDzwiek() / poza 'jazda'
    czasParametrow: 0.035,       // s: stała czasowa setTargetAtTime dla filtrów/głośności (brak trzasków)
    czasObrotowMin: 0.06,        // s: minimalne wygładzanie obrotów między klatkami
    obrotyJalowe: 0.14,          // 0..1: bazowy poziom obrotów na biegu jałowym (fallback bez stan.obroty)
    udzialGazuWObrotach: 0.78,   // fallback bez stan.obroty
    wspLosowosciHz: 0.025,       // niewielki "oddech" częstotliwości, żeby silnik nie brzmiał jak kamerton
    czestLosowosciHz: 7.5,       // Hz: jak często lekko faluje odchyłka częstotliwości
    progUderzeniaVy: 3.2,        // px/klatkę: próg pionowej prędkości dla wyraźnego stuknięcia
    progSkokuUgiecia: 2.2,       // px: skok ugięcia opony wyzwalający stuk zawieszenia/opony
    cooldownUderzeniaMs: 90,     // ms: minimalny odstęp między kolejnymi stukami
    // DYNAMIKA OBCIĄŻENIA / GAZU (różnica między ciągnięciem na gazie a toczeniem na tych samych obrotach)
    bazaGlosnosciBezGazu: 0.42,  // 0..1: głośność silnika przy 0 gazu (hamowanie silnikiem / luz)
    podbicieGlosnosciGazem: 0.58 // 0..1: ile głośności dodaje wciśnięty gaz (nawet na niskich obrotach)
};

// ============================================================================
// PROFILE POJAZDÓW (klucz = `pojazdId` z pojazd.json; zawsze wymagany `domyslny`)
// ============================================================================
const PROFILE_DZWIEKU = {
    ursus_c330: {
        czestJalowaHz: 1.5,          // bardzo niski bieg jałowy ciężkiego diesla
        czestMaxHz: 23,            // niski sufit obrotów
        cylindry: 2,               // dwucylindrowy silnik S-312C
        glebokoscKlekotu: 2.0,      // mocny, twardy klekot i pulsowanie zapłonów
        stalaCzasowaObrotow: 0.25,   // reakcja wygładzania toru audio (główna bezwładność idzie już ze skrzyni)
        predkoscMaxObrotowKmh: 28, // używane tylko jako fallback, gdy brak stan.obroty
        filtrBazowyHz: 8,         // głęboki, ciężki filtr
        filtrGazDodatekHz: 290,      // otwiera się pod gazem/obciążeniem
        podoktawaMix: 0.65,          // mocny niski dół (-1 oktawa) dla masy ciągnika
        szumWydechuMix: 0.22,        // surowy oddech wydechu/mechaniki
        glosnoscSilnika: 0.65,       // silnik dominuje w miksie
        glosnoscToczenia: 0.24,      // ciężkie opony terenowe/rolnicze
        glosnoscWiatru: 0.05         // mała prędkość przelotowa -> cichy wiatr
    },
    fiat_126p: {
        czestJalowaHz: 13,
        czestMaxHz: 100,
        cylindry: 2,
        glebokoscKlekotu: 0.7,
        stalaCzasowaObrotow: 0.10,
        predkoscMaxObrotowKmh: 65,
        filtrBazowyHz: 250,
        filtrGazDodatekHz: 520,
        podoktawaMix: 0.25,
        szumWydechuMix: 0.36,
        glosnoscSilnika: 0.48,
        glosnoscToczenia: 0.22,
        glosnoscWiatru: 0.12
    },
    suzuki_samurai: {
        czestJalowaHz: 38,
        czestMaxHz: 112,
        cylindry: 4,
        glebokoscKlekotu: 0.28,
        stalaCzasowaObrotow: 0.14,
        predkoscMaxObrotowKmh: 75,
        filtrBazowyHz: 210,
        filtrGazDodatekHz: 450,
        podoktawaMix: 0.30,
        szumWydechuMix: 0.20,
        glosnoscSilnika: 0.76,
        glosnoscToczenia: 0.24,
        glosnoscWiatru: 0.14
    },
    domyslny: {
        czestJalowaHz: 36,
        czestMaxHz: 100,
        cylindry: 2,
        glebokoscKlekotu: 0.35,
        stalaCzasowaObrotow: 0.15,
        predkoscMaxObrotowKmh: 55,
        filtrBazowyHz: 190,
        filtrGazDodatekHz: 400,
        podoktawaMix: 0.30,
        szumWydechuMix: 0.20,
        glosnoscSilnika: 0.78,
        glosnoscToczenia: 0.22,
        glosnoscWiatru: 0.10
    }
};

// ============================================================================
// STAN WEWNĘTRZNY MODUŁU (bez alokacji w pętli `aktualizujDzwiek`)
// ============================================================================
let audioCtx = null;
let masterGain = null;
let compressor = null;

// Węzły silnika
let oscGlowny = null;
let oscSub = null;
let gainSub = null;
let lfoZaplon = null;
let gainLfoZaplon = null;
let gainKlekotBaza = null;
let filtrSilnika = null;
let filtrKlekotu = null;
let gainSzumWydechu = null;
let gainSilnika = null;

// Węzły toczenia, poślizgu, wiatru i hamulca
let filtrToczenia = null;
let gainToczenia = null;
let filtrPoslizgu = null;
let gainPoslizgu = null;
let filtrWiatru = null;
let gainWiatru = null;
let filtrHamulca = null;
let gainHamulca = null;

// Wspólny bufor szumu w pętli
let buforSzumu = null;

// Stan sterowania i wygładzania
let glosnoscUzytkownika = KONFIG_OGOLNA.glosnoscDomyslna;
let wyciszony = false;
let aktywny = false;
let zainicjowano = false;
let bladInicjalizacji = false;

let obrotyBiezace = KONFIG_OGOLNA.obrotyJalowe;
let ostatniCzasKlatki = null;
let ostatniCzasUderzenia = 0;
let poprzednieKola = [
    { naZiemi: false, ugiecie: 0 },
    { naZiemi: false, ugiecie: 0 }
];
let losowyJitter = 0;
let licznikJitter = 0;

function pobierzProfil(pojazdId) {
    if (pojazdId && Object.prototype.hasOwnProperty.call(PROFILE_DZWIEKU, pojazdId)) {
        return PROFILE_DZWIEKU[pojazdId];
    }
    return PROFILE_DZWIEKU.domyslny;
}

function utworzBuforSzumu(ctx, dlugoscSekundy = 2) {
    const liczbaProbek = Math.max(1, Math.floor(ctx.sampleRate * dlugoscSekundy));
    const buffer = ctx.createBuffer(1, liczbaProbek, ctx.sampleRate);
    const dane = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < liczbaProbek; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + white * 0.0990460;
        b1 = 0.96300 * b1 + white * 0.2965164;
        b2 = 0.57000 * b2 + white * 1.0526913;
        dane[i] = (b0 + b1 + b2 + white * 0.1848) * 0.18;
    }
    return buffer;
}

function zbudujGrafDzwieku() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
        throw new Error('Web Audio API nie jest wspierane w tej przeglądarce.');
    }

    audioCtx = new AudioCtx();
    buforSzumu = utworzBuforSzumu(audioCtx, 2);

    masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);

    compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-14, audioCtx.currentTime);
    compressor.knee.setValueAtTime(18, audioCtx.currentTime);
    compressor.ratio.setValueAtTime(6, audioCtx.currentTime);
    compressor.attack.setValueAtTime(0.004, audioCtx.currentTime);
    compressor.release.setValueAtTime(0.14, audioCtx.currentTime);

    masterGain.connect(compressor);
    compressor.connect(audioCtx.destination);

    // --- 1. SILNIK ---
    gainSilnika = audioCtx.createGain();
    gainSilnika.gain.setValueAtTime(0.0001, audioCtx.currentTime);

    filtrSilnika = audioCtx.createBiquadFilter();
    filtrSilnika.type = 'lowpass';
    filtrSilnika.frequency.setValueAtTime(160, audioCtx.currentTime);
    filtrSilnika.Q.setValueAtTime(2.2, audioCtx.currentTime);

    oscGlowny = audioCtx.createOscillator();
    oscGlowny.type = 'sawtooth';
    oscGlowny.frequency.setValueAtTime(30, audioCtx.currentTime);

    oscSub = audioCtx.createOscillator();
    oscSub.type = 'triangle';
    oscSub.frequency.setValueAtTime(15, audioCtx.currentTime);

    gainSub = audioCtx.createGain();
    gainSub.gain.setValueAtTime(0.4, audioCtx.currentTime);

    gainKlekotBaza = audioCtx.createGain();
    gainKlekotBaza.gain.setValueAtTime(0.85, audioCtx.currentTime);

    lfoZaplon = audioCtx.createOscillator();
    lfoZaplon.type = 'sawtooth';
    lfoZaplon.frequency.setValueAtTime(12, audioCtx.currentTime);

    gainLfoZaplon = audioCtx.createGain();
    gainLfoZaplon.gain.setValueAtTime(0.12, audioCtx.currentTime);

    const srcKlekot = audioCtx.createBufferSource();
    srcKlekot.buffer = buforSzumu;
    srcKlekot.loop = true;

    filtrKlekotu = audioCtx.createBiquadFilter();
    filtrKlekotu.type = 'bandpass';
    filtrKlekotu.frequency.setValueAtTime(420, audioCtx.currentTime);
    filtrKlekotu.Q.setValueAtTime(3.0, audioCtx.currentTime);

    const srcWydech = audioCtx.createBufferSource();
    srcWydech.buffer = buforSzumu;
    srcWydech.loop = true;

    gainSzumWydechu = audioCtx.createGain();
    gainSzumWydechu.gain.setValueAtTime(0.2, audioCtx.currentTime);

    oscGlowny.connect(filtrSilnika);
    oscSub.connect(gainSub);
    gainSub.connect(filtrSilnika);

    srcWydech.connect(gainSzumWydechu);
    gainSzumWydechu.connect(filtrSilnika);

    filtrSilnika.connect(gainKlekotBaza);
    lfoZaplon.connect(gainLfoZaplon);
    gainLfoZaplon.connect(gainKlekotBaza.gain);

    srcKlekot.connect(filtrKlekotu);
    filtrKlekotu.connect(gainKlekotBaza);

    gainKlekotBaza.connect(gainSilnika);
    gainSilnika.connect(masterGain);

    // --- 2. TOCZENIE OPON ---
    const srcToczenie = audioCtx.createBufferSource();
    srcToczenie.buffer = buforSzumu;
    srcToczenie.loop = true;

    filtrToczenia = audioCtx.createBiquadFilter();
    filtrToczenia.type = 'bandpass';
    filtrToczenia.frequency.setValueAtTime(240, audioCtx.currentTime);
    filtrToczenia.Q.setValueAtTime(1.1, audioCtx.currentTime);

    gainToczenia = audioCtx.createGain();
    gainToczenia.gain.setValueAtTime(0.0001, audioCtx.currentTime);

    srcToczenie.connect(filtrToczenia);
    filtrToczenia.connect(gainToczenia);
    gainToczenia.connect(masterGain);

    // --- 3. POŚLIZG OPON ---
    const srcPoslizg = audioCtx.createBufferSource();
    srcPoslizg.buffer = buforSzumu;
    srcPoslizg.loop = true;

    filtrPoslizgu = audioCtx.createBiquadFilter();
    filtrPoslizgu.type = 'bandpass';
    filtrPoslizgu.frequency.setValueAtTime(1350, audioCtx.currentTime);
    filtrPoslizgu.Q.setValueAtTime(5.5, audioCtx.currentTime);

    gainPoslizgu = audioCtx.createGain();
    gainPoslizgu.gain.setValueAtTime(0.0001, audioCtx.currentTime);

    srcPoslizg.connect(filtrPoslizgu);
    filtrPoslizgu.connect(gainPoslizgu);
    gainPoslizgu.connect(masterGain);

    // --- 4. WIATR ---
    const srcWiatr = audioCtx.createBufferSource();
    srcWiatr.buffer = buforSzumu;
    srcWiatr.loop = true;

    filtrWiatru = audioCtx.createBiquadFilter();
    filtrWiatru.type = 'lowpass';
    filtrWiatru.frequency.setValueAtTime(320, audioCtx.currentTime);
    filtrWiatru.Q.setValueAtTime(0.6, audioCtx.currentTime);

    gainWiatru = audioCtx.createGain();
    gainWiatru.gain.setValueAtTime(0.0001, audioCtx.currentTime);

    srcWiatr.connect(filtrWiatru);
    filtrWiatru.connect(gainWiatru);
    gainWiatru.connect(masterGain);

    // --- 5. HAMULEC ---
    const srcHamulec = audioCtx.createBufferSource();
    srcHamulec.buffer = buforSzumu;
    srcHamulec.loop = true;

    filtrHamulca = audioCtx.createBiquadFilter();
    filtrHamulca.type = 'bandpass';
    filtrHamulca.frequency.setValueAtTime(2100, audioCtx.currentTime);
    filtrHamulca.Q.setValueAtTime(9.0, audioCtx.currentTime);

    gainHamulca = audioCtx.createGain();
    gainHamulca.gain.setValueAtTime(0.0001, audioCtx.currentTime);

    srcHamulec.connect(filtrHamulca);
    filtrHamulca.connect(gainHamulca);
    gainHamulca.connect(masterGain);

    const t0 = audioCtx.currentTime;
    oscGlowny.start(t0);
    oscSub.start(t0);
    lfoZaplon.start(t0);
    srcKlekot.start(t0);
    srcWydech.start(t0);
    srcToczenie.start(t0);
    srcPoslizg.start(t0);
    srcWiatr.start(t0);
    srcHamulec.start(t0);

    document.addEventListener('visibilitychange', () => {
        if (!audioCtx || bladInicjalizacji) return;
        if (document.hidden) {
            audioCtx.suspend().catch(() => {});
        } else if (aktywny && !wyciszony) {
            audioCtx.resume().catch(() => {});
        }
    });

    zainicjowano = true;
}

function zagrajUderzenie(sila01) {
    if (!audioCtx || !masterGain || wyciszony || !aktywny || bladInicjalizacji) return;
    const now = audioCtx.currentTime;
    const nowMs = performance.now();
    if (nowMs - ostatniCzasUderzenia < KONFIG_OGOLNA.cooldownUderzeniaMs) return;
    ostatniCzasUderzenia = nowMs;

    const clamped = Math.max(0.05, Math.min(1, sila01));
    const src = audioCtx.createBufferSource();
    src.buffer = buforSzumu;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(150 + clamped * 160, now);
    filter.frequency.exponentialRampToValueAtTime(55, now + 0.09);

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.25 * clamped, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);

    src.start(now);
    src.stop(now + 0.10);
}

function zastosujGlosnoscGlowna(docelowa, stalaCzasowa) {
    if (!audioCtx || !masterGain) return;
    const now = audioCtx.currentTime;
    const val = wyciszony ? 0.0001 : Math.max(0.0001, docelowa);
    masterGain.gain.setTargetAtTime(val, now, stalaCzasowa);
}

export function uruchomDzwiek() {
    if (bladInicjalizacji) return;
    try {
        if (!zainicjowano) {
            zbudujGrafDzwieku();
        }
        if (audioCtx && audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {});
        }
        aktywny = true;
        ostatniCzasKlatki = performance.now();
        zastosujGlosnoscGlowna(glosnoscUzytkownika, 0.05);
    } catch (err) {
        bladInicjalizacji = true;
        console.warn('Nie udało się uruchomić warstwy dźwiękowej (dzwiek.js):', err);
    }
}

export function zatrzymajDzwiek() {
    aktywny = false;
    ostatniCzasKlatki = null;
    if (!zainicjowano || !audioCtx || bladInicjalizacji) return;
    try {
        const now = audioCtx.currentTime;
        if (masterGain) {
            masterGain.gain.setTargetAtTime(0.0001, now, KONFIG_OGOLNA.czasWyciszenia);
        }
        if (gainSilnika) gainSilnika.gain.setTargetAtTime(0.0001, now, KONFIG_OGOLNA.czasWyciszenia * 0.7);
        if (gainToczenia) gainToczenia.gain.setTargetAtTime(0.0001, now, 0.08);
        if (gainPoslizgu) gainPoslizgu.gain.setTargetAtTime(0.0001, now, 0.06);
        if (gainWiatru) gainWiatru.gain.setTargetAtTime(0.0001, now, 0.12);
        if (gainHamulca) gainHamulca.gain.setTargetAtTime(0.0001, now, 0.06);
    } catch (err) {
        console.warn('Błąd podczas wyciszania dźwięku (dzwiek.js):', err);
    }
}

export function ustawGlosnosc(v) {
    glosnoscUzytkownika = Math.max(0, Math.min(1, Number(v) || 0));
    if (!zainicjowano || !audioCtx || bladInicjalizacji) return;
    if (aktywny && !wyciszony) {
        zastosujGlosnoscGlowna(glosnoscUzytkownika, 0.03);
    }
}

export function przelaczWyciszenie() {
    wyciszony = !wyciszony;
    if (zainicjowano && audioCtx && !bladInicjalizacji) {
        if (wyciszony) {
            zastosujGlosnoscGlowna(0.0001, 0.04);
        } else {
            if (audioCtx.state === 'suspended') {
                audioCtx.resume().catch(() => {});
            }
            if (aktywny) {
                zastosujGlosnoscGlowna(glosnoscUzytkownika, 0.05);
            }
        }
    }
    return wyciszony;
}

export function aktualizujDzwiek(stan) {
    if (!stan || !zainicjowano || !audioCtx || bladInicjalizacji) return;

    const nowMs = performance.now();
    const dtSek = ostatniCzasKlatki === null
        ? 1 / 60
        : Math.min(0.1, Math.max(0.001, (nowMs - ostatniCzasKlatki) / 1000));
    ostatniCzasKlatki = nowMs;

    const wGrze = stan.stanGry === 'jazda';
    if (!wGrze || wyciszony) {
        zastosujGlosnoscGlowna(0.0001, KONFIG_OGOLNA.czasWyciszenia);
        if (!wGrze) aktywny = false;
        return;
    }

    if (!aktywny) {
        aktywny = true;
    }
    if (audioCtx.state === 'suspended' && !document.hidden) {
        audioCtx.resume().catch(() => {});
    }
    zastosujGlosnoscGlowna(glosnoscUzytkownika, KONFIG_OGOLNA.czasParametrow);

    const profil = pobierzProfil(stan.pojazdId);
    const gaz = Math.max(0, Math.min(1, Number(stan.gaz) || 0));
    const wsteczny = Math.max(0, Math.min(1, Number(stan.wsteczny) || 0));
    const przepustnica = Math.max(gaz, wsteczny * 0.75);
    const predkoscKmh = Math.max(0, Number(stan.predkoscKmh) || 0);
    const vy = Number(stan.vy) || 0;
    const hamulec = !!stan.hamulec;

    // GŁÓWNE ŹRÓDŁO OBROTÓW: stan.obroty (0..1) ze skrzyni biegów.
    // Fallback (gdyby starszy kod nie podał stan.obroty) wylicza obroty z prędkości i gazu.
    let obrotyCel;
    if (typeof stan.obroty === 'number' && Number.isFinite(stan.obroty)) {
        obrotyCel = Math.max(0, Math.min(1, stan.obroty));
        // Krótkie wygładzenie po stronie audio, żeby przy zmianie biegu/reduktora nie było skoków kliknięć
        const tauAudio = Math.max(KONFIG_OGOLNA.czasObrotowMin, profil.stalaCzasowaObrotow * 0.35);
        const alfa = 1 - Math.exp(-dtSek / tauAudio);
        obrotyBiezace += (obrotyCel - obrotyBiezace) * alfa;
    } else {
        const obrotyBiegu = Math.max(0, Math.min(1, predkoscKmh / Math.max(1, profil.predkoscMaxObrotowKmh)));
        const obrotyZGazu = KONFIG_OGOLNA.obrotyJalowe + przepustnica * KONFIG_OGOLNA.udzialGazuWObrotach;
        obrotyCel = Math.max(KONFIG_OGOLNA.obrotyJalowe, obrotyBiegu, obrotyZGazu);
        if (hamulec && gaz === 0) {
            obrotyCel = Math.max(KONFIG_OGOLNA.obrotyJalowe, obrotyBiegu * 0.9);
        }
        const tauObrotow = Math.max(KONFIG_OGOLNA.czasObrotowMin, profil.stalaCzasowaObrotow);
        const alfa = 1 - Math.exp(-dtSek / tauObrotow);
        obrotyBiezace += (obrotyCel - obrotyBiezace) * alfa;
    }

    // Lekka losowość częstotliwości (bez alokacji w pętli)
    licznikJitter += dtSek * KONFIG_OGOLNA.czestLosowosciHz;
    if (licznikJitter >= 1) {
        licznikJitter -= Math.floor(licznikJitter);
        losowyJitter = (Math.random() * 2 - 1) * KONFIG_OGOLNA.wspLosowosciHz;
    }

    const t = audioCtx.currentTime;
    const tp = KONFIG_OGOLNA.czasParametrow;

    // Częstotliwość i rytm zapłonów idą bezpośrednio za obrotami silnika (stan.obroty)
    const czestBaza = profil.czestJalowaHz + (profil.czestMaxHz - profil.czestJalowaHz) * obrotyBiezace;
    const czestFaktyczna = Math.max(1.0, czestBaza * (1 + losowyJitter));
    const zaplonyNaSekunde = Math.max(1.5, czestFaktyczna * (profil.cylindry * 0.5));

    oscGlowny.frequency.setTargetAtTime(czestFaktyczna, t, tp);
    oscSub.frequency.setTargetAtTime(czestFaktyczna * 0.5, t, tp);

    // Obciążenie z pedału gazu (przepustnica) dogrzewa bas (podoktawę), szum wydechu, otwiera filtr i podbija głośność,
    // nawet jeśli silnik ma w danej chwili niskie obroty ze skrzyni.
    const wspObciazenia = 0.45 + 0.55 * przepustnica;
    gainSub.gain.setTargetAtTime(profil.podoktawaMix * wspObciazenia, t, tp);
    gainSzumWydechu.gain.setTargetAtTime(profil.szumWydechuMix * wspObciazenia, t, tp);

    lfoZaplon.frequency.setTargetAtTime(zaplonyNaSekunde, t, tp);
    gainLfoZaplon.gain.setTargetAtTime(profil.glebokoscKlekotu * 0.35, t, tp);
    filtrKlekotu.frequency.setTargetAtTime(220 + obrotyBiezace * 420 + przepustnica * 180, t, tp);

    const filtrFreq = profil.filtrBazowyHz
        + obrotyBiezace * profil.filtrGazDodatekHz * 0.35
        + przepustnica * profil.filtrGazDodatekHz * 0.85;
    filtrSilnika.frequency.setTargetAtTime(filtrFreq, t, tp);

    const mnoznikObciazenia = KONFIG_OGOLNA.bazaGlosnosciBezGazu
        + KONFIG_OGOLNA.podbicieGlosnosciGazem * przepustnica
        + 0.14 * obrotyBiezace;
    const mocSilnikaMix = profil.glosnoscSilnika * Math.min(1.15, mnoznikObciazenia);
    gainSilnika.gain.setTargetAtTime(mocSilnikaMix, t, tp);

    // --- KÓŁKA: toczenie, poślizg, uderzenia ---
    let naZiemiCount = 0;
    let maxPoslizgKola = 0;

    const kolaStan = Array.isArray(stan.kola) ? stan.kola : [];
    for (let i = 0; i < kolaStan.length; i++) {
        const k = kolaStan[i];
        if (!k) continue;
        const naZiemi = !!k.naZiemi;
        const poslizg = !!k.poslizg;
        const ugiecie = Number(k.ugiecie) || 0;

        if (naZiemi) naZiemiCount++;
        if (naZiemi && poslizg) maxPoslizgKola = 1;

        const prev = poprzednieKola[i] || { naZiemi: false, ugiecie: 0 };
        const powrotNaZiemie = naZiemi && !prev.naZiemi && vy > KONFIG_OGOLNA.progUderzeniaVy;
        const gwaltownySkokUgiecia = naZiemi && (ugiecie - prev.ugiecie) > KONFIG_OGOLNA.progSkokuUgiecia;

        if (powrotNaZiemie || gwaltownySkokUgiecia) {
            const silaUderzenia = Math.max(
                vy / 10,
                (ugiecie - prev.ugiecie) / 6
            );
            zagrajUderzenie(silaUderzenia);
        }

        if (!poprzednieKola[i]) poprzednieKola[i] = { naZiemi: false, ugiecie: 0 };
        poprzednieKola[i].naZiemi = naZiemi;
        poprzednieKola[i].ugiecie = ugiecie;
    }

    const wspKontaktu = naZiemiCount * 0.5;
    const wspPredkosci = Math.min(1, predkoscKmh / 70);

    // Toczenie opon
    const celToczenia = profil.glosnoscToczenia * wspKontaktu * (0.12 + 0.88 * wspPredkosci);
    filtrToczenia.frequency.setTargetAtTime(160 + wspPredkosci * 420, t, tp);
    gainToczenia.gain.setTargetAtTime(Math.max(0.0001, celToczenia), t, tp);

    // Poślizg opon
    const celPoslizgu = maxPoslizgKola > 0 ? 0.16 * (0.35 + 0.65 * wspPredkosci) : 0.0001;
    filtrPoslizgu.frequency.setTargetAtTime(1150 + wspPredkosci * 650, t, tp);
    gainPoslizgu.gain.setTargetAtTime(celPoslizgu, t, 0.04);

    // Wiatr
    const celWiatru = profil.glosnoscWiatru * Math.pow(wspPredkosci, 1.4);
    filtrWiatru.frequency.setTargetAtTime(220 + wspPredkosci * 780, t, tp);
    gainWiatru.gain.setTargetAtTime(Math.max(0.0001, celWiatru), t, 0.08);

    // Hamulec przy większej prędkości
    const celHamulca = (hamulec && wspKontaktu > 0 && predkoscKmh > 18)
        ? 0.07 * Math.min(1, (predkoscKmh - 18) / 50)
        : 0.0001;
    gainHamulca.gain.setTargetAtTime(celHamulca, t, 0.05);
}
