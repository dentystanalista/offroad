// ui/gielda.js – ekran GIEŁDA: kupowanie pojazdów i przyczep (także kolejnego egzemplarza tego samego modelu) oraz sprzedaż własnych (50% ceny zakupu).
// Cennik i reguły sprzedaży są w rdzeniu (migawka.gielda.oferty, migawka.tabor[].cenaSprzedazy / powodBlokadySprzedazy); tu tylko widok i zamiary
// 'gra:zadanie' { typ: 'kup-z-gieldy', ofertaId } oraz { typ: 'sprzedaj', id }. Operacja wymaga drugiego kliknięcia (4 s) – jak zakup pojazdu dotąd.
import { elem, kwotaZl, etykieta, zadanie, karta } from './modele.js';

let migawka = null, zakladka = 'kup', komunikat = null, uzbrojony = null;   // uzbrojony = { klucz, czas } (potwierdzenie drugim kliknięciem)

const jestUzbrojony = (klucz) => uzbrojony && uzbrojony.klucz === klucz && Date.now() - uzbrojony.czas < 4000;

function przycisk(tekst, naKlik, { wlaczony = true, glowny = false } = {}) {
    const b = elem('button', 'tabor-btn' + (glowny ? ' glowny' : ''), tekst); b.type = 'button'; b.disabled = !wlaczony;
    b.addEventListener('click', (e) => { e.currentTarget.blur(); naKlik(); });
    return b;
}
function potwierdz(klucz, naPotwierdzenie, opisAkcji) {
    if (jestUzbrojony(klucz)) { uzbrojony = null; komunikat = null; naPotwierdzenie(); return; }
    uzbrojony = { klucz, czas: Date.now() }; komunikat = { tekst: `Kliknij jeszcze raz, aby ${opisAkcji}.` };
    renderuj(); setTimeout(() => { if (!jestUzbrojony(klucz)) renderuj(); }, 4100);
}

function kartaOferty(o) {
    const saldo = Number(migawka.monety) || 0, stac = saldo >= o.cena;
    const { korzen, tresc } = karta({ modelId: o.modelId, nazwa: o.nazwa, numer: undefined }, o.rodzaj);
    korzen.querySelector('.karta-nazwa').textContent = o.nazwa;   // oferta nie ma numeru egzemplarza
    const tagi = tresc.querySelector('.karta-tytul-wiersz');
    tagi.appendChild(elem('span', 'tabor-znacznik' + (o.rodzaj === 'przyczepa' ? '' : ' akcent'), o.rodzaj === 'przyczepa' ? 'Przyczepa' : 'Pojazd'));
    if (o.posiadane > 0) tagi.appendChild(elem('span', 'tabor-znacznik', `Masz: ${o.posiadane}`));
    const akcje = elem('div', 'tabor-akcje'), klucz = 'kup:' + o.ofertaId;
    akcje.appendChild(elem('span', 'tabor-cena' + (stac ? '' : ' brak'), kwotaZl(o.cena)));
    akcje.appendChild(przycisk(jestUzbrojony(klucz) ? 'Potwierdź zakup' : (o.posiadane > 0 ? 'Kup kolejny' : 'Kup'),
        () => (stac ? potwierdz(klucz, () => zadanie({ typ: 'kup-z-gieldy', ofertaId: o.ofertaId }), `kupić ${o.nazwa} za ${kwotaZl(o.cena)}`) : (komunikat = { tekst: `${o.nazwa}: cena ${kwotaZl(o.cena)}, brakuje ${kwotaZl(o.cena - saldo)}.`, blad: true }, renderuj())),
        { glowny: stac }));
    tresc.appendChild(akcje);
    return korzen;
}
function kartaSprzedazy(p) {
    const { korzen, tresc } = karta(p, p.rodzaj);
    const tytul = tresc.querySelector('.karta-tytul-wiersz');
    tytul.appendChild(elem('span', 'tabor-znacznik', p.rodzaj === 'przyczepa' ? 'Przyczepa' : 'Pojazd'));
    if (p.aktywny) tytul.appendChild(elem('span', 'tabor-znacznik akcent', 'Do jazdy'));
    const akcje = elem('div', 'tabor-akcje'), klucz = 'sprzedaj:' + p.id, mozna = !p.powodBlokadySprzedazy;
    if (p.cenaSprzedazy !== null) akcje.appendChild(elem('span', 'tabor-cena', kwotaZl(p.cenaSprzedazy)));
    akcje.appendChild(przycisk(jestUzbrojony(klucz) ? 'Potwierdź sprzedaż' : 'Sprzedaj', () => potwierdz(klucz, () => zadanie({ typ: 'sprzedaj', id: p.id }), `sprzedać ${etykieta(p)} za ${kwotaZl(p.cenaSprzedazy)} (części fabryczne znikną, własne wrócą do magazynu)`), { wlaczony: mozna }));
    if (!mozna) akcje.appendChild(elem('span', 'tabor-opcja-opis', p.powodBlokadySprzedazy));
    tresc.appendChild(akcje);
    return korzen;
}

