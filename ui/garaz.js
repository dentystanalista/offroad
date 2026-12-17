let migawka = null;
let wybranyInstancjaId = null;
let aktywnyFiltrGrupy = 'wszystkie';
let oczekujePotwierdzeniaZlom = false;
let komunikatGarazu = null;

function kolorZdrowia(procent) {
    if (procent > 50) return '#2ed573';
    if (procent >= 20) return '#fbbf24';
    return '#ef4444';
}

function pobierzAktywnyPojazd(stan) {
    if (!stan || !Array.isArray(stan.pojazdy) || stan.pojazdy.length === 0) return null;
    return stan.pojazdy.find((p) => p.id === stan.aktywnyPojazd || p.aktywny) || stan.pojazdy[0];
}

function przejdzDoEkranu(nazwaEkranu) {
    if (typeof window.pokazEkran === 'function') {
        window.pokazEkran(nazwaEkranu);
        return;
    }
    window.dispatchEvent(new CustomEvent('gra:pokaz-ekran', {
        detail: { ekran: nazwaEkranu }
    }));
}

function renderujZuzycie(aktywnyPojazd) {
    const listaEl = document.getElementById('garaz-lista-zuzycia');
    if (!listaEl) return;
    listaEl.innerHTML = '';

    if (!migawka || !aktywnyPojazd) {
        listaEl.innerHTML = '<div class="garaz-opis-czesci">Ładowanie…</div>';
        return;
    }

    const czesci = Array.isArray(aktywnyPojazd.czesci) ? aktywnyPojazd.czesci : [];
    for (const wpis of czesci) {
        const slot = wpis.slot || '';
        const etykietaSlotu = wpis.slotEtykieta || slot;
        const inst = wpis.instancja || null;
        const jestPlyn = slot === 'hamulecPlyn';

        const zdrowieProc = jestPlyn
            ? 100
            : Math.max(0, Math.min(100, Math.round(Number(inst?.zdrowieProcent ?? ((Number(inst?.zdrowie ?? 1)) * 100)))));
        const kolor = kolorZdrowia(zdrowieProc);

        const wiersz = document.createElement('div');
        wiersz.className = 'garaz-wiersz-czesci';
        wiersz.dataset.slot = slot;

        const naglowek = document.createElement('div');
        naglowek.className = 'garaz-wiersz-naglowek';

        const nazwaSpan = document.createElement('span');
        nazwaSpan.className = 'garaz-nazwa-czesci';
        nazwaSpan.textContent = etykietaSlotu;

        const procSpan = document.createElement('span');
        procSpan.className = 'garaz-procent-czesci';
        procSpan.style.color = kolor;
        procSpan.textContent = jestPlyn ? '100% (stały)' : `${zdrowieProc}%`;
        if (inst?.zatarta) {
            procSpan.textContent = 'ZATARTY';
            procSpan.style.color = '#ef4444';
            wiersz.classList.add('zatarty');
        }

        naglowek.appendChild(nazwaSpan);
        naglowek.appendChild(procSpan);
        wiersz.appendChild(naglowek);

        if (inst?.nazwa) {
            const podtytul = document.createElement('div');
            podtytul.className = 'garaz-podtytul-czesci';
            podtytul.textContent = inst.nazwa;
            wiersz.appendChild(podtytul);
        }

        if (!jestPlyn) {
            const pasekTlo = document.createElement('div');
            pasekTlo.className = 'garaz-pasek-zdrowia-tlo';

            const pasekWyp = document.createElement('div');
            pasekWyp.className = 'garaz-pasek-zdrowia-wypelnienie';
            pasekWyp.style.width = `${zdrowieProc}%`;
            pasekWyp.style.background = kolor;

            pasekTlo.appendChild(pasekWyp);
            wiersz.appendChild(pasekTlo);
        }

        listaEl.appendChild(wiersz);
    }
}

