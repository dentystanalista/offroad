let migawka = null;
let aktywnaGrupa = 'wszystkie';
let wybranyId = null;
let ostatniWynik = null;
let aktywnaKlasa = 'wszystkie';   // 1.5h: filtry poziomu 2
let tylkoPasujace = true;
let sortowanie = 'nazwa';
let szukaj = '';
const KOLEJNOSC_KLAS = { seria: 0, sport: 1, hd: 2 };

const ETYKIETY_KLASY = {
    seria: 'Seria',
    sport: 'Sport',
    hd: 'Heavy Duty'
};

function formatujKwote(kwota) {
    const n = Number(kwota);
    const bezpieczne = Number.isFinite(n) ? n : 0;
    return bezpieczne.toLocaleString('pl-PL') + ' zł';
}

function formatujRozmiar(rozmiar, rodzaj, lancuch) {
    if (rodzaj === 'lancuch' && lancuch?.opisRozmiaru) {
        return lancuch.opisRozmiaru;
    }
    if (!rozmiar || typeof rozmiar !== 'object') return '';
    if (rodzaj === 'felga' || (rozmiar.felgaCale !== undefined && rozmiar.szerokoscMm === undefined)) {
        return rozmiar.felgaCale !== undefined ? `${rozmiar.felgaCale}″` : '';
    }
    const szer = rozmiar.szerokoscMm;
    const prof = rozmiar.profilProc;
    const felga = rozmiar.felgaCale;
    if (szer !== undefined && prof !== undefined && felga !== undefined) {
        return `${szer}/${prof} R${felga}`;
    }
    if (felga !== undefined) return `${felga}″`;
    return '';
}

function formatujMnoznik(val) {
    const n = Number(val);
    if (!Number.isFinite(n)) return '—';
    return '×' + n.toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function pobierzAktywnyPojazd(stan) {   // 1.5g: „aktywny” = stanowisko garażu (pojazd do jazdy albo przyczepa)
    if (!stan) return null;
    const wszystkie = [...(Array.isArray(stan.pojazdy) ? stan.pojazdy : []), ...(Array.isArray(stan.przyczepy) ? stan.przyczepy : [])];
    if (wszystkie.length === 0) return null;
    const id = stan.stanowisko ? stan.stanowisko.id : stan.aktywnyPojazd;
    const p = wszystkie.find((x) => x.id === id) || wszystkie.find((x) => x.id === stan.aktywnyPojazd || x.aktywny) || wszystkie[0];
    return p ? { ...p, nazwa: (p.nazwa || p.id) + (p.numer ? ' #' + p.numer : '') } : null;
}

function renderujGrafikeCzesci(kontener, czesc) {
    if (!kontener) return;
    kontener.innerHTML = '';

    const fallback = document.createElement('span');
    fallback.textContent = czesc?.kod || 'CZĘŚĆ';
    kontener.appendChild(fallback);

    if (czesc && czesc.grafika) {
        const sciezka = typeof czesc.grafika === 'string'
            ? czesc.grafika
            : (czesc.grafika.plik || czesc.grafika.sciezka || czesc.grafika.obrazek || '');
        if (sciezka) {
            const img = document.createElement('img');
            img.alt = czesc.nazwa || czesc.kod || '';
            img.onload = () => {
                kontener.innerHTML = '';
                kontener.appendChild(img);
            };
            img.onerror = () => {
                kontener.innerHTML = '';
                kontener.appendChild(fallback);
            };
            img.src = sciezka;
        }
    }
}

function zbudujTabeleLancucha(lancuch) {
    const tabela = Array.isArray(lancuch?.tabela) ? lancuch.tabela : [];
    const wrapper = document.createElement('div');
    wrapper.className = 'lancuch-tabela-wrap';

    const tbl = document.createElement('table');
    tbl.className = 'lancuch-tabela';

    const thead = document.createElement('thead');
    const trHead = document.createElement('tr');
    for (const h of ['Nawierzchnia', 'Przyczepność', 'Opór toczenia']) {
        const th = document.createElement('th');
        th.textContent = h;
        trHead.appendChild(th);
    }
    thead.appendChild(trHead);
    tbl.appendChild(thead);

    const tbody = document.createElement('tbody');
    for (const row of tabela) {
        const tr = document.createElement('tr');

        const tdNazwa = document.createElement('td');
        tdNazwa.textContent = row?.nazwa || row?.id || '—';

        const tdPrzycz = document.createElement('td');
        const pVal = Number(row?.przyczepnosc);
        tdPrzycz.textContent = row?.przyczepnoscOpis || '+0%';
        if (Number.isFinite(pVal)) {
            if (pVal > 1) tdPrzycz.className = 'lancuch-wartosc-dodatnia';
            else if (pVal < 1) tdPrzycz.className = 'lancuch-wartosc-ujemna';
        }

        const tdOpor = document.createElement('td');
        const oVal = Number(row?.oporToczenia);
        tdOpor.textContent = row?.oporToczeniaOpis || '+0%';
        if (Number.isFinite(oVal)) {
            if (oVal > 1) tdOpor.className = 'lancuch-wartosc-ujemna';
            else if (oVal < 1) tdOpor.className = 'lancuch-wartosc-dodatnia';
        }

        tr.appendChild(tdNazwa);
        tr.appendChild(tdPrzycz);
        tr.appendChild(tdOpor);
        tbody.appendChild(tr);
    }
    tbl.appendChild(tbody);
    wrapper.appendChild(tbl);
    return wrapper;
}

function renderujKategorie() {
    const katEl = document.getElementById('sklep-kategorie');
    if (!katEl) return;
    katEl.innerHTML = '';

    const grupy = Array.isArray(migawka?.grupy) ? migawka.grupy : [];
    const pozycje = [{ klucz: 'wszystkie', etykieta: 'Wszystkie' }, ...grupy];

    for (const grp of pozycje) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-sklep-kat' + (aktywnaGrupa === grp.klucz ? ' aktywna' : '');
        btn.dataset.kategoria = grp.klucz;
        btn.textContent = grp.etykieta || grp.klucz;

        btn.addEventListener('click', (e) => {
            e.currentTarget.blur();
            aktywnaGrupa = grp.klucz;
            renderuj();
        });

        katEl.appendChild(btn);
    }
}

