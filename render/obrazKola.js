function narysujObrazKola(r, obrot) {
    ctx.rotate(obrot);
    if (imgKolo.complete) {
        ctx.drawImage(imgKolo, -r, -r, r * 2, r * 2);
    } else {
        // Bezpiecznik: jeśli obrazek się jeszcze nie wczytał, rysujemy czarne kółko awaryjne
        ctx.fillStyle = '#222';
        ctx.beginPath(); ctx.arc(0, 0, r, 0, 2 * Math.PI); ctx.fill();
    }
}