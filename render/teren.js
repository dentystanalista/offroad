// render/teren.js – Moduł rysowania terenu (2D off-road, zoptymalizowany pod starszy sprzęt).
// Kontrakt z main.js:
//   przygotujTeren(ctx, opisTerenu)
//   rysujTeren(ctx, canvas, poczatekX, wysokoscTerenu, rodzajPodloza, motywDomyslny)

const KAFEL_ROZMIAR = 160;
const KROK_KONTURU = 2;        // próbkowanie wysokości co 2 px na ekranie
const KROK_STREFY = 4;         // próbkowanie stref podłoża co <= 4 px

const DOZWOLONE_MOTYWY = ['gleba', 'piasek', 'skala', 'zwir', 'blotko', 'snieg', 'lod', 'asfalt'];

const PALETY = {
    gleba: {
        wierzch: '#4d7c0f',
        wierzchJasny: '#65a30d',
        ziemia1: '#5c3d24',
        ziemia2: '#3f2816',
        detal: '#785032',
        kamien: '#6b7280',
        kamienCien: '#374151'
    },
    piasek: {
        wierzch: '#eab308',
        wierzchJasny: '#fde047',
        ziemia1: '#d99b38',
        ziemia2: '#b4741e',
        detal: '#f3c669',
        kamien: '#a16207',
        kamienCien: '#713f12'
    },
    skala: {
        wierzch: '#64748b',
        wierzchJasny: '#94a3b8',
        ziemia1: '#475569',
        ziemia2: '#2e3a4b',
        detal: '#334155',
        kamien: '#9ca3af',
        kamienCien: '#1f2937'
    },
    zwir: {
        wierzch: '#9ca3af',
        wierzchJasny: '#cbd5e1',
        ziemia1: '#6b7280',
        ziemia2: '#4b5563',
        detal: '#d1d5db',
        kamien: '#e5e7eb',
        kamienCien: '#374151'
    },
    asfalt: {   // jak gleba, ale zamiast zielonego paska na wierzchu: warstwa asfaltu
        wierzch: '#2a2d32',
        wierzchJasny: '#3e434a',
        ziemia1: '#5c3d24',
        ziemia2: '#3f2816',
        detal: '#785032',
        kamien: '#6b7280',
        kamienCien: '#374151'
    },
    blotko: {
        wierzch: '#3f2e21',
        wierzchJasny: '#57402e',
        ziemia1: '#2b1e16',
        ziemia2: '#1b120d',
        detal: '#4a3525',
        kamien: '#3b332e',
        kamienCien: '#140e0b'
    },
    snieg: {
        wierzch: '#f8fafc',
        wierzchJasny: '#ffffff',
        ziemia1: '#cbd5e1',
        ziemia2: '#94a3b8',
        detal: '#e2e8f0',
        kamien: '#64748b',
        kamienCien: '#475569'
    },
    lod: {
        wierzch: '#bae6fd',
        wierzchJasny: '#e0f2fe',
        ziemia1: '#38bdf8',
        ziemia2: '#0284c7',
        detal: '#7dd3fc',
        kamien: '#0369a1',
        kamienCien: '#0c4a6e'
    }
};

