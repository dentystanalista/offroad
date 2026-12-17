// interface.js – Warstwa HUD (prędkość, dystans, monety, skrzynia/obroty, paliwo, gaz, uszkodzenia, kolejka komunikatów).
// Kontrakt: rysujInterfejs(ctx, canvas, auto, portfelMonet, daneHud, daneUszkodzen)
// Brak alokacji obiektów/tablic/tekstów w pętli rysowania, bez shadowBlur i ctx.filter.

export const TEST_ATRAPA_USZKODZEN = false;

const CZAS_KOMUNIKATU_MS = 2000;
const MAX_KOMUNIKATOW = 5;
const STREFA_CZERWONA_RPM = 0.90;
const PROG_JAZDY_DO_TYLU = -0.15;

const KOLORY_POZIOMU = ['#2ed573', '#fbbf24', '#ef4444'];
const TLA_POZIOMU = [
    'rgba(46, 213, 115, 0.16)',
    'rgba(251, 191, 36, 0.20)',
    'rgba(239, 68, 68, 0.24)'
];

const CZESCI_DEFINICJA = [
    { klucz: 'sprezynaTyl',    poziomKlucz: 'sprezynaTylPoziom',    ikona: 'sprezyna' },
    { klucz: 'sprezynaPrzod',  poziomKlucz: 'sprezynaPrzodPoziom',  ikona: 'sprezyna' },
    { klucz: 'amortyzatorTyl', poziomKlucz: 'amortyzatorTylPoziom', ikona: 'amortyzator' },
    { klucz: 'amortyzatorPrzod', poziomKlucz: 'amortyzatorPrzodPoziom', ikona: 'amortyzator' },
    { klucz: 'oponaTyl',       poziomKlucz: 'oponaTylPoziom',       ikona: 'opona' },
    { klucz: 'oponaPrzod',     poziomKlucz: 'oponaPrzodPoziom',     ikona: 'opona' },
    { klucz: 'silnik',         poziomKlucz: 'silnikPoziom',         ikona: 'silnik' },
    { klucz: 'skrzynia',       poziomKlucz: 'skrzyniaPoziom',       ikona: 'skrzynia' },
    { klucz: 'sprzeglo',       poziomKlucz: 'sprzegloPoziom',       ikona: 'sprzeglo' },
    { klucz: 'kierowca',       poziomKlucz: 'kierowcaPoziom',       ikona: 'kierowca' },
    { klucz: 'hamulecTyl',     poziomKlucz: 'hamulecTylPoziom',     ikona: 'hamulec' },    // zużycie klocków (0 = nowe, 1 = starte)
    { klucz: 'hamulecPrzod',   poziomKlucz: 'hamulecPrzodPoziom',   ikona: 'hamulec' },
    { klucz: 'hamulecPlyn',    poziomKlucz: 'hamulecPlynPoziom',    ikona: 'plyn' }       // przegrzanie płynu hamulcowego (0..1, mija po postoju)
];

// Układ górnego rzędu (wysokość 38 px, żeby zmieścić się pod cienkim paskiem postępu trasy z main.js)
const GORA_Y = 16;
const GORA_H = 38;
const MONETY_W = 134;
const KOKPIT_W = 250;
const MARGINES = 10;

const ATRAPA_USZKODZEN = {
    dostepne: true,
    sprezynaTyl: 0.78,
    sprezynaTylPoziom: 2,
    sprezynaPrzod: 0.35,
    sprezynaPrzodPoziom: 1,
    amortyzatorTyl: 0.12,
    amortyzatorTylPoziom: 0,
    amortyzatorPrzod: 0.55,
    amortyzatorPrzodPoziom: 1,
    oponaTyl: 0.05,
    oponaTylPoziom: 0,
    oponaPrzod: 0.92,
    oponaPrzodPoziom: 2,
    silnik: 0.25,
    silnikPoziom: 0,
    skrzynia: 0.48,
    skrzyniaPoziom: 1,
    sprzeglo: -1,
    sprzegloPoziom: 0,
    kierowca: 0.15,
    kierowcaPoziom: 0,
    komunikat: 'Przebita przednia opona!'
};