function renderujPojazd(aktywnyPojazd) {
    const podgladEl = document.getElementById('garaz-podglad-auta');
    const nazwaEl = document.getElementById('garaz-aktywny-pojazd-nazwa');
    const prevBtn = document.getElementById('btn-garaz-poprzedni-pojazd');
    const nextBtn = document.getElementById('btn-garaz-nastepny-pojazd');

    if (!podgladEl || !nazwaEl) return;

    if (!migawka || !aktywnyPojazd) {
        podgladEl.innerHTML = '<div class="garaz-placeholder-etykieta">Ładowanie…</div><div id="garaz-aktywny-pojazd-nazwa" class="garaz-nazwa-aktywnego-auta"></div>';
        if (prevBtn) prevBtn.disabled = true;
        if (nextBtn) nextBtn.disabled = true;
        return;
    }

    const nazwaPojazdu = aktywnyPojazd.nazwa || aktywnyPojazd.id;
    podgladEl.innerHTML = '';

    const placeholder = document.createElement('div');
    placeholder.className = 'garaz-placeholder-etykieta';
    placeholder.textContent = nazwaPojazdu;
    podgladEl.appendChild(placeholder);

    const img = document.createElement('img');
    img.alt = nazwaPojazdu;
    img.onload = () => {
        placeholder.remove();
    };
    img.onerror = () => {
        img.remove();
    };
    img.src = `pojazdy/${encodeURIComponent(aktywnyPojazd.id)}/auto.png`;
    podgladEl.appendChild(img);

    const etykieta = document.createElement('div');
    etykieta.id = 'garaz-aktywny-pojazd-nazwa';
    etykieta.className = 'garaz-nazwa-aktywnego-auta';
    etykieta.textContent = nazwaPojazdu;
    podgladEl.appendChild(etykieta);

    const pojazdy = Array.isArray(migawka.pojazdy) ? migawka.pojazdy : [];
    const wielePojazdow = pojazdy.length > 1;
    if (prevBtn) prevBtn.disabled = !wielePojazdow;
    if (nextBtn) nextBtn.disabled = !wielePojazdow;
}

function renderujFiltryGrup() {
    const filtrEl = document.getElementById('garaz-filtr-grup');
    if (!filtrEl) return;
    filtrEl.innerHTML = '';

    const grupy = Array.isArray(migawka?.grupy) ? migawka.grupy : [];
    const pozycje = [{ klucz: 'wszystkie', etykieta: 'Wszystkie' }, ...grupy];

    for (const grp of pozycje) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'garaz-btn-filtr' + (aktywnyFiltrGrupy === grp.klucz ? ' aktywna' : '');
        btn.textContent = grp.etykieta || grp.klucz;
        btn.addEventListener('click', (e) => {
            e.currentTarget.blur();
            aktywnyFiltrGrupy = grp.klucz;
            oczekujePotwierdzeniaZlom = false;
            renderuj();
        });
        filtrEl.appendChild(btn);
    }
}

function pobierzWybranaInstancje() {
    const magazyn = Array.isArray(migawka?.magazyn) ? migawka.magazyn : [];
    return magazyn.find((m) => m.instancjaId === wybranyInstancjaId) || null;
}

