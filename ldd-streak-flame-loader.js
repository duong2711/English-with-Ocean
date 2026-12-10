(function () {
    'use strict';
    var root = document.documentElement;
    if (root.dataset.lddStreakFlame === 'loading' || root.dataset.lddStreakFlame === 'ready') return;
    root.dataset.lddStreakFlame = 'loading';
    var base = 'https://raw.githubusercontent.com/duong2711/English-with-Ocean/main/assets/streak-flame/';
    var files = ['part-01.bin', 'part-02.bin', 'part-03.bin'];
    Promise.all(files.map(function (file) {
        return fetch(base + file).then(function (response) {
            if (!response.ok) throw new Error('Flame asset part unavailable: ' + response.status);
            return response.arrayBuffer();
        });
    })).then(function (parts) {
        var total = parts.reduce(function (sum, part) { return sum + part.byteLength; }, 0);
        var bytes = new Uint8Array(total);
        var offset = 0;
        parts.forEach(function (part) {
            bytes.set(new Uint8Array(part), offset);
            offset += part.byteLength;
        });
        var blob = new Blob([bytes], { type: 'image/webp' });
        var objectUrl = URL.createObjectURL(blob);
        root.style.setProperty('--ldd-streak-flame-url', 'url("' + objectUrl + '")');
        root.dataset.lddStreakFlame = 'ready';
    }).catch(function (error) {
        root.dataset.lddStreakFlame = 'failed';
        console.warn('[LDD Day Streak] Could not load the flame animation.', error);
    });
})();
