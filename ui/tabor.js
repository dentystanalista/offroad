// ui/tabor.js – ekran TABOR (dawny „Wybór auta”): wszystkie posiadane pojazdy i przyczepy. Pojazd: wybór do jazdy, podpięcie/odpięcie przyczepy.
// Przyczepa: podpięcie do pojazdu / odpięcie. Logika (zgodność zaczepu, limity, jedna przyczepa na pojazd) jest w rdzeniu (stanGracza.js, migawka.przyczepy[].zgodnosc);
// ten moduł tylko pokazuje migawkę ('gra:stan-gracza') i wysyła zamiary 'gra:zadanie'. Garaż i Sklep pozycji taboru: patrz CHANGELOG 1.5g.
import { elem, kwotaZl, etykieta, zadanie, karta } from './modele.js';

let migawka = null, rozwiniete = null, komunikat = null;   // rozwiniete = id pozycji z otwartą listą „Podepnij…”

const lista = () => document.getElementById('tabor-lista');
const pozycja = (id) => (migawka?.tabor || []).find((p) => p.id === id);

function przycisk(tekst, naKlik, { wlaczony = true, glowny = false, klasa = '' } = {}) {
    const b = elem('button', 'tabor-btn' + (glowny ? ' glowny' : '') + (klasa ? ' ' + klasa : ''), tekst);
    b.type = 'button'; b.disabled = !wlaczony;
    b.addEventListener('click', (e) => { e.currentTarget.blur(); komunikat = null; naKlik(); });
    return b;
}
function znacznik(tekst, klasa) { return elem('span', 'tabor-znacznik' + (klasa ? ' ' + klasa : ''), tekst); }

// lista opcji podpięcia: dla pojazdu – jego przyczepy do wyboru; dla przyczepy – pojazdy
function panelPodpiecia(p) {
    const panel = elem('div', 'tabor-podpiecie');
    const opcje = [];
    if (p.rodzaj === 'pojazd') {
        for (const t of migawka.przyczepy || []) {
            const z = (t.zgodnosc || []).find((x) => x.pojazdId === p.id);
            opcje.push({ id: t.id, tekst: etykieta(t), ok: !!z && z.ok, powody: z ? z.powody : ['brak danych'], uwagi: z ? z.ostrzezenia : [], zajeta: t.sprzezonaZ && t.sprzezonaZ !== p.id ? t.sprzezonaZ : null, wybierz: () => zadanie({ typ: 'sprzegnij', przyczepaId: t.id, pojazdId: p.id }) });
        }
        if (!opcje.length) panel.appendChild(elem('div', 'tabor-pusto', 'Nie masz żadnej przyczepy. Kupisz ją na giełdzie.'));
    } else {
        const t = (migawka.przyczepy || []).find((x) => x.id === p.id);
        for (const poj of migawka.pojazdy || []) {
            const z = t && (t.zgodnosc || []).find((x) => x.pojazdId === poj.id);
            opcje.push({ id: poj.id, tekst: etykieta(poj), ok: !!z && z.ok, powody: z ? z.powody : ['brak danych'], uwagi: z ? z.ostrzezenia : [], zajeta: null, wybierz: () => zadanie({ typ: 'sprzegnij', przyczepaId: p.id, pojazdId: poj.id }) });
        }
    }
    for (const o of opcje) {
        const w = elem('div', 'tabor-opcja' + (o.ok ? '' : ' niedostepna'));
        const b = przycisk(o.tekst, () => { rozwiniete = null; o.wybierz(); }, { wlaczony: o.ok });
        w.appendChild(b);
        const opis = o.ok ? (o.uwagi.length ? 'Uwaga: ' + o.uwagi.join('; ') : (o.zajeta ? 'Przepnie przyczepę z innego pojazdu' : 'Pasuje')) : 'Nie pasuje: ' + o.powody.join('; ');
        w.appendChild(elem('span', 'tabor-opcja-opis', opis));
        panel.appendChild(w);
    }
    return panel;
}