function hash2D(a, b) {
    let n = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function normalizujMotyw(motyw) {
    if (typeof motyw === 'string' && DOZWOLONE_MOTYWY.includes(motyw)) {
        return motyw;
    }
    return 'gleba';
}

const wzoryCache = Object.create(null);

const graniceStartX = new Float32Array(256);
const graniceMotyw = new Array(256).fill('gleba');
const punktY = new Float32Array(1024);

function zbudujKafelekMotywu(motyw) {
    const id = normalizujMotyw(motyw);
    const pal = PALETY[id];
    const k = document.createElement('canvas');
    k.width = KAFEL_ROZMIAR;
    k.height = KAFEL_ROZMIAR;
    const g = k.getContext('2d');
    if (!g) return k;

    g.fillStyle = pal.ziemia1;
    g.fillRect(0, 0, KAFEL_ROZMIAR, KAFEL_ROZMIAR);

    if (id === 'skala') {
        g.fillStyle = pal.ziemia2;
        for (let y = 12; y < KAFEL_ROZMIAR; y += 28) {
            g.fillRect(0, y, KAFEL_ROZMIAR, 7);
        }
        g.fillStyle = pal.detal;
        for (let i = 0; i < 24; i++) {
            const x = Math.floor(hash2D(i, 11) * KAFEL_ROZMIAR);
            const y = Math.floor(hash2D(i, 17) * KAFEL_ROZMIAR);
            const w = 14 + Math.floor(hash2D(i, 23) * 26);
            g.fillRect(x, y, w, 4);
        }
    } else if (id === 'lod') {
        g.strokeStyle = pal.detal;
        g.lineWidth = 1.5;
        for (let i = 0; i < 16; i++) {
            const x1 = Math.floor(hash2D(i, 31) * KAFEL_ROZMIAR);
            const y1 = Math.floor(hash2D(i, 37) * KAFEL_ROZMIAR);
            const dx = Math.floor((hash2D(i, 41) - 0.5) * 44);
            const dy = Math.floor((hash2D(i, 43) - 0.5) * 28);
            g.beginPath();
            g.moveTo(x1, y1);
            g.lineTo(x1 + dx, y1 + dy);
            g.stroke();
        }
    } else if (id === 'blotko') {
        g.fillStyle = pal.ziemia2;
        for (let i = 0; i < 18; i++) {
            const cx = Math.floor(hash2D(i, 51) * KAFEL_ROZMIAR);
            const cy = Math.floor(hash2D(i, 57) * KAFEL_ROZMIAR);
            const rx = 8 + Math.floor(hash2D(i, 61) * 14);
            const ry = 4 + Math.floor(hash2D(i, 67) * 7);
            g.beginPath();
            g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
            g.fill();
        }
    } else {
        for (let i = 0; i < 70; i++) {
            const x = Math.floor(hash2D(i, 71) * KAFEL_ROZMIAR);
            const y = Math.floor(hash2D(i, 79) * KAFEL_ROZMIAR);
            const r = id === 'zwir' ? (2 + (i % 3)) : (1 + (i % 2));
            g.fillStyle = (i % 3 === 0) ? pal.ziemia2 : pal.detal;
            g.fillRect(x, y, r, r);
        }
    }

    return k;
}

function pobierzWzor(ctx, motyw) {
    const id = normalizujMotyw(motyw);
    if (wzoryCache[id]) return wzoryCache[id];
    if (typeof document === 'undefined') return null;
    const kafelek = zbudujKafelekMotywu(id);
    const wzor = ctx.createPattern(kafelek, 'repeat');
    if (wzor) wzoryCache[id] = wzor;
    return wzor;
}

export function przygotujTeren(ctx, opisTerenu) {
    if (!ctx || typeof ctx.createPattern !== 'function') return;
    if (opisTerenu && opisTerenu.motyw) {
        pobierzWzor(ctx, opisTerenu.motyw);
    }
    for (let i = 0; i < DOZWOLONE_MOTYWY.length; i++) {
        pobierzWzor(ctx, DOZWOLONE_MOTYWY[i]);
    }
}

function wyznaczStrefy(poczatekX, szerokosc, rodzajPodloza, motywDomyslny) {
    const domyslny = normalizujMotyw(motywDomyslny);
    const funkcjaStref = typeof rodzajPodloza === 'function' ? rodzajPodloza : null;

    let liczbaStref = 0;
    let biezacyMotyw = null;
    const koniecX = poczatekX + szerokosc;

    for (let wx = poczatekX; wx <= koniecX + KROK_STREFY; wx += KROK_STREFY) {
        const x = wx > koniecX ? koniecX : wx;
        let surowy = domyslny;
        if (funkcjaStref) {
            try { surowy = funkcjaStref(x); } catch (_) { surowy = domyslny; }
        }
        const m = normalizujMotyw(surowy);

        if (m !== biezacyMotyw && liczbaStref < graniceStartX.length) {
            graniceStartX[liczbaStref] = x;
            graniceMotyw[liczbaStref] = m;
            biezacyMotyw = m;
            liczbaStref++;
        }
        if (x >= koniecX) break;
    }

    if (liczbaStref === 0) {
        graniceStartX[0] = poczatekX;
        graniceMotyw[0] = domyslny;
        liczbaStref = 1;
    }

    return liczbaStref;
}

let ostatniaWysokoscFn = null;
function wysokoscTerenuSafe(x, fallbackY) {
    if (typeof ostatniaWysokoscFn !== 'function') return fallbackY;
    try {
        const y = ostatniaWysokoscFn(x);
        return (typeof y === 'number' && Number.isFinite(y)) ? y : fallbackY;
    } catch (_) {
        return fallbackY;
    }
}

function rysujFragmentStrefy(ctx, canvas, poczatekX, xOd, xDo, motyw) {
    const pal = PALETY[motyw] || PALETY.gleba;
    const wzor = pobierzWzor(ctx, motyw);
    const gornaY = -ctx.getTransform().f; //górna krawedz według wspołrzednych ekranu
	const dnoY = gornaY + canvas.height; //dolna krawedz
    const szerokosc = canvas.width;

    const sxStart = Math.max(0, Math.floor(xOd - poczatekX));
    const sxKoniec = Math.min(szerokosc, Math.ceil(xDo - poczatekX));
    if (sxKoniec <= sxStart) return;

    const przesuniecieWzorX = -((((poczatekX % KAFEL_ROZMIAR) + KAFEL_ROZMIAR) % KAFEL_ROZMIAR));

    ctx.save();
    ctx.beginPath();
    ctx.rect(sxStart, gornaY, sxKoniec - sxStart, canvas.height);
    ctx.clip();

    ctx.translate(przesuniecieWzorX, 0);

    ctx.beginPath();
    ctx.moveTo(sxStart - przesuniecieWzorX, dnoY);

    let idx = 0;
    for (let sx = sxStart; sx <= sxKoniec; sx += KROK_KONTURU) {
        const y = wysokoscTerenuSafe(poczatekX + sx, dnoY);
        const maxPunkty = punktY.length - 1;
        if (idx <= maxPunkty) punktY[idx++] = y;
        ctx.lineTo(sx - przesuniecieWzorX, y);
    }
    const yOstatni = wysokoscTerenuSafe(poczatekX + sxKoniec, dnoY);
    ctx.lineTo(sxKoniec - przesuniecieWzorX, yOstatni);
    ctx.lineTo(sxKoniec - przesuniecieWzorX, dnoY);
    ctx.closePath();

    ctx.fillStyle = wzor || pal.ziemia1;
    ctx.fill();

    // Wierzchnia warstwa wzdłuż konturu terenu
    ctx.beginPath();
    ctx.moveTo(sxStart - przesuniecieWzorX, punktY[0]);
    for (let i = 1, sx = sxStart + KROK_KONTURU; i < idx; i++, sx += KROK_KONTURU) {
        ctx.lineTo(sx - przesuniecieWzorX, punktY[i]);
    }
    ctx.lineTo(sxKoniec - przesuniecieWzorX, yOstatni);
    ctx.strokeStyle = pal.wierzch;
    ctx.lineWidth = motyw === 'lod' ? 3 : 5;
    ctx.stroke();

    // Deterministyczne kamyczki / grudki przy powierzchni
    if (motyw !== 'lod') {
        const krokDetalu = 28;
        const pierwszyX = Math.floor((poczatekX + sxStart) / krokDetalu) * krokDetalu;
        const ostatniX = poczatekX + sxKoniec;
        for (let wx = pierwszyX; wx <= ostatniX; wx += krokDetalu) {
            if (wx < xOd || wx > xDo) continue;
            const h = hash2D(Math.floor(wx / krokDetalu), motyw.charCodeAt(0));
            if (h < 0.35) continue;
            const sy = wysokoscTerenuSafe(wx, dnoY) + 6 + Math.floor(h * 14);
            const sx = wx - poczatekX - przesuniecieWzorX;
            const r = 2 + Math.floor((h * 10) % 3);
            ctx.fillStyle = h > 0.7 ? pal.kamien : pal.kamienCien;
            ctx.fillRect(sx, sy, r + 1, r);
        }
    }

    ctx.restore();
}

export function rysujTeren(ctx, canvas, poczatekX, wysokoscTerenu, rodzajPodloza, motywDomyslny) {
    if (!ctx || !canvas || typeof wysokoscTerenu !== 'function') return;
    ostatniaWysokoscFn = wysokoscTerenu;

    const szerokosc = canvas.width;
    const koniecX = poczatekX + szerokosc;
    const liczbaStref = wyznaczStrefy(poczatekX, szerokosc, rodzajPodloza, motywDomyslny);

    for (let i = 0; i < liczbaStref; i++) {
        const motyw = graniceMotyw[i];
        const xOd = graniceStartX[i];
        const xDo = (i + 1 < liczbaStref) ? graniceStartX[i + 1] : koniecX;

        rysujFragmentStrefy(ctx, canvas, poczatekX, xOd, xDo, motyw);
    }
}