function renderuj() {
    const el = document.getElementById('gielda-lista'); if (!el) return;
    el.innerHTML = '';
    const saldo = document.getElementById('gielda-saldo'); if (saldo) saldo.textContent = migawka ? kwotaZl(migawka.monety) : '—';
    for (const z of ['kup', 'sprzedaj']) document.getElementById('btn-gielda-' + z)?.classList.toggle('aktywna', zakladka === z);
    if (!migawka || !migawka.gielda) el.appendChild(elem('div', 'tabor-pusto', 'Ładowanie…'));
    else if (zakladka === 'kup') {
        const o = migawka.gielda.oferty || [];
        for (const rodzaj of ['pojazd', 'przyczepa']) {
            const lista = o.filter((x) => x.rodzaj === rodzaj);
            el.appendChild(elem('div', 'tabor-sekcja', rodzaj === 'pojazd' ? 'Pojazdy' : 'Przyczepy'));
            if (!lista.length) el.appendChild(elem('div', 'tabor-pusto', 'Brak ofert.'));
            for (const x of lista) el.appendChild(kartaOferty(x));
        }
    } else {
        const lista = (migawka.tabor || []).filter((p) => p.cenaSprzedazy !== null);
        if (!lista.length) el.appendChild(elem('div', 'tabor-pusto', 'Nie masz nic na sprzedaż (startowego pojazdu nie da się sprzedać).'));
        for (const p of lista) el.appendChild(kartaSprzedazy(p));
    }
    const k = document.getElementById('komunikat-gieldy');
    if (k) { k.textContent = komunikat ? komunikat.tekst : ''; k.classList.toggle('blad', !!(komunikat && komunikat.blad)); }
}

export function inicjalizujGielde() {
    window.addEventListener('gra:stan-gracza', (e) => { migawka = e.detail || null; renderuj(); });
    window.addEventListener('gra:zadanie-wynik', (e) => {
        const w = e.detail; if (!w) return;
        if (w.typ === 'kup-z-gieldy') komunikat = w.ok ? { tekst: `Kupiono: ${w.nazwa} #${w.numer} (−${kwotaZl(w.cena)}). Znajdziesz to w Taborze.` } : { tekst: w.blad || 'Nie udało się kupić.', blad: true };
        else if (w.typ === 'sprzedaj') komunikat = w.ok ? { tekst: `Sprzedano: ${w.nazwa} (+${kwotaZl(w.kwota)}).` } : { tekst: w.blad || 'Nie udało się sprzedać.', blad: true };
        else return;
        uzbrojony = null; renderuj();
    });
    for (const z of ['kup', 'sprzedaj']) document.getElementById('btn-gielda-' + z)?.addEventListener('click', (e) => { e.currentTarget.blur(); zakladka = z; komunikat = null; uzbrojony = null; renderuj(); });
    document.getElementById('btn-gielda-tabor')?.addEventListener('click', (e) => { e.currentTarget.blur(); window.pokazEkran('pojazdow'); });
    document.getElementById('btn-gielda-powrot')?.addEventListener('click', (e) => { e.currentTarget.blur(); window.pokazEkran('glowne'); });
    const ekran = document.getElementById('menu-gielda');
    if (ekran && typeof MutationObserver === 'function') new MutationObserver(() => { if (ekran.classList.contains('ukryte')) { komunikat = null; uzbrojony = null; } }).observe(ekran, { attributes: true, attributeFilter: ['class'] });
    renderuj();
}