function kartaPozycji(p) {
    const { korzen, tresc } = karta(p, p.rodzaj);
    korzen.classList.toggle('wybrany', !!p.aktywny);
    const tytul = tresc.querySelector('.karta-tytul-wiersz');
    if (p.aktywny) tytul.appendChild(znacznik('Do jazdy', 'akcent'));
    const akcje = elem('div', 'tabor-akcje');
    if (p.rodzaj === 'pojazd') {
        const przy = p.przyczepaId ? pozycja(p.przyczepaId) : null;
        if (przy) tytul.appendChild(znacznik('Przyczepa: ' + etykieta(przy)));
        akcje.appendChild(przycisk(p.aktywny ? 'Wybrany do jazdy' : 'Wybierz do jazdy', () => window.dispatchEvent(new CustomEvent('gra:wybierz-pojazd', { detail: { folder: p.id } })), { wlaczony: !p.aktywny, glowny: !p.aktywny }));
        if (przy) akcje.appendChild(przycisk('Odepnij przyczepę', () => zadanie({ typ: 'odepnij', przyczepaId: przy.id })));
        else akcje.appendChild(przycisk(rozwiniete === p.id ? 'Zwiń' : 'Podepnij przyczepę…', () => { rozwiniete = rozwiniete === p.id ? null : p.id; renderuj(); }, { wlaczony: (migawka.przyczepy || []).length > 0 }));
    } else {
        const poj = p.sprzezonaZ ? pozycja(p.sprzezonaZ) : null;
        tytul.appendChild(znacznik(poj ? 'Podpięta do: ' + etykieta(poj) : 'Odpięta', poj ? 'akcent' : ''));
        if (poj) akcje.appendChild(przycisk('Odepnij', () => zadanie({ typ: 'odepnij', przyczepaId: p.id })));
        akcje.appendChild(przycisk(rozwiniete === p.id ? 'Zwiń' : (poj ? 'Przepnij do…' : 'Podepnij do…'), () => { rozwiniete = rozwiniete === p.id ? null : p.id; renderuj(); }));
    }
    akcje.appendChild(przycisk('Do garażu', () => { zadanie({ typ: 'ustaw-pozycje-garazu', id: p.id }); window.pokazEkran('garazu'); }));
    tresc.appendChild(akcje);
    if (rozwiniete === p.id) tresc.appendChild(panelPodpiecia(p));
    return korzen;
}

function renderuj() {
    const el = lista(); if (!el) return;
    el.innerHTML = '';
    const saldo = document.getElementById('pojazdy-saldo'); if (saldo) saldo.textContent = 'Saldo: ' + kwotaZl(migawka?.monety);
    if (!migawka || !Array.isArray(migawka.tabor)) { el.appendChild(elem('div', 'tabor-pusto', 'Ładowanie…')); return; }
    const sekcja = (tytul, pozycje, pusto) => {
        el.appendChild(elem('div', 'tabor-sekcja', tytul));
        if (!pozycje.length) el.appendChild(elem('div', 'tabor-pusto', pusto));
        for (const p of pozycje) el.appendChild(kartaPozycji(p));
    };
    sekcja('Pojazdy', migawka.tabor.filter((p) => p.rodzaj === 'pojazd'), 'Brak pojazdów.');
    sekcja('Przyczepy', migawka.tabor.filter((p) => p.rodzaj === 'przyczepa'), 'Nie masz przyczep. Kupisz je na giełdzie.');
    const k = document.getElementById('komunikat-pojazdu');
    if (k) { k.textContent = komunikat ? komunikat.tekst : ''; k.classList.toggle('blad', !!(komunikat && komunikat.blad)); }
}

export function inicjalizujTabor() {
    window.addEventListener('gra:stan-gracza', (e) => { migawka = e.detail || null; if (rozwiniete && !pozycja(rozwiniete)) rozwiniete = null; renderuj(); });
    window.addEventListener('gra:zadanie-wynik', (e) => {
        const w = e.detail; if (!w) return;
        if (w.typ === 'sprzegnij') komunikat = w.ok ? { tekst: 'Przyczepa podpięta.' + (w.ostrzezenia && w.ostrzezenia.length ? ' Uwaga: ' + w.ostrzezenia.join('; ') + '.' : '') } : { tekst: w.blad || 'Nie udało się podpiąć przyczepy.', blad: true };
        else if (w.typ === 'odepnij') komunikat = w.ok ? { tekst: 'Przyczepa odpięta.' } : { tekst: w.blad || 'Nie udało się odpiąć przyczepy.', blad: true };
        else return;
        renderuj();
    });
    // wybór pojazdu do jazdy: po powodzeniu wracamy do menu głównego (jak dotąd), po błędzie zostajemy i pokazujemy powód
    window.addEventListener('gra:pojazd-status', (e) => {
        const d = e.detail || {};
        if (d.ok) { komunikat = null; const ekran = document.getElementById('menu-pojazdow'); if (ekran && !ekran.classList.contains('ukryte')) window.pokazEkran('glowne'); }
        else komunikat = { tekst: 'Nie udało się wczytać pojazdu: ' + (d.blad || ''), blad: true };
        renderuj();
    });
    const ekran = document.getElementById('menu-pojazdow');
    if (ekran && typeof MutationObserver === 'function') new MutationObserver(() => { if (ekran.classList.contains('ukryte')) { komunikat = null; rozwiniete = null; } }).observe(ekran, { attributes: true, attributeFilter: ['class'] });
    renderuj();
}
