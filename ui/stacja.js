// ui/stacja.js – ekran Stacji paliw (DOM, jak garaz.js i sklep.js). Logika tankowania jest w rdzeniu (stanGracza.js):
// ten moduł tylko pokazuje migawkę ('gra:stan-gracza') i wysyła zamiar 'gra:zadanie' { typ: 'tankuj', rodzaj, kwota: monety | 'pelny' }.
// Rodzaj paliwa narzuca zamontowany silnik (migawka.paliwa[].pasujeDoSilnika), więc nie ma tu wyboru paliwa.
let migawka = null;
let komunikat = null;   // { tekst, blad }

function formatujKwote(kwota) {
    const n = Number(kwota);
    return (Number.isFinite(n) ? n : 0).toLocaleString('pl-PL') + ' zł';
}
function formatujLitry(l) {
    const n = Number(l);
    return (Number.isFinite(n) ? n : 0).toLocaleString('pl-PL', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' l';
}
function pobierzAktywnyPojazd(stan) {
    if (!stan || !Array.isArray(stan.pojazdy) || stan.pojazdy.length === 0) return null;
    return stan.pojazdy.find((p) => p.id === stan.aktywnyPojazd || p.aktywny) || stan.pojazdy[0];
}
function ustaw(id, tekst) { const el = document.getElementById(id); if (el) el.textContent = tekst; }

function wyslijTankowanie(rodzaj, kwota) {
    komunikat = null;
    window.dispatchEvent(new CustomEvent('gra:zadanie', { detail: { typ: 'tankuj', rodzaj, kwota } }));
}

function dodajPrzycisk(kontener, tytul, podtytul, aktywny, naKlik) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'stacja-btn-tankuj';
    btn.disabled = !aktywny;
    const t = document.createElement('span');
    t.className = 'stacja-btn-tytul';
    t.textContent = tytul;
    const p = document.createElement('span');
    p.className = 'stacja-btn-podtytul';
    p.textContent = podtytul;
    btn.appendChild(t);
    btn.appendChild(p);
    btn.addEventListener('click', (e) => { e.currentTarget.blur(); naKlik(); });
    kontener.appendChild(btn);
}