function renderujMagazyn() {
    const siatkaEl = document.getElementById('garaz-siatka-czesci');
    if (!siatkaEl) return;
    siatkaEl.innerHTML = '';

    if (!migawka) {
        siatkaEl.innerHTML = '<div class="garaz-opis-czesci">Ładowanie…</div>';
        return;
    }

    const magazyn = Array.isArray(migawka.magazyn) ? migawka.magazyn : [];
    const filtrowane = aktywnyFiltrGrupy === 'wszystkie'
        ? magazyn
        : magazyn.filter((m) => m.grupa === aktywnyFiltrGrupy);

    if (filtrowane.length === 0) {
        siatkaEl.innerHTML = '<div class="garaz-opis-czesci" style="grid-column: 1 / -1;">Magazyn jest pusty.</div>';
        wybranyInstancjaId = null;
        return;
    }

    if (!filtrowane.some((m) => m.instancjaId === wybranyInstancjaId)) {
        wybranyInstancjaId = filtrowane[0].instancjaId;
    }

    for (const inst of filtrowane) {
        const pasuje = inst.pasujeDoAktywnego !== false;
        const zdrowieProc = Math.max(0, Math.min(100, Math.round(Number(inst.zdrowieProcent ?? ((Number(inst.zdrowie ?? 1)) * 100)))));
        const kolor = kolorZdrowia(zdrowieProc);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className =
            'garaz-kafelek-czesci' +
            (inst.instancjaId === wybranyInstancjaId ? ' wybrany' : '') +
            (!pasuje ? ' niepasujaca' : '');

        const ikonaBox = document.createElement('span');
        ikonaBox.className = 'garaz-ikona-czesci-box';
        ikonaBox.textContent = inst.kod || 'GFX';

        if (inst.grafika) {
            const sciezka = typeof inst.grafika === 'string'
                ? inst.grafika
                : (inst.grafika.plik || inst.grafika.sciezka || inst.grafika.obrazek || '');
            if (sciezka) {
                const img = document.createElement('img');
                img.alt = inst.nazwa || inst.kod || '';
                img.onload = () => {
                    ikonaBox.innerHTML = '';
                    ikonaBox.appendChild(img);
                };
                img.onerror = () => {
                    ikonaBox.textContent = inst.kod || 'GFX';
                };
                img.src = sciezka;
            }
        }

        const nazwaSpan = document.createElement('span');
        nazwaSpan.className = 'garaz-kafelek-nazwa';
        nazwaSpan.textContent = inst.nazwa || inst.id;

        const procSpan = document.createElement('span');
        procSpan.className = 'garaz-kafelek-zdrowie';
        procSpan.style.color = kolor;
        procSpan.textContent = inst.zatarta ? 'ZATARTY' : `${zdrowieProc}%`;

        btn.appendChild(ikonaBox);
        btn.appendChild(nazwaSpan);
        btn.appendChild(procSpan);

        btn.addEventListener('click', (e) => {
            e.currentTarget.blur();
            wybranyInstancjaId = inst.instancjaId;
            oczekujePotwierdzeniaZlom = false;
            renderuj();
        });

        siatkaEl.appendChild(btn);
    }
}