function renderujFiltrKlasy() {
    const el = document.getElementById('sklep-filtr-klasy');
    if (!el) return;
    el.innerHTML = '';
    const klasy = [...new Set((Array.isArray(migawka?.sklep) ? migawka.sklep : []).map((c) => c.klasa || 'seria'))]
        .sort((a, b) => (KOLEJNOSC_KLAS[a] ?? 9) - (KOLEJNOSC_KLAS[b] ?? 9));
    for (const k of ['wszystkie', ...klasy]) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-sklep-kat btn-sklep-klasa' + (aktywnaKlasa === k ? ' aktywna' : '');
        btn.textContent = k === 'wszystkie' ? 'Każda klasa' : (ETYKIETY_KLASY[k] || k);
        btn.addEventListener('click', (e) => { e.currentTarget.blur(); aktywnaKlasa = k; renderuj(); });
        el.appendChild(btn);
    }
}

function renderujKatalog(aktywnyPojazd) {
    const katalogEl = document.getElementById('sklep-katalog');
    if (!katalogEl) return;
    katalogEl.innerHTML = '';

    if (!migawka) {
        katalogEl.innerHTML = '<div class="sklep-szczegoly-opis">Ładowanie…</div>';
        return;
    }

    const wszystkie = Array.isArray(migawka.sklep) ? migawka.sklep : [];
    const fraza = szukaj.trim().toLowerCase();
    const filtrowane = wszystkie
        .filter((c) => !tylkoPasujace || c.pasujeDoAktywnego !== false)
        .filter((c) => aktywnaGrupa === 'wszystkie' || c.grupa === aktywnaGrupa)
        .filter((c) => aktywnaKlasa === 'wszystkie' || (c.klasa || 'seria') === aktywnaKlasa)
        .filter((c) => !fraza || (c.nazwa || '').toLowerCase().includes(fraza) || (c.kod || '').toLowerCase().includes(fraza));
    const cmpNazwa = (a, b) => (a.nazwa || a.id).localeCompare(b.nazwa || b.id, 'pl');
    filtrowane.sort(sortowanie === 'cena-asc' ? (a, b) => (a.cena - b.cena) || cmpNazwa(a, b)
        : sortowanie === 'cena-desc' ? (a, b) => (b.cena - a.cena) || cmpNazwa(a, b)
        : sortowanie === 'klasa' ? (a, b) => ((KOLEJNOSC_KLAS[a.klasa] ?? 9) - (KOLEJNOSC_KLAS[b.klasa] ?? 9)) || cmpNazwa(a, b)
        : cmpNazwa);

    if (filtrowane.length === 0) {
        katalogEl.innerHTML = '<div class="sklep-szczegoly-opis">Brak części dla wybranych filtrów.</div>';
        return;
    }
    const wMagazynie = (id) => (Array.isArray(migawka.magazyn) ? migawka.magazyn : []).filter((m) => m.id === id).length;

    if (!filtrowane.some((c) => c.id === wybranyId)) {
        wybranyId = filtrowane[0].id;
    }

    const nazwaAktywnego = aktywnyPojazd?.nazwa || migawka.aktywnyPojazd || 'aktywnego pojazdu';

    for (const czesc of filtrowane) {
        const zgodna = czesc.pasujeDoAktywnego !== false;
        const jestLancuch = czesc.rodzaj === 'lancuch';
        const rozmiarTekst = formatujRozmiar(czesc.rozmiar, czesc.rodzaj, czesc.lancuch);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className =
            'sklep-karta-czesci' +
            (czesc.id === wybranyId ? ' wybrana' : '') +
            (!zgodna ? ' niepasujaca' : '');
        btn.dataset.czescId = czesc.id;

        const gora = document.createElement('div');
        gora.className = 'sklep-karta-gora';

        const ikona = document.createElement('div');
        ikona.className = 'sklep-ikona-box';
        renderujGrafikeCzesci(ikona, czesc);

        const naglowek = document.createElement('div');
        naglowek.className = 'sklep-karta-naglowek';

        const nazwa = document.createElement('div');
        nazwa.className = 'sklep-karta-nazwa';
        nazwa.textContent = czesc.nazwa || czesc.id;

        const podzespol = document.createElement('div');
        podzespol.className = 'sklep-karta-podzespol';
        podzespol.textContent = czesc.slotEtykieta || czesc.slot || '';

        naglowek.appendChild(nazwa);
        naglowek.appendChild(podzespol);

        if (!zgodna) {
            const infoNiezgodnosci = document.createElement('div');
            infoNiezgodnosci.className = 'sklep-karta-niepasuje';
            infoNiezgodnosci.textContent = `Nie pasuje do: ${nazwaAktywnego}`;
            naglowek.appendChild(infoNiezgodnosci);
        }

        gora.appendChild(ikona);
        gora.appendChild(naglowek);

        const dol = document.createElement('div');
        dol.className = 'sklep-karta-dol';

        const lewaDol = document.createElement('div');
        lewaDol.style.display = 'flex';
        lewaDol.style.alignItems = 'center';
        lewaDol.style.gap = '6px';

        const klasaBadge = document.createElement('span');
        klasaBadge.className = 'sklep-klasa-badge ' + (czesc.klasa || 'seria');
        klasaBadge.textContent = ETYKIETY_KLASY[czesc.klasa] || czesc.klasa || 'Seria';
        lewaDol.appendChild(klasaBadge);
        const ileMam = wMagazynie(czesc.id);
        if (ileMam > 0) {
            const mam = document.createElement('span');
            mam.className = 'sklep-magazyn-licznik';
            mam.textContent = `×${ileMam} w magazynie`;
            lewaDol.appendChild(mam);
        }

        if (rozmiarTekst) {
            const rozBadge = document.createElement('span');
            rozBadge.className = jestLancuch ? 'lancuch-rozmiar-badge' : 'sklep-rozmiar-badge';
            rozBadge.textContent = rozmiarTekst;
            lewaDol.appendChild(rozBadge);
        }

        const cenaTag = document.createElement('span');
        cenaTag.className = 'sklep-cena-tag';
        cenaTag.textContent = formatujKwote(czesc.cena);

        dol.appendChild(lewaDol);
        dol.appendChild(cenaTag);

        btn.appendChild(gora);
        btn.appendChild(dol);

        btn.addEventListener('click', (e) => {
            e.currentTarget.blur();
            wybranyId = czesc.id;
            renderuj();
        });

        katalogEl.appendChild(btn);
    }
}

