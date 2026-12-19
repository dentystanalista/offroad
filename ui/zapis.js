// ui/zapis.js – eksport i import zapisu gry (DOM). Logika (format, migracja, walidacja) jest w stanGracza.js, a podmiana stanu w main.js;
// ten moduł tylko obsługuje przyciski w menu głównym, pobieranie pliku i wybór pliku do wczytania.
// Zdarzenia: UI → 'gra:eksport-zapisu' / 'gra:import-zapisu' { tekst }; rdzeń → 'gra:zapis-plik' { nazwa, tekst }, 'gra:zapis-wynik' { ok, tekst }.
export function inicjalizujZapis() {
    const btnEksport = document.getElementById('btn-zapis-eksport');
    const btnImport = document.getElementById('btn-zapis-import');
    const plik = document.getElementById('zapis-plik');
    const komunikat = document.getElementById('zapis-komunikat');
    if (!btnEksport || !btnImport || !plik) return;
    const pokaz = (tekst, blad) => { if (komunikat) { komunikat.textContent = tekst || ''; komunikat.classList.toggle('blad', !!blad); } };

    btnEksport.addEventListener('click', () => { pokaz(''); window.dispatchEvent(new CustomEvent('gra:eksport-zapisu')); });
    btnImport.addEventListener('click', () => { pokaz(''); plik.value = ''; plik.click(); });
    plik.addEventListener('change', async () => {
        const f = plik.files && plik.files[0]; if (!f) return;
        if (f.size > 5 * 1024 * 1024) { pokaz('Plik jest zbyt duży na zapis gry.', true); return; }
        let tekst; try { tekst = await f.text(); } catch (e) { pokaz('Nie udało się odczytać pliku.', true); return; }
        window.dispatchEvent(new CustomEvent('gra:import-zapisu', { detail: { tekst, nazwa: f.name } }));
    });

    window.addEventListener('gra:zapis-plik', (e) => {
        const { nazwa, tekst } = e.detail || {};
        const url = URL.createObjectURL(new Blob([tekst], { type: 'application/json' }));
        const a = document.createElement('a'); a.href = url; a.download = nazwa || 'autko-zapis.json';
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
        pokaz('Zapis wyeksportowany do pliku ' + (nazwa || 'autko-zapis.json') + '.');
    });
    window.addEventListener('gra:zapis-wynik', (e) => pokaz((e.detail || {}).tekst || '', !(e.detail || {}).ok));
    window.addEventListener('gra:zapis-potwierdz', (e) => {
        // rdzeń pyta, czy nadpisać bieżący zapis wczytywanym; odpowiedź: 'gra:zapis-potwierdzono'
        const d = e.detail || {};
        const ok = window.confirm(`Wczytać zapis z pliku?\n\nPojazdów: ${d.pojazdy}, monet: ${d.monety}.\nObecny postęp zostanie zastąpiony (jego kopia zapasowa zostaje w przeglądarce).` + (d.ostrzezenia && d.ostrzezenia.length ? '\n\nUwaga: ' + d.ostrzezenia.join(' ') : ''));
        window.dispatchEvent(new CustomEvent('gra:zapis-potwierdzono', { detail: { ok } }));
    });
}