function renderujSzczegolyIPrzyciski(aktywnyPojazd) {
    const opisEl = document.getElementById('garaz-opis-czesci');
    const zamontujBtn = document.getElementById('btn-garaz-zamontuj');
    const zlomujBtn = document.getElementById('btn-garaz-wyrzuc');
    const potwEl = document.getElementById('garaz-potwierdzenie-zlom');
    const potwTekstEl = document.getElementById('garaz-potwierdzenie-tekst');
    const komEl = document.getElementById('garaz-komunikat');

    if (komEl) {
        komEl.textContent = komunikatGarazu?.tekst || '';
        komEl.classList.toggle('blad', !!komunikatGarazu?.blad);
    }

    if (!migawka || !aktywnyPojazd) {
        if (opisEl) opisEl.textContent = 'Ładowanie…';
        if (zamontujBtn) zamontujBtn.disabled = true;
        if (zlomujBtn) {
            zlomujBtn.disabled = true;
            zlomujBtn.textContent = 'Złomuj';
        }
        if (potwEl) potwEl.classList.add('ukryte');
        return;
    }

    const inst = pobierzWybranaInstancje();
    if (!inst) {
        if (opisEl) opisEl.textContent = 'Wybierz część z magazynu, aby zobaczyć szczegóły.';
        if (zamontujBtn) zamontujBtn.disabled = true;
        if (zlomujBtn) {
            zlomujBtn.disabled = true;
            zlomujBtn.textContent = 'Złomuj';
        }
        if (potwEl) potwEl.classList.add('ukryte');
        return;
    }

    const zdrowieProc = Math.max(0, Math.min(100, Math.round(Number(inst.zdrowieProcent ?? ((Number(inst.zdrowie ?? 1)) * 100)))));
    const pasuje = inst.pasujeDoAktywnego !== false;
    const zlomKwota = Number(inst.zlom) || 0;

    const wpisSlotu = Array.isArray(aktywnyPojazd.czesci)
        ? aktywnyPojazd.czesci.find((c) => c.slot === inst.slot)
        : null;
    const aktualnaCzesc = wpisSlotu?.instancja || null;
    const aktualneZdrowie = aktualnaCzesc
        ? Math.max(0, Math.min(100, Math.round(Number(aktualnaCzesc.zdrowieProcent ?? ((Number(aktualnaCzesc.zdrowie ?? 1)) * 100)))))
        : 0;

    if (opisEl) {
        const efekty = Array.isArray(inst.efektyOpis) && inst.efektyOpis.length > 0
            ? `Efekty: ${inst.efektyOpis.join(', ')}. `
            : '';
        const zamontowanaInfo = aktualnaCzesc
            ? `Zamontowana teraz: ${aktualnaCzesc.nazwa || '—'} (${aktualneZdrowie}%).`
            : 'Slot obecnie pusty.';

        opisEl.innerHTML = '';
        const nagl = document.createElement('div');
        nagl.style.fontWeight = '700';
        nagl.style.color = '#f3f4f6';
        nagl.textContent = `${inst.nazwa || inst.id} — ${inst.slotEtykieta || inst.slot} (${zdrowieProc}%)`;

        const por = document.createElement('div');
        por.style.color = '#fbbf24';
        por.textContent = zamontowanaInfo;

        const ef = document.createElement('div');
        ef.style.color = '#2ed573';
        ef.textContent = efekty;

        const op = document.createElement('div');
        op.textContent = inst.opis || '';

        opisEl.appendChild(nagl);
        opisEl.appendChild(por);
        if (efekty) opisEl.appendChild(ef);
        if (inst.zatarta) {
            const zat = document.createElement('div');
            zat.style.color = '#ef4444';
            zat.textContent = 'Silnik zatarty: nadaje się tylko na złom.';
            opisEl.appendChild(zat);
        }
        opisEl.appendChild(op);
    }

    if (zamontujBtn) {
        zamontujBtn.disabled = !pasuje;
    }

    if (zlomujBtn) {
        zlomujBtn.disabled = false;
        zlomujBtn.textContent = zlomKwota > 0 ? `Złomuj (+${zlomKwota} zł)` : 'Złomuj';
    }

    if (potwEl && potwTekstEl) {
        if (oczekujePotwierdzeniaZlom) {
            const zyskTekst = zlomKwota > 0 ? ` (+${zlomKwota} zł)` : '';
            potwTekstEl.textContent = `${inst.nazwa || 'Część'} (${zdrowieProc}%)${zyskTekst} — Zezłomować tak nie?`;
            potwEl.classList.remove('ukryte');
        } else {
            potwEl.classList.add('ukryte');
        }
    }
}

