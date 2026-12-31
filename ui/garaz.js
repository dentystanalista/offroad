import { opisModelu } from './modele.js';

let migawka = null;
let wybranyInstancjaId = null;
let wybranaOs = null;
let wybranyPartnerId = null;
let wybranySlot = null;   // 1.5h: slot kliknięty w statystykach zużycia (filtr części po prawej)
let aktywnyFiltrGrupy = 'wszystkie';
let oczekujePotwierdzeniaZlom = false;
let komunikatGarazu = null;

function kolorZdrowia(procent) {
    if (procent > 50) return '#2ed573';
    if (procent >= 20) return '#fbbf24';
    return '#ef4444';
}

function pobierzAktywnyPojazd(stan) {   // 1.5g: „aktywny” = stanowisko garażu (pojazd do jazdy albo przyczepa)
    if (!stan) return null;
    const wszystkie = [...(Array.isArray(stan.pojazdy) ? stan.pojazdy : []), ...(Array.isArray(stan.przyczepy) ? stan.przyczepy : [])];
    if (wszystkie.length === 0) return null;
    const id = stan.stanowisko ? stan.stanowisko.id : stan.aktywnyPojazd;
    const p = wszystkie.find((x) => x.id === id) || wszystkie.find((x) => x.id === stan.aktywnyPojazd || x.aktywny) || wszystkie[0];
    return p ? { ...p, nazwa: (p.nazwa || p.id) + (p.numer ? ' #' + p.numer : '') } : null;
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

function etykietaOsi(os) {
    if (os === 'przod') return 'Przód';
    if (os === 'tyl') return 'Tył';
    return '';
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
        const rodzaj = wpis.rodzaj || inst?.rodzaj || null;
        const jestFelga = rodzaj === 'felga';
        const jestLancuch = rodzaj === 'lancuch';
        const jestBrakLancucha = jestLancuch && !!inst?.fabryczna;
        const jestPlyn = slot === 'hamulecPlyn';

        const rozmiarTekst = formatujRozmiar(inst?.rozmiar, rodzaj, inst?.lancuch);
        const zdrowieProc = Math.max(0, Math.min(100, Math.round(Number(inst?.zdrowieProcent ?? ((Number(inst?.zdrowie ?? 1)) * 100)))));
        const kolor = kolorZdrowia(zdrowieProc);

        const wiersz = document.createElement('div');
        wiersz.className = 'garaz-wiersz-czesci' + (slot === wybranySlot ? ' wybrany-slot' : '');
        wiersz.dataset.slot = slot;
        wiersz.tabIndex = 0;
        wiersz.title = 'Pokaż części pasujące do tego slotu';
        const wybierzSlot = () => { wybranySlot = wybranySlot === slot ? null : slot; wybranaOs = null; wybranyPartnerId = null; oczekujePotwierdzeniaZlom = false; renderuj(); };
        wiersz.addEventListener('click', wybierzSlot);
        wiersz.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); wybierzSlot(); } });

        const naglowek = document.createElement('div');
        naglowek.className = 'garaz-wiersz-naglowek';

        const nazwaSpan = document.createElement('span');
        nazwaSpan.className = 'garaz-nazwa-czesci';
        nazwaSpan.textContent = etykietaSlotu;

        const procSpan = document.createElement('span');
        procSpan.className = 'garaz-procent-czesci';

        if (jestFelga) {
            procSpan.style.color = '#fbbf24';
            procSpan.textContent = rozmiarTekst || '—';
        } else if (jestBrakLancucha) {
            procSpan.classList.add('brak');
            procSpan.textContent = 'brak';
        } else if (jestPlyn) {
            procSpan.style.color = kolor;
            procSpan.textContent = '100% (stały)';
        } else if (inst?.zatarta) {
            procSpan.textContent = 'ZATARTY';
            procSpan.style.color = '#ef4444';
            wiersz.classList.add('zatarty');
        } else {
            procSpan.style.color = kolor;
            procSpan.textContent = `${zdrowieProc}%`;
            if (inst && zdrowieProc <= 10) wiersz.classList.add('krytyczne');   // krytyczne zużycie: obramowanie
        }

        naglowek.appendChild(nazwaSpan);
        naglowek.appendChild(procSpan);
        wiersz.appendChild(naglowek);

        const podtytulParts = [];
        if (inst?.nazwa) podtytulParts.push(inst.nazwa);
        if (rodzaj === 'opona' && rozmiarTekst) podtytulParts.push(rozmiarTekst);
        if (podtytulParts.length > 0) {
            const podtytul = document.createElement('div');
            podtytul.className = 'garaz-podtytul-czesci';
            podtytul.textContent = podtytulParts.join(' · ');
            wiersz.appendChild(podtytul);
        }

        if (!jestFelga && !jestPlyn && !jestBrakLancucha) {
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
    if (aktywnyPojazd.rodzaj === 'przyczepa') {   // przyczepa: obrazek z opisu modelu (plik z przyczepa.json)
        opisModelu('przyczepa', aktywnyPojazd.modelId).then((o) => { if (o && o.miniatura) img.src = o.miniatura; else img.remove(); });
    } else {
        img.src = `pojazdy/${encodeURIComponent(aktywnyPojazd.modelId || aktywnyPojazd.id)}/auto.png`;   // modelId = folder pojazdu (id = egzemplarz)
    }
    podgladEl.appendChild(img);

    const etykieta = document.createElement('div');
    etykieta.id = 'garaz-aktywny-pojazd-nazwa';
    etykieta.className = 'garaz-nazwa-aktywnego-auta';
    etykieta.textContent = nazwaPojazdu;
    podgladEl.appendChild(etykieta);

    // powiązanie pojazd ↔ przyczepa: skrót do drugiej pozycji (1.5g)
    const powiazanyId = aktywnyPojazd.rodzaj === 'przyczepa' ? aktywnyPojazd.sprzezonaZ : aktywnyPojazd.przyczepaId;
    const powiazany = powiazanyId ? (migawka.tabor || []).find((x) => x.id === powiazanyId) : null;
    if (powiazany) {
        const skrot = document.createElement('button');
        skrot.type = 'button'; skrot.className = 'garaz-powiazanie';
        skrot.textContent = (aktywnyPojazd.rodzaj === 'przyczepa' ? 'Podpięta do: ' : 'Przyczepa: ') + powiazany.nazwa + (powiazany.numer ? ' #' + powiazany.numer : '') + ' →';
        skrot.addEventListener('click', (e) => { e.currentTarget.blur(); wyslijPozycje(powiazany.id); });
        podgladEl.appendChild(skrot);
    }
    const wielePojazdow = (Array.isArray(migawka.tabor) ? migawka.tabor.length : 0) > 1;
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
        const SKROTY = { 'Opony i hamulce': 'Koła, hamulce' };
        btn.textContent = SKROTY[grp.etykieta] || grp.etykieta || grp.klucz;
        btn.title = grp.etykieta || grp.klucz;
        btn.addEventListener('click', (e) => {
            e.currentTarget.blur();
            aktywnyFiltrGrupy = grp.klucz;
            oczekujePotwierdzeniaZlom = false;
            wybranyPartnerId = null;
            renderuj();
        });
        filtrEl.appendChild(btn);
    }
}

