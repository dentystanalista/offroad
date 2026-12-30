// Harness fizyki: uruchamia prawdziwy main.js w Node bez przeglądarki (atrapy DOM, grafiki i dźwięku; moduły logiki ładowane z dysku).
// Krok czasu jest stały (60 klatek/s), a Math.random podmieniany na deterministyczny, więc ten sam kod daje zawsze ten sam przebieg.
// Użycie: const h = await uruchom({ root, pojazd, teren, adres }); h.klawisz('ArrowRight', true); h.klatka(); h.migawka();
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const noop = () => {};
const atrapa = new Proxy(function () {}, { get: (_, k) => (k === 'then' ? undefined : atrapa), apply: () => atrapa, set: () => true });   // moduły rysujące: każda funkcja nic nie robi

function przeksztalc(kod) {
    return kod
        .replace(/^import\s+([\s\S]*?)\s+from\s+'([^']+)';?[ \t]*$/gm, (_, nazwy, sciezka) => {
            const n = nazwy.trim();
            if (n.startsWith('*')) return `const ${n.replace(/^\*\s*as\s+/, '')} = await __imp('${sciezka}');`;
            return `const ${n.replace(/\s+as\s+/g, ': ')} = await __imp('${sciezka}');`;
        })
        .replace(/import\.meta\.url/g, '__BAZA')
        .replace(/\bimport\((\w+)\)/g, '__impDyn($1)');
}