const kolejkaTeksty = new Array(MAX_KOMUNIKATOW).fill('');
const kolejkaKoniecMs = new Float64Array(MAX_KOMUNIKATOW);
let liczbaAktywnychKomunikatow = 0;
let ostatniZrodloHud = '';
let ostatniZrodloUszkodzen = '';
let ostatniBiegDoPrzodu = 1;

function usunNajstarszyKomunikat() {
    if (liczbaAktywnychKomunikatow <= 0) return;
    for (let i = 0; i < liczbaAktywnychKomunikatow - 1; i++) {
        kolejkaTeksty[i] = kolejkaTeksty[i + 1];
        kolejkaKoniecMs[i] = kolejkaKoniecMs[i + 1];
    }
    liczbaAktywnychKomunikatow--;
    kolejkaTeksty[liczbaAktywnychKomunikatow] = '';
    kolejkaKoniecMs[liczbaAktywnychKomunikatow] = 0;
}

function dopiszKomunikatNaDol(tekst, terazMs) {
    if (!tekst) return;
    if (liczbaAktywnychKomunikatow >= MAX_KOMUNIKATOW) {
        usunNajstarszyKomunikat();
    }
    const idx = liczbaAktywnychKomunikatow;
    kolejkaTeksty[idx] = tekst;
    kolejkaKoniecMs[idx] = terazMs + CZAS_KOMUNIKATU_MS;
    liczbaAktywnychKomunikatow++;
}

function aktualizujKolejkeKomunikatow(tekstHud, tekstUszkodzen, terazMs) {
    if (tekstHud !== ostatniZrodloHud) {
        ostatniZrodloHud = tekstHud;
        if (tekstHud) {
            dopiszKomunikatNaDol(tekstHud, terazMs);
        }
    }

    if (tekstUszkodzen !== ostatniZrodloUszkodzen) {
        ostatniZrodloUszkodzen = tekstUszkodzen;
        if (tekstUszkodzen) {
            dopiszKomunikatNaDol(tekstUszkodzen, terazMs);
        }
    }

    while (liczbaAktywnychKomunikatow > 0 && kolejkaKoniecMs[0] <= terazMs) {
        usunNajstarszyKomunikat();
    }
}

