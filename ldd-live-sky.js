/* LDD English — live day/night sky background for study cards.
   Independent implementation inspired by the Live Window concept.
   No third-party runtime, weather API, or remote image requests. */
(function () {
    'use strict';

    const SUPABASE_URL = 'https://ywqbaksmmtvwbojcgsdd.supabase.co';
    const SUPABASE_REF = 'ywqbaksmmtvwbojcgsdd';
    const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl3cWJha3NtbXR2d2JvamNnc2RkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIxNjc3NTAsImV4cCI6MjA5Nzc0Mzc1MH0.vhgt7cB6w2elm-MXY57U_wJtYkJQHDFAEsJwAArOjhQ';
    const TEACHER_ID = 'b30200bf-9cb9-4d95-93c7-d710545946cd';
    const TEACHER_EMAIL = 'lddbaiu@gmail.com';
    const SETTING_KEY = 'live_sky_background';
    const TIME_ZONE = 'Asia/Ho_Chi_Minh';
    const LATITUDE = 10.8231;
    const LONGITUDE = 106.6297;
    const UTC_OFFSET_HOURS = 7;
    const CANVAS_WIDTH = 2200;
    const CANVAS_HEIGHT = 1000;
    const DAY_MS = 86400000;
    const DEFAULT_CROP = Object.freeze({ x: 50, y: 32, zoom: 1 });

    let crop = normalizeCrop(DEFAULT_CROP);
    let editor = null;
    let editorRecord = null;
    let editorTarget = null;
    let draft = null;
    let cards = new Map();
    // Detached cards must not keep their 2200x1000 canvas alive via the active map.
    // Weak records allow the same DOM node to be reattached without duplicating its scene.
    const cardRecords = new WeakMap();
    let observer = null;
    let frameId = 0;
    let previousFrame = 0;
    // Cards that are on screen are tracked so the paint loop can sleep when
    // nothing is visible. Without IntersectionObserver every card counts as
    // visible and the original per-frame layout check stays in charge.
    let visibilityObserver = null;
    const visibilityRecords = new WeakMap();
    let cachedSolarDay = '';
    let cachedSolar = null;
    let teacherState = false;

    function clamp(value, min, max) {
        return Math.min(max, Math.max(min, Number(value) || 0));
    }

    function normalizeCrop(value) {
        const source = value && typeof value === 'object' ? value : DEFAULT_CROP;
        return {
            x: clamp(source.x, 0, 100),
            y: clamp(source.y, 0, 100),
            zoom: clamp(source.zoom, 1, 1.7)
        };
    }

    function getTeacherSession() {
        const storageKey = 'sb-' + SUPABASE_REF + '-auth-token';
        const stores = ['localStorage', 'sessionStorage'];
        for (const storeName of stores) {
            let raw = null;
            try {
                const store = window[storeName];
                raw = store ? JSON.parse(store.getItem(storageKey) || 'null') : null;
            } catch (_) {
                continue;
            }

            const candidates = Array.isArray(raw)
                ? raw
                : [raw, raw && raw.currentSession, raw && raw.session];
            for (const session of candidates) {
                if (!session || !session.access_token) continue;
                try {
                    const tokenParts = session.access_token.split('.');
                    if (tokenParts.length < 2) continue;
                    const part = tokenParts[1].replace(/-/g, '+').replace(/_/g, '/');
                    const payload = JSON.parse(window.atob(part.padEnd(Math.ceil(part.length / 4) * 4, '=')));
                    const email = String((session.user && session.user.email) || payload.email || '').trim().toLowerCase();
                    const id = String((session.user && session.user.id) || payload.sub || '').trim();
                    if (id === TEACHER_ID && email === TEACHER_EMAIL) {
                        return { token: session.access_token, id: id };
                    }
                } catch (_) {
                    // Ignore malformed or stale entries and check the other storage location.
                }
            }
        }
        return null;
    }

    function getLocalDateParts(date) {
        const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: TIME_ZONE,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        }).formatToParts(date);
        const values = {};
        parts.forEach(part => { if (part.type !== 'literal') values[part.type] = Number(part.value); });
        return values;
    }

    function normalizeDegrees(value) {
        return ((value % 360) + 360) % 360;
    }

    function normalizeHours(value) {
        return ((value % 24) + 24) % 24;
    }

    // NOAA's sunrise/sunset approximation, converted to a real UTC timestamp
    // for the current Vietnam calendar date.
    function getSunTimes(date) {
        const parts = getLocalDateParts(date || new Date());
        const year = parts.year;
        const month = parts.month;
        const day = parts.day;
        const dayOfYear = Math.floor((Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 0)) / DAY_MS);
        const latitudeRad = LATITUDE * Math.PI / 180;
        const longitudeHour = LONGITUDE / 15;

        function calculate(isSunrise) {
            const approximate = dayOfYear + ((isSunrise ? 6 : 18) - longitudeHour) / 24;
            const meanAnomaly = 0.9856 * approximate - 3.289;
            const trueLongitude = normalizeDegrees(
                meanAnomaly +
                1.916 * Math.sin(meanAnomaly * Math.PI / 180) +
                0.020 * Math.sin(2 * meanAnomaly * Math.PI / 180) +
                282.634
            );
            let rightAscension = normalizeDegrees(
                Math.atan(0.91764 * Math.tan(trueLongitude * Math.PI / 180)) * 180 / Math.PI
            );
            rightAscension += Math.floor(trueLongitude / 90) * 90 - Math.floor(rightAscension / 90) * 90;
            rightAscension /= 15;

            const sinDeclination = 0.39782 * Math.sin(trueLongitude * Math.PI / 180);
            const cosDeclination = Math.cos(Math.asin(sinDeclination));
            const cosHourAngle = (
                Math.cos(90.833 * Math.PI / 180) -
                sinDeclination * Math.sin(latitudeRad)
            ) / (cosDeclination * Math.cos(latitudeRad));

            if (cosHourAngle > 1 || cosHourAngle < -1) return null;

            let hourAngle = Math.acos(cosHourAngle) * 180 / Math.PI;
            if (isSunrise) hourAngle = 360 - hourAngle;
            hourAngle /= 15;

            const localMeanTime = hourAngle + rightAscension - 0.06571 * approximate - 6.622;
            const utcHours = normalizeHours(localMeanTime - longitudeHour);
            const localHours = normalizeHours(utcHours + UTC_OFFSET_HOURS);
            const localMidnightAsUtc = Date.UTC(year, month - 1, day) - UTC_OFFSET_HOURS * 3600000;
            return localMidnightAsUtc + localHours * 3600000;
        }

        return {
            dayKey: year + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0'),
            sunrise: calculate(true),
            sunset: calculate(false)
        };
    }

    function getMoonPhase(dateOrTimestamp) {
        const knownNewMoon = Date.UTC(2000, 0, 6, 18, 14);
        const synodicMonth = 29.530588853 * DAY_MS;
        // drawSky uses numeric Date.now() timestamps; accept those as well as Date objects.
        const timestamp = dateOrTimestamp instanceof Date
            ? dateOrTimestamp.getTime()
            : new Date(dateOrTimestamp == null ? Date.now() : dateOrTimestamp).getTime();
        if (!Number.isFinite(timestamp)) return 0;
        return ((timestamp - knownNewMoon) / synodicMonth % 1 + 1) % 1;
    }

    const PALETTES = {
        night: { top: '#07152e', upper: '#14294a', lower: '#283e63', horizon: '#53627c', glow: '#536b98' },
        dawn: { top: '#24466f', upper: '#6d7194', lower: '#e18a84', horizon: '#ffc69a', glow: '#ffb37b' },
        day: { top: '#2475b8', upper: '#55a3d5', lower: '#a9d8ec', horizon: '#d7edf0', glow: '#ffe4ab' },
        dusk: { top: '#29365f', upper: '#745078', lower: '#d47c77', horizon: '#f7b18b', glow: '#ff9d69' }
    };

    function hexRgb(hex) {
        const value = hex.replace('#', '');
        return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
    }

    function mixHex(a, b, amount) {
        const left = hexRgb(a);
        const right = hexRgb(b);
        const t = clamp(amount, 0, 1);
        return '#' + left.map((value, index) =>
            Math.round(value + (right[index] - value) * t).toString(16).padStart(2, '0')
        ).join('');
    }

    function mixPalette(a, b, amount) {
        const result = {};
        Object.keys(a).forEach(key => { result[key] = mixHex(a[key], b[key], amount); });
        return result;
    }

    function getCurrentPalette(now, solar) {
        if (!solar || solar.sunrise == null || solar.sunset == null) return PALETTES.night;
        const sunrise = solar.sunrise;
        const sunset = solar.sunset;
        const minutesToRise = (now - sunrise) / 60000;
        const minutesToSet = (sunset - now) / 60000;
        if (now < sunrise) {
            return mixPalette(PALETTES.night, PALETTES.dawn, clamp((minutesToRise + 105) / 105, 0, 1));
        }
        if (now < sunrise + 65 * 60000) {
            return mixPalette(PALETTES.dawn, PALETTES.day, clamp((now - sunrise) / (65 * 60000), 0, 1));
        }
        if (minutesToSet >= 95) return PALETTES.day;
        if (now <= sunset) {
            return mixPalette(PALETTES.day, PALETTES.dusk, clamp((95 - minutesToSet) / 95, 0, 1));
        }
        return mixPalette(PALETTES.dusk, PALETTES.night, clamp((now - sunset) / (105 * 60000), 0, 1));
    }

    function getSolarSnapshot(now) {
        const date = getLocalDateParts(now);
        const dayKey = date.year + '-' + date.month + '-' + date.day;
        if (dayKey !== cachedSolarDay || !cachedSolar) {
            cachedSolar = getSunTimes(now);
            cachedSolarDay = dayKey;
        }
        return cachedSolar;
    }

    function roundedRectPath(ctx, x, y, width, height, radius) {
        const r = Math.min(radius, width / 2, height / 2);
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + width, y, x + width, y + height, r);
        ctx.arcTo(x + width, y + height, x, y + height, r);
        ctx.arcTo(x, y + height, x, y, r);
        ctx.arcTo(x, y, x + width, y, r);
        ctx.closePath();
    }

    function drawCloud(ctx, x, y, scale, alpha) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = 'rgba(247,251,255,.82)';
        ctx.beginPath();
        ctx.ellipse(x, y, 54 * scale, 17 * scale, 0, 0, Math.PI * 2);
        ctx.ellipse(x - 29 * scale, y + 3 * scale, 28 * scale, 13 * scale, 0, 0, Math.PI * 2);
        ctx.ellipse(x + 24 * scale, y - 9 * scale, 30 * scale, 20 * scale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    function drawHill(ctx, y, amplitude, color, phase, width, height) {
        ctx.beginPath();
        ctx.moveTo(0, height);
        ctx.lineTo(0, y);
        for (let x = 0; x <= width; x += 18) {
            const t = x / width;
            const wave = Math.sin(t * Math.PI * 2.2 + phase) * amplitude +
                Math.sin(t * Math.PI * 5.1 + phase * 1.7) * amplitude * 0.27;
            ctx.lineTo(x, y + wave);
        }
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
    }

    function drawSky(ctx, now) {
        const width = CANVAS_WIDTH;
        const height = CANVAS_HEIGHT;
        const solar = getSolarSnapshot(now);
        const palette = getCurrentPalette(now, solar);
        ctx.clearRect(0, 0, width, height);

        const sky = ctx.createLinearGradient(0, 0, 0, height * 0.67);
        sky.addColorStop(0, palette.top);
        sky.addColorStop(0.39, palette.upper);
        sky.addColorStop(0.76, palette.lower);
        sky.addColorStop(1, palette.horizon);
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, width, height);

        const progress = solar.sunrise != null && solar.sunset != null
            ? clamp((now - solar.sunrise) / (solar.sunset - solar.sunrise), 0, 1)
            : 0;
        const daylight = solar.sunrise != null && solar.sunset != null &&
            now >= solar.sunrise && now <= solar.sunset
            ? Math.max(0, Math.sin(Math.PI * progress))
            : 0;
        const starsAlpha = clamp(1 - daylight * 1.35, 0, 1);
        if (starsAlpha > 0.015) {
            for (let i = 0; i < STAR_POINTS.length; i++) {
                const star = STAR_POINTS[i];
                const twinkle = 0.72 + 0.28 * Math.sin(now / (900 + star.seed * 500) + star.seed * 18);
                ctx.globalAlpha = starsAlpha * star.alpha * twinkle;
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(star.x * width, star.y * height, star.radius, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = 1;
        }

        if (solar.sunrise != null && solar.sunset != null) {
            const rawProgress = (now - solar.sunrise) / (solar.sunset - solar.sunrise);
            if (rawProgress > -0.04 && rawProgress < 1.04) {
                const p = clamp(rawProgress, 0, 1);
                const sunX = width * (0.09 + p * 0.82);
                const sunY = height * (0.50 - Math.sin(Math.PI * p) * 0.075);
                const edgeFade = clamp((rawProgress + 0.04) / 0.09) * clamp((1.04 - rawProgress) / 0.09);
                const glow = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, 210);
                glow.addColorStop(0, 'rgba(255,231,177,.55)');
                glow.addColorStop(0.28, 'rgba(255,190,132,.23)');
                glow.addColorStop(1, 'rgba(255,177,122,0)');
                ctx.globalAlpha = edgeFade;
                ctx.fillStyle = glow;
                ctx.fillRect(sunX - 220, sunY - 220, 440, 440);
                ctx.beginPath();
                ctx.arc(sunX, sunY, 43, 0, Math.PI * 2);
                ctx.fillStyle = daylight > 0.2 ? '#fff0bf' : '#ffd7a1';
                ctx.shadowColor = 'rgba(255,205,143,.8)';
                ctx.shadowBlur = 34;
                ctx.fill();
                ctx.shadowBlur = 0;
                ctx.globalAlpha = 1;
            }
        }

        const moonPhase = getMoonPhase(now);
        const isNight = !solar.sunrise || !solar.sunset || now < solar.sunrise - 35 * 60000 || now > solar.sunset + 35 * 60000;
        if (isNight) {
            const moonX = width * (0.72 + 0.06 * Math.sin(now / DAY_MS * Math.PI * 2));
            const moonY = height * 0.405;
            const radius = 35;
            ctx.save();
            ctx.shadowColor = 'rgba(220,235,255,.5)';
            ctx.shadowBlur = 28;
            ctx.fillStyle = '#f1edda';
            ctx.beginPath();
            ctx.arc(moonX, moonY, radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            const illumination = (1 - Math.cos(moonPhase * Math.PI * 2)) / 2;
            const shadowOffset = (1 - illumination * 2) * radius;
            ctx.fillStyle = palette.upper;
            ctx.beginPath();
            ctx.arc(moonX + shadowOffset, moonY, radius * 1.04, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        const cloudAlpha = 0.08 + daylight * 0.22 + (palette === PALETTES.dawn || palette === PALETTES.dusk ? 0.12 : 0);
        const drift = (now / 95000) % 1;
        drawCloud(ctx, width * ((0.12 + drift * 0.72) % 1), height * 0.365, 1.02, cloudAlpha);
        drawCloud(ctx, width * ((0.57 + drift * 0.48) % 1), height * 0.435, 0.72, cloudAlpha * 0.72);

        const horizonGlow = ctx.createLinearGradient(0, height * 0.47, 0, height * 0.62);
        horizonGlow.addColorStop(0, 'rgba(255,221,183,0)');
        horizonGlow.addColorStop(0.78, 'rgba(255,211,178,.16)');
        horizonGlow.addColorStop(1, 'rgba(255,211,178,0)');
        ctx.fillStyle = horizonGlow;
        ctx.fillRect(0, height * 0.45, width, height * 0.2);

        drawHill(ctx, height * 0.565, height * 0.018, 'rgba(45,70,91,.64)', 1.2, width, height);
        drawHill(ctx, height * 0.59, height * 0.022, 'rgba(24,56,67,.75)', 2.8, width, height);

        const lake = ctx.createLinearGradient(0, height * 0.61, 0, height * 0.9);
        lake.addColorStop(0, 'rgba(35,76,91,.56)');
        lake.addColorStop(1, 'rgba(8,27,48,.9)');
        ctx.fillStyle = lake;
        ctx.fillRect(0, height * 0.61, width, height * 0.4);

        ctx.globalAlpha = 0.16 + daylight * 0.16;
        for (let i = 0; i < 34; i++) {
            const y = height * (0.64 + i * 0.006);
            const lineWidth = width * (0.12 + ((i * 17) % 29) / 100);
            const x = ((i * 83 + now / 500) % (width + lineWidth)) - lineWidth / 2;
            ctx.fillStyle = i % 3 === 0 ? '#ffe4bd' : '#a6d8e7';
            ctx.fillRect(x, y, lineWidth, 2 + (i % 3));
        }
        ctx.globalAlpha = 1;

        const vignette = ctx.createLinearGradient(0, 0, width, 0);
        vignette.addColorStop(0, 'rgba(3,12,29,.25)');
        vignette.addColorStop(0.32, 'rgba(3,12,29,.02)');
        vignette.addColorStop(0.68, 'rgba(3,12,29,.02)');
        vignette.addColorStop(1, 'rgba(3,12,29,.2)');
        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, width, height);
    }

    const STAR_POINTS = Array.from({ length: 115 }, (_, index) => {
        let seed = (index * 9301 + 49297) % 233280;
        seed = seed / 233280;
        const next = (seed * 9301 + 49297) % 233280 / 233280;
        const third = (next * 9301 + 49297) % 233280 / 233280;
        return {
            x: seed,
            y: 0.18 + next * 0.39,
            alpha: 0.28 + third * 0.65,
            radius: 0.8 + (seed * 2.2),
            seed: third
        };
    });

    function getLayout(host, config) {
        const rect = host.getBoundingClientRect();
        const baseWidth = Math.max(rect.width, rect.height * CANVAS_WIDTH / CANVAS_HEIGHT);
        const width = baseWidth * config.zoom;
        const height = width * CANVAS_HEIGHT / CANVAS_WIDTH;
        const overflowX = Math.max(0, width - rect.width);
        const overflowY = Math.max(0, height - rect.height);
        return {
            width: width,
            height: height,
            left: -overflowX * config.x / 100,
            top: -overflowY * config.y / 100,
            signature: [rect.width, rect.height, config.x, config.y, config.zoom].join(':')
        };
    }

    function updateRecordLayout(record, config) {
        const layout = getLayout(record.host, config);
        if (layout.signature === record.layoutSignature) return;
        record.layoutSignature = layout.signature;
        record.canvas.style.width = layout.width + 'px';
        record.canvas.style.height = layout.height + 'px';
        record.canvas.style.left = layout.left + 'px';
        record.canvas.style.top = layout.top + 'px';
    }

    function createSceneHost(className) {
        const host = document.createElement('div');
        host.className = className;
        host.setAttribute('aria-hidden', 'true');
        const canvas = document.createElement('canvas');
        canvas.width = CANVAS_WIDTH;
        canvas.height = CANVAS_HEIGHT;
        canvas.className = 'ldd-live-sky-canvas';
        host.appendChild(canvas);
        const context = canvas.getContext('2d');
        return { host: host, canvas: canvas, context: context, layoutSignature: '' };
    }

    function applyFallbackPalette(record, now) {
        const palette = getCurrentPalette(now, getSolarSnapshot(now));
        const signature = [palette.top, palette.upper, palette.lower, palette.horizon].join('|');
        if (record.fallbackPaletteSignature === signature) return;
        record.fallbackPaletteSignature = signature;

        const background = 'linear-gradient(180deg,' +
            palette.top + ' 0%,' +
            palette.upper + ' 40%,' +
            palette.lower + ' 72%,' +
            palette.horizon + ' 100%)';

        // Keep a real sky surface behind the canvas. This is deliberately
        // independent of canvas drawing so a GPU/context issue cannot turn
        // the card white or hide its white foreground text.
        if (record.host && record.host.style) {
            record.host.style.background = background;
        }
        if (record.card && record.card.style && record.card.style.setProperty) {
            record.card.style.setProperty('--ldd-live-sky-background', background);
            record.card.style.setProperty('--ldd-live-sky-text', '#ffffff');
        }
    }

    function paintSkyRecord(record, now) {
        const timestamp = Number.isFinite(now) ? now : Date.now();
        applyFallbackPalette(record, timestamp);
        updateRecordLayout(record, record.config || crop);
        drawSky(record.context, timestamp);
        if (record.card) record.card.classList.add('ldd-live-sky-painted');
        record.paintErrorLogged = false;
    }

    function safelyPaintSkyRecord(record, now) {
        try {
            paintSkyRecord(record, now);
            return true;
        } catch (error) {
            // Keep the original themed card visible if canvas rendering fails.
            if (!record.paintErrorLogged) {
                console.error('[LDD live sky] Initial sky render failed:', error);
                record.paintErrorLogged = true;
            }
            return false;
        }
    }

    function onCardVisibility(entries) {
        const now = Date.now();
        entries.forEach(entry => {
            const record = visibilityRecords.get(entry.target);
            if (!record) return;
            const wasVisible = record.visible !== false;
            record.visible = !!entry.isIntersecting;
            if (!record.visible || wasVisible && record.painted) return;
            // Paint immediately on return so the card never shows a stale or
            // blank frame while waiting for the next 75 ms tick.
            safelyPaintSkyRecord(record, now);
            wakeLoop();
        });
    }

    function watchCardVisibility(card, record) {
        if (!window.IntersectionObserver) return;
        if (!visibilityObserver) {
            visibilityObserver = new IntersectionObserver(onCardVisibility, { rootMargin: '120px 0px' });
        }
        visibilityRecords.set(card, record);
        record.visible = true; // optimistic until the first callback; the first paint is synchronous
        visibilityObserver.observe(card);
    }

    function anyCardVisible() {
        for (const record of cards.values()) {
            if (record.visible !== false && record.card.isConnected) return true;
        }
        return false;
    }

    function ensureCard(card) {
        if (!card) return;
        if (card.dataset.lddLiveSkyReady === '1') {
            const existing = cardRecords.get(card);
            if (existing && !cards.has(card)) {
                existing.config = crop;
                existing.layoutSignature = '';
                cards.set(card, existing);
                watchCardVisibility(card, existing);
                safelyPaintSkyRecord(existing, Date.now());
                wakeLoop();
            }
            return;
        }
        const record = createSceneHost('ldd-live-sky-scene');
        if (!record.context) return;
        card.dataset.lddLiveSkyReady = '1';
        card.classList.add('ldd-live-sky-active');
        card.insertBefore(record.host, card.firstChild);
        record.config = crop;
        record.card = card;
        cards.set(card, record);
        cardRecords.set(card, record);
        watchCardVisibility(card, record);

        // Paint synchronously before replacing the original themed gradient.
        // The first visible frame must never depend on Supabase network latency.
        safelyPaintSkyRecord(record, Date.now());
        syncCropButton(card);
        wakeLoop();
    }

    function syncCropButton(card) {
        const isTeacher = !!getTeacherSession();
        let button = card.querySelector(':scope > .ldd-live-sky-crop-open');
        if (!isTeacher) {
            if (button) button.remove();
            return;
        }
        if (button) return;
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'ldd-live-sky-crop-open';
        button.textContent = '↗ Căn nền';
        button.setAttribute('aria-label', 'Căn chỉnh nền ngày đêm');
        button.title = 'Giảng viên: kéo để crop và căn chỉnh nền';
        button.addEventListener('click', () => openEditor(card));
        card.appendChild(button);
    }

    function scanCards() {
        for (const card of cards.keys()) {
            if (!card.isConnected) {
                cards.delete(card);
                if (visibilityObserver) visibilityObserver.unobserve(card);
            }
        }
        const home = document.getElementById('tab-trang-chu');
        if (!home) return;
        const studyCards = home.querySelectorAll('.ldd-study-next, .ldd-study-next-with-companion');
        const isTeacher = !!getTeacherSession();
        studyCards.forEach(card => {
            ensureCard(card);
            // Reconcile the control on each scan so a card re-render cannot
            // silently remove the teacher's crop entry point.
            syncCropButton(card);
        });
        teacherState = isTeacher;
    }

    async function loadCropSettings() {
        try {
            const token = getTeacherSession();
            const response = await fetch(
                SUPABASE_URL + '/rest/v1/ldd_site_settings?setting_key=eq.' + encodeURIComponent(SETTING_KEY) + '&select=setting_value',
                {
                    method: 'GET',
                    cache: 'no-store',
                    headers: {
                        apikey: SUPABASE_ANON_KEY,
                        Authorization: 'Bearer ' + (token ? token.token : SUPABASE_ANON_KEY),
                        Accept: 'application/json'
                    }
                }
            );
            if (!response.ok) throw new Error('HTTP ' + response.status);
            const rows = await response.json();
            if (Array.isArray(rows) && rows[0] && rows[0].setting_value) {
                crop = normalizeCrop(rows[0].setting_value);
                const now = Date.now();
                cards.forEach(record => {
                    record.config = crop;
                    record.layoutSignature = '';
                    safelyPaintSkyRecord(record, now);
                });
            }
        } catch (error) {
            console.warn('[LDD live sky] Could not load shared crop settings:', error.message || error);
        }
    }

    function ensureEditor() {
        if (editor) return editor;
        editor = document.createElement('div');
        editor.className = 'ldd-live-sky-editor';
        editor.hidden = true;
        editor.innerHTML =
            '<div class="ldd-live-sky-editor-backdrop" data-close></div>' +
            '<section class="ldd-live-sky-editor-panel" role="dialog" aria-modal="true" aria-labelledby="ldd-live-sky-editor-title">' +
                '<header class="ldd-live-sky-editor-header"><div><small>CÔNG CỤ GIẢNG VIÊN</small><h2 id="ldd-live-sky-editor-title">Căn khung nền ngày – đêm</h2></div><button type="button" class="ldd-live-sky-editor-close" data-close aria-label="Đóng">×</button></header>' +
                '<p class="ldd-live-sky-editor-help">Kéo trực tiếp trong khung xem trước để chọn phần cảnh muốn hiển thị. Tinh chỉnh thêm bằng các thanh trượt bên dưới.</p>' +
                '<div class="ldd-live-sky-preview" aria-label="Xem trước vùng crop"></div>' +
                '<div class="ldd-live-sky-controls">' +
                    '<label>Thu phóng <output data-zoom-value></output><input type="range" min="1" max="1.7" step="0.01" data-crop="zoom"></label>' +
                    '<label>Ngang <output data-x-value></output><input type="range" min="0" max="100" step="1" data-crop="x"></label>' +
                    '<label>Dọc <output data-y-value></output><input type="range" min="0" max="100" step="1" data-crop="y"></label>' +
                '</div>' +
                '<div class="ldd-live-sky-editor-footer"><button type="button" class="ldd-live-sky-reset">Đặt lại</button><span class="ldd-live-sky-save-status" role="status" aria-live="polite"></span><button type="button" class="ldd-live-sky-save">Lưu cho toàn bộ học viên</button></div>' +
            '</section>';
        document.body.appendChild(editor);

        editor.querySelectorAll('[data-close]').forEach(button =>
            button.addEventListener('click', closeEditor)
        );
        editor.querySelector('.ldd-live-sky-editor-close').addEventListener('click', closeEditor);
        editor.querySelector('.ldd-live-sky-reset').addEventListener('click', () => {
            draft = normalizeCrop(DEFAULT_CROP);
            syncEditorControls();
        });
        editor.querySelector('.ldd-live-sky-save').addEventListener('click', saveCropSettings);
        editor.querySelectorAll('input[data-crop]').forEach(input => {
            input.addEventListener('input', () => {
                draft[input.dataset.crop] = Number(input.value);
                draft = normalizeCrop(draft);
                syncEditorControls();
            });
        });

        const preview = editor.querySelector('.ldd-live-sky-preview');
        const drag = createSceneHost('ldd-live-sky-preview-scene');
        preview.appendChild(drag.host);
        editorRecord = drag;
        preview.addEventListener('pointerdown', startPreviewDrag);
        preview.addEventListener('pointermove', movePreviewDrag);
        preview.addEventListener('pointerup', endPreviewDrag);
        preview.addEventListener('pointercancel', endPreviewDrag);
        editor.addEventListener('keydown', event => {
            if (event.key === 'Escape') closeEditor();
        });
        return editor;
    }

    let dragState = null;

    function startPreviewDrag(event) {
        if (event.button !== 0 && event.pointerType === 'mouse') return;
        const preview = event.currentTarget;
        const layout = getLayout(preview, draft);
        dragState = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            startCrop: Object.assign({}, draft),
            overflowX: Math.max(1, layout.width - preview.clientWidth),
            overflowY: Math.max(1, layout.height - preview.clientHeight)
        };
        preview.setPointerCapture(event.pointerId);
        preview.classList.add('is-dragging');
        event.preventDefault();
    }

    function movePreviewDrag(event) {
        if (!dragState || event.pointerId !== dragState.pointerId) return;
        const dx = event.clientX - dragState.startX;
        const dy = event.clientY - dragState.startY;
        draft = normalizeCrop({
            x: dragState.startCrop.x - dx / dragState.overflowX * 100,
            y: dragState.startCrop.y - dy / dragState.overflowY * 100,
            zoom: dragState.startCrop.zoom
        });
        syncEditorControls();
    }

    function endPreviewDrag(event) {
        if (!dragState || event.pointerId !== dragState.pointerId) return;
        const preview = event.currentTarget;
        if (preview.hasPointerCapture(event.pointerId)) preview.releasePointerCapture(event.pointerId);
        preview.classList.remove('is-dragging');
        dragState = null;
    }

    function syncEditorControls() {
        if (!editor || !draft) return;
        const names = { x: 'Ngang', y: 'Dọc', zoom: 'Thu phóng' };
        Object.keys(names).forEach(key => {
            const input = editor.querySelector('input[data-crop="' + key + '"]');
            const output = editor.querySelector('[data-' + key + '-value]');
            input.value = String(draft[key]);
            output.textContent = key === 'zoom' ? draft[key].toFixed(2) + '×' : Math.round(draft[key]) + '%';
        });
        if (editorRecord) {
            editorRecord.layoutSignature = '';
            updateRecordLayout(editorRecord, draft);
        }
    }

    function openEditor(card) {
        if (!getTeacherSession()) return;
        ensureEditor();
        editorTarget = card;
        draft = normalizeCrop(crop);
        editor.hidden = false;
        document.body.classList.add('ldd-live-sky-editor-open');
        syncEditorControls();
        wakeLoop();
        const status = editor.querySelector('.ldd-live-sky-save-status');
        status.textContent = '';
        editor.querySelector('.ldd-live-sky-editor-close').focus();
    }

    function closeEditor() {
        if (!editor || editor.hidden) return;
        editor.hidden = true;
        document.body.classList.remove('ldd-live-sky-editor-open');
        dragState = null;
        editorTarget = null;
    }

    async function saveCropSettings() {
        const session = getTeacherSession();
        if (!session || !draft) return;
        const saveButton = editor.querySelector('.ldd-live-sky-save');
        const status = editor.querySelector('.ldd-live-sky-save-status');
        saveButton.disabled = true;
        status.textContent = 'Đang lưu…';
        try {
            const response = await fetch(SUPABASE_URL + '/rest/v1/ldd_site_settings?on_conflict=setting_key', {
                method: 'POST',
                cache: 'no-store',
                headers: {
                    apikey: SUPABASE_ANON_KEY,
                    Authorization: 'Bearer ' + session.token,
                    'Content-Type': 'application/json',
                    Prefer: 'resolution=merge-duplicates,return=minimal'
                },
                body: JSON.stringify({
                    setting_key: SETTING_KEY,
                    setting_value: normalizeCrop(draft),
                    updated_at: new Date().toISOString(),
                    updated_by: session.id
                })
            });
            if (!response.ok) throw new Error('HTTP ' + response.status);
            crop = normalizeCrop(draft);
            cards.forEach(record => {
                record.config = crop;
                record.layoutSignature = '';
            });
            status.textContent = 'Đã lưu. Nền mới đã áp dụng cho toàn bộ học viên.';
        } catch (error) {
            status.textContent = 'Chưa lưu được. Vui lòng thử lại.';
            console.error('[LDD live sky] Save crop settings failed:', error);
        } finally {
            saveButton.disabled = false;
        }
    }

    function initialize() {
        // Install DOM watching and the animation loop immediately. The shared
        // crop read is optional configuration, never a prerequisite for paint.
        scanCards();
        if (observer) observer.disconnect();
        const home = document.getElementById('tab-trang-chu');
        if (home && window.MutationObserver) {
            observer = new MutationObserver(scanCards);
            observer.observe(home, { childList: true, subtree: true });
        }
        window.addEventListener('storage', scanCards);
        document.addEventListener('visibilitychange', () => {
            scanCards();
            if (!document.hidden) wakeLoop();
        });
        // Safety net for changes the observer cannot see; nothing to find
        // while the tab is in the background, and visibilitychange rescans.
        window.setInterval(() => { if (!document.hidden) scanCards(); }, 1800);
        startLoop();

        loadCropSettings().then(() => {
            const now = Date.now();
            cards.forEach(record => safelyPaintSkyRecord(record, now));
        });
    }

    function loopHasWork() {
        return (editor && !editor.hidden && editorRecord) || anyCardVisible();
    }

    function wakeLoop() {
        if (!frameId && !document.hidden) startLoop();
    }

    function startLoop() {
        if (frameId) cancelAnimationFrame(frameId);
        function frame(timestamp) {
            frameId = 0;
            // Sleep instead of spinning when the tab is hidden or no sky card
            // or editor preview is on screen; wakeLoop() resumes on demand.
            if (document.hidden || !loopHasWork()) return;
            if (timestamp - previousFrame >= 75) {
                previousFrame = timestamp;
                const now = Date.now();
                cards.forEach(record => {
                    if (record.visible === false) return;
                    if (!record.card.isConnected || record.card.getBoundingClientRect().width === 0) return;
                    record.painted = safelyPaintSkyRecord(record, now);
                });
                if (editor && !editor.hidden && editorRecord) {
                    updateRecordLayout(editorRecord, draft || crop);
                    drawSky(editorRecord.context, now);
                }
            }
            frameId = requestAnimationFrame(frame);
        }
        frameId = requestAnimationFrame(frame);
    }

    window.LDDLiveSky = {
        getSunTimes: getSunTimes,
        getMoonPhase: getMoonPhase,
        normalizeCrop: normalizeCrop,
        isTeacher: function () { return !!getTeacherSession(); },
        defaultCrop: Object.assign({}, DEFAULT_CROP)
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initialize, { once: true });
    } else {
        initialize();
    }
})();