function renderuj() {
    const monety = migawka ? Number(migawka.monety) || 0 : 0;
    ustaw('stacja-saldo-kwota', migawka ? formatujKwote(monety) : 'Ładowanie…');

    const poj = pobierzAktywnyPojazd(migawka);
    ustaw('stacja-pojazd', poj ? (poj.nazwa || poj.id) : '—');

    const pal = migawka ? migawka.paliwo : null;
    const przyciski = document.getElementById('stacja-przyciski');
    const cenyEl = document.getElementById('stacja-ceny');
    const pasek = document.getElementById('stacja-pasek');
    const statusEl = document.getElementById('stacja-bak-status');
    if (przyciski) przyciski.innerHTML = '';
    if (cenyEl) cenyEl.innerHTML = '';

    // ceny wszystkich paliw; to, które pasuje do silnika, jest wyróżnione
    const paliwa = Array.isArray(migawka?.paliwa) ? migawka.paliwa : [];
    if (cenyEl) {
        for (const p of paliwa) {
            const w = document.createElement('div');
            w.className = 'sklep-param-wiersz' + (p.pasujeDoSilnika ? ' stacja-paliwo-silnika' : '');
            const e = document.createElement('span');
            e.className = 'sklep-param-etykieta';
            e.textContent = p.nazwa + (p.pasujeDoSilnika ? ' (twój silnik)' : '');
            const v = document.createElement('span');
            v.className = 'sklep-param-wartosc';
            v.textContent = `${(Number(p.cenaZaLitr) || 0).toLocaleString('pl-PL', { maximumFractionDigits: 2 })} zł / l`;
            w.appendChild(e);
            w.appendChild(v);
            cenyEl.appendChild(w);
        }
    }

    if (!migawka) {
        ustaw('stacja-bak-litry', 'Ładowanie…');
        ustaw('stacja-bak-rodzaj', '');
        if (statusEl) { statusEl.textContent = ''; statusEl.className = 'stacja-bak-status'; }
        if (pasek) pasek.style.width = '0%';
        return;
    }

    if (!pal) {
        ustaw('stacja-bak-litry', '—');
        ustaw('stacja-bak-rodzaj', '');
        if (pasek) pasek.style.width = '0%';
        if (statusEl) { statusEl.textContent = 'Ten pojazd nie ma baku.'; statusEl.className = 'stacja-bak-status'; }
        renderujKomunikat();
        return;
    }

    const procent = Math.max(0, Math.min(1, Number(pal.procent) || 0));
    ustaw('stacja-bak-litry', `${formatujLitry(pal.litry)} / ${(Number(pal.pojemnoscL) || 0).toLocaleString('pl-PL', { maximumFractionDigits: 0 })} l`);
    ustaw('stacja-bak-rodzaj', pal.nazwaRodzaju || pal.rodzaj || '');
    if (pasek) {
        pasek.style.width = `${Math.round(procent * 100)}%`;
        pasek.className = 'stacja-pasek' + (pal.pusty ? ' pusty' : (pal.rezerwa ? ' rezerwa' : ''));
    }
    const wolne = Math.max(0, Number(pal.wolneL) || 0);
    if (statusEl) {
        if (pal.pusty) { statusEl.textContent = 'BAK PUSTY'; statusEl.className = 'stacja-bak-status pusty'; }
        else if (pal.rezerwa) { statusEl.textContent = 'Rezerwa: zatankuj przed wyjazdem'; statusEl.className = 'stacja-bak-status rezerwa'; }
        else if (wolne <= 1e-6) { statusEl.textContent = 'Bak pełny'; statusEl.className = 'stacja-bak-status ok'; }
        else { statusEl.textContent = `Do pełna brakuje ${formatujLitry(wolne)}`; statusEl.className = 'stacja-bak-status'; }
    }

    // przyciski tankowania: stałe kwoty z rdzenia + „do pełna” (za tyle, na ile stać)
    const wlasciwe = paliwa.find((p) => p.pasujeDoSilnika);
    const cena = wlasciwe ? Number(wlasciwe.cenaZaLitr) || 0 : 0;
    const pelnyBak = wolne <= 1e-6;
    if (przyciski && wlasciwe) {
        const kwoty = Array.isArray(migawka.kwotyTankowania) ? migawka.kwotyTankowania : [50, 100, 200];
        for (const kw of kwoty) {
            const litry = cena > 0 ? Math.min(wolne, kw / cena) : wolne;
            dodajPrzycisk(przyciski, `Za ${formatujKwote(kw)}`, pelnyBak ? 'Bak pełny' : `+${formatujLitry(litry)}`,
                !pelnyBak && monety >= kw, () => wyslijTankowanie(wlasciwe.rodzaj, kw));
        }
        const kosztPelny = Math.min(monety, Math.ceil(wolne * cena - 1e-9));
        const litryPelny = cena > 0 ? Math.min(wolne, monety / cena) : wolne;
        const stac = monety >= Math.ceil(wolne * cena - 1e-9);
        dodajPrzycisk(przyciski, 'Do pełna',
            pelnyBak ? 'Bak pełny' : (stac ? `+${formatujLitry(litryPelny)} za ${formatujKwote(kosztPelny)}` : `za wszystkie monety: +${formatujLitry(litryPelny)}`),
            !pelnyBak && monety > 0 && litryPelny >= 0.05, () => wyslijTankowanie(wlasciwe.rodzaj, 'pelny'));
    }
    renderujKomunikat();
}

function renderujKomunikat() {
    const el = document.getElementById('stacja-komunikat');
    if (!el) return;
    el.textContent = komunikat ? komunikat.tekst : '';
    el.classList.toggle('blad', !!(komunikat && komunikat.blad));
}

export function inicjalizujStacje() {
    window.addEventListener('gra:stan-gracza', (e) => {
        migawka = e.detail || null;
        renderuj();
    });

    window.addEventListener('gra:zadanie-wynik', (e) => {
        const w = e?.detail;
        if (!w || w.typ !== 'tankuj') return;
        if (w.ok) {
            komunikat = { tekst: `Zatankowano ${formatujLitry(w.dolanoL)} za ${formatujKwote(w.koszt)}${w.pelny ? ' (bak pełny)' : ''}.`, blad: false };
        } else {
            komunikat = { tekst: w.blad || 'Nie udało się zatankować.', blad: true };
        }
        renderujKomunikat();
    });

    // awaryjna rezerwa na starcie próby, gdy gracza nie stać na paliwo (zdarzenie z rdzenia)
    window.addEventListener('gra:paliwo-awaryjne', (e) => {
        const l = Number(e?.detail?.litry) || 0;
        komunikat = { tekst: `Brak monet: dostałeś awaryjnie ${formatujLitry(l)} paliwa za darmo.`, blad: false };
        renderujKomunikat();
    });

    // przy wyjściu ze stacji kasujemy stary komunikat
    const ekran = document.getElementById('menu-stacji');
    if (ekran && typeof MutationObserver === 'function') {
        new MutationObserver(() => { if (ekran.classList.contains('ukryte')) { komunikat = null; renderujKomunikat(); } })
            .observe(ekran, { attributes: true, attributeFilter: ['class'] });
    }

    renderuj();
}
