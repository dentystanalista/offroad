// ui/modele.js – opisy modeli pojazdów i przyczep do kart (Tabor, Giełda): miniatura i krótkie tagi z plików pojazdy/<id>/pojazd.json i przyczepy/<id>/przyczepa.json.
// Rdzeń stanu gracza nie zna plików, więc UI pobiera je sam (jak dawne karty wyboru auta). Wynik jest buforowany; brak pliku = karta bez miniatury i tagów.
const bufor = new Map();   // 'pojazd:samurai' → Promise<{ miniatura, tagi: [{ tekst, akcent }], opis }>

const kg = (n) => `${Math.round(n).toLocaleString('pl-PL')} kg`;

function tagiPojazdu(d) {
    const tagi = [];
    if (d.pojazd && typeof d.pojazd.masa === 'number') tagi.push({ tekst: kg(d.pojazd.masa * 171) });
    if (d.naped) {
        const tyl = Number(d.naped.rozdzialNapeduTyl) || 0, przod = Number(d.naped.rozdzialNapeduPrzod) || 0;
        tagi.push({ tekst: tyl > 0 && przod === 0 ? 'Napęd: tył' : (przod > 0 && tyl === 0 ? 'Napęd: przód' : '4×4') });
    }
    const biegi = d.skrzynia && Array.isArray(d.skrzynia.przelozeniaBiegow) ? d.skrzynia.przelozeniaBiegow.length : 1;
    tagi.push({ tekst: `${biegi} ${biegi === 1 ? 'bieg' : (biegi < 5 ? 'biegi' : 'biegów')}` });
    if (d.skrzynia && d.skrzynia.reduktor) tagi.push({ tekst: 'Reduktor', akcent: true });
    if (d.momentSilnika && Array.isArray(d.momentSilnika.punkty)) {
        let maxNm = 0; for (const p of d.momentSilnika.punkty) if (Array.isArray(p) && p[1] > maxNm) maxNm = p[1];
        if (maxNm > 0) tagi.push({ tekst: `${Math.round(maxNm)} Nm` });
        if (d.silnik && typeof d.silnik.maxPredkoscObwoduKola === 'number') tagi.push({ tekst: `Vmax ok. ${Math.round(d.silnik.maxPredkoscObwoduKola * 4.32)} km/h` });
    }
    return tagi;
}
function tagiPrzyczepy(d) {
    const tagi = [{ tekst: `DMC ${kg(d.dmcKg)}`, akcent: true }, { tekst: `własna ${kg(d.masaWlasnaKg)}` }];
    tagi.push({ tekst: d.zaczep && d.zaczep.typ === 'rolniczy' ? 'Zaczep rolniczy' : 'Zaczep kulowy' });
    tagi.push({ tekst: d.hamulce && d.hamulce.obecne ? 'Z hamulcami' : 'Bez hamulców' });
    if (d.zawieszenie) tagi.push({ tekst: d.zawieszenie.typ === 'resorowana' ? 'Resorowana' : 'Oś sztywna' });
    return tagi;
}

// rodzaj: 'pojazd' | 'przyczepa'. Zawsze zwraca obietnicę z obiektem (puste pola przy błędzie).
export function opisModelu(rodzaj, modelId) {
    const klucz = `${rodzaj}:${modelId}`;
    if (!bufor.has(klucz)) {
        const przyczepa = rodzaj === 'przyczepa';
        const folder = `${przyczepa ? 'przyczepy' : 'pojazdy'}/${encodeURIComponent(modelId)}`;
        bufor.set(klucz, (async () => {
            try {
                const r = await fetch(`${folder}/${przyczepa ? 'przyczepa' : 'pojazd'}.json`); if (!r.ok) throw new Error('HTTP ' + r.status);
                const d = await r.json(), plik = d.grafika && (d.grafika.podglad || d.grafika.nadwozie);
                return { miniatura: plik ? `${folder}/${plik}` : null, tagi: przyczepa ? tagiPrzyczepy(d) : tagiPojazdu(d), opis: d.opis || '' };
            } catch (_) { return { miniatura: null, tagi: [], opis: '' }; }
        })());
    }
    return bufor.get(klucz);
}

// Wypełnia kontenery karty (miniatura, tagi) po wczytaniu opisu; karta jest już w DOM, więc nic nie miga.
export function uzupelnijKarte(karta, rodzaj, modelId) {
    opisModelu(rodzaj, modelId).then((o) => {
        const mini = karta.querySelector('.karta-miniatura'), tagi = karta.querySelector('.karta-parametry'), opis = karta.querySelector('.karta-opis');
        if (mini && o.miniatura) { const img = document.createElement('img'); img.alt = ''; img.onload = () => { mini.innerHTML = ''; mini.appendChild(img); }; img.src = o.miniatura; }
        if (tagi) { tagi.innerHTML = ''; for (const t of o.tagi) { const s = document.createElement('span'); s.className = 'karta-tag' + (t.akcent ? ' akcent' : ''); s.textContent = t.tekst; tagi.appendChild(s); } }
        if (opis) opis.textContent = o.opis;
    });
}

export function elem(tag, klasa, tekst) { const e = document.createElement(tag); if (klasa) e.className = klasa; if (tekst !== undefined) e.textContent = tekst; return e; }
export const kwotaZl = (n) => Math.round(Number(n) || 0).toLocaleString('pl-PL') + ' zł';
// Nazwa pozycji taboru z numerem egzemplarza, np. „Suzuki Samurai #2”.
export const etykieta = (p) => `${p.nazwa || p.modelId} #${p.numer || 1}`;
export function zadanie(detail) { window.dispatchEvent(new CustomEvent('gra:zadanie', { detail })); }
export function karta(p, rodzaj) {   // szkielet karty: miniatura + treść; przyciski dokłada wywołujący
    const k = elem('div', 'tabor-karta'), mini = elem('div', 'karta-miniatura'), tresc = elem('div', 'karta-tresc');
    mini.appendChild(elem('span', 'karta-miniatura-fallback', rodzaj === 'przyczepa' ? 'PRZYCZEPA' : 'AUTO'));
    const w = elem('div', 'karta-tytul-wiersz'); w.appendChild(elem('span', 'karta-nazwa', etykieta(p))); tresc.appendChild(w);
    tresc.appendChild(elem('div', 'karta-opis')); tresc.appendChild(elem('div', 'karta-parametry'));
    k.appendChild(mini); k.appendChild(tresc);
    uzupelnijKarte(k, rodzaj, p.modelId);
    return { korzen: k, tresc };
}