function rysujIkoneCzesci(ctx, ikona, cx, cy, r, kolor) {
    ctx.save();
    ctx.strokeStyle = kolor;
    ctx.fillStyle = kolor;
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (ikona === 'silnik') {
        ctx.strokeRect(cx - r * 0.68, cy - r * 0.44, r * 1.36, r * 0.92);
        ctx.strokeRect(cx - r * 0.42, cy - r * 0.72, r * 0.84, r * 0.28);
        ctx.strokeRect(cx - r * 0.96, cy - r * 0.24, r * 0.28, r * 0.48);
        ctx.strokeRect(cx + r * 0.68, cy - r * 0.2, r * 0.28, r * 0.4);
    } else if (ikona === 'skrzynia') {
        const zeby = 8;
        const promienZew = r * 0.94;
        const promienWew = r * 0.64;
        ctx.beginPath();
        for (let i = 0; i < zeby; i++) {
            const a0 = (i / zeby) * Math.PI * 2;
            const a1 = a0 + (Math.PI / zeby) * 0.45;
            const a2 = a0 + (Math.PI / zeby) * 0.9;
            if (i === 0) {
                ctx.moveTo(cx + Math.cos(a0) * promienWew, cy + Math.sin(a0) * promienWew);
            }
            ctx.lineTo(cx + Math.cos(a0) * promienZew, cy + Math.sin(a0) * promienZew);
            ctx.lineTo(cx + Math.cos(a1) * promienZew, cy + Math.sin(a1) * promienZew);
            ctx.lineTo(cx + Math.cos(a1) * promienWew, cy + Math.sin(a1) * promienWew);
            ctx.lineTo(cx + Math.cos(a2) * promienWew, cy + Math.sin(a2) * promienWew);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.28, 0, Math.PI * 2);
        ctx.stroke();
    } else if (ikona === 'sprzeglo') {
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.52, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.2, 0, Math.PI * 2);
        ctx.stroke();
    } else if (ikona === 'amortyzator') {
        ctx.strokeRect(cx - r * 0.34, cy - r * 0.86, r * 0.68, r * 0.86);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, cy + r * 0.88);
        ctx.moveTo(cx - r * 0.44, cy + r * 0.88);
        ctx.lineTo(cx + r * 0.44, cy + r * 0.88);
        ctx.stroke();
    } else if (ikona === 'sprezyna') {
        const zwoje = 4;
        const startY = cy - r * 0.82;
        const krokY = (r * 1.64) / zwoje;
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.55, startY);
        for (let i = 0; i < zwoje; i++) {
            const yMid = startY + (i + 0.5) * krokY;
            const yEnd = startY + (i + 1) * krokY;
            ctx.lineTo(cx + r * 0.55, yMid);
            ctx.lineTo(cx - r * 0.55, yEnd);
        }
        ctx.stroke();
    } else if (ikona === 'opona') {
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.46, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.46, cy);
        ctx.lineTo(cx + r * 0.46, cy);
        ctx.moveTo(cx, cy - r * 0.46);
        ctx.lineTo(cx, cy + r * 0.46);
        ctx.stroke();
    } else if (ikona === 'hamulec') {
        // tarcza z zaciskiem
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillRect(cx + r * 0.3, cy - r * 0.42, r * 0.62, r * 0.84);
    } else if (ikona === 'plyn') {
        // kropla
        ctx.beginPath();
        ctx.moveTo(cx, cy - r * 0.9);
        ctx.quadraticCurveTo(cx + r * 0.95, cy + r * 0.2, cx, cy + r * 0.88);
        ctx.quadraticCurveTo(cx - r * 0.95, cy + r * 0.2, cx, cy - r * 0.9);
        ctx.stroke();
    } else {
        ctx.beginPath();
        ctx.arc(cx, cy - r * 0.48, r * 0.34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.72, cy + r * 0.82);
        ctx.quadraticCurveTo(cx, cy + r * 0.05, cx + r * 0.72, cy + r * 0.82);
        ctx.stroke();
    }

    ctx.restore();
}

