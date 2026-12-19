/* LDD English — Vocab Race bootstrap v23 · collision notices + scoring guard */
(function () {
    'use strict';

    const styles = [
        ['ldd-vocab-race-v5-style', 'ldd-vocab-race-v5.css?v=20260921-topic-lifecycle1-dk1'],
        ['ldd-vocab-race-v6-style', 'ldd-vocab-race-v6.css?v=20260919-21'],
        ['ldd-vocab-race-v7-style', 'ldd-vocab-race-v7.css?v=20260919-21'],
        ['ldd-vocab-race-v8-style', 'ldd-vocab-race-v8.css?v=20261220-game-width-v2'],
        ['ldd-vocab-race-v9-style', 'ldd-vocab-race-v9.css?v=20260919-21-dk1-fit1'],
        ['ldd-vocab-race-v10-motion-style', 'ldd-vocab-race-v10-motion.css?v=20261125-inner-ui1-dk1-end1'],
        ['ldd-game-setup-unified-style', 'ldd-game-setup-unified.css?v=20261220-cloud-reference1']
    ];

    styles.forEach(function (item) {
        if (document.getElementById(item[0])) return;
        const link = document.createElement('link');
        link.id = item[0];
        link.rel = 'stylesheet';
        link.href = item[1];
        document.head.appendChild(link);
    });

    if (!document.getElementById('ldd-vocab-race-v5-script')) {
        const core = document.createElement('script');
        core.id = 'ldd-vocab-race-v5-script';
        core.src = 'ldd-vocab-race-v5.js?v=20261219-solo-abandon1';
        core.defer = true;
        document.body.appendChild(core);
    }


    if (!document.getElementById('ldd-vocab-race-v11-script')) {
        const hostEnd = document.createElement('script');
        hostEnd.id = 'ldd-vocab-race-v11-script';
        hostEnd.src = 'ldd-vocab-race-v11.js?v=20261024-sync-egress1-dk1-exit1';
        hostEnd.defer = true;
        document.body.appendChild(hostEnd);
    }
})();