function pobierzWybranaInstancje() {
    const magazyn = Array.isArray(migawka?.magazyn) ? migawka.magazyn : [];
    return magazyn.find((m) => m.instancjaId === wybranyInstancjaId) || null;
}

function wyznaczOsDlaInstancji(inst) {
    if (!inst) return null;
    const osie = Array.isArray(inst.osie) ? inst.osie : [];
    if (osie.length === 0) return null;
    if (wybranaOs && osie.includes(wybranaOs)) return wybranaOs;
    const osSlotu = wybranySlot ? (/Przod$/.test(wybranySlot) ? 'przod' : (/Tyl$/.test(wybranySlot) ? 'tyl' : null)) : null;   // slot kliknięty po lewej wyznacza oś
    if (osSlotu && osie.includes(osSlotu)) return osSlotu;

    const pasujeNaOsi = inst.pasujeNaOsi || {};
    const wymagaKompletu = inst.rodzaj === 'lancuch' ? {} : (inst.wymagaKompletu || {});
    const pasujeDoPojazdu = inst.pasujeDoPojazduNaOsi || {};

    for (const os of osie) {
        if (pasujeNaOsi[os] || wymagaKompletu[os]) return os;
    }
    for (const os of osie) {
        if (pasujeDoPojazdu[os]) return os;
    }
    return osie[0];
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
    const poGrupie = aktywnyFiltrGrupy === 'wszystkie'
        ? magazyn
        : magazyn.filter((m) => m.grupa === aktywnyFiltrGrupy);
    const slotyCzesci = (m) => (Array.isArray(m.sloty) && m.sloty.length > 0 ? m.sloty : [m.slot]);
    const filtrowane = wybranySlot ? poGrupie.filter((m) => slotyCzesci(m).includes(wybranySlot)) : poGrupie;

    if (filtrowane.length === 0) {
        siatkaEl.innerHTML = `<div class="garaz-opis-czesci" style="grid-column: 1 / -1;">${wybranySlot ? 'Brak części do wybranego slotu w magazynie (kup w sklepie).' : 'Magazyn jest pusty.'}</div>`;
        wybranyInstancjaId = null;
        wybranaOs = null;
        wybranyPartnerId = null;
        return;
    }

    if (!filtrowane.some((m) => m.instancjaId === wybranyInstancjaId)) {
        wybranyInstancjaId = filtrowane[0].instancjaId;
        wybranaOs = null;
        wybranyPartnerId = null;
    }

    for (const inst of filtrowane) {
        const pasuje = inst.pasujeDoAktywnego !== false;
        const jestFelga = inst.rodzaj === 'felga';
        const jestLancuch = inst.rodzaj === 'lancuch';
        const jestBrakLancucha = jestLancuch && !!inst.fabryczna;
        const zdrowieProc = Math.max(0, Math.min(100, Math.round(Number(inst.zdrowieProcent ?? ((Number(inst.zdrowie ?? 1)) * 100)))));
        const kolor = kolorZdrowia(zdrowieProc);
        const rozmiarTekst = formatujRozmiar(inst.rozmiar, inst.rodzaj, inst.lancuch);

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

        btn.appendChild(ikonaBox);
        btn.appendChild(nazwaSpan);

        if (jestBrakLancucha) {
            const brakSpan = document.createElement('span');
            brakSpan.className = 'garaz-kafelek-zdrowie';
            brakSpan.style.color = '#9ca3af';
            brakSpan.textContent = 'brak';
            btn.appendChild(brakSpan);
        } else if (rozmiarTekst && !jestLancuch) {
            const rozSpan = document.createElement('span');
            rozSpan.className = 'garaz-rozmiar-etykieta';
            rozSpan.textContent = rozmiarTekst;
            btn.appendChild(rozSpan);
        } else {
            const procSpan = document.createElement('span');
            procSpan.className = 'garaz-kafelek-zdrowie';
            procSpan.style.color = kolor;
            procSpan.textContent = inst.zatarta ? 'ZATARTY' : `${zdrowieProc}%`;
            btn.appendChild(procSpan);
        }

        if ((jestFelga || jestLancuch) && rozmiarTekst) {
            btn.title = `${inst.nazwa || inst.id} (${rozmiarTekst})`;
        }

        btn.addEventListener('click', (e) => {
            e.currentTarget.blur();
            wybranyInstancjaId = inst.instancjaId;
            wybranaOs = null;
            wybranyPartnerId = null;
            oczekujePotwierdzeniaZlom = false;
            renderuj();
        });

        siatkaEl.appendChild(btn);
    }
}

