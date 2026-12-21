import { rysujKoloZlozone, promienFelgiPx } from './opona.js';

// k = koło z fizyki. Opona jest ucięta cięciwą po stronie każdego styku z terenem (lub ścianą):
// dla styku o głębokości d cięciwa leży w odległości (r - d) od osi, prostopadle do kierunku od osi do punktu styku.
// Jej długość 2*sqrt(2*r*d - d*d) to dokładnie długość styku z fizyki (dlStyku). Dwa styki dają dwie cięciwy,
// a rysowane koło to przecięcie koła z oboma półpłaszczyznami. Oś koła już leży o delta bliżej terenu (robi to fizyka).
// Głębokość każdej cięciwy nie przekracza grubości opony (felga się nie wygina); gdy fizyka ugnie oponę głębiej
// (opona dobita do felgi), koło po prostu odrobinę zagłębia się w teren.
function narysujObrazKola(ctx, imgKolo, r, obrot) {
    ctx.rotate(obrot);
    if (imgKolo.complete) {
        ctx.drawImage(imgKolo, -r, -r, r * 2, r * 2);
    } else {
        // Bezpiecznik: jeśli obrazek się jeszcze nie wczytał, rysujemy czarne kółko awaryjne
        ctx.fillStyle = '#222';
        ctx.beginPath(); ctx.arc(0, 0, r, 0, 2 * Math.PI); ctx.fill();
    }
}

// Cięciwy do narysowania: [{ ux, uy, d }] = kierunek (jednostkowy) od osi do styku i głębokość spłaszczenia.
function cieciwyKola(k, r, POWIEKSZENIE_UGIECIA_OPONY) {
    const maxGlebokosc = Math.min(k.grubloscOpony !== undefined ? k.grubloscOpony : r * 0.9, r * 0.9);
    const cieciwy = [];
    if (k.naZiemi && k.kontakty && k.kontakty.length) {
        // głębokość głównego styku = ugięcie opony; drugi styk dostaje ją proporcjonalnie do swojej penetracji
        let pMax = 0;
        for (const c of k.kontakty) pMax = Math.max(pMax, c.glebokosc);
        k.kontakty.forEach((c, i) => {
            const udzial = pMax > 1e-9 ? c.glebokosc / pMax : (i === 0 ? 1 : 0);
            const d = Math.min(k.delta * udzial * POWIEKSZENIE_UGIECIA_OPONY, maxGlebokosc);
            if (d <= 0.05) return;
            const dl = Math.hypot(1, c.nachylenie);
            cieciwy.push({ ux: -c.nachylenie / dl, uy: 1 / dl, d, dlugosc: c.dlugosc });   // oś Y obrócona o atan(nachylenie): w stronę terenu
        });
    }
    if (k.scianyStyk) {
        for (const w of k.scianyStyk) {
            const d = Math.min(w.e * POWIEKSZENIE_UGIECIA_OPONY, maxGlebokosc);
            if (d <= 0.05) continue;
            cieciwy.push({ ux: w.bok, uy: 0, d, dlugosc: 2 * Math.sqrt(Math.max(0, 2 * r * w.e - w.e * w.e)) });
        }
    }
    return cieciwy;
}

export function rysujKolo(ctx, sx, sy, obrot, k, r, POWIEKSZENIE_UGIECIA_OPONY, pokazStyk, imgKolo, wyglad) {
    const cieciwy = cieciwyKola(k, r, POWIEKSZENIE_UGIECIA_OPONY);
    ctx.save();
    ctx.translate(sx, sy);
    // przecięcie półpłaszczyzn: każda cięciwa to jeden clip (kolejne clip() zawężają obszar)
    const BIG = 4 * r;
    for (const c of cieciwy) {
        const cx = c.ux * (r - c.d), cy = c.uy * (r - c.d);     // środek cięciwy
        const tx = -c.uy, ty = c.ux;                           // kierunek cięciwy
        ctx.beginPath();
        ctx.moveTo(cx + tx * BIG, cy + ty * BIG);
        ctx.lineTo(cx - tx * BIG, cy - ty * BIG);
        ctx.lineTo(cx - tx * BIG - c.ux * BIG, cy - ty * BIG - c.uy * BIG);
        ctx.lineTo(cx + tx * BIG - c.ux * BIG, cy + ty * BIG - c.uy * BIG);
        ctx.closePath();
        ctx.clip();
    }
    if (wyglad) {   // koło złożone (po wymianie opony lub felgi): opona z bieżnikiem + felga
        const rF = Math.min(wyglad.felgaCale ? promienFelgiPx(wyglad.felgaCale) : r * 0.58, r * 0.92);
        rysujKoloZlozone(ctx, r, rF, obrot, wyglad);
    } else narysujObrazKola(ctx, imgKolo, r, obrot);   // koło fabryczne: jeden obrazek jak dotąd
    ctx.restore();

    // długość styku: odcinek terenu (lub ściany), na którym leży opona (F9 wyłącza)
    if (pokazStyk) {
        ctx.save();
        ctx.strokeStyle = '#ffd32a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        for (const c of cieciwy) {
            if (!(c.dlugosc > 0.5)) continue;
            const cx = sx + c.ux * (r - c.d), cy = sy + c.uy * (r - c.d);
            const tx = -c.uy, ty = c.ux, p = c.dlugosc / 2;
            ctx.beginPath(); ctx.moveTo(cx - tx * p, cy - ty * p); ctx.lineTo(cx + tx * p, cy + ty * p); ctx.stroke();
        }
        ctx.restore();
    }
}