// Druciarska naprawa zatartego silnika (0.46): blok jest widoczny tylko, gdy zamontowany silnik jest zatarty.
// Dane z rdzenia: migawka.naprawaSilnika = { zatarty, mozliwa, koszt, darmowa, zdrowiePoNaprawie, powod, ... }.
function renderujNaprawe() {
    const box = document.getElementById('garaz-naprawa');
    const tekstEl = document.getElementById('garaz-naprawa-tekst');
    const btn = document.getElementById('btn-garaz-napraw');
    if (!box) return;
    const n = migawka?.naprawaSilnika || null;
    if (!n || !n.zatarty) {
        box.classList.add('ukryte');
        return;
    }
    box.classList.remove('ukryte');
    const proc = Math.round((Number(n.zdrowiePoNaprawie) || 0) * 100);
    if (tekstEl) {
        tekstEl.textContent = n.mozliwa
            ? `Silnik zatarty! Druciarska naprawa podniesie go do ${proc}% – wystarczy na krótką jazdę.`
            : `Silnik zatarty! ${n.powod || ''} Zamontuj inny silnik z magazynu (kup go w sklepie).`;
    }
    if (btn) {
        btn.disabled = !n.mozliwa;
        const koszt = Number(n.koszt) || 0;
        btn.textContent = !n.mozliwa
            ? 'Naprawa niemożliwa'
            : (n.darmowa ? 'Druciarska naprawa (za darmo)' : `Druciarska naprawa (${koszt.toLocaleString('pl-PL')} zł)`);
    }
}

function renderuj() {
    const aktywnyPojazd = pobierzAktywnyPojazd(migawka);
    renderujNaprawe();
    renderujZuzycie(aktywnyPojazd);
    renderujPojazd(aktywnyPojazd);
    renderujFiltryGrup();
    renderujMagazyn();
    renderujSzczegolyIPrzyciski(aktywnyPojazd);
}

function wyslijZlomowanie(inst) {
    if (!inst) return;
    oczekujePotwierdzeniaZlom = false;
    komunikatGarazu = null;
    window.dispatchEvent(new CustomEvent('gra:zadanie', {
        detail: { typ: 'zlomuj', instancjaId: inst.instancjaId }
    }));
}

