// Koło złożone (od 1.2c): opona rysowana kodem (pierścień z bieżnikiem albo obrazek) + felga (obrazek albo felga zastępcza z kodu).
// Czysto wizualne: nic stąd nie wpływa na fizykę. Gotowe koło jest rysowane raz do bufora (na kombinację stylu, rozmiaru i felgi)
// i potem tylko obracane, więc rysowanie klocków bieżnika nie kosztuje nic w każdej klatce.
// Wymiary: r = promień zewnętrzny opony w px (promienKola), rFelgi = promień felgi w px (felgaCale * 25.4 / 2 / MM_NA_PX).
import { MM_NA_PX, STYLE_BIEZNIKA } from '../kola.js';

export { STYLE_BIEZNIKA };
export const promienFelgiPx = (felgaCale) => (felgaCale * 25.4) / 2 / MM_NA_PX;

// Parametry stylów: szer/przerwa = długość łuku klocka i odstępu (px przy r = 16,7, skalują się z kołem), glebokosc = część wysokości boku opony,
// skos = pochylenie klocka (jodełka), kolce = metalowe kolce, lopatki = szerokie płytkie łopatki (piasek).
const STYL = {
    seria:   { szer: 2.6, przerwa: 1.0, glebokosc: 0.16, skos: 0 },
    mt:      { szer: 4.2, przerwa: 2.4, glebokosc: 0.34, skos: 0.20 },
    jodelka: { szer: 5.0, przerwa: 3.2, glebokosc: 0.46, skos: 0.55 },
    zima:    { szer: 2.2, przerwa: 0.9, glebokosc: 0.20, skos: 0, kolce: true },
    piasek:  { szer: 6.0, przerwa: 6.0, glebokosc: 0.22, skos: 0.10, lopatki: true }
};
const SC = 3;   // nadpróbkowanie bufora (ostrość przy małych kołach)

const obrazki = new Map();
export function obrazek(src) {
    if (!src) return null;
    let img = obrazki.get(src);
    if (!img) { img = new Image(); img.src = src; obrazki.set(src, img); }
    return img;
}
const gotowy = (img) => !!(img && img.complete && img.naturalWidth > 0);

const bufory = new Map();
function nowyBufor(rozmiar) {
    const c = document.createElement('canvas'); c.width = c.height = rozmiar; return c;
}

function rysujBieznik(g, c, r, rFelgi, styl) {
    const p = STYL[styl] || STYL.seria;
    const h = r - rFelgi;                                    // wysokość boku opony
    const skala = Math.max(0.8, Math.min(2.2, r / 16.7));
    const glebokosc = Math.max(0.7, p.glebokosc * h);
    const rKorpus = r - glebokosc;
    // korpus opony i bok
    g.fillStyle = '#17181a'; g.beginPath(); g.arc(c, c, rKorpus, 0, 2 * Math.PI); g.fill();
    g.strokeStyle = '#2c2e32'; g.lineWidth = Math.max(0.35, h * 0.06);
    g.beginPath(); g.arc(c, c, rFelgi + h * 0.18, 0, 2 * Math.PI); g.stroke();      // zgrubienie przy feldze
    g.strokeStyle = '#222428'; g.lineWidth = Math.max(0.3, h * 0.05);
    g.beginPath(); g.arc(c, c, rKorpus - h * 0.12, 0, 2 * Math.PI); g.stroke();     // linia przy bieżniku
    // klocki bieżnika
    const n = Math.max(10, Math.round((2 * Math.PI * r) / ((p.szer + p.przerwa) * skala)));
    const kat = (2 * Math.PI) / n, polSzer = Math.min(kat * 0.5 * (p.szer / (p.szer + p.przerwa)) * 1.08, kat * 0.48);
    const skos = (p.skos * glebokosc) / r;
    g.fillStyle = p.lopatki ? '#1f2023' : '#202225';
    for (let i = 0; i < n; i++) {
        const a = i * kat, rIn = rKorpus - 0.3;
        const x = (rad, ang) => c + Math.cos(ang) * rad, y = (rad, ang) => c + Math.sin(ang) * rad;
        g.beginPath();
        g.moveTo(x(rIn, a - polSzer * 1.1), y(rIn, a - polSzer * 1.1));
        g.lineTo(x(r, a - polSzer + skos), y(r, a - polSzer + skos));
        g.lineTo(x(r, a + polSzer + skos), y(r, a + polSzer + skos));
        g.lineTo(x(rIn, a + polSzer * 1.1), y(rIn, a + polSzer * 1.1));
        g.closePath(); g.fill();
        if (p.kolce && i % 2 === 0) {
            g.fillStyle = '#c9cdd3'; g.beginPath(); g.arc(x(r - 0.35 * skala, a + skos), y(r - 0.35 * skala, a + skos), Math.max(0.35, 0.45 * skala), 0, 2 * Math.PI); g.fill();
            g.fillStyle = '#202225';
        }
    }
}