function renderujSzczegoly(aktywnyPojazd) {
    const podgladEl = document.getElementById('sklep-szczegoly-podglad');
    const nazwaEl = document.getElementById('sklep-szczegoly-nazwa');
    const opisEl = document.getElementById('sklep-szczegoly-opis');
    const paramEl = document.getElementById('sklep-szczegoly-parametry');
    const komEl = document.getElementById('sklep-komunikat');
    const kupBtn = document.getElementById('btn-sklep-kup');

    if (!migawka) {
        if (nazwaEl) nazwaEl.textContent = 'Ładowanie…';
        if (opisEl) opisEl.textContent = '';
        if (paramEl) paramEl.innerHTML = '';
        if (kupBtn) kupBtn.disabled = true;
        return;
    }

    const katalog = Array.isArray(migawka.sklep) ? migawka.sklep : [];
    const czesc = katalog.find((c) => c.id === wybranyId) || null;

    if (!czesc) {
        if (nazwaEl) nazwaEl.textContent = 'Brak części';
        if (opisEl) opisEl.textContent = '';
        if (paramEl) paramEl.innerHTML = '';
        if (kupBtn) kupBtn.disabled = true;
        return;
    }

    renderujGrafikeCzesci(podgladEl, czesc);
    if (nazwaEl) nazwaEl.textContent = czesc.nazwa || czesc.id;
    if (opisEl) opisEl.textContent = czesc.opis || '';

    if (paramEl) {
        paramEl.innerHTML = '';
        const jestLancuch = czesc.rodzaj === 'lancuch' && czesc.lancuch;
        const wiersze = [
            ['Podzespół:', czesc.slotEtykieta || czesc.slot || '—']
        ];
        const ileMam = (Array.isArray(migawka.magazyn) ? migawka.magazyn : []).filter((m) => m.id === czesc.id).length;
        if (ileMam > 0) wiersze.push(['W magazynie:', `${ileMam} szt.`]);
        wiersze.push([czesc.pasujeDoAktywnego === false ? 'Zgodność:' : 'Zgodność:', czesc.pasujeDoAktywnego === false ? 'nie pasuje do wybranej pozycji' : 'pasuje do wybranej pozycji']);
        const rozmiarTekst = formatujRozmiar(czesc.rozmiar, czesc.rodzaj, czesc.lancuch);
        if (czesc.rozmiar !== null && czesc.rozmiar !== undefined && rozmiarTekst && !jestLancuch) {
            wiersze.splice(1, 0, ['Rozmiar:', rozmiarTekst]);
        }

        for (const [etykieta, wartosc] of wiersze) {
            const w = document.createElement('div');
            w.className = 'sklep-param-wiersz';
            const s1 = document.createElement('span');
            s1.className = 'sklep-param-etykieta';
            s1.textContent = etykieta;
            const s2 = document.createElement('span');
            s2.className = 'sklep-param-wartosc';
            s2.textContent = wartosc;
            w.appendChild(s1);
            w.appendChild(s2);
            paramEl.appendChild(w);
        }

        if (jestLancuch) {
            const meta = document.createElement('div');
            meta.className = 'lancuch-meta';

            const badge = document.createElement('span');
            badge.className = 'lancuch-rozmiar-badge';
            badge.textContent = `Pasuje na opony: ${czesc.lancuch.opisRozmiaru || '—'}`;
            meta.appendChild(badge);

            if (czesc.lancuch.masaKg !== null && czesc.lancuch.masaKg !== undefined) {
                const mSpan = document.createElement('span');
                mSpan.textContent = `Masa: ${czesc.lancuch.masaKg} kg`;
                meta.appendChild(mSpan);
            }
            if (czesc.lancuch.wytrzymalosc !== null && czesc.lancuch.wytrzymalosc !== undefined) {
                const wSpan = document.createElement('span');
                wSpan.textContent = `Wytrzymałość ${formatujMnoznik(czesc.lancuch.wytrzymalosc)}`;
                meta.appendChild(wSpan);
            }
            paramEl.appendChild(meta);

            if (Array.isArray(czesc.lancuch.tabela) && czesc.lancuch.tabela.length > 0) {
                paramEl.appendChild(zbudujTabeleLancucha(czesc.lancuch));
            }
        } else {
            const efekty = Array.isArray(czesc.efektyOpis) ? czesc.efektyOpis : [];
            if (efekty.length > 0) {
                const listaEfektow = document.createElement('div');
                listaEfektow.className = 'sklep-efekty-lista';
                for (const linia of efekty) {
                    const p = document.createElement('div');
                    p.textContent = linia;
                    listaEfektow.appendChild(p);
                }
                paramEl.appendChild(listaEfektow);
            }
        }

        if (czesc.pasujeDoAktywnego === false) {
            const nazwaAktywnego = aktywnyPojazd?.nazwa || migawka.aktywnyPojazd || 'aktywnego pojazdu';
            const ostrz = document.createElement('div');
            ostrz.className = 'sklep-ostrzezenie-zgodnosci';
            ostrz.textContent = `Uwaga: Nie pasuje do: ${nazwaAktywnego}. Możesz kupić do magazynu na inny pojazd.`;
            paramEl.appendChild(ostrz);
        }
    }

    if (komEl) {
        komEl.textContent = '';
        komEl.classList.remove('blad');
        if (ostatniWynik && ostatniWynik.typ === 'kup') {
            if (ostatniWynik.ok) {
                komEl.textContent = `Kupiono: ${czesc.id === ostatniWynik.czescId ? czesc.nazwa : (ostatniWynik.nazwa || 'część')}`;
            } else {
                komEl.textContent = ostatniWynik.blad || 'Nie udało się kupić części.';
                komEl.classList.add('blad');
            }
        }
    }

    if (kupBtn) {
        const monety = Number(migawka.monety) || 0;
        const cena = Number(czesc.cena) || 0;
        const stac = monety >= cena;
        kupBtn.disabled = !stac;
        kupBtn.textContent = stac
            ? `Kup (${formatujKwote(cena)})`
            : `Brak środków (${formatujKwote(cena)})`;
    }
}