export function inicjalizujGaraz() {
    window.addEventListener('gra:stan-gracza', (e) => {
        migawka = e.detail || null;
        oczekujePotwierdzeniaZlom = false;
        renderuj();
    });

    window.addEventListener('gra:zadanie-wynik', (e) => {
        const wynik = e?.detail;
        if (!wynik) return;

        if (wynik.typ === 'zamontuj') {
            if (wynik.ok) {
                const zdj = wynik.zdjetaCzesc || wynik.zdjeta;
                if (zdj && (zdj.nazwa || zdj.zdrowieProcent !== undefined)) {
                    const proc = Math.round(Number(zdj.zdrowieProcent ?? ((Number(zdj.zdrowie ?? 1)) * 100)));
                    komunikatGarazu = { tekst: `Zdjęto: ${zdj.nazwa || 'część'} (${proc}%) → magazyn`, blad: false };
                } else {
                    komunikatGarazu = { tekst: 'Zamontowano część.', blad: false };
                }
            } else {
                komunikatGarazu = { tekst: wynik.blad || 'Nie udało się zamontować części.', blad: true };
            }
            renderujSzczegolyIPrzyciski(pobierzAktywnyPojazd(migawka));
        } else if (wynik.typ === 'napraw-silnik') {
            if (wynik.ok) {
                const koszt = Number(wynik.koszt) || 0;
                komunikatGarazu = {
                    tekst: `Silnik naprawiony awaryjnie do ${Math.round(Number(wynik.zdrowieProcent) || 0)}% ${koszt > 0 ? `(−${koszt.toLocaleString('pl-PL')} zł)` : '(za darmo)'}.`,
                    blad: false
                };
            } else {
                komunikatGarazu = { tekst: wynik.blad || 'Nie udało się naprawić silnika.', blad: true };
            }
            renderujSzczegolyIPrzyciski(pobierzAktywnyPojazd(migawka));
        } else if (wynik.typ === 'zlomuj') {
            if (wynik.ok) {
                const kwota = Number(wynik.kwota) || 0;
                komunikatGarazu = {
                    tekst: kwota > 0 ? `Zezłomowano (+${kwota} zł).` : 'Zezłomowano.',
                    blad: false
                };
            } else {
                komunikatGarazu = { tekst: wynik.blad || 'Nie udało się zezłomować części.', blad: true };
            }
            renderujSzczegolyIPrzyciski(pobierzAktywnyPojazd(migawka));
        }
    });

    const zamontujBtn = document.getElementById('btn-garaz-zamontuj');
    if (zamontujBtn) {
        zamontujBtn.addEventListener('click', (e) => {
            e.currentTarget.blur();
            const inst = pobierzWybranaInstancje();
            if (!inst || inst.pasujeDoAktywnego === false) return;
            oczekujePotwierdzeniaZlom = false;
            komunikatGarazu = null;
            window.dispatchEvent(new CustomEvent('gra:zadanie', {
                detail: { typ: 'zamontuj', instancjaId: inst.instancjaId }
            }));
        });
    }

    const naprawBtn = document.getElementById('btn-garaz-napraw');
    if (naprawBtn) {
        naprawBtn.addEventListener('click', (e) => {
            e.currentTarget.blur();
            oczekujePotwierdzeniaZlom = false;
            komunikatGarazu = null;
            window.dispatchEvent(new CustomEvent('gra:zadanie', { detail: { typ: 'napraw-silnik' } }));
        });
    }

    const zlomujBtn = document.getElementById('btn-garaz-wyrzuc');
    if (zlomujBtn) {
        zlomujBtn.addEventListener('click', (e) => {
            e.currentTarget.blur();
            const inst = pobierzWybranaInstancje();
            if (!inst) return;
            oczekujePotwierdzeniaZlom = true;
            renderujSzczegolyIPrzyciski(pobierzAktywnyPojazd(migawka));
        });
    }

    const takBtn = document.getElementById('btn-garaz-zlom-tak');
    if (takBtn) {
        takBtn.addEventListener('click', (e) => {
            e.currentTarget.blur();
            wyslijZlomowanie(pobierzWybranaInstancje());
        });
    }

    const nieBtn = document.getElementById('btn-garaz-zlom-nie');
    if (nieBtn) {
        nieBtn.addEventListener('click', (e) => {
            e.currentTarget.blur();
            oczekujePotwierdzeniaZlom = false;
            renderujSzczegolyIPrzyciski(pobierzAktywnyPojazd(migawka));
        });
    }

    function zmienPojazd(kierunek) {
        const pojazdy = Array.isArray(migawka?.pojazdy) ? migawka.pojazdy : [];
        if (pojazdy.length <= 1) return;
        const idx = pojazdy.findIndex((p) => p.id === migawka.aktywnyPojazd || p.aktywny);
        const startIdx = idx >= 0 ? idx : 0;
        const nastIdx = (startIdx + kierunek + pojazdy.length) % pojazdy.length;
        const cel = pojazdy[nastIdx];
        if (!cel) return;
        oczekujePotwierdzeniaZlom = false;
        komunikatGarazu = null;
        window.dispatchEvent(new CustomEvent('gra:zadanie', {
            detail: { typ: 'ustaw-pojazd', pojazdId: cel.id }
        }));
    }

    document.getElementById('btn-garaz-poprzedni-pojazd')?.addEventListener('click', (e) => {
        e.currentTarget.blur();
        zmienPojazd(-1);
    });

    document.getElementById('btn-garaz-nastepny-pojazd')?.addEventListener('click', (e) => {
        e.currentTarget.blur();
        zmienPojazd(1);
    });

    document.getElementById('btn-garaz-sklep')?.addEventListener('click', (e) => {
        e.currentTarget.blur();
        przejdzDoEkranu('sklepu');
    });

    document.getElementById('btn-garaz-stacja')?.addEventListener('click', (e) => {
        e.currentTarget.blur();
        przejdzDoEkranu('stacji');
    });

    document.querySelectorAll('#menu-garazu [data-ekran="stacji"]')?.forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.currentTarget.blur();
            przejdzDoEkranu('stacji');
        });
    });

    document.getElementById('btn-garaz-powrot')?.addEventListener('click', (e) => {
        e.currentTarget.blur();
        przejdzDoEkranu('glowne');
    });

    renderuj();
}