function znajdzPartnerow(inst, os) {
    if (!inst || !os || inst.rodzaj === 'lancuch') return [];
    const ids = Array.isArray(inst.partnerzy?.[os]) ? inst.partnerzy[os] : [];
    const magazyn = Array.isArray(migawka?.magazyn) ? migawka.magazyn : [];
    return ids
        .map((id) => magazyn.find((m) => m.instancjaId === id))
        .filter(Boolean);
}

function renderujSzczegolyIPrzyciski(aktywnyPojazd) {
    const opisEl = document.getElementById('garaz-opis-czesci');
    const zamontujBtn = document.getElementById('btn-garaz-zamontuj');
    const zlomujBtn = document.getElementById('btn-garaz-wyrzuc');
    const potwEl = document.getElementById('garaz-potwierdzenie-zlom');
    const potwTekstEl = document.getElementById('garaz-potwierdzenie-tekst');
    const komEl = document.getElementById('garaz-komunikat');
    const osBoxEl = document.getElementById('garaz-wybor-osi');
    const kompletBoxEl = document.getElementById('garaz-komplet-kolo');
    const kompletTekstEl = document.getElementById('garaz-komplet-tekst');
    const partnerzyEl = document.getElementById('garaz-lista-partnerow');

    document.getElementById('garaz-porownanie')?.replaceChildren();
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
        if (osBoxEl) osBoxEl.classList.add('ukryte');
        if (kompletBoxEl) kompletBoxEl.classList.add('ukryte');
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
        if (osBoxEl) osBoxEl.classList.add('ukryte');
        if (kompletBoxEl) kompletBoxEl.classList.add('ukryte');
        return;
    }

    const jestLancuch = inst.rodzaj === 'lancuch';
    const jestKolo = inst.rodzaj === 'opona' || inst.rodzaj === 'felga' || jestLancuch;
    const osie = Array.isArray(inst.osie) ? inst.osie : [];
    const aktywnaOs = jestKolo ? wyznaczOsDlaInstancji(inst) : null;
    if (jestKolo) wybranaOs = aktywnaOs;

    if (osBoxEl) {
        const pokazOs = jestKolo && osie.length > 1;
        osBoxEl.classList.toggle('ukryte', !pokazOs);
        if (pokazOs) {
            osBoxEl.querySelectorAll('.garaz-btn-os').forEach((btn) => {
                const os = btn.dataset.os;
                const dostepna = osie.includes(os);
                btn.disabled = !dostepna;
                btn.classList.toggle('aktywna', os === aktywnaOs);
            });
        }
    }

    const zdrowieProc = Math.max(0, Math.min(100, Math.round(Number(inst.zdrowieProcent ?? ((Number(inst.zdrowie ?? 1)) * 100)))));
    const pasujeDoPojazdu = inst.pasujeDoAktywnego !== false;
    const zlomKwota = Number(inst.zlom) || 0;
    const rozmiarTekst = formatujRozmiar(inst.rozmiar, inst.rodzaj, inst.lancuch);

    const czesciPojazdu = Array.isArray(aktywnyPojazd.czesci) ? aktywnyPojazd.czesci : [];
    const slotyInst = Array.isArray(inst.sloty) && inst.sloty.length > 0 ? inst.sloty : [inst.slot];
    const pasujaceWpisy = czesciPojazdu.filter((c) => slotyInst.includes(c.slot));
    const wpisSlotu = (jestKolo && aktywnaOs)
        ? (pasujaceWpisy.find((c) => c.os === aktywnaOs) || pasujaceWpisy[0] || null)
        : (pasujaceWpisy[0] || null);
    const aktualnaCzesc = wpisSlotu?.instancja || null;
    const aktualneZdrowie = aktualnaCzesc
        ? Math.max(0, Math.min(100, Math.round(Number(aktualnaCzesc.zdrowieProcent ?? ((Number(aktualnaCzesc.zdrowie ?? 1)) * 100)))))
        : 0;

    const pasujeNaOsi = !jestKolo
        ? pasujeDoPojazdu
        : Boolean(aktywnaOs && inst.pasujeNaOsi?.[aktywnaOs]);
    const wymagaKompletu = Boolean(!jestLancuch && jestKolo && aktywnaOs && inst.wymagaKompletu?.[aktywnaOs]);
    const powodOsi = (jestKolo && aktywnaOs)
        ? (inst.powodyNaOsi?.[aktywnaOs] || inst.powodNiezgodnosci || '')
        : (inst.powodNiezgodnosci || '');

    const partnerzy = wymagaKompletu ? znajdzPartnerow(inst, aktywnaOs) : [];
    if (wymagaKompletu) {
        if (!partnerzy.some((p) => p.instancjaId === wybranyPartnerId)) {
            wybranyPartnerId = partnerzy[0]?.instancjaId || null;
        }
    } else {
        wybranyPartnerId = null;
    }

    if (kompletBoxEl && kompletTekstEl && partnerzyEl) {
        kompletBoxEl.classList.toggle('ukryte', !wymagaKompletu);
        partnerzyEl.innerHTML = '';
        if (wymagaKompletu) {
            const drugaNazwa = inst.rodzaj === 'felga' ? 'opony' : 'felgi';
            if (partnerzy.length === 0) {
                kompletTekstEl.textContent = `Brakuje pasującej ${drugaNazwa} w magazynie (kup ją w sklepie).`;
            } else {
                kompletTekstEl.textContent = `Wymaga montażu w komplecie na osi: ${etykietaOsi(aktywnaOs)}. Wybierz partnera:`;
                for (const p of partnerzy) {
                    const pRoz = formatujRozmiar(p.rozmiar, p.rodzaj, p.lancuch);
                    const pBtn = document.createElement('button');
                    pBtn.type = 'button';
                    pBtn.className = 'garaz-partner-btn' + (p.instancjaId === wybranyPartnerId ? ' wybrany' : '');
                    pBtn.textContent = `${p.nazwa || p.instancjaId}${pRoz ? ` (${pRoz})` : ''}`;
                    pBtn.addEventListener('click', (e) => {
                        e.currentTarget.blur();
                        wybranyPartnerId = p.instancjaId;
                        renderujSzczegolyIPrzyciski(aktywnyPojazd);
                    });
                    partnerzyEl.appendChild(pBtn);
                }
            }
        }
    }

    if (opisEl) {
        const efekty = (!jestLancuch && Array.isArray(inst.efektyOpis) && inst.efektyOpis.length > 0)
            ? `Efekty: ${inst.efektyOpis.join(', ')}. `
            : '';
        const osLabel = jestKolo && aktywnaOs ? ` [${etykietaOsi(aktywnaOs)}]` : '';
        const aktBrakLancucha = aktualnaCzesc?.rodzaj === 'lancuch' && !!aktualnaCzesc?.fabryczna;
        const aktualnaInfo = aktualnaCzesc
            ? (aktBrakLancucha
                ? `Zamontowana teraz${osLabel}: brak.`
                : `Zamontowana teraz${osLabel}: ${aktualnaCzesc.nazwa || '—'}${aktualnaCzesc.rodzaj === 'felga' ? '' : ` (${aktualneZdrowie}%)`}.`)
            : 'Slot obecnie pusty.';

        opisEl.innerHTML = '';
        const nagl = document.createElement('div');
        nagl.style.fontWeight = '700';
        nagl.style.color = '#f3f4f6';
        const stanCzesci = inst.rodzaj === 'felga'
            ? (rozmiarTekst || 'felga')
            : (jestLancuch && inst.fabryczna ? 'brak' : `${zdrowieProc}%`);
        nagl.textContent = `${inst.nazwa || inst.id} — ${inst.slotEtykieta || inst.slot}${rozmiarTekst && !jestLancuch ? ` · ${rozmiarTekst}` : ''} (${stanCzesci})`;

        opisEl.appendChild(nagl);
        renderujPorownanie(inst, aktualnaCzesc, aktBrakLancucha, aktualneZdrowie, zdrowieProc, rozmiarTekst, jestLancuch, osLabel);

        if (jestLancuch && inst.lancuch) {
            const meta = document.createElement('div');
            meta.className = 'lancuch-meta';

            const badge = document.createElement('span');
            badge.className = 'lancuch-rozmiar-badge';
            badge.textContent = `Pasuje na opony: ${inst.lancuch.opisRozmiaru || '—'}`;
            meta.appendChild(badge);

            if (inst.lancuch.masaKg !== null && inst.lancuch.masaKg !== undefined) {
                const masaSpan = document.createElement('span');
                masaSpan.textContent = `Masa: ${inst.lancuch.masaKg} kg`;
                meta.appendChild(masaSpan);
            }
            if (inst.lancuch.wytrzymalosc !== null && inst.lancuch.wytrzymalosc !== undefined) {
                const wytrSpan = document.createElement('span');
                wytrSpan.textContent = `Wytrzymałość ${formatujMnoznik(inst.lancuch.wytrzymalosc)}`;
                meta.appendChild(wytrSpan);
            }
            opisEl.appendChild(meta);

            if (Array.isArray(inst.lancuch.tabela) && inst.lancuch.tabela.length > 0) {
                opisEl.appendChild(zbudujTabeleLancucha(inst.lancuch));
            }
        } else if (efekty) {
            const ef = document.createElement('div');
            ef.style.color = '#2ed573';
            ef.textContent = efekty;
            opisEl.appendChild(ef);
        }

        if (inst.zatarta) {
            const zat = document.createElement('div');
            zat.style.color = '#ef4444';
            zat.textContent = 'Silnik zatarty: nadaje się tylko na złom.';
            opisEl.appendChild(zat);
        }
        if (!pasujeNaOsi && !wymagaKompletu && powodOsi) {
            const pow = document.createElement('div');
            pow.style.color = '#fca5a5';
            pow.textContent = `Nie można zamontować: ${powodOsi}`;
            opisEl.appendChild(pow);
        }

        const op = document.createElement('div');
        op.textContent = inst.opis || '';
        opisEl.appendChild(op);
    }

    if (zamontujBtn) {
        if (wymagaKompletu) {
            zamontujBtn.textContent = 'Zamontuj komplet';
            zamontujBtn.disabled = partnerzy.length === 0 || !wybranyPartnerId;
        } else {
            zamontujBtn.textContent = 'Zamontuj';
            zamontujBtn.disabled = !pasujeNaOsi;
        }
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

function wartoscCzesci(c, rozmiar) {
    if (!c) return '—';
    if (c.rodzaj === 'felga') return rozmiar || 'felga';
    if (c.rodzaj === 'lancuch' && c.fabryczna) return 'brak';
    return `${Math.max(0, Math.min(100, Math.round(Number(c.zdrowieProcent ?? ((Number(c.zdrowie ?? 1)) * 100)))))}%`;
}

// Proste porównanie „obecnie zamontowane” z „wybrana część” (pod pojazdem, 1.5h)
function renderujPorownanie(inst, aktualna, brakLancucha, aktualneZdrowie, wybraneZdrowie, rozmiarWybranej, jestLancuch, osLabel) {
    const el = document.getElementById('garaz-porownanie');
    if (!el) return;
    el.innerHTML = '';
    const kolumna = (etykieta, nazwa, wartosc, klasa) => {
        const k = document.createElement('div'); k.className = 'garaz-por-kol ' + klasa;
        const e = document.createElement('div'); e.className = 'garaz-por-et'; e.textContent = etykieta;
        const n = document.createElement('div'); n.className = 'garaz-por-nazwa'; n.textContent = nazwa;
        const w = document.createElement('div'); w.className = 'garaz-por-wart'; w.textContent = wartosc;
        k.appendChild(e); k.appendChild(n); k.appendChild(w); return k;
    };
    const aktNazwa = aktualna ? (brakLancucha ? 'brak' : (aktualna.nazwa || '—')) : 'slot pusty';
    const aktWart = aktualna ? (brakLancucha ? '' : wartoscCzesci(aktualna, aktualna.rozmiar ? formatujRozmiar(aktualna.rozmiar, aktualna.rodzaj, aktualna.lancuch) : '')) : '';
    el.appendChild(kolumna('Obecnie zamontowane' + osLabel, aktNazwa, aktWart, 'obecna'));
    el.appendChild(kolumna('Wybrana część', inst.nazwa || inst.id, wartoscCzesci(inst, rozmiarWybranej), 'wybrana'));
    if (aktualna && !brakLancucha && inst.rodzaj !== 'felga' && !jestLancuch) {
        const d = wybraneZdrowie - aktualneZdrowie;
        const roz = document.createElement('div'); roz.className = 'garaz-por-roznica ' + (d > 0 ? 'plus' : d < 0 ? 'minus' : '');
        roz.textContent = d === 0 ? 'Stan: bez różnicy' : `Stan: ${d > 0 ? '+' : ''}${d} p.p.`;
        el.appendChild(roz);
    }
}

function renderujNaprawe() {
    const box = document.getElementById('garaz-naprawa');
    const tekstEl = document.getElementById('garaz-naprawa-tekst');
    const btn = document.getElementById('btn-garaz-napraw');
    if (!box) return;
    const n = migawka?.naprawaSilnika || null;
    const naPrzyczepie = migawka?.stanowisko?.rodzaj === 'przyczepa';   // przyczepa nie ma silnika; naprawa dotyczy pojazdu do jazdy
    if (!n || !n.zatarty || naPrzyczepie) {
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

function wyslijPozycje(id) {   // stanowisko garażu: przyczepa zostaje przyczepą; pojazd zostaje też pojazdem do jazdy (rdzeń to robi)
    oczekujePotwierdzeniaZlom = false;
    wybranaOs = null;
    wybranyPartnerId = null;
    wybranyInstancjaId = null;
    wybranySlot = null;
    komunikatGarazu = null;
    window.dispatchEvent(new CustomEvent('gra:zadanie', { detail: { typ: 'ustaw-pozycje-garazu', id } }));
}

function renderujNaglowekIParametry(aktywnyPojazd) {
    const budzetEl = document.getElementById('garaz-badge-budzet');
    const stanowiskoEl = document.getElementById('garaz-badge-stanowisko');
    if (budzetEl) budzetEl.textContent = migawka ? (Number(migawka.monety) || 0).toLocaleString('pl-PL') + ' zł' : '—';
    if (stanowiskoEl) stanowiskoEl.textContent = aktywnyPojazd ? aktywnyPojazd.nazwa : '—';
    const parEl = document.getElementById('garaz-parametry');
    if (!parEl) return;
    if (!aktywnyPojazd) { parEl.innerHTML = ''; return; }
    const klucz = aktywnyPojazd.rodzaj + ':' + aktywnyPojazd.modelId;
    if (parEl.dataset.klucz === klucz && parEl.dataset.numer === String(aktywnyPojazd.numer || 1)) return;
    parEl.dataset.klucz = klucz; parEl.dataset.numer = String(aktywnyPojazd.numer || 1);
    parEl.innerHTML = '';
    const egz = document.createElement('span'); egz.className = 'karta-tag akcent'; egz.textContent = `Egzemplarz #${aktywnyPojazd.numer || 1}`; parEl.appendChild(egz);
    opisModelu(aktywnyPojazd.rodzaj, aktywnyPojazd.modelId).then((o) => {
        if (!o || parEl.dataset.klucz !== klucz) return;
        for (const t of o.tagi) { const sp = document.createElement('span'); sp.className = 'karta-tag' + (t.akcent ? ' akcent' : ''); sp.textContent = t.tekst; parEl.appendChild(sp); }
    });
}

function odswiezPrzelacznikSlotu() {
    const btn = document.getElementById('btn-garaz-tylko-slot');
    if (!btn) return;
    const wpis = wybranySlot ? (pobierzAktywnyPojazd(migawka)?.czesci || []).find((c) => c.slot === wybranySlot) : null;
    btn.disabled = !wybranySlot;
    btn.classList.toggle('aktywna', !!wybranySlot);
    btn.textContent = wybranySlot ? `Tylko do slotu: ${wpis?.slotEtykieta || wybranySlot}  ✕` : 'Tylko do wybranego slotu (kliknij slot po lewej)';
}

function renderuj() {
    const aktywnyPojazd = pobierzAktywnyPojazd(migawka);
    renderujNaprawe();
    renderujNaglowekIParametry(aktywnyPojazd);
    renderujZuzycie(aktywnyPojazd);
    odswiezPrzelacznikSlotu();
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
        wybranyPartnerId = null;
        renderuj();
    });

    window.addEventListener('gra:zadanie-wynik', (e) => {
        const wynik = e?.detail;
        if (!wynik) return;

        if (wynik.typ === 'zamontuj') {
            if (wynik.ok) {
                const zdj = wynik.zdjetaCzesc || wynik.zdjeta;
                const osInfo = wynik.os ? ` (${etykietaOsi(wynik.os)})` : '';
                if (zdj && (zdj.nazwa || zdj.zdrowieProcent !== undefined)) {
                    const proc = Math.round(Number(zdj.zdrowieProcent ?? ((Number(zdj.zdrowie ?? 1)) * 100)));
                    komunikatGarazu = { tekst: `Zamontowano${osInfo}. Zdjęto: ${zdj.nazwa || 'część'} (${proc}%) → magazyn`, blad: false };
                } else {
                    komunikatGarazu = { tekst: `Zamontowano część${osInfo}.`, blad: false };
                }
            } else {
                komunikatGarazu = { tekst: wynik.blad || 'Nie udało się zamontować części.', blad: true };
            }
            renderujSzczegolyIPrzyciski(pobierzAktywnyPojazd(migawka));
        } else if (wynik.typ === 'zamontuj-kolo') {
            if (wynik.ok) {
                const zdjete = [wynik.zdjeteFelga, wynik.zdjetaOpona]
                    .filter(Boolean)
                    .map((z) => `${z.nazwa || 'część'} (${Math.round(Number(z.zdrowieProcent ?? 100))}%)`);
                const zdjeteTekst = zdjete.length > 0 ? ` Zdjęto: ${zdjete.join(', ')} → magazyn.` : '';
                const osTekst = wynik.os ? ` (${etykietaOsi(wynik.os)})` : '';
                komunikatGarazu = {
                    tekst: `Zamontowano komplet: ${wynik.nazwa || 'koło'}${osTekst}.${zdjeteTekst}`,
                    blad: false
                };
            } else {
                komunikatGarazu = { tekst: wynik.blad || 'Nie udało się zamontować kompletu.', blad: true };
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

    document.querySelectorAll('#garaz-wybor-osi .garaz-btn-os').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.currentTarget.blur();
            const os = btn.dataset.os;
            if (!os) return;
            wybranaOs = os;
            wybranyPartnerId = null;
            komunikatGarazu = null;
            renderujSzczegolyIPrzyciski(pobierzAktywnyPojazd(migawka));
        });
    });

    const zamontujBtn = document.getElementById('btn-garaz-zamontuj');
    if (zamontujBtn) {
        zamontujBtn.addEventListener('click', (e) => {
            e.currentTarget.blur();
            const inst = pobierzWybranaInstancje();
            if (!inst) return;
            oczekujePotwierdzeniaZlom = false;
            komunikatGarazu = null;

            const jestLancuch = inst.rodzaj === 'lancuch';
            const jestKolo = inst.rodzaj === 'opona' || inst.rodzaj === 'felga' || jestLancuch;
            if (jestKolo) {
                const os = wyznaczOsDlaInstancji(inst);
                if (!os) return;
                if (!jestLancuch && inst.wymagaKompletu?.[os]) {
                    if (!wybranyPartnerId) return;
                    const felgaId = inst.rodzaj === 'felga' ? inst.instancjaId : wybranyPartnerId;
                    const oponaId = inst.rodzaj === 'opona' ? inst.instancjaId : wybranyPartnerId;
                    window.dispatchEvent(new CustomEvent('gra:zadanie', {
                        detail: {
                            typ: 'zamontuj-kolo',
                            felgaInstancjaId: felgaId,
                            oponaInstancjaId: oponaId,
                            os
                        }
                    }));
                    return;
                }
                if (!inst.pasujeNaOsi?.[os]) return;
                window.dispatchEvent(new CustomEvent('gra:zadanie', {
                    detail: { typ: 'zamontuj', instancjaId: inst.instancjaId, os }
                }));
                return;
            }

            if (inst.pasujeDoAktywnego === false) return;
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

    function zmienPojazd(kierunek) {   // przechodzi przez cały tabor: najpierw pojazdy, potem przyczepy
        const tabor = Array.isArray(migawka?.tabor) ? [...migawka.tabor].sort((a, b) => (a.rodzaj === b.rodzaj ? 0 : a.rodzaj === 'pojazd' ? -1 : 1)) : [];
        if (tabor.length <= 1) return;
        const idx = tabor.findIndex((p) => p.wGarazu);
        const startIdx = idx >= 0 ? idx : 0;
        const cel = tabor[(startIdx + kierunek + tabor.length) % tabor.length];
        if (cel) wyslijPozycje(cel.id);
    }

    document.getElementById('btn-garaz-poprzedni-pojazd')?.addEventListener('click', (e) => {
        e.currentTarget.blur();
        zmienPojazd(-1);
    });

    document.getElementById('btn-garaz-nastepny-pojazd')?.addEventListener('click', (e) => {
        e.currentTarget.blur();
        zmienPojazd(1);
    });

    document.getElementById('btn-garaz-tylko-slot')?.addEventListener('click', (e) => {
        e.currentTarget.blur();
        wybranySlot = null;
        wybranyPartnerId = null;
        renderuj();
    });

    document.getElementById('btn-garaz-tabor')?.addEventListener('click', (e) => {
        e.currentTarget.blur();
        przejdzDoEkranu('pojazdow');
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