function renderuj() {
    const saldoEl = document.getElementById('sklep-saldo-kwota');
    if (saldoEl) {
        saldoEl.textContent = migawka ? formatujKwote(migawka.monety) : 'Ładowanie…';
    }

    const aktywnyPojazd = pobierzAktywnyPojazd(migawka);
    renderujKategorie();
    const katEl = document.getElementById('sklep-kategorie');   // 1.5g: dla kogo sklep liczy zgodność części
    if (katEl && aktywnyPojazd) { const et = document.createElement('span'); et.className = 'sklep-stanowisko'; et.textContent = 'Części do: ' + aktywnyPojazd.nazwa; katEl.prepend(et); }
    renderujFiltrKlasy();
    renderujKatalog(aktywnyPojazd);
    renderujSzczegoly(aktywnyPojazd);
}

export function inicjalizujSklep() {
    window.addEventListener('gra:stan-gracza', (e) => {
        migawka = e.detail || null;
        renderuj();
    });

    window.addEventListener('gra:zadanie-wynik', (e) => {
        if (!e?.detail || e.detail.typ === 'kup-pojazd') return;
        ostatniWynik = e.detail;
        renderujSzczegoly(pobierzAktywnyPojazd(migawka));
    });

    const kupBtn = document.getElementById('btn-sklep-kup');
    if (kupBtn) {
        kupBtn.addEventListener('click', (e) => {
            e.currentTarget.blur();
            if (!migawka || !wybranyId) return;
            ostatniWynik = null;
            window.dispatchEvent(new CustomEvent('gra:zadanie', {
                detail: { typ: 'kup', czescId: wybranyId }
            }));
        });
    }

    const taborBtn = document.getElementById('btn-sklep-tabor');
    if (taborBtn) {
        taborBtn.addEventListener('click', (e) => {
            e.currentTarget.blur();
            if (typeof window.pokazEkran === 'function') window.pokazEkran('pojazdow');
        });
    }
    const tylkoBtn = document.getElementById('btn-sklep-tylko-pasujace');
    if (tylkoBtn) {
        tylkoBtn.addEventListener('click', (e) => {
            e.currentTarget.blur();
            tylkoPasujace = !tylkoPasujace;
            tylkoBtn.classList.toggle('aktywna', tylkoPasujace);
            renderuj();
        });
    }
    document.getElementById('sklep-sortuj')?.addEventListener('change', (e) => { sortowanie = e.target.value; renderuj(); });
    document.getElementById('sklep-szukaj')?.addEventListener('input', (e) => { szukaj = e.target.value; renderujKatalog(pobierzAktywnyPojazd(migawka)); renderujSzczegoly(pobierzAktywnyPojazd(migawka)); });

    const garazBtn = document.getElementById('btn-sklep-garaz');
    if (garazBtn) {
        garazBtn.addEventListener('click', (e) => {
            e.currentTarget.blur();
            if (typeof window.pokazEkran === 'function') {
                window.pokazEkran('garazu');
            }
        });
    }

    renderuj();
}