function rysujPasekUszkodzenGorny(ctx, canvas, uszkodzenia) {
    const lewaKrawedz = MARGINES + MONETY_W + 6;
    const prawaKrawedz = canvas.width - MARGINES - KOKPIT_W - 6;
    const pasekW = prawaKrawedz - lewaKrawedz;
    const pasekX = lewaKrawedz;
    const pasekY = GORA_Y;
    const pasekH = GORA_H;

    if (pasekW <= 20) return;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.fillRect(pasekX, pasekY, pasekW, pasekH);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    ctx.strokeRect(pasekX + 0.5, pasekY + 0.5, pasekW - 1, pasekH - 1);

    if (!uszkodzenia || uszkodzenia.dostepne !== true) return;

    let widoczne = 0;
    for (let i = 0; i < CZESCI_DEFINICJA.length; i++) {
        const val = Number(uszkodzenia[CZESCI_DEFINICJA[i].klucz]);
        if (Number.isFinite(val) && val >= 0) {
            widoczne++;
        }
    }
    if (widoczne === 0) return;

    const paddingX = 6;
    const odstep = 3;
    const dostepnaSzerokosc = pasekW - paddingX * 2 - (widoczne - 1) * odstep;
    if (dostepnaSzerokosc <= widoczne * 8) return;

    const kafelW = Math.min(34, dostepnaSzerokosc / widoczne);
    const kafelH = pasekH - 8;
    const laczenieKafelkowW = widoczne * kafelW + (widoczne - 1) * odstep;
    const startX = pasekX + Math.max(paddingX, Math.floor((pasekW - laczenieKafelkowW) * 0.5));
    const ky = pasekY + 4;

    let slot = 0;
    for (let i = 0; i < CZESCI_DEFINICJA.length; i++) {
        const def = CZESCI_DEFINICJA[i];
        const surowyZuzycie = Number(uszkodzenia[def.klucz]);
        if (!Number.isFinite(surowyZuzycie) || surowyZuzycie < 0) continue;

        const zuzycie = Math.max(0, Math.min(1, surowyZuzycie));
        const rawPoziom = Number(uszkodzenia[def.poziomKlucz]);
        const poziom = (rawPoziom === 1 || rawPoziom === 2) ? rawPoziom : 0;

        const kolor = KOLORY_POZIOMU[poziom];
        const kx = startX + slot * (kafelW + odstep);

        ctx.fillStyle = TLA_POZIOMU[poziom];
        ctx.fillRect(kx, ky, kafelW, kafelH);
        ctx.strokeStyle = kolor;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(kx + 0.5, ky + 0.5, kafelW - 1, kafelH - 1);

        const barH = 4;
        const barY = ky + kafelH - barH - 3;
        const barX = kx + 3;
        const barW = Math.max(4, kafelW - 6);

        const obszarIkonyTop = ky + 2;
        const obszarIkonyBottom = barY - 2;
        const ikonaCy = (obszarIkonyTop + obszarIkonyBottom) * 0.5;
        const promienIkony = Math.max(6, Math.min((obszarIkonyBottom - obszarIkonyTop) * 0.48, (kafelW - 6) * 0.48));
        rysujIkoneCzesci(ctx, def.ikona, kx + kafelW * 0.5, ikonaCy, promienIkony, kolor);

        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.fillRect(barX, barY, barW, barH);
        ctx.fillStyle = kolor;
        ctx.fillRect(barX, barY, barW * zuzycie, barH);

        slot++;
    }
}

