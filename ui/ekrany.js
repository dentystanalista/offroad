const EKRANY = {
    glowne: () => document.getElementById('menu-glowne'),
    terenow: () => document.getElementById('menu-terenow'),
    pojazdow: () => document.getElementById('menu-pojazdow'),
    gielda: () => document.getElementById('menu-gielda'),
    sklepu: () => document.getElementById('menu-sklepu'),
    garazu: () => document.getElementById('menu-garazu'),
	stacji: () => document.getElementById('menu-stacji'),
    instrukcji: () => document.getElementById('menu-instrukcji')
};

export function pokazEkran(nazwa) {
    for (const [klucz, pobierzEl] of Object.entries(EKRANY)) {
        const el = pobierzEl();
        if (!el) continue;
        el.classList.toggle('ukryte', klucz !== nazwa);
    }

    if (nazwa === 'sklepu' || nazwa === 'garazu' || nazwa === 'stacji' || nazwa === 'terenow' || nazwa === 'pojazdow' || nazwa === 'gielda') {
        window.dispatchEvent(new CustomEvent('gra:pytanie-stan'));
    }
}

// garaż, sklep i stacja wywołują window.pokazEkran(...) (nie importują tego modułu)
window.pokazEkran = pokazEkran;

window.addEventListener('gra:stan-gracza', (e) => {
    const bledy = e?.detail?.bledyKatalogu;
    if (Array.isArray(bledy) && bledy.length > 0) {
        for (const blad of bledy) {
            console.warn('[Katalog części]:', blad);
        }
    }
});
