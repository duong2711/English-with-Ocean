(function () {
    'use strict';

    var root = document.documentElement;
    if (root.dataset.lddStreakFlame === 'loading' || root.dataset.lddStreakFlame === 'ready') return;
    root.dataset.lddStreakFlame = 'loading';

    // Vector SVG stays sharp at every display size; no small raster/WebP frames.
    var svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 48">
  <defs>
    <linearGradient id="outer" x1="20" y1="5" x2="20" y2="44" gradientUnits="userSpaceOnUse">
      <stop stop-color="#ffd16e"/><stop offset=".48" stop-color="#f47b35"/><stop offset="1" stop-color="#d94825"/>
    </linearGradient>
    <linearGradient id="tongue" x1="20" y1="10" x2="20" y2="38" gradientUnits="userSpaceOnUse">
      <stop stop-color="#ffe09a"/><stop offset="1" stop-color="#ff873b"/>
    </linearGradient>
    <linearGradient id="core" x1="20" y1="20" x2="20" y2="41" gradientUnits="userSpaceOnUse">
      <stop stop-color="#fff8c8"/><stop offset="1" stop-color="#ffc34d"/>
    </linearGradient>
  </defs>
  <path d="M20 44C12 44 5.5 38.5 5.5 30.5C5.5 24 10 18 15.5 11.5C14.5 19 18 23 20 26C23.2 20 24 13 21.8 5C28.8 14 34.5 22.5 34.5 30.5C34.5 38.5 28 44 20 44Z" fill="url(#outer)">
    <animate attributeName="opacity" values="1;.94;1" dur="1.15s" repeatCount="indefinite"/>
  </path>
  <path d="M12 36C8 31 9 24 15 15C14 22 18 26 16.5 31C16 33 14 36 12 36Z" fill="url(#tongue)">
    <animate attributeName="d" dur=".82s" begin="-.19s" repeatCount="indefinite" calcMode="spline" keyTimes="0;0.27;0.58;0.82;1" keySplines=".42 0 .58 1;.42 0 .58 1;.42 0 .58 1;.42 0 .58 1" values="M12 36C8 31 9 24 15 15C14 22 18 26 16.5 31C16 33 14 36 12 36Z;M12 36C7 30 10 21 16.5 10C15 21 19 25 17 31C16.5 33.5 14 36 12 36Z;M12 36C9 32 8.5 26 14 18C13.5 24 17.5 27.5 16.5 32C16 34 14 36 12 36Z;M12 36C8.5 31 9.5 23 15 13C14.5 22.5 18 26 16.5 31C16 33.2 14 36 12 36Z;M12 36C8 31 9 24 15 15C14 22 18 26 16.5 31C16 33 14 36 12 36Z"/>
  </path>
  <path d="M25 36C22 31 23.5 24 29 16C27 23 32.5 27 29 32.5C28 34 27 36 25 36Z" fill="#ff9b40">
    <animate attributeName="d" dur=".96s" begin="-.53s" repeatCount="indefinite" calcMode="spline" keyTimes="0;0.27;0.58;0.82;1" keySplines=".42 0 .58 1;.42 0 .58 1;.42 0 .58 1;.42 0 .58 1" values="M25 36C22 31 23.5 24 29 16C27 23 32.5 27 29 32.5C28 34 27 36 25 36Z;M25 36C21 30 24 21.5 30.5 11C28 22 34 26 30 32C29 34 27 36 25 36Z;M25 36C23 32 22 26 28 18C27 24 31 28 29 33C28 34.5 27 36 25 36Z;M25 36C21.5 31 23 23 29.5 13C27.5 22.5 33 27 29.5 32.5C28.5 34.2 27 36 25 36Z;M25 36C22 31 23.5 24 29 16C27 23 32.5 27 29 32.5C28 34 27 36 25 36Z"/>
  </path>
  <path d="M20 40C15 40 13 36 14 32C15 28 18 25 19 21C20 26 24 29 25 33C26 37 23 40 20 40Z" fill="url(#core)">
    <animate attributeName="d" dur=".76s" begin="-.31s" repeatCount="indefinite" calcMode="spline" keyTimes="0;0.27;0.58;0.82;1" keySplines=".42 0 .58 1;.42 0 .58 1;.42 0 .58 1;.42 0 .58 1" values="M20 40C15 40 13 36 14 32C15 28 18 25 19 21C20 26 24 29 25 33C26 37 23 40 20 40Z;M20 40C15.5 40 13.5 36.5 14.5 32.5C15.5 28.5 18.5 25 19.5 21.5C20 26.5 23.5 29.5 24.5 33C25.5 37 23 40 20 40Z;M20 40C15 40 13 36 14 32C15 28 18 24 19 20C20.5 26 24 29 25 33C26 37 23 40 20 40Z;M20 40C15.5 40 13.5 36 14.5 32C15.5 28 18 25 19.5 21C20 26 23.5 29.5 24.5 33C25.5 37 23 40 20 40Z;M20 40C15 40 13 36 14 32C15 28 18 25 19 21C20 26 24 29 25 33C26 37 23 40 20 40Z"/>
  </path>
  <path d="M20 37C18.2 37 16.9 35.5 17.3 33.7C17.6 32 19 30.8 19.8 29.2C21 31 22.8 32.4 22.6 34.4C22.4 36.1 21.3 37 20 37Z" fill="#fff8d2" opacity=".78"/>
</svg>`;

    try {
        // Respect reduced-motion preferences by freezing the SVG at its first frame.
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            svg = svg.replace(/<animate\\b[^>]*\\/>/g, '');
        }
        var dataUrl = 'url("data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.trim()) + '")';
        root.style.setProperty('--ldd-streak-flame-url', dataUrl);
        root.dataset.lddStreakFlame = 'ready';
    } catch (error) {
        root.dataset.lddStreakFlame = 'failed';
        console.warn('[LDD Day Streak] Could not initialize the vector flame.', error);
    }
})();