// Zegar paliwa ze wskazówką nad wskaźnikiem GAZ w prawym dolnym rogu
function rysujZegarPaliwa(ctx, paliwo, x, y, w, h, terazMs) {
    if (!paliwo || paliwo.dostepne !== true) return;

    const procent = Math.max(0, Math.min(1, Number(paliwo.procent) || 0));
    const litry = Number(paliwo.litry);
    const pojemnoscL = Number(paliwo.pojemnoscL);
    const pusty = !!paliwo.pusty || procent <= 0;
    const rezerwa = !pusty && !!paliwo.rezerwa;
    const opary = pusty ? Math.max(0, Math.min(1, Number(paliwo.oparyProcent) || 0)) : 0;
    const rodzajEtykieta = paliwo.nazwaRodzaju || (paliwo.rodzaj === 'diesel' ? 'Diesel' : (paliwo.rodzaj === 'benzyna' ? 'Benzyna' : ''));

    const puls = 0.55 + 0.45 * Math.sin(terazMs * 0.012);
    const kolorAkcent = pusty
        ? '#ff4757'
        : (rezerwa ? (puls > 0.7 ? '#fbbf24' : '#f59e0b') : '#2ed573');

    ctx.save();

    // Tło i obramowanie zegara
    ctx.fillStyle = pusty
        ? 'rgba(127, 29, 29, 0.42)'
        : (rezerwa ? `rgba(120, 53, 15, ${0.32 + 0.16 * puls})` : 'rgba(0, 0, 0, 0.58)');
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = pusty
        ? 'rgba(255, 71, 87, 0.85)'
        : (rezerwa ? `rgba(251, 191, 36, ${0.55 + 0.4 * puls})` : 'rgba(255, 255, 255, 0.16)');
    ctx.lineWidth = (pusty || rezerwa) ? 1.5 : 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    // Półokrągła skala zegara (od lewej: E [210°] do prawej: F [-30°], góra [-90°])
    const cx = x + 42;
    const cy = y + h - 13;
    const rSkala = 24;
    const katStart = Math.PI * 1.15;   // E (lewo-dół)
    const katKoniec = Math.PI * 1.85; // F (prawo-dół)
    const katRozpietosc = katKoniec - katStart; // dodatni obrót zgodnie ze wskazówkami

    // Łuk tła skali
    ctx.beginPath();
    ctx.arc(cx, cy, rSkala, katStart, katKoniec, false);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Wypełniona część łuku (poziom paliwa)
    if (procent > 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, rSkala, katStart, katStart + katRozpietosc * procent, false);
        ctx.strokeStyle = kolorAkcent;
        ctx.lineWidth = 4;
        ctx.stroke();
    }

    // Podziałki E / 1/2 / F
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i <= 4; i++) {
        const t = i / 4;
        const a = katStart + katRozpietosc * t;
        const rIn = (i === 0 || i === 2 || i === 4) ? rSkala - 6 : rSkala - 3.5;
        const rOut = rSkala + 2.5;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
        ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
        ctx.stroke();
    }

    // Litery E i F przy końcach skali
    ctx.font = 'bold 9.5px Arial';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    ctx.fillStyle = pusty || rezerwa ? '#ff4757' : '#cbd5e1';
    ctx.fillText('E', cx - rSkala - 4, cy + 2);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('F', cx + rSkala + 4, cy + 2);

    // Wskazówka zegara
    const katWskazowki = katStart + katRozpietosc * procent;
    const dlWskazowki = rSkala - 2;
    ctx.beginPath();
    ctx.moveTo(cx - Math.cos(katWskazowki) * 4, cy - Math.sin(katWskazowki) * 4);
    ctx.lineTo(cx + Math.cos(katWskazowki) * dlWskazowki, cy + Math.sin(katWskazowki) * dlWskazowki);
    ctx.strokeStyle = pusty ? '#ff6b81' : '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Oś wskazówki
    ctx.beginPath();
    ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = kolorAkcent;
    ctx.fill();

    // Informacje tekstowe po prawej stronie zegara
    const infoX = x + 78;
    const prawyX = x + w - 8;

    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.font = 'bold 10.5px Arial';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('PALIWO', infoX, y + 14);

    if (rodzajEtykieta) {
        ctx.textAlign = 'right';
        ctx.font = 'bold 10px Arial';
        ctx.fillStyle = '#9ca3af';
        ctx.fillText(rodzajEtykieta, prawyX, y + 14);
    }

    ctx.textAlign = 'left';
    ctx.font = 'bold 12px Arial';
    ctx.fillStyle = kolorAkcent;
    if (pusty) {
        ctx.fillText('BRAK PALIWA', infoX, y + 30);
    } else if (rezerwa) {
        ctx.fillText('REZERWA', infoX, y + 30);
    } else {
        ctx.fillText(`${Math.round(procent * 100)}%`, infoX, y + 30);
    }

    ctx.font = '10.5px Arial';
    ctx.fillStyle = '#cbd5e1';
    if (pusty && opary > 0) {
        ctx.fillText(`Gaśnie: ${Math.round(opary * 100)}%`, infoX, y + 44);
    } else if (Number.isFinite(litry) && Number.isFinite(pojemnoscL) && pojemnoscL > 0) {
        ctx.fillText(`${litry.toFixed(1)} / ${pojemnoscL.toFixed(0)} l`, infoX, y + 44);
    }

    ctx.restore();
}

// Pojedynczy licznik górnego rzędu: mała etykieta nad dużą wartością, wyśrodkowane w kolumnie
function rysujLicznik(ctx, etykieta, wartosc, cx, y) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 9px Arial';
    ctx.fillText(etykieta, cx, y + 12);
    ctx.fillStyle = '#ffa502';
    ctx.font = 'bold 18px Arial';
    ctx.fillText(wartosc, cx, y + 31);
}

