import { rysujKolo } from './kolo.js';
import { AUTO_EKRAN_X } from '../ekran.js';

export function rysujAuto(ctx, auto, kola, statystykiAuta, imgAuto, POWIEKSZENIE_UGIECIA_OPONY, pokazStyk, imgKolo, wymiaryNadwozia, wygladKol) {
    const s = statystykiAuta;
    const cos = Math.cos(auto.kat);
    const sin = Math.sin(auto.kat);

    // =====================================================
    // WArstwa 1: KAROSERIA (Rysowana najpierw, na samym spodzie)
    // =====================================================
    ctx.save();
    ctx.translate(AUTO_EKRAN_X, auto.y);
    ctx.rotate(auto.kat);

    // Twoje idealnie dobrane wymiary tuningu wizualnego samochodu
    const szer = wymiaryNadwozia.szerokosc;
    const wys = wymiaryNadwozia.wysokosc;

    if (imgAuto.complete) {
        ctx.drawImage(imgAuto, -szer / 2 + wymiaryNadwozia.przesuniecieX - s.srodekCiezkosciX, -wys + wymiaryNadwozia.przesuniecieY, szer, wys);
    } else {
        ctx.fillStyle = '#ff4757';
        ctx.fillRect(-26, -8, 52, 20);
    }
    ctx.restore();

    // =====================================================
    // WARSTWA 2: AMORTYZATORY I KOŁA (Rysowane na samym końcu, na wierzchu!)
    // =====================================================
    for (let ik = 0; ik < kola.length; ik++) {
        const k = kola[ik];
        const ramie = k.strona * s.rozstawKol - s.srodekCiezkosciX;   // od środka ciężkości (patrz main.js)
        const mocowanieX = AUTO_EKRAN_X + ramie * cos;
        const mocowanieY = auto.y + ramie * sin;
        const kolo_sx = AUTO_EKRAN_X + (k.x - auto.x);

        // Rysujemy linie amortyzatorów
        ctx.strokeStyle = '#aaa'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(mocowanieX, mocowanieY); ctx.lineTo(kolo_sx, k.y); ctx.stroke();
        
        // Rysujemy oponę z felgą sportową (na sam wierzch obrazu)
        rysujKolo(ctx, kolo_sx, k.y, k.obrot, k, k.p.promienKola, POWIEKSZENIE_UGIECIA_OPONY, pokazStyk, imgKolo, wygladKol ? wygladKol[ik] : null);
    }
}
