// Rozmiar ekranu gry (canvas) i miejsce auta na nim: JEDNO źródło prawdy (index.html ma te same wartości w atrybutach <canvas>, pilnuje tego tests/ekran.test.mjs).
export const EKRAN_SZEROKOSC = 1000;
export const EKRAN_WYSOKOSC = 680;
export const AUTO_EKRAN_X = 400;                                    // auto stoi na ekranie w x = 400 (świat przesuwa się, nie auto); przed autem widać więc EKRAN_SZEROKOSC − 400 px trasy
export const WIDOK_PRZED_AUTEM = EKRAN_SZEROKOSC - AUTO_EKRAN_X;     // px świata widoczne przed autem