function rysujListeKomunikatow(ctx, canvas, dolnaGranicaY) {
    if (liczbaAktywnychKomunikatow <= 0) return;

    const boxH = 26;
    const odstep = 5;
    const boxX = 10;

    ctx.font = 'bold 12.5px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = liczbaAktywnychKomunikatow - 1; i >= 0; i--) {
        const tekst = kolejkaTeksty[i];
        if (!tekst) continue;

        const pozycjaOdDolu = (liczbaAktywnychKomunikatow - 1) - i;
        const boxY = dolnaGranicaY - (pozycjaOdDolu + 1) * boxH - pozycjaOdDolu * odstep;
        if (boxY < 64) break;

        const textW = ctx.measureText(tekst).width;
        const boxW = Math.min(canvas.width - 20, Math.max(200, textW + 26));

        const jestNajnowszy = (i === liczbaAktywnychKomunikatow - 1);
        ctx.fillStyle = jestNajnowszy ? 'rgba(15, 23, 42, 0.90)' : 'rgba(15, 23, 42, 0.72)';
        ctx.fillRect(boxX, boxY, boxW, boxH);

        ctx.strokeStyle = jestNajnowszy ? '#f59e0b' : 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = jestNajnowszy ? 1.5 : 1;
        ctx.strokeRect(boxX + 0.5, boxY + 0.5, boxW - 1, boxH - 1);

        ctx.fillStyle = jestNajnowszy ? '#fef3c7' : '#cbd5e1';
        ctx.fillText(tekst, boxX + boxW * 0.5, boxY + boxH * 0.5 + 0.5);
    }
}