// Odcisk stanu fizyki nie obejmuje łańcuchów (1.4c): ich stan i parametry (klucze z „ancuch”) są pomijane, dzięki czemu odniesienie z 1.0 zostaje ważne. Testy łańcuchów czytają api.uszk.lancuchy wprost.
function bezLancuchow(u) { return { ...u, lancuchy: undefined, p: Object.fromEntries(Object.entries(u.p).filter(([k]) => !/ancuch/.test(k))) }; }
export function mulberry32(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// pojazdyZrodlo: folder z zamrożonymi plikami pojazdów <id>/pojazd.json (domyślnie tests/dane/pojazdy-1.0, jeśli istnieje), żeby strojenie JSON-ów
// w grze nie psuło testów regresji. null = pojazdy prosto z folderu gry (root/pojazdy).
export async function uruchom({ root, adres = '?nowyzapis&odblokuj', pojazd = null, teren = null, ziarno = 1, trasaStartowa = false, pojazdyZrodlo } = {}) {
    root = path.resolve(root);
    if (pojazdyZrodlo === undefined) { const d = path.join(root, 'tests', 'dane', 'pojazdy-1.0'); pojazdyZrodlo = fs.existsSync(d) ? d : null; }
    Math.random = mulberry32(ziarno);
    let zrodlo = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
    if (!trasaStartowa) zrodlo = zrodlo.replace(/\/\/ <trasa-startowa>[\s\S]*?\/\/ <\/trasa-startowa>/, '');   // testy jeżdżą po terenie wskazanym w scenariuszu, nie po trasie startowej gry
    const kod = przeksztalc(zrodlo);
    const bazaUrl = pathToFileURL(path.join(root, 'main.js')).href;
    const stubDlaSciezki = (p) => /^\.\/(render|ui)\//.test(p) || ['./interface.js', './dzwiek.js'].includes(p);
    const imp = async (p) => (stubDlaSciezki(p) ? atrapa : import(new URL(p, bazaUrl).href));
    const obsluga = {};
    const okno = {
        localStorage: (() => { const d = {}; return { d, getItem: (k) => (k in d ? d[k] : null), setItem: (k, v) => { d[k] = String(v); }, removeItem: (k) => { delete d[k]; } }; })(),
        addEventListener: (n, f) => { (obsluga[n] = obsluga[n] || []).push(f); },
        removeEventListener: (n, f) => { obsluga[n] = (obsluga[n] || []).filter((x) => x !== f); },
        dispatchEvent: (e) => { for (const f of [...(obsluga[e.type] || [])]) f(e); return true; }
    };
    class Obraz { constructor() { this.complete = true; this.src = ''; this.naturalWidth = 100; this.naturalHeight = 100; } }
    const dokument = { getElementById: () => ({ width: 800, height: 500, getContext: () => atrapa }), createElement: () => ({ click: noop, remove: noop }), body: { appendChild: noop } };
    const fetchAtrapa = async (u) => {
        const s = typeof u === 'string' ? u : u.href;
        let plik; try { plik = s.startsWith('file:') ? new URL(s) : new URL(s, bazaUrl); } catch (e) { return { ok: false, status: 404 }; }
        let p = decodeURIComponent(plik.pathname);
        const mp = /\/pojazdy\/([^/]+)\/pojazd\.json$/.exec(p);
        if (pojazdyZrodlo && mp) { const zamrozony = path.join(pojazdyZrodlo, mp[1], 'pojazd.json'); if (fs.existsSync(zamrozony)) p = zamrozony; }
        if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) return { ok: false, status: 404 };
        const t = fs.readFileSync(p, 'utf8');
        return { ok: true, status: 200, json: async () => JSON.parse(t), text: async () => t };
    };
    const fetchPrzedtem = globalThis.fetch; globalThis.fetch = fetchAtrapa;   // moduły (pojazd.js) wołają globalny fetch
    let raf = null, t = 0;
    const wyciszone = { log: console.log, warn: console.warn, error: console.error };
    console.warn = noop; console.error = noop; console.log = noop;
    const dodatek = `
;const _t = (f) => { try { return f(); } catch (e) { return undefined; } };   // starsze wersje main.js (porównania A/B) nie mają funkcji 1.5b/1.5c
return { przyczepa: _t(() => przyczepa), wczytajDanePrzyczepy: _t(() => wczytajDanePrzyczepy), przelaczPrzyczepe: _t(() => przelaczPrzyczepe), opis: () => opisPojazduAkt, krokKola: _t(() => krokKola), ctxKolFizyki: _t(() => ctxKolFizyki), calkujCialo: _t(() => calkujCialo), auto, kola, obc, obrys: () => obrysNadwozia, s: statystykiAuta, prz: przekladnia, uszk, obc, gracz: stan, restart: _t(() => restartGry), kontekstKol: _t(() => kontekstKol), synchronizujPrzyczepe: _t(() => synchronizujPrzyczepe), daneModeli: _t(() => daneModeli), katalogCzesci: _t(() => katalogCzesci),
    get stan() { return stanGry; }, set stan(v) { stanGry = v; }, powod: () => powodKonca, limit: () => limitObrotow,
    ustawTeren(mod) { aktualnyWysokoscTerenu = mod.wysokoscTerenu; ustawMetadaneTerenu(mod); przygotujTerenBezpiecznie(); },
    folder: () => aktualnyPojazd.folder, paliwo: () => paliwoStan, silnik: () => ({ moment: momentSilnika, skrzynia, konfPaliwa: paliwoStan.konf }),
    obrys: () => obrysNadwozia, przeswit: () => przeswitZmierzony(), wnikanie: () => nadwozieWynik.maxWnikanie, get kolizjeNadwozia() { return nadwozieKolizje; }, set kolizjeNadwozia(v) { nadwozieKolizje = v; } };`;
    const f = new AsyncFunction('document', 'window', 'requestAnimationFrame', 'performance', 'Image', 'fetch', 'location', 'CustomEvent', '__imp', '__impDyn', '__BAZA', kod + dodatek);
    const api = await f(dokument, okno, (fn) => { raf = fn; }, { now: () => 0 }, Obraz, fetchAtrapa,
        { search: adres, pathname: '/index.html', assign: noop }, CustomEvent, imp, (p) => import(new URL(p, bazaUrl).href), bazaUrl);
    const tick = () => new Promise((r) => setTimeout(r, 2));
    const h = {
        api, okno, wyciszone,
        klawisz: (k, w, sh) => { for (const fn of [...(obsluga[w ? 'keydown' : 'keyup'] || [])]) fn({ key: k, shiftKey: !!sh, preventDefault: noop, repeat: false }); },
        zdarzenie: (n, detail) => okno.dispatchEvent(new CustomEvent(n, { detail })),
        czekaj: async (n = 5) => { for (let i = 0; i < n; i++) await tick(); },
        klatka: (n = 1) => { for (let i = 0; i < n; i++) { t += 1000 / 60; const fn = raf; raf = null; if (fn) fn(t); } },
        get stan() { return api.stan; },
        migawka: () => JSON.stringify({ a: licz(api.auto), k: api.kola.map((k) => { const r = licz(k); delete r.drganiaPx; return r; }),   // drganiaPx (1.4d) to nowe pole, bez łańcucha zawsze 0: poza odciskiem, żeby odniesienie z 1.0 pozostało ważne
         p: licz(api.prz), u: bezLancuchow(api.uszk), pal: licz(api.paliwo()) }),
        koniec: () => { globalThis.fetch = fetchPrzedtem; console.warn = wyciszone.warn; console.error = wyciszone.error; console.log = wyciszone.log; }
    };
    h.klatka(); await h.czekaj();
    if (pojazd && pojazd !== api.folder()) { h.zdarzenie('gra:wybierz-pojazd', { folder: pojazd }); await h.czekaj(20); if (api.folder() !== pojazd) throw new Error('Nie udało się wybrać pojazdu ' + pojazd); }
    if (teren) { const mod = await import(pathToFileURL(path.resolve(teren)).href); api.ustawTeren(mod); }
    h.zdarzenie('gra:nowa'); await h.czekaj();
    return h;
}
const licz = (o) => { const r = {}; for (const k of Object.keys(o)) { const v = o[k]; if (typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string') r[k] = v; } return r; };