// Felga zastępcza (gdy brak obrazka): tarcza z obrzeżem, otworami i śrubami.
function rysujFelgeZastepcza(g, c, rF) {
    g.fillStyle = '#8e949c'; g.beginPath(); g.arc(c, c, rF, 0, 2 * Math.PI); g.fill();
    g.strokeStyle = '#d6dae0'; g.lineWidth = Math.max(0.4, rF * 0.12); g.beginPath(); g.arc(c, c, rF - g.lineWidth / 2, 0, 2 * Math.PI); g.stroke();
    g.fillStyle = '#5e646c'; g.beginPath(); g.arc(c, c, rF * 0.74, 0, 2 * Math.PI); g.fill();
    for (let i = 0; i < 5; i++) {
        const a = (i / 5) * 2 * Math.PI + Math.PI / 10;
        g.fillStyle = '#1c1d20'; g.beginPath(); g.arc(c + Math.cos(a) * rF * 0.5, c + Math.sin(a) * rF * 0.5, rF * 0.14, 0, 2 * Math.PI); g.fill();   // otwory
    }
    g.fillStyle = '#9aa0a8'; g.beginPath(); g.arc(c, c, rF * 0.26, 0, 2 * Math.PI); g.fill();
    g.fillStyle = '#d6dae0'; g.beginPath(); g.arc(c, c, rF * 0.1, 0, 2 * Math.PI); g.fill();
}

// wyglad = { bieznik: { styl, grafika? }, felga: { grafika? } }  (grafika = ścieżka do obrazka)
function zbudujBufor(r, rFelgi, wyglad) {
    const rozmiar = Math.ceil(2 * r * SC) + 2, c = rozmiar / 2, R = r * SC, RF = rFelgi * SC;
    const b = nowyBufor(rozmiar), g = b.getContext('2d');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    const bz = (wyglad && wyglad.bieznik) || {};
    const imgOpony = bz.styl === 'obraz' ? obrazek(bz.grafika) : null;
    if (imgOpony && gotowy(imgOpony)) { g.drawImage(imgOpony, c - R, c - R, 2 * R, 2 * R); }
    else rysujBieznik(g, c, R, RF, STYL[bz.styl] ? bz.styl : 'seria');
    const imgFelgi = wyglad && wyglad.felga ? obrazek(wyglad.felga.grafika) : null;
    if (imgFelgi && gotowy(imgFelgi)) g.drawImage(imgFelgi, c - RF, c - RF, 2 * RF, 2 * RF);
    else rysujFelgeZastepcza(g, c, RF);
    return b;
}

// Rysuje koło złożone w bieżącym układzie (ctx przesunięty na oś koła). Sama obraca o `obrot`.
export function rysujKoloZlozone(ctx, r, rFelgi, obrot, wyglad) {
    const bz = (wyglad && wyglad.bieznik) || {}, fg = wyglad && wyglad.felga ? wyglad.felga.grafika : null;
    const stan = (src) => (src ? (gotowy(obrazek(src)) ? 1 : 0) : 2);
    const klucz = [bz.styl || 'seria', bz.grafika || '', fg || '', Math.round(r * 20), Math.round(rFelgi * 20), stan(bz.styl === 'obraz' ? bz.grafika : null), stan(fg)].join('|');
    let b = bufory.get(klucz);
    if (!b) { if (bufory.size > 48) bufory.clear(); b = zbudujBufor(r, rFelgi, wyglad); bufory.set(klucz, b); }
    ctx.rotate(obrot);
    ctx.drawImage(b, -b.width / (2 * SC), -b.height / (2 * SC), b.width / SC, b.height / SC);
}