export function rysujInterfejs(ctx, canvas, auto, portfelMonet, daneHud, daneUszkodzen) {
    const vx = Number(auto.vx) || 0;
    const vy = Number(auto.vy) || 0;
    const predkoscWypadkowa = Math.hypot(vx, vy);
    const kmh = Math.floor(predkoscWypadkowa * 4.32);
    const metry = Math.floor(Math.max(0, (auto.x || 0) / 50));

    const hud = daneHud || null;
    const bieg = hud ? (Number(hud.bieg) || 0) : 0;
    const liczbaBiegow = hud ? Math.max(1, Number(hud.liczbaBiegow) || 1) : 1;
    const automat = hud ? !!hud.automat : true;
    const reduktor = hud ? !!hud.reduktor : false;
    const maReduktor = hud ? !!hud.maReduktor : false;
    const obroty = hud ? Math.max(0, Math.min(1, Number(hud.obroty) || 0)) : 0;
    const limitObrotow = hud ? Math.max(0, Math.min(1, Number(hud.limitObrotow) || 0)) : 0;   // 0 = ogranicznik wyłączony (klawisze 9 / 8)
    const przerwaNapedu = hud ? !!hud.przerwaNapedu : false;
    const komunikat = hud && typeof hud.komunikat === 'string' ? hud.komunikat : '';
    const gaz = Math.max(0, Math.min(1, Number(auto.gaz) || 0));
    const wsteczny = Math.max(0, Math.min(1, Number(auto.wsteczny) || 0));

    if (bieg > 0) {
        ostatniBiegDoPrzodu = bieg;
    }

    const uszkodzenia = TEST_ATRAPA_USZKODZEN ? ATRAPA_USZKODZEN : (daneUszkodzen || null);
    const komunikatUszkodzen = (uszkodzenia && typeof uszkodzenia.komunikat === 'string')
        ? uszkodzenia.komunikat
        : '';

    const terazMs = (typeof performance !== 'undefined' && typeof performance.now === 'function')
        ? performance.now()
        : Date.now();

    aktualizujKolejkeKomunikatow(komunikat, komunikatUszkodzen, terazMs);

    ctx.save();

    // =====================================================
    // KOKPIT PRAWY: WYSOKOŚĆ (względem startu), DYSTANS, PRĘDKOŚĆ
    // =====================================================
    const kokpitX = canvas.width - MARGINES - KOKPIT_W;
    const kolW = KOKPIT_W / 3;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(kokpitX, GORA_Y, KOKPIT_W, GORA_H);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(Math.round(kokpitX + kolW), GORA_Y + 6, 1, GORA_H - 12);
    ctx.fillRect(Math.round(kokpitX + kolW * 2), GORA_Y + 6, 1, GORA_H - 12);

    const wysokoscM = hud ? Math.round(Number(hud.wysokoscM) || 0) : 0;
    rysujLicznik(ctx, 'WYSOKOŚĆ m', (wysokoscM > 0 ? '+' : '') + wysokoscM, kokpitX + kolW * 0.5, GORA_Y);
    rysujLicznik(ctx, 'DYSTANS m', String(metry), kokpitX + kolW * 1.5, GORA_Y);
    rysujLicznik(ctx, 'KM/H', String(kmh), kokpitX + kolW * 2.5, GORA_Y);

    // =====================================================
    // KOKPIT LEWY: MONETY
    // =====================================================
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(MARGINES, GORA_Y, MONETY_W, GORA_H);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 9px Arial';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('MONETY', MARGINES + 10, GORA_Y + 12);
    ctx.fillStyle = '#ffc107';
    ctx.font = 'bold 18px Arial';
    ctx.fillText(String(portfelMonet), MARGINES + 10, GORA_Y + 31);

    // =====================================================
    // GÓRNY PASEK USZKODZEŃ: MIĘDZY MONETAMI A PRĘDKOŚCIĄ/DYSTANSEM
    // =====================================================
    rysujPasekUszkodzenGorny(ctx, canvas, uszkodzenia);

    // =====================================================
    // OBROTOMIERZ I WSKAŹNIK BIEGU
    // =====================================================
    const hudX = 10;
    const hudH = 74;
    const hudY = canvas.height - hudH - 10;
    const hudW = 200;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.60)';
    ctx.fillRect(hudX, hudY, hudW, hudH);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(hudX + 0.5, hudY + 0.5, hudW - 1, hudH - 1);

    const biegBoxX = hudX + 8;
    const biegBoxY = hudY + 7;
    const biegBoxW = 56;
    const biegBoxH = hudH - 14;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(biegBoxX, biegBoxY, biegBoxW, biegBoxH);

    const jedzieDoTylu = wsteczny > 0.05 && vx < PROG_JAZDY_DO_TYLU;

    let etykietaBiegu;
    let kolorBiegu;
    if (jedzieDoTylu) {
        etykietaBiegu = 'R';
        kolorBiegu = '#ff9f43';
    } else if (bieg > 0) {
        etykietaBiegu = String(bieg);
        kolorBiegu = '#ffa502';
    } else {
        etykietaBiegu = String(ostatniBiegDoPrzodu);
        kolorBiegu = '#ffa502';
    }

    const migaUkryty = przerwaNapedu && (Math.floor(terazMs / 80) % 2 === 1);
    if (!migaUkryty) {
        ctx.fillStyle = kolorBiegu;
        ctx.font = 'bold 26px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(etykietaBiegu, biegBoxX + biegBoxW * 0.5, biegBoxY + (maReduktor ? 22 : 24));
    }

    ctx.textBaseline = 'alphabetic';
    ctx.font = 'bold 11px Arial';
    ctx.textAlign = 'center';
    ctx.fillStyle = automat ? '#2ed573' : '#e2e8f0';
    ctx.fillText(
        `${automat ? 'A' : 'M'} · ${jedzieDoTylu ? 'R' : (bieg > 0 ? bieg : ostatniBiegDoPrzodu)}/${liczbaBiegow}`,
        biegBoxX + biegBoxW * 0.5,
        biegBoxY + (maReduktor ? 45 : 51)
    );

    if (maReduktor) {
        ctx.font = 'bold 10px Arial';
        ctx.fillStyle = reduktor ? '#ffc107' : '#94a3b8';
        ctx.fillText(reduktor ? 'RED WŁ' : 'RED wył', biegBoxX + biegBoxW * 0.5, biegBoxY + 57);
    }

    const rpmX = hudX + 72;
    const rpmY = hudY + 12;
    const rpmW = hudW - 82;

    ctx.font = 'bold 11px Arial';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(limitObrotow > 0 ? `OBROTY · LIMIT ${Math.round(limitObrotow * 100)}%` : 'OBROTY', rpmX, rpmY + 6);

    ctx.textAlign = 'right';
    ctx.fillStyle = obroty >= STREFA_CZERWONA_RPM ? '#ff4757' : '#ffa502';
    ctx.fillText(`${Math.round(obroty * 100)}%`, rpmX + rpmW, rpmY + 6);

    const barY = rpmY + 15;
    const barH = 18;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(rpmX, barY, rpmW, barH);

    const normalnyUdzial = Math.min(obroty, STREFA_CZERWONA_RPM);
    if (normalnyUdzial > 0) {
        ctx.fillStyle = obroty > 0.72 ? '#ffa502' : '#2ed573';
        ctx.fillRect(rpmX, barY, rpmW * normalnyUdzial, barH);
    }
    if (obroty > STREFA_CZERWONA_RPM) {
        const redStart = rpmX + rpmW * STREFA_CZERWONA_RPM;
        const redW = rpmW * (obroty - STREFA_CZERWONA_RPM);
        ctx.fillStyle = '#ff4757';
        ctx.fillRect(redStart, barY, redW, barH);
    }

    const redLineX = Math.round(rpmX + rpmW * STREFA_CZERWONA_RPM) + 0.5;
    ctx.strokeStyle = 'rgba(255, 71, 87, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(redLineX, barY - 2);
    ctx.lineTo(redLineX, barY + barH + 2);
    ctx.stroke();

    if (limitObrotow > 0) {   // znacznik ustawionego limitu obrotów
        const limX = Math.round(rpmX + rpmW * limitObrotow) + 0.5;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(limX, barY - 4);
        ctx.lineTo(limX, barY + barH + 4);
        ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1;
    for (let t = 1; t <= 4; t++) {
        const tx = Math.round(rpmX + (rpmW * t) / 5) + 0.5;
        ctx.beginPath();
        ctx.moveTo(tx, barY + barH + 3);
        ctx.lineTo(tx, barY + barH + 8);
        ctx.stroke();
    }

    // =====================================================
    // WSKAŹNIK PALIWA (ZEGAR NAD GAZEM, PRAWY DÓŁ)
    // =====================================================
    const gazX = canvas.width - 190;
    const gazY = canvas.height - 52;
    const gazSzerokosc = 180;

    const paliwoDane = hud && hud.paliwo ? hud.paliwo : null;
    const zegarH = 52;
    const zegarY = gazY - zegarH - 6;

    if (paliwoDane && paliwoDane.dostepne === true) {
        rysujZegarPaliwa(ctx, paliwoDane, gazX, zegarY, gazSzerokosc, zegarH, terazMs);
    }

    // =====================================================
    // WSKAŹNIK WIRTUALNEGO PEDAŁU GAZU
    // =====================================================
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(gazX, gazY, gazSzerokosc, 42);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px Arial';
    ctx.textAlign = 'left';
    ctx.fillText('GAZ', gazX + 9, gazY + 15);

    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(gaz * 100)}%`, gazX + gazSzerokosc - 9, gazY + 15);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(gazX + 9, gazY + 24, gazSzerokosc - 18, 8);

    ctx.fillStyle = '#ffa502';
    ctx.fillRect(gazX + 9, gazY + 24, (gazSzerokosc - 18) * gaz, 8);

    // =====================================================
    // LISTA KOMUNIKATÓW
    // =====================================================
    if (liczbaAktywnychKomunikatow > 0) {
        rysujListeKomunikatow(ctx, canvas, hudY - 8);
    }

    ctx.restore();
}
