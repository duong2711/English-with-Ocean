/* =========================================================
   CỬA HÀNG PHẦN THƯỞNG — main website
   Uses the existing diligence score as source of truth.
   Purchases are recorded separately by authenticated Supabase RPCs.
   ========================================================= */
(function () {
  'use strict';

  if (window.LDDRewardShopInstalled) return;
  window.LDDRewardShopInstalled = true;

  const ROOT = 'https://ywqbaksmmtvwbojcgsdd.supabase.co';
  const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl3cWJha3NtbXR2d2JvamNnc2RkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIxNjc3NTAsImV4cCI6MjA5Nzc0Mzc1MH0.vhgt7cB6w2elm-MXY57U_wJtYkJQHDFAEsJwAArOjhQ';
  const AUTH_KEY = 'sb-ywqbaksmmtvwbojcgsdd-auth-token';
  const TAB_ID = 'tab-cua-hang';
  const SHOP_ADMIN_UID = 'b30200bf-9cb9-4d95-93c7-d710545946cd';
  const SHOP_CATALOG_BATCH_SIZE = 1000;
  const SHOP_PAGE_SIZE = 36;
  const BACKGROUND_OPACITY_STORAGE_PREFIX = 'ldd-shop-background-opacity:';
  const EFFECTS_EQUIPMENT_STORAGE_PREFIX = 'ldd-effects-equipped:v1:';
  const EFFECTS_EQUIPMENT_SLOT_ORDER = Object.freeze([
    'web_skin', 'background_skin', 'animated_avatar', 'avatar_decoration',
    'name_frame', 'nameplate', 'companion'
  ]);

  let resolveInitialThemeReady = null;
  let initialThemeReadySettled = false;
  let initialThemeReadyUserId = null;
  let initialThemeReadyPromise = null;

  function beginInitialThemeReady(userId) {
    initialThemeReadyUserId = userId || null;
    initialThemeReadySettled = false;
    initialThemeReadyPromise = new Promise(function (resolve) {
      resolveInitialThemeReady = resolve;
    });
  }

  beginInitialThemeReady(null);

  function signalInitialThemeReady(success, userId) {
    if (initialThemeReadySettled) return;
    if (initialThemeReadyUserId && userId && initialThemeReadyUserId !== userId) return;
    initialThemeReadySettled = true;
    const detail = { success: success === true, userId: userId || null };
    document.dispatchEvent(new CustomEvent('ldd:theme-ready', { detail: detail }));
    if (resolveInitialThemeReady) resolveInitialThemeReady(detail);
  }

  const state = {
    catalog: [],
    owned: new Set(),
    equipped: {},
    balance: 0,
    earned: 0,
    spent: 0,
    category: 'all',
    searchQuery: '',
    page: 1,
    loading: false,
    loadedUser: null,
    previewItemId: null,
    backgroundOpacity: 80,
    backgroundOpacityUser: null,
    editingImageItemId: null,
    imageAdjustmentsDraft: null,
    editingAssetUrlItemId: null,
    toastTimer: null,
    request: 0
  };

  let searchRenderTimer = null;
  let effectsEquipmentQueue = Promise.resolve();
  const effectsEquipmentMemory = Object.create(null);
  const shopSearchTextCache = new WeakMap();
  let leaderboardLooksCache = { key: '', fetchedAt: 0, promise: null };

  const skinNames = {
    'pink-dream':'Pink Dream',
    'cyber-night':'Cyber Night',
    'sky-paradise':'Sky Paradise',
    'nature-forest':'Nature Forest',
    'galaxy-explorer':'Galaxy Explorer'
  };


  function parseBackgroundThemeColor(value) {
    const color = String(value || '').trim();
    let match = color.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    let r, g, b;
    if (match) {
      const hex = match[1].length === 3
        ? match[1].split('').map(function (part) { return part + part; }).join('')
        : match[1];
      r = parseInt(hex.slice(0, 2), 16) / 255;
      g = parseInt(hex.slice(2, 4), 16) / 255;
      b = parseInt(hex.slice(4, 6), 16) / 255;
    } else {
      match = color.match(/^rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)/i);
      if (!match) return { h: 210, s: 72, l: 56 };
      r = Math.max(0, Math.min(255, Number(match[1]))) / 255;
      g = Math.max(0, Math.min(255, Number(match[2]))) / 255;
      b = Math.max(0, Math.min(255, Number(match[3]))) / 255;
    }

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;
    if (delta) {
      s = delta / (1 - Math.abs(2 * l - 1));
      if (max === r) h = 60 * (((g - b) / delta) % 6);
      else if (max === g) h = 60 * ((b - r) / delta + 2);
      else h = 60 * ((r - g) / delta + 4);
    }
    return {
      h: Math.round((h + 360) % 360),
      s: Math.round(s * 100),
      l: Math.round(l * 100)
    };
  }

  function getThemeBackgroundPalette() {
    const body = document.body;
    const style = body && window.getComputedStyle ? window.getComputedStyle(body) : null;
    const read = function (names, fallback) {
      if (!style) return fallback;
      for (const name of names) {
        const value = String(style.getPropertyValue(name) || '').trim();
        if (value && value !== 'transparent' && value !== 'currentColor') return value;
      }
      return fallback;
    };
    const bodyBackground = style && style.backgroundColor && style.backgroundColor !== 'rgba(0, 0, 0, 0)'
      ? style.backgroundColor
      : '#f7f9fc';
    const page = read(['--ldd-color-page', '--bg'], bodyBackground);
    const surface = read(['--ldd-color-surface-subtle', '--surface-2'], page);
    const raised = read(['--ldd-color-surface', '--surface'], surface);
    const accent = read(['--ldd-color-accent-bg', '--primary'], '#4f75d8');
    const accentStrong = read(['--primary-dark', '--ldd-color-accent'], accent);
    const support = read(['--success', '--primary-dark'], accentStrong);
    const primaryHsl = parseBackgroundThemeColor(accent);
    const supportHsl = parseBackgroundThemeColor(support);
    const isDark = !!(style && String(style.colorScheme || '').toLowerCase() === 'dark');
    return {
      background: [page, surface],
      wash: [page, surface, accent, raised],
      accent: accent,
      accentStrong: accentStrong,
      support: support,
      vibrant: [accent, accentStrong, support],
      primaryHsl: primaryHsl,
      supportHsl: supportHsl,
      isDark: isDark
    };
  }

  function setThemeHueRange(attributes, prefix, palette, options) {
    const settings = options || {};
    const first = palette.primaryHsl;
    const second = palette.supportHsl;
    attributes[prefix + '-hue-start'] = String(first.h);
    attributes[prefix + '-hue-end'] = String(second.h);
    if (settings.saturation) {
      attributes[prefix + '-saturation-start'] = String(Math.max(58, Math.min(96, first.s)));
      attributes[prefix + '-saturation-end'] = String(Math.max(64, Math.min(100, second.s)));
    }
    if (settings.lightness) {
      attributes[prefix + '-lightness-start'] = settings.lightness[0];
      attributes[prefix + '-lightness-end'] = settings.lightness[1];
    }
  }

  function getBackgroundEffectAttributes(effect) {
    const attributes = Object.assign({}, effect && effect.attributes || {});
    const palette = getThemeBackgroundPalette();
    // The base canvas follows the page/surface pair of the active Web Skin.
    attributes['bg-colors'] = palette.background.join(',');

    // Replace the original fixed artwork colors with the active theme accents.
    // Geometry, speed, particle counts and all other animation settings remain intact.
    if (effect) {
      switch (effect.tag) {
        case 'bb-star-trail':
        case 'bb-neon-rails':
          attributes['particle-colors'] = palette.vibrant.join(',');
          break;
        case 'bb-ambient-ribbon':
          setThemeHueRange(attributes, 'ribbon', palette, {
            saturation: true,
            lightness: palette.isDark ? ['58', '74'] : ['48', '64']
          });
          break;
        case 'bb-contour-flow':
        case 'bb-liquid-lines':
          attributes['line-colors'] = [palette.accentStrong, palette.accent, palette.support].join(',');
          break;
        case 'bb-drifting-orbs':
          attributes['orb-colors'] = [palette.accentStrong, palette.accent, palette.support, palette.accent].join(',');
          break;
        case 'bb-light-shafts':
          attributes['shaft-colors'] = [palette.accentStrong, palette.accent, palette.support].join(',');
          break;
        case 'bb-silk-waves':
          attributes['silk-color'] = palette.accent;
          break;
        case 'bb-digital-glitch':
        case 'bb-digital-rain':
          setThemeHueRange(attributes, 'font-color', palette, {
            saturation: true,
            lightness: palette.isDark ? ['58', '76'] : ['38', '56']
          });
          break;
        case 'bb-fluid-morph':
          attributes.colors = [palette.accentStrong, palette.accent, palette.support, palette.accent, palette.accentStrong].join(',');
          break;
        case 'bb-glow-swirl':
          attributes['swirl-colors'] = [palette.accent, palette.accentStrong, palette.support].join(',');
          break;
        case 'bb-gradient-slats':
          // This component paints its own wash instead of inheriting bg-colors.
          attributes['wash-colors'] = [palette.background[0], palette.background[1], palette.accent, palette.accentStrong].join(',');
          break;
        case 'bb-hexagon-wave':
          setThemeHueRange(attributes, 'hex', palette, { saturation: true });
          attributes['base-lightness'] = palette.isDark ? '18' : '78';
          break;
        case 'bb-smoke-ring':
          attributes['ring-colors'] = palette.vibrant.join(',');
          break;
      }
    }
    return attributes;
  }

  const BACKGROUND_EFFECTS = Object.freeze({
    'background-skin-galaxy-dream': {
      tag: 'bb-star-trail',
      attributes: {
        'particle-colors': '#a9c8ff,#e3d7ff,#ffffff',
        'particle-amount': '220',
        'particle-size-min': '0.5',
        'particle-size-max': '1.25',
        'particle-speed-min': '0.015',
        'particle-speed-max': '0.04',
        'particle-lifespan-min': '1800',
        'particle-lifespan-max': '9000',
        'particle-radius-min': '12',
        'particle-radius-max': '240',
        'trail-opacity': '0.05'
      }
    },
    'background-skin-sakura-moon': {
      tag: 'bb-ambient-ribbon',
      attributes: {
        'ribbon-count': '4',
        'ribbon-width': '72',
        'ribbon-rotation': '22',
        'ribbon-hue-start': '310',
        'ribbon-hue-end': '342',
        'ribbon-saturation-start': '74',
        'ribbon-saturation-end': '88',
        'ribbon-lightness-start': '62',
        'ribbon-lightness-end': '70',
        'ribbon-amplitude': '0.42',
        'ribbon-speed-min': '0.0015',
        'ribbon-speed-max': '0.003',
        'ribbon-line-width': '2',
        'ribbon-line-opacity': '0.28'
      }
    },
    'background-skin-neon-city': {
      tag: 'bb-neon-rails',
      attributes: {
        'particle-colors': '#20ddff,#8b70ff,#ff65c9',
        'particle-amount': '190',
        'particle-size-min': '0.55',
        'particle-size-max': '1.45',
        'particle-speed-min': '12',
        'particle-speed-max': '34',
        'particle-lifespan-min': '1200',
        'particle-lifespan-max': '6500',
        'trail-opacity': '0.0125'
      }
    },
    'background-skin-mystic-forest': {
      tag: 'bb-contour-flow',
      attributes: {
        'line-colors': '#397456,#76a77c,#c1d49a',
        'particle-amount': '650',
        'particle-life': '7',
        'pulse-strength': '0.24',
        'pulse-speed': '0.06',
        'line-opacity': '0.045',
        'flow-speed': '48',
        'terrain-size': '3200'
      }
    },
    'background-skin-ocean-depth': {
      tag: 'bb-liquid-lines',
      attributes: {
        'line-colors': '#14c9c1,#2584c9,#8ce7d1',
        'line-count': '13',
        'line-amplitude': '26',
        'line-frequency': '0.006',
        'speed': '0.28',
        'line-spacing': '34',
        'line-width': '2'
      }
    },
    'background-skin-cozy-library': {
      tag: 'bb-drifting-orbs',
      attributes: {
        'orb-colors': '#75472f,#b77845,#d8a96b,#ead19c',
        'orb-amount': '18',
        'orb-size': '230',
        'orb-blur': '42',
        'speed': '0.24'
      }
    },
    'background-skin-sky-islands': {
      tag: 'bb-light-shafts',
      attributes: {
        'shaft-colors': '#73cfff,#a4d7ff,#e7f5ff',
        'shaft-amount': '28',
        'shaft-angle': '8',
        'speed': '0.24'
      }
    },
    'background-skin-aurora-night': {
      tag: 'bb-silk-waves',
      attributes: {
        'silk-color': '#4d62b4',
        'swell': '0.14',
        'sheen': '0.62',
        'reach': '0.82',
        'speed': '0.3'
      }
    },
    'background-skin-digital-glitch': {
      tag: 'bb-digital-glitch',
      attributes: {
        'bg-angle': '0',
        'characters': 'ABCDEF0123456789',
        'randomness': '0.9',
        'font-size': '14',
        'font-color-hue-start': '185',
        'font-color-hue-end': '215',
        'font-color-saturation-start': '88',
        'font-color-saturation-end': '100',
        'font-color-lightness-start': '54',
        'font-color-lightness-end': '70',
        'speed': '5.5',
        'clean-trail': 'true'
      }
    },
    'background-skin-digital-rain': {
      tag: 'bb-digital-rain',
      attributes: {
        'bg-angle': '90',
        'characters': 'ｱｲｳｴｵｶｷｸｹｺ',
        'randomness': '0.94',
        'font-size': '16',
        'font-color-hue-start': '115',
        'font-color-hue-end': '145',
        'font-color-saturation-start': '85',
        'font-color-saturation-end': '100',
        'font-color-lightness-start': '42',
        'font-color-lightness-end': '62',
        'speed': '6.8',
        'trail-opacity': '0.08',
        'clean-trail': 'true'
      }
    },
    'background-skin-fluid-morph': {
      tag: 'bb-fluid-morph',
      attributes: {
        'colors': '#0d9488,#14b8a6,#2dd4bf,#5eead4,#99f6e4,#0f766e,#115e59',
        'speed': '0.78',
        'variation': '0.6',
        'stagger': '0.22'
      }
    },
    'background-skin-glow-swirl': {
      tag: 'bb-glow-swirl',
      attributes: {
        'swirl-colors': '#fff3a3,#ffd23f,#9be15d',
        'particle-amount': '440',
        'particle-size': '3.5',
        'spread': '0.72',
        'turns': '4.2',
        'glow': '10',
        'speed': '0.55',
        'trail-opacity': '0.12'
      }
    },
    'background-skin-gradient-slats': {
      tag: 'bb-gradient-slats',
      attributes: {
        'slat-amount': '20',
        'slat-angle': '12',
        'slat-shade': '0.86',
        'speed': '0.65'
      }
    },
    'background-skin-hexagon-wave': {
      tag: 'bb-hexagon-wave',
      attributes: {
        'hex-size': '58',
        'wave-amplitude': '4.5',
        'wave-speed': '0.7',
        'wave-x-factor': '-0.004',
        'wave-y-factor': '-0.006',
        'base-lightness': '18',
        'lightness-range': '19',
        'hex-hue-start': '175',
        'hex-hue-end': '215',
        'hex-saturation': '58',
        'hex-scale': '0.95',
        'trail-opacity': '0.06',
        'clean-trail': 'true'
      }
    },
    'background-skin-smoke-ring': {
      tag: 'bb-smoke-ring',
      attributes: {
        'ring-colors': '#00ffa3,#00c2ff,#7a5cff',
        'ring-size': '0.18',
        'ring-wobble': '0.05',
        'speed': '0.72',
        'bg-angle': '90',
        'trail-opacity': '0.004'
      }
    }
  });

  function $(id) { return document.getElementById(id); }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch];
    });
  }

  function backgroundEffectMarkup(itemId, className) {
    const effect = BACKGROUND_EFFECTS[itemId];
    if (!effect) return '';
    window.LDDLazy?.load('backgrounds');
    const attributes = Object.entries(getBackgroundEffectAttributes(effect)).map(function (entry) {
      return entry[0] + '="' + escapeHtml(entry[1]) + '"';
    }).join(' ');
    return '<div class="' + escapeHtml(className || '') + '"><' + effect.tag +
      ' class="ldd-beautiful-background" data-background-skin-id="' + escapeHtml(itemId) +
      '" ' + attributes + '></' + effect.tag + '></div>';
  }

  function createBackgroundEffectElement(item, className) {
    const effect = item && BACKGROUND_EFFECTS[item.item_id];
    if (!effect) return null;
    window.LDDLazy?.load('backgrounds');
    const wrapper = document.createElement('div');
    wrapper.className = className || '';
    const element = document.createElement(effect.tag);
    element.dataset.backgroundSkinId = item.item_id;
    Object.entries(getBackgroundEffectAttributes(effect)).forEach(function (entry) {
      element.setAttribute(entry[0], entry[1]);
    });
    wrapper.appendChild(element);
    return wrapper;
  }

  function applyBackgroundEffectThemeColors(element, effect) {
    if (!element || !effect) return;
    const attributes = getBackgroundEffectAttributes(effect);
    element.setAttribute('bg-colors', attributes['bg-colors']);
    if (attributes['wash-colors']) element.setAttribute('wash-colors', attributes['wash-colors']);
  }

  function syncBackgroundEffectThemeColors(root) {
    const scope = root || document;
    if (!scope || !scope.querySelectorAll) return;
    scope.querySelectorAll('[data-background-skin-id]').forEach(function (element) {
      const effect = BACKGROUND_EFFECTS[element.dataset.backgroundSkinId];
      if (effect) applyBackgroundEffectThemeColors(element, effect);
    });
  }

  function installBackgroundThemeObserver() {
    if (!document.body || document.body.dataset.lddBackgroundThemeObserver === '1') return;
    document.body.dataset.lddBackgroundThemeObserver = '1';
    const observer = new MutationObserver(function () {
      syncBackgroundEffectThemeColors(document);
    });
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['data-ldd-web-skin']
    });
    syncBackgroundEffectThemeColors(document);
  }

  // The upstream canvas components normally repaint on every animation frame.
  // Cap Background Skins at 30 FPS and device-pixel-ratio 1 to reduce CPU/GPU
  // cost while keeping movement smooth on desktop and mobile.
  function installBackgroundPerformanceBudget() {
    if (!window.customElements || !document.documentElement ||
        document.documentElement.dataset.lddBackgroundPerformanceBudget === '1') return;
    document.documentElement.dataset.lddBackgroundPerformanceBudget = '1';

    const tags = Array.from(new Set(Object.values(BACKGROUND_EFFECTS).map(effect => effect.tag)));
    Promise.all(tags.map(tag => customElements.whenDefined(tag))).then(function () {
      const loopOwners = new WeakSet();
      const resizeOwners = new WeakSet();

      function findMethodOwner(prototype, methodName) {
        let current = prototype;
        while (current && current !== Object.prototype) {
          if (Object.prototype.hasOwnProperty.call(current, methodName)) return current;
          current = Object.getPrototypeOf(current);
        }
        return null;
      }

      tags.forEach(function (tag) {
        const Component = customElements.get(tag);
        if (!Component || !Component.prototype) return;

        const loopOwner = findMethodOwner(Component.prototype, 'loop');
        if (loopOwner && !loopOwners.has(loopOwner) && typeof loopOwner.loop === 'function') {
          const originalLoop = loopOwner.loop;
          const lastFrameAt = new WeakMap();
          const minimumFrameInterval = 1000 / 30;
          loopOwner.loop = function (deltaTime) {
            const now = performance.now();
            const previous = lastFrameAt.get(this);
            if (previous !== undefined && now - previous < minimumFrameInterval) return;
            lastFrameAt.set(this, now);
            const elapsed = previous === undefined ? deltaTime : (now - previous) / 1000;
            return originalLoop.call(this, Math.min(Math.max(Number(elapsed) || 0, 0), 0.1));
          };
          loopOwners.add(loopOwner);
        }

        const resizeOwner = findMethodOwner(Component.prototype, 'resizeCanvas');
        if (resizeOwner && !resizeOwners.has(resizeOwner) && typeof resizeOwner.resizeCanvas === 'function') {
          const originalResize = resizeOwner.resizeCanvas;
          resizeOwner.resizeCanvas = function () {
            const configuredRatio = Number(this.maxPixelRatio);
            this.maxPixelRatio = Number.isFinite(configuredRatio) && configuredRatio > 0
              ? Math.min(configuredRatio, 1)
              : 1;
            return originalResize.call(this);
          };
          resizeOwners.add(resizeOwner);
        }
      });
    }).catch(function (error) {
      console.warn('[LDD Background Skins] Performance budget could not be installed.', error);
    });
  }

  const DEFAULT_IMAGE_ADJUSTMENTS = Object.freeze({
    fit: 'contain', scale: 1, x: 0, y: 0,
    brightness: 100, contrast: 100, saturation: 100, rotation: 0
  });

  function normaliseAvatarAssetUrl(value) {
    const raw = String(value == null ? '' : value).trim();
    if (!raw || raw.length > 1200) throw new Error('Link avatar phải có độ dài từ 1 đến 1.200 ký tự.');
    let parsed;
    try { parsed = new URL(raw); } catch (_) {
      throw new Error('Link avatar chưa đúng định dạng HTTPS.');
    }
    if (parsed.protocol !== 'https:' || !parsed.hostname || parsed.username || parsed.password ||
        !/\.(gif|webp|apng|png|svg)$/i.test(parsed.pathname)) {
      throw new Error('Dùng link HTTPS trực tiếp kết thúc bằng .gif, .webp, .apng, .png hoặc .svg.');
    }
    return parsed.href;
  }

  function isVideoAssetUrl(value) {
    try { return /\.(webm|mp4)$/i.test(new URL(String(value || ''), window.location.href).pathname); }
    catch (_) { return /\.(webm|mp4)(?:[?#]|$)/i.test(String(value || '')); }
  }

  function resolveShopAssetUrl(value) {
    const raw = String(value == null ? '' : value).trim();
    if (!raw) return '';
    return /^https:\/\//i.test(raw) ? raw : '/' + raw.replace(/^\/+/, '');
  }

  function normaliseBackgroundAssetUrl(value) {
    const raw = String(value == null ? '' : value).trim();
    if (!raw || raw.length > 1200) throw new Error('Link background phải có độ dài từ 1 đến 1.200 ký tự.');
    if (/^\/?background-skins\/[a-z0-9-]+\.svg$/i.test(raw)) return raw.replace(/^\/+/, '');
    let parsed;
    try { parsed = new URL(raw); } catch (_) {
      throw new Error('Dùng đường dẫn background-skins/ten-anh.svg hoặc link HTTPS trực tiếp.');
    }
    if (parsed.protocol !== 'https:' || !parsed.hostname || parsed.username || parsed.password ||
        !/\.(avif|webp|png|jpe?g|svg)$/i.test(parsed.pathname)) {
      throw new Error('Background phải là SVG, AVIF, WebP, PNG hoặc JPG qua HTTPS.');
    }
    return parsed.href;
  }

  function normaliseCosmeticAssetUrl(value, category) {
    const raw = String(value == null ? '' : value).trim();
    if (!raw || raw.length > 1200) throw new Error('Link vật phẩm phải có độ dài từ 1 đến 1.200 ký tự.');
    let parsed;
    try { parsed = new URL(raw); } catch (_) {
      throw new Error('Link vật phẩm chưa đúng định dạng HTTPS.');
    }
    const validExtension = /\.(gif|webp|apng|png|svg|jpe?g|webm|mp4)$/i.test(parsed.pathname);
    if (parsed.protocol !== 'https:' || !parsed.hostname || parsed.username || parsed.password || !validExtension) {
      throw new Error('Dùng link HTTPS trực tiếp tới PNG, APNG, GIF, WebP, SVG, JPG, WEBM hoặc MP4.');
    }
    if (!['avatar_decoration', 'nameplate'].includes(String(category || ''))) {
      throw new Error('Loại vật phẩm trang trí không hợp lệ.');
    }
    return parsed.href;
  }

  function shopAssetMediaMarkup(url, className, alt) {
    const safeUrl = resolveShopAssetUrl(url);
    if (!safeUrl) return '';
    const cls = escapeHtml(className || '');
    if (isVideoAssetUrl(safeUrl)) {
      // Store previews are loaded only near the viewport. Equipped nameplates
      // still use createShopAssetNode() and remain animated immediately.
      return '<video class="' + cls + '" data-shop-video-src="' + escapeHtml(safeUrl) +
        '" autoplay loop muted playsinline preload="none" aria-hidden="true"></video>';
    }
    return '<img class="' + cls + '" src="' + escapeHtml(safeUrl) +
      '" alt="' + escapeHtml(alt || '') + '" loading="lazy" decoding="async">';
  }

  let shopVideoObserver = null;

  function observeShopPreviewVideos(root) {
    if (!root) return;
    if (shopVideoObserver) shopVideoObserver.disconnect();
    const videos = Array.from(root.querySelectorAll('video[data-shop-video-src]'));
    if (!videos.length) return;
    const activate = function (video) {
      const url = video.getAttribute('data-shop-video-src');
      if (url && !video.getAttribute('src')) video.setAttribute('src', url);
      const playback = video.play();
      if (playback && playback.catch) playback.catch(function () {});
    };
    if (!('IntersectionObserver' in window)) {
      videos.forEach(activate);
      return;
    }
    shopVideoObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) activate(entry.target);
        else entry.target.pause();
      });
    }, { rootMargin: '120px 0px' });
    videos.forEach(function (video) { shopVideoObserver.observe(video); });
  }

  function createShopAssetNode(url, className) {
    const safeUrl = resolveShopAssetUrl(url);
    if (!safeUrl) return null;
    const video = isVideoAssetUrl(safeUrl);
    const node = document.createElement(video ? 'video' : 'img');
    node.className = className;
    node.setAttribute('aria-hidden', 'true');
    if (video) {
      node.autoplay = true;
      node.loop = true;
      node.muted = true;
      node.playsInline = true;
      node.preload = 'metadata';
      node.setAttribute('muted', '');
      node.setAttribute('playsinline', '');
    } else {
      node.alt = '';
      node.decoding = 'async';
    }
    node.src = safeUrl;
    if (video) {
      const play = function () { const result = node.play(); if (result && result.catch) result.catch(function () {}); };
      node.addEventListener('loadeddata', play, { once: true });
      play();
    }
    return node;
  }

  function normaliseImageAdjustments(value) {
    const source = value && value.image_adjustments ? value.image_adjustments : (value || {});
    const number = function (key, fallback, min, max) {
      const parsed = Number(source[key]);
      return Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
    };
    return {
      fit: source.fit === 'cover' ? 'cover' : 'contain',
      scale: number('scale', 1, 1, 3),
      x: number('x', 0, -50, 50),
      y: number('y', 0, -50, 50),
      brightness: number('brightness', 100, 50, 150),
      contrast: number('contrast', 100, 50, 150),
      saturation: number('saturation', 100, 0, 200),
      rotation: number('rotation', 0, -180, 180)
    };
  }

  function imageAdjustmentStyle(value) {
    const a = normaliseImageAdjustments(value);
    // This exact style string is shared by the shop demo, equipped avatar,
    // leaderboard avatar and the image-adjustment editor preview.
    return 'object-fit:' + a.fit + '!important;object-position:center center!important;' +
      'transform-origin:center center!important;' +
      'transform:translate(' + a.x + '%,' + a.y + '%) scale(' + a.scale + ') rotate(' + a.rotation + 'deg)!important;' +
      'filter:brightness(' + a.brightness + '%) contrast(' + a.contrast + '%) saturate(' + a.saturation + '%)!important;';
  }

  function applyImageAdjustments(image, value) {
    if (!image) return;
    image.setAttribute('style', imageAdjustmentStyle(value));
  }

  function isShopAdmin() {
    const session = readSession();
    return !!(session && session.user && session.user.id === SHOP_ADMIN_UID && !isImpersonating());
  }

  function updateAdminPanel() {
    const admin = isShopAdmin();
    const panel = $('ldd-shop-admin-panel');
    if (panel) panel.hidden = !admin;
    const hiddenCategory = $('ldd-shop-hidden-category');
    if (hiddenCategory) hiddenCategory.hidden = !admin;
    if (!admin && state.category === 'hidden') state.category = 'all';
  }

  function readSession() {
    const stores = [window.localStorage, window.sessionStorage];
    for (const store of stores) {
      try {
        const raw = store.getItem(AUTH_KEY);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        const session = parsed && parsed.access_token ? parsed :
          parsed && parsed.currentSession && parsed.currentSession.access_token ? parsed.currentSession :
          parsed && parsed.session && parsed.session.access_token ? parsed.session :
          Array.isArray(parsed) && parsed[0] && parsed[0].access_token ? parsed[0] : null;
        if (session && session.access_token) return session;
      } catch (_) {}
    }
    return null;
  }

  async function api(path, options) {
    const session = readSession();
    if (!session || !session.access_token) throw new Error('Vui lòng đăng nhập lại để sử dụng cửa hàng.');
    const response = await fetch(ROOT + path, Object.assign({
      headers: {
        'apikey': ANON,
        'Authorization': 'Bearer ' + session.access_token,
        'Content-Type': 'application/json'
      },
      cache: 'no-store'
    }, options || {}));
    const raw = await response.text();
    let data = null;
    try { data = raw ? JSON.parse(raw) : null; } catch (_) { data = raw; }
    if (!response.ok) {
      const message = data && (data.message || data.error || data.hint) || ('HTTP ' + response.status);
      throw new Error(message);
    }
    return data;
  }

  function normaliseRpc(data) {
    if (Array.isArray(data) && data.length === 1) return data[0];
    return data || {};
  }

  async function getCatalog() {
    const all = [];
    for (let offset = 0; ; offset += SHOP_CATALOG_BATCH_SIZE) {
      const data = await api(
        '/rest/v1/shop_catalog?select=*&order=sort_order.asc&limit=' + SHOP_CATALOG_BATCH_SIZE + '&offset=' + offset,
        { method: 'GET' }
      );
      if (!Array.isArray(data) || !data.length) break;
      all.push.apply(all, data);
      if (data.length < SHOP_CATALOG_BATCH_SIZE) break;
    }
    return all;
  }

  async function getState() {
    return normaliseRpc(await api('/rest/v1/rpc/shop_get_state', {
      method:'POST',
      body:'{}'
    }));
  }

  function isImpersonating() {
    const banner = $('impersonation-banner');
    if (!banner) return false;
    try { return window.getComputedStyle(banner).display !== 'none' && banner.getClientRects().length > 0; }
    catch (_) { return banner.style.display !== 'none'; }
  }

  function clearShopSessionState() {
    // Invalidate the previous account's readiness so a later sign-in cannot
    // skip the intro using a theme that was cleared during logout.
    beginInitialThemeReady(null);
    state.balance = 0;
    state.earned = 0;
    state.spent = 0;
    state.owned.clear();
    state.equipped = {};
    state.loadedUser = null;
    state.previewItemId = null;
    state.backgroundOpacity = 80;
    state.backgroundOpacityUser = null;
    applyEquipped();
    updateBackgroundOpacityControl();
    updateAdminPanel();
  }

  // shop_get_state có thể chưa trả về ô "companion": đọc thẳng bảng trang bị của chính học viên.
  async function ensureCompanionEquipped(session) {
    if (state.equipped.companion) return;
    const hasCompanion = state.catalog.some(function (item) { return item.category === 'companion'; });
    const uid = session && session.user && session.user.id;
    if (!hasCompanion || !uid) return;
    try {
      const rows = await api('/rest/v1/student_shop_equipped?select=slot_key,item_id&slot_key=eq.companion&user_id=eq.' + encodeURIComponent(uid), { method: 'GET' });
      if (Array.isArray(rows) && rows[0] && rows[0].item_id) state.equipped.companion = rows[0].item_id;
    } catch (_) {}
  }

  async function refresh(forceCatalog) {
    if (state.loading) return;
    const session = readSession();
    if (!session || !session.access_token) {
      renderMessage('Vui lòng đăng nhập để xem số dư và sử dụng cửa hàng.');
      return;
    }
    beginInitialThemeReady(session.user && session.user.id || null);
    state.loading = true;
    const requestId = ++state.request;
    showLoading();
    try {
      const results = await Promise.all([
        forceCatalog || !state.catalog.length ? getCatalog() : Promise.resolve(state.catalog),
        getState()
      ]);
      if (requestId !== state.request) return;
      state.catalog = results[0];
      const server = results[1] || {};
      state.balance = Number(server.balance || 0);
      state.earned = Number(server.earned_points || 0);
      state.spent = Number(server.spent_points || 0);
      state.owned = new Set(Array.isArray(server.inventory) ? server.inventory : []);
      state.equipped = server.equipped && typeof server.equipped === 'object' ? server.equipped : {};
      state.loadedUser = session.user && session.user.id || null;
      loadBackgroundOpacityForUser(state.loadedUser);
      await ensureCompanionEquipped(session);
      applyEquipped();
      render();
      queueEffectsEquipmentSync(!effectsAreDisabled(), false);
    } catch (error) {
      renderError(error && error.message ? error.message : 'Không tải được cửa hàng.');
    } finally {
      if (requestId === state.request) {
        state.loading = false;
        // The login intro waits for this signal before revealing the app.
        // Even on a temporary shop/API error, resolve with success:false so
        // the learner can enter using the default theme instead of being stuck.
        signalInitialThemeReady(
          !!(session.user && session.user.id && state.loadedUser === session.user.id),
          session.user && session.user.id
        );
      }
    }
  }

  function currentItem(itemId) {
    return state.catalog.find(item => item.item_id === itemId) || null;
  }

  function equippedItem(slot) {
    const itemId = state.equipped[slot];
    return itemId ? currentItem(itemId) : null;
  }

  function previewItemForSlot(slot) {
    const item = state.previewItemId ? currentItem(state.previewItemId) : null;
    return item && (item.slot_key === slot || item.category === slot) ? item : null;
  }

  function activeItem(slot) {
    return previewItemForSlot(slot) || equippedItem(slot);
  }

  function canPreviewItem(item) {
    if (!item) return false;
    switch (String(item.category || '')) {
      case 'web_skin':
        return !!(item.web_skin_key && skinNames[item.web_skin_key]);
      case 'background_skin':
        return !!BACKGROUND_EFFECTS[item.item_id];
      case 'companion':
        return !!(window.LDDCompanions && window.LDDCompanions.keyForItem(item.item_id));
      case 'animated_avatar':
      case 'avatar_decoration':
      case 'nameplate':
        return !!String(item.asset_url || '').trim();
      case 'name_frame':
        return ['aurora', 'neon-wave', 'golden-laurel', 'rainbow-spark'].includes(String(item.frame_key || ''));
      default:
        return false;
    }
  }

  function applyLeaderboardAvatarDecoration(avatar, item) {
    if (!avatar) return;
    if (!item || !item.asset_url) {
      removeAvatarDecorationFrame(avatar);
      return;
    }

    const frame = ensureAvatarDecorationFrame(avatar);
    if (!frame) return;
    // The home leaderboard adds its own row/nameplate stacking contexts.
    // Keep the decoration host above those layers without changing avatar size.
    frame.classList.add('ldd-shop-leaderboard-avatar-decoration-host');
    frame.dataset.decorationItemId = String(item.item_id || '');
    const nextUrl = resolveShopAssetUrl(item.asset_url);
    const isVideo = isVideoAssetUrl(nextUrl);
    let overlay = frame.querySelector(':scope > .ldd-shop-avatar-decoration-overlay');
    if (!overlay || ((overlay.tagName === 'VIDEO') !== isVideo)) {
      if (overlay) overlay.remove();
      overlay = createShopAssetNode(nextUrl, 'ldd-shop-avatar-decoration-overlay');
      if (!overlay) return;
      frame.appendChild(overlay);
    } else if (overlay.getAttribute('src') !== nextUrl) {
      overlay.src = nextUrl;
    }
    if (!isVideo) applyImageAdjustments(overlay, item);
    overlay.onerror = function () {
      removeAvatarDecorationFrame(avatar);
    };
  }

  function removeLeaderboardNameplateHost(host) {
    if (!host || !host.parentNode) return;
    const name = host.querySelector('.ldd-home-rank-name');
    if (name) host.parentNode.insertBefore(name, host);
    host.remove();
  }

  function applyLeaderboardNameplate(row, item) {
    if (!row) return;

    // Migrate rows created by the previous wrapper-based implementation.
    const legacyHost = row.querySelector('.ldd-shop-board-nameplate-host');
    if (legacyHost) removeLeaderboardNameplateHost(legacyHost);

    const background = row.querySelector(':scope > .ldd-shop-board-nameplate-bg');
    if (!item || !item.asset_url) {
      if (background) background.remove();
      row.classList.remove('ldd-shop-board-nameplate-active');
      return;
    }

    const nextUrl = resolveShopAssetUrl(item.asset_url);
    const isVideo = isVideoAssetUrl(nextUrl);
    const sameAsset = background &&
      ((background.tagName === 'VIDEO') === isVideo) &&
      background.getAttribute('src') === nextUrl;
    if (!sameAsset) {
      if (background) background.remove();
      const nextBackground = createShopAssetNode(nextUrl, 'ldd-shop-board-nameplate-bg');
      if (!nextBackground) {
        row.classList.remove('ldd-shop-board-nameplate-active');
        return;
      }
      row.insertBefore(nextBackground, row.firstChild);
      nextBackground.onerror = function () {
        nextBackground.remove();
        row.classList.remove('ldd-shop-board-nameplate-active');
      };
    }
    row.classList.add('ldd-shop-board-nameplate-active');
  }

  function applyLeaderboardLooks(host, rows) {
    if (!host) return Promise.resolve({});
    const wide = !!(host.closest && host.closest('#profile-modal'));
    const list = Array.isArray(rows) ? (wide ? rows.slice(0, 10) : rows.slice(0, 5)) : [];
    const signature = list.map(row => String(row && row.user_id || '')).join('|');
    host.dataset.lddShopLooksSignature = signature;
    return getLeaderboardCosmetics(list).then(function (looks) {
      if (!host.isConnected || host.dataset.lddShopLooksSignature !== signature) return {};
      const frameClasses = [
        'ldd-shop-board-frame-aurora',
        'ldd-shop-board-frame-neon-wave',
        'ldd-shop-board-frame-golden-laurel',
        'ldd-shop-board-frame-rainbow-spark'
      ];
      list.forEach(function (entry) {
        const userId = String(entry && entry.user_id || '');
        if (!userId) return;
        const row = Array.from(host.querySelectorAll('.ldd-home-rank-row, .leaderboard-row')).find(el => el.dataset.userId === userId);
        if (!row) return;

        const look = looks && looks[userId] || {};
        const avatar = row.querySelector('.ldd-home-rank-avatar, .leaderboard-avatar');
        const score = row.querySelector('.ldd-home-rank-score');
        applyLeaderboardNameplate(row, look.nameplate);
        // The equipped account frame surrounds the complete leaderboard row.
        // Clear legacy avatar/score placements before applying it to the row.
        row.classList.remove.apply(row.classList, frameClasses);
        if (avatar) avatar.classList.remove.apply(avatar.classList, frameClasses);
        if (score) score.classList.remove.apply(score.classList, frameClasses);
        const frameClass = look.frame_key && frameClasses.includes('ldd-shop-board-frame-' + look.frame_key)
          ? 'ldd-shop-board-frame-' + look.frame_key : '';
        if (frameClass) row.classList.add(frameClass);
        if (!avatar) return;
        applyLeaderboardAvatarDecoration(avatar, look.avatar_decoration);
        const baseImage = avatar.querySelector('img:not(.ldd-shop-board-avatar-overlay)');
        let overlay = avatar.querySelector(':scope > .ldd-shop-board-avatar-overlay');
        const fallback = avatar.querySelector('.ldd-home-rank-fallback, .leaderboard-avatar-fallback');

        if (look.avatar && look.avatar.asset_url) {
          if (!overlay) {
            overlay = document.createElement('img');
            overlay.className = 'ldd-shop-board-avatar-overlay ldd-shop-avatar-image';
            overlay.alt = '';
            overlay.setAttribute('aria-hidden', 'true');
            avatar.appendChild(overlay);
          }
          if (baseImage) baseImage.style.visibility = 'hidden';
          if (fallback) fallback.hidden = true;
          applyImageAdjustments(overlay, look.avatar);
          overlay.onerror = function () {
            overlay.remove();
            avatar.classList.remove('ldd-shop-board-avatar-host');
            if (baseImage) baseImage.style.visibility = '';
            if (fallback) fallback.hidden = !!baseImage;
          };
          const asset = String(look.avatar.asset_url);
          overlay.src = /^https:\/\//i.test(asset) ? asset : '/' + asset.replace(/^\/+/, '');
          avatar.classList.add('ldd-shop-board-avatar-host');
        } else {
          if (overlay) overlay.remove();
          avatar.classList.remove('ldd-shop-board-avatar-host');
          if (baseImage) baseImage.style.visibility = '';
          if (fallback) fallback.hidden = !!baseImage;
        }
      });
      return looks || {};
    }).catch(function () { return {}; });
  }

  async function getLeaderboardCosmetics(rows) {
    const ids = Array.from(new Set((Array.isArray(rows) ? rows : []).slice(0, 10)
      .map(row => String(row && row.user_id || '').trim())
      .filter(id => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))));
    if (!ids.length || !readSession()) return {};

    const cacheKey = ids.slice().sort().join('|');
    if (leaderboardLooksCache.key === cacheKey &&
        leaderboardLooksCache.promise &&
        Date.now() - leaderboardLooksCache.fetchedAt < 20000) {
      return leaderboardLooksCache.promise;
    }

    const request = (async function () {
      const equippedRows = await api(
        '/rest/v1/student_shop_equipped?select=user_id,slot_key,item_id&user_id=in.(' + ids.join(',') + ')',
        { method: 'GET' }
      );
      const equipped = Array.isArray(equippedRows) ? equippedRows : [];
      const itemIds = Array.from(new Set(equipped
        .map(row => String(row.item_id || '').trim())
        .filter(id => /^[a-z0-9][a-z0-9-]{1,95}$/i.test(id))));
      if (!itemIds.length) return {};

      const catalogRows = await api(
        '/rest/v1/shop_catalog?select=item_id,category,asset_url,frame_key,image_adjustments&item_id=in.(' + itemIds.join(',') + ')',
        { method: 'GET' }
      );
      const catalog = new Map((Array.isArray(catalogRows) ? catalogRows : []).map(item => [item.item_id, item]));
      const result = {};
      equipped.forEach(function (entry) {
        const item = catalog.get(entry.item_id);
        if (!item) return;
        const userId = String(entry.user_id || '');
        if (!result[userId]) result[userId] = {};
        if (entry.slot_key === 'animated_avatar' && item.category === 'animated_avatar' && item.asset_url) {
          result[userId].avatar = {
            item_id: item.item_id,
            asset_url: item.asset_url,
            image_adjustments: item.image_adjustments
          };
        }
        if (entry.slot_key === 'avatar_decoration' && item.category === 'avatar_decoration' && item.asset_url) {
          result[userId].avatar_decoration = {
            item_id: item.item_id,
            asset_url: item.asset_url,
            image_adjustments: item.image_adjustments
          };
        }
        if (entry.slot_key === 'nameplate' && item.category === 'nameplate' && item.asset_url) {
          result[userId].nameplate = {
            item_id: item.item_id,
            asset_url: item.asset_url
          };
        }
        if (entry.slot_key === 'name_frame' && item.category === 'name_frame' && item.frame_key) {
          result[userId].frame_key = item.frame_key;
        }
      });
      return result;
    })();

    leaderboardLooksCache = { key: cacheKey, fetchedAt: Date.now(), promise: request };
    try {
      return await request;
    } catch (error) {
      if (leaderboardLooksCache.promise === request) {
        leaderboardLooksCache = { key: '', fetchedAt: 0, promise: null };
      }
      return {};
    }
  }

  function ensureBackgroundSkinLayer() {
    let layer = $('ldd-site-background-skin-layer');
    if (layer) return layer;
    layer = document.createElement('div');
    layer.id = 'ldd-site-background-skin-layer';
    layer.setAttribute('aria-hidden', 'true');
    document.body.insertBefore(layer, document.body.firstChild);
    return layer;
  }

  function normaliseBackgroundOpacity(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return 80;
    return Math.max(20, Math.min(100, Math.round(number / 5) * 5));
  }

  function loadBackgroundOpacityForUser(userId) {
    state.backgroundOpacityUser = userId || null;
    let value = 80;
    if (userId) {
      try {
        const stored = window.localStorage.getItem(BACKGROUND_OPACITY_STORAGE_PREFIX + userId);
        if (stored !== null) value = normaliseBackgroundOpacity(stored);
      } catch (_) {}
    }
    state.backgroundOpacity = value;
  }

  function applyBackgroundOpacity() {
    if (!document.body) return;
    document.body.style.setProperty('--ldd-background-skin-opacity', String(normaliseBackgroundOpacity(state.backgroundOpacity) / 100));
  }

  function updateBackgroundOpacityControl() {
    const panel = $('ldd-shop-background-opacity');
    if (!panel) return;
    const backgroundItem = activeItem('background_skin');
    const available = !!(!effectsAreDisabled() && state.loadedUser && !isImpersonating() && backgroundItem &&
      backgroundItem.category === 'background_skin');
    panel.hidden = !available;
    if (!available) return;
    const slider = $('ldd-shop-background-opacity-input');
    const output = $('ldd-shop-background-opacity-value');
    if (slider && slider.value !== String(state.backgroundOpacity)) slider.value = String(state.backgroundOpacity);
    if (output) output.textContent = state.backgroundOpacity + '%';
  }

  function setBackgroundOpacity(value) {
    const session = readSession();
    const userId = session && session.user && session.user.id || null;
    if (!userId || !state.loadedUser || userId !== state.loadedUser || isImpersonating()) return;
    const next = normaliseBackgroundOpacity(value);
    state.backgroundOpacity = next;
    state.backgroundOpacityUser = userId;
    try {
      window.localStorage.setItem(BACKGROUND_OPACITY_STORAGE_PREFIX + userId, String(next));
    } catch (_) {}
    applyBackgroundOpacity();
    updateBackgroundOpacityControl();
  }

  function applyBackgroundSkin(item) {
    const effect = item && BACKGROUND_EFFECTS[item.item_id];
    if (!item || item.category !== 'background_skin' || !effect) {
      const existing = $('ldd-site-background-skin-layer');
      if (existing) existing.remove();
      document.body.classList.remove('ldd-background-skin-host');
      document.body.removeAttribute('data-ldd-background-skin');
      document.body.style.removeProperty('--ldd-background-skin-image');
      document.body.style.removeProperty('--ldd-background-skin-opacity');
      return;
    }

    const layer = ensureBackgroundSkinLayer();
    // Remove any image node left by an older renderer; the Canvas effect is the only artwork.
    Array.from(layer.children).forEach(function (child) {
      if (child.tagName === 'IMG') child.remove();
    });
    document.body.style.removeProperty('--ldd-background-skin-image');
    document.body.classList.add('ldd-background-skin-host');
    document.body.setAttribute('data-ldd-background-skin', item.item_id || '');

    let effectHost = layer.querySelector(':scope > .ldd-site-background-skin-effect');
    if (!effectHost || effectHost.dataset.effectId !== item.item_id) {
      const replacement = createBackgroundEffectElement(item, 'ldd-site-background-skin-effect');
      if (replacement) {
        replacement.dataset.effectId = item.item_id;
        if (effectHost) effectHost.replaceWith(replacement);
        else layer.appendChild(replacement);
        effectHost = replacement;
      }
    }
    if (effectHost) {
      const effectElement = effectHost.querySelector('[data-background-skin-id]');
      if (effectElement) applyBackgroundEffectThemeColors(effectElement, effect);
    }
  }

  function effectsAreDisabled() {
    return !!(document.documentElement &&
      document.documentElement.classList.contains('ldd-effects-disabled'));
  }

  function readEffectsEquipmentSnapshot(userId) {
    if (!userId) return {};
    let parsed = null;
    try {
      const raw = window.localStorage.getItem(EFFECTS_EQUIPMENT_STORAGE_PREFIX + userId);
      if (raw) parsed = JSON.parse(raw);
    } catch (_) {
      parsed = effectsEquipmentMemory[userId] || null;
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      parsed = effectsEquipmentMemory[userId] || {};
    }
    const snapshot = {};
    EFFECTS_EQUIPMENT_SLOT_ORDER.forEach(function (slot) {
      const itemId = String(parsed[slot] || '').trim();
      if (/^[a-z0-9][a-z0-9-]{1,95}$/i.test(itemId)) snapshot[slot] = itemId;
    });
    return snapshot;
  }

  function writeEffectsEquipmentSnapshot(userId, snapshot) {
    if (!userId) return;
    const safe = {};
    EFFECTS_EQUIPMENT_SLOT_ORDER.forEach(function (slot) {
      const itemId = String(snapshot && snapshot[slot] || '').trim();
      if (/^[a-z0-9][a-z0-9-]{1,95}$/i.test(itemId)) safe[slot] = itemId;
    });
    effectsEquipmentMemory[userId] = safe;
    try {
      const key = EFFECTS_EQUIPMENT_STORAGE_PREFIX + userId;
      if (Object.keys(safe).length) window.localStorage.setItem(key, JSON.stringify(safe));
      else window.localStorage.removeItem(key);
    } catch (_) {}
  }

  function preservedEquippedItem(slot) {
    const snapshot = readEffectsEquipmentSnapshot(state.loadedUser);
    const itemId = state.equipped[slot] || snapshot[slot] || null;
    return itemId ? currentItem(itemId) : null;
  }

  function getPreservedStudySkinKey() {
    const skin = preservedEquippedItem('web_skin');
    const key = skin && skin.web_skin_key;
    return key && skinNames[key] ? key : null;
  }

  function getPreservedBackgroundSkinId() {
    const item = preservedEquippedItem('background_skin');
    return item && item.item_id ? String(item.item_id) : null;
  }

  function applyEquipped() {
    const disabled = effectsAreDisabled();
    const visibleItem = function (slot) {
      return disabled ? null : activeItem(slot);
    };
    const skin = visibleItem('web_skin');
    const activeSkin = skin && skin.web_skin_key || null;

    if (disabled) {
      const preservedStudySkin = getPreservedStudySkinKey();
      if (preservedStudySkin) {
        document.body.setAttribute('data-ldd-preserved-study-skin', preservedStudySkin);
      } else {
        document.body.removeAttribute('data-ldd-preserved-study-skin');
      }
      document.body.removeAttribute('data-ldd-web-skin');
      const preservedBackgroundSkin = getPreservedBackgroundSkinId();
      if (preservedBackgroundSkin) {
        document.body.setAttribute('data-ldd-preserved-background-skin', preservedBackgroundSkin);
      } else {
        document.body.removeAttribute('data-ldd-preserved-background-skin');
      }
    } else {
      document.body.removeAttribute('data-ldd-preserved-study-skin');
      document.body.removeAttribute('data-ldd-preserved-background-skin');
      if (activeSkin && skinNames[activeSkin]) document.body.setAttribute('data-ldd-web-skin', activeSkin);
      else document.body.removeAttribute('data-ldd-web-skin');
    }

    applyAvatar(visibleItem('animated_avatar'));
    applyAvatarDecoration(visibleItem('avatar_decoration'));
    applyNameFrame(visibleItem('name_frame'));
    applyNameplate(visibleItem('nameplate'));
    applyBackgroundSkin(visibleItem('background_skin'));
    applyBackgroundOpacity();
    // Do not alter or re-render the daily-task companion while effects are off.
    // Its own browser-local choice remains responsible for the visible mascot.
    if (!disabled) {
      const companionItem = visibleItem('companion') || preservedEquippedItem('companion');
      applyCompanion(companionItem);
    }
    updateBackgroundOpacityControl();
  }

  async function syncEquippedItemsForEffects(enabled, announce) {
    const session = readSession();
    const userId = session && session.user && session.user.id || null;
    if (!userId || !state.loadedUser || userId !== state.loadedUser || isImpersonating()) return;

    state.previewItemId = null;
    const saved = readEffectsEquipmentSnapshot(userId);

    if (!enabled) {
      const snapshot = Object.assign({}, saved);
      EFFECTS_EQUIPMENT_SLOT_ORDER.forEach(function (slot) {
        const itemId = String(state.equipped[slot] || '').trim();
        if (itemId) snapshot[slot] = itemId;
      });
      if (Object.keys(snapshot).length) writeEffectsEquipmentSnapshot(userId, snapshot);

      const failures = [];
      for (const slot of EFFECTS_EQUIPMENT_SLOT_ORDER) {
        const itemId = state.equipped[slot];
        if (!itemId) continue;
        try {
          await api('/rest/v1/rpc/shop_unequip_item', {
            method: 'POST',
            body: JSON.stringify({ p_slot_key: slot })
          });
          delete state.equipped[slot];
        } catch (error) {
          failures.push({ slot: slot, error: error });
        }
      }

      leaderboardLooksCache = { key: '', fetchedAt: 0, promise: null };
      applyEquipped();
      document.dispatchEvent(new CustomEvent('ldd:shop-cosmetics-changed'));
      render();
      if (announce && failures.length) {
        notify('Một số vật phẩm chưa tháo được. Hãy thử bật rồi tắt hiệu ứng lại để đồng bộ: ' +
          failures.map(function (entry) { return entry.slot; }).join(', ') + '.');
      } else if (announce && Object.keys(snapshot).length) {
        notify('Đã tháo toàn bộ trang bị trong Cửa hàng chăm chỉ. Bộ đồ cũ đã được lưu để mặc lại.');
      }
      return;
    }

    if (!Object.keys(saved).length) {
      applyEquipped();
      return;
    }

    const remaining = {};
    const restoredItems = [];
    const failures = [];
    for (const slot of EFFECTS_EQUIPMENT_SLOT_ORDER) {
      const itemId = saved[slot];
      if (!itemId) continue;
      const item = currentItem(itemId);
      if (!item || item.slot_key !== slot) {
        remaining[slot] = itemId;
        failures.push(slot);
        continue;
      }
      try {
        await api('/rest/v1/rpc/shop_equip_item', {
          method: 'POST',
          body: JSON.stringify({ p_item_id: itemId })
        });
        state.equipped[slot] = itemId;
        restoredItems.push(item);
      } catch (_) {
        remaining[slot] = itemId;
        failures.push(slot);
      }
    }

    writeEffectsEquipmentSnapshot(userId, remaining);
    leaderboardLooksCache = { key: '', fetchedAt: 0, promise: null };
    applyEquipped();
    playEquipFeedbackSequence(restoredItems);
    document.dispatchEvent(new CustomEvent('ldd:shop-cosmetics-changed'));
    render();
    if (announce && failures.length) {
      notify('Đã mặc lại một phần trang bị. Các ô chưa khôi phục được: ' + failures.join(', ') + '.');
    } else if (announce && restoredItems.length) {
      notify('Đã mặc lại toàn bộ trang bị trong Cửa hàng chăm chỉ.');
    }
  }

  function queueEffectsEquipmentSync(enabled, announce) {
    effectsEquipmentQueue = effectsEquipmentQueue.catch(function () {}).then(function () {
      return syncEquippedItemsForEffects(enabled, announce);
    });
    return effectsEquipmentQueue;
  }

  function playEquipFeedbackSequence(items) {
    (Array.isArray(items) ? items : []).forEach(function (item, index) {
      window.setTimeout(function () {
        if (!effectsAreDisabled()) playEquipFeedback(item);
      }, index * 160);
    });
  }

  // Hiệu ứng xác nhận trang bị: chạy một lần sau khi RPC thành công,
  // không chạy khi tải trang, đồng bộ cosmetics hoặc xem thử.
  const equipFeedbackTimers = new WeakMap();

  function playEquipFeedback(item) {
    if (!item || !document.body) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const slot = String(item.slot_key || '').toLowerCase();
    const category = String(item.category || '').toLowerCase();
    const kind = [slot, category].find(function (value) {
      return [
        'animated_avatar', 'avatar_decoration', 'name_frame',
        'nameplate', 'web_skin', 'background_skin', 'companion'
      ].includes(value);
    });
    if (!kind) return;

    function animate(node, className) {
      if (!node || !node.classList) return;
      const previous = equipFeedbackTimers.get(node);
      if (previous) {
        window.clearTimeout(previous.timer);
        node.classList.remove(previous.className);
      }
      node.classList.remove(className);
      // Reflow only this small target so a repeated equip restarts the feedback.
      void node.offsetWidth;
      node.classList.add(className);
      const timer = window.setTimeout(function () {
        node.classList.remove(className);
        equipFeedbackTimers.delete(node);
      }, 1350);
      equipFeedbackTimers.set(node, { timer: timer, className: className });
    }

    const avatarNodes = [
      $('account-avatar-img') && $('account-avatar-img').parentElement,
      $('account-avatar-img-menu') && $('account-avatar-img-menu').parentElement,
      $('profile-avatar-img') && $('profile-avatar-img').parentElement
    ].filter(Boolean);

    if (kind === 'animated_avatar') {
      avatarNodes.forEach(function (node) {
        animate(node, 'ldd-shop-equip-avatar');
      });
      return;
    }

    if (kind === 'avatar_decoration') {
      avatarNodes.forEach(function (node) {
        const frame = node.parentElement && node.parentElement.classList.contains('ldd-shop-avatar-decoration-host')
          ? node.parentElement : node;
        animate(frame, 'ldd-shop-equip-decoration');
      });
      return;
    }

    if (kind === 'name_frame') {
      [
        $('account-trigger'),
        $('account-burger'),
        document.querySelector('#account-menu .account-menu-identity')
      ].filter(Boolean).forEach(function (node) {
        animate(node, 'ldd-shop-equip-name-frame');
      });
      return;
    }

    if (kind === 'nameplate') {
      [
        document.querySelector('#site-header > .ldd-shop-nameplate-bg'),
        document.querySelector('#account-menu .account-menu-identity > .ldd-shop-nameplate-bg')
      ].filter(Boolean).forEach(function (node) {
        animate(node, 'ldd-shop-equip-nameplate');
      });
      return;
    }

    if (kind === 'background_skin') {
      const layer = $('ldd-site-background-skin-layer');
      animate(layer, 'ldd-shop-equip-background');
      return;
    }

    if (kind === 'web_skin') {
      [
        $('site-header'),
        document.querySelector('#inside > .main-tab-content.active')
      ].filter(Boolean).forEach(function (node) {
        animate(node, 'ldd-shop-equip-theme');
      });
      return;
    }

    if (kind === 'companion') {
      document.querySelectorAll('.ldd-study-companion').forEach(function (node) {
        animate(node, 'ldd-shop-equip-companion');
      });
    }
  }

  // Bạn đồng hành (Mèo/Ếch/Sói) thay con cú ở trang chủ khi được trang bị.
  function applyCompanion(item) {
    const api = window.LDDCompanions;
    if (!api) return;
    const session = readSession();
    const key = item ? api.keyForItem(item.item_id) : null;
    const preview = state.previewItemId ? currentItem(state.previewItemId) : null;
    if (preview && preview.category === 'companion' && typeof api.previewCurrent === 'function') {
      api.previewCurrent(key || 'owl');
      return;
    }
    if (typeof api.clearPreview === 'function') api.clearPreview();
    api.setCurrent(key || 'owl', session && session.user && session.user.id || '');
  }

  function addOverlay(host, item) {
    if (!host) return;
    const baseImage = host.querySelector(':scope > img:not(.ldd-shop-avatar-overlay)');
    let overlay = host.querySelector(':scope > .ldd-shop-avatar-overlay');
    if (!item) {
      if (overlay) overlay.remove();
      if (baseImage) baseImage.style.visibility = '';
      host.classList.remove('ldd-shop-avatar-host');
      return;
    }
    host.classList.add('ldd-shop-avatar-host');
    if (baseImage) baseImage.style.visibility = 'hidden';
    if (!overlay) {
      overlay = document.createElement('img');
      overlay.className = 'ldd-shop-avatar-overlay ldd-shop-avatar-image';
      overlay.alt = '';
      overlay.setAttribute('aria-hidden','true');
      host.appendChild(overlay);
    }
    const url = item.asset_url || '';
    applyImageAdjustments(overlay, item);
    // Use the same square contain/center positioning as the reward-shop sample.
    // Do not apply a profile-only natural-height override: it enlarges portrait
    // artwork and makes its visible crop differ from the shop and leaderboard.
    overlay.src = url.startsWith('http') ? url : '/' + url.replace(/^\/+/, '');
    overlay.onerror = function () {
      overlay.remove();
      if (baseImage) baseImage.style.visibility = '';
      host.classList.remove('ldd-shop-avatar-host');
    };
  }

  function applyAvatar(item) {
    const hosts = [
      $('account-avatar-img') && $('account-avatar-img').parentElement,
      $('account-avatar-img-menu') && $('account-avatar-img-menu').parentElement,
      $('profile-avatar-img') && $('profile-avatar-img').parentElement
    ].filter(Boolean);
    hosts.forEach(host => addOverlay(host, item));
    [$('account-avatar-fallback'), $('account-avatar-fallback-menu'), $('profile-avatar-fallback')].forEach(function (node) {
      if (node) node.style.visibility = item ? 'hidden' : '';
    });
  }

  function ensureAvatarDecorationFrame(host) {
    if (!host || !host.parentNode) return null;
    let frame = host.parentElement;
    if (frame && frame.classList.contains('ldd-shop-avatar-decoration-host')) return frame;

    // Keep the circular avatar element itself as the clipping viewport.
    // The outer wrapper is only a positioning layer for the decoration art.
    frame = document.createElement('span');
    frame.className = 'ldd-shop-avatar-decoration-host';
    frame.setAttribute('aria-label', 'Khung trang trí avatar');
    host.parentNode.insertBefore(frame, host);
    frame.appendChild(host);
    return frame;
  }

  function removeAvatarDecorationFrame(host) {
    if (!host || !host.parentElement) return;
    const frame = host.parentElement;
    if (!frame.classList.contains('ldd-shop-avatar-decoration-host')) return;
    const overlay = frame.querySelector(':scope > .ldd-shop-avatar-decoration-overlay');
    if (overlay) overlay.remove();
    frame.parentNode.insertBefore(host, frame);
    frame.remove();
  }

  function applyAvatarDecoration(item) {
    const hosts = [
      $('account-avatar-img') && $('account-avatar-img').parentElement,
      $('account-avatar-img-menu') && $('account-avatar-img-menu').parentElement,
      $('profile-avatar-img') && $('profile-avatar-img').parentElement
    ].filter(Boolean);

    hosts.forEach(function (host) {
      if (!item || !item.asset_url) {
        removeAvatarDecorationFrame(host);
        return;
      }

      const frame = ensureAvatarDecorationFrame(host);
      if (!frame) return;
      let overlay = frame.querySelector(':scope > .ldd-shop-avatar-decoration-overlay');
      if (!overlay || ((overlay.tagName === 'VIDEO') !== isVideoAssetUrl(item.asset_url))) {
        if (overlay) overlay.remove();
        overlay = createShopAssetNode(item.asset_url, 'ldd-shop-avatar-decoration-overlay');
        if (!overlay) return;
        frame.appendChild(overlay);
      } else {
        const nextUrl = resolveShopAssetUrl(item.asset_url);
        if (overlay.getAttribute('src') !== nextUrl) overlay.src = nextUrl;
      }
      if (!isVideoAssetUrl(item.asset_url)) applyImageAdjustments(overlay, item);
      overlay.onerror = function () {
        removeAvatarDecorationFrame(host);
      };
    });
  }

  function applyNameplate(item) {
    // The Nameplate belongs to the full fixed site header. Remove the legacy
    // account-trigger layer before moving it so cached builds cannot double-render.
    const legacyAccountTrigger = $('account-trigger');
    if (legacyAccountTrigger) {
      const legacyBackground = legacyAccountTrigger.querySelector(':scope > .ldd-shop-nameplate-bg');
      if (legacyBackground) legacyBackground.remove();
      legacyAccountTrigger.classList.remove('ldd-shop-nameplate-host');
    }
    const hosts = [
      $('site-header'),
      document.querySelector('#account-menu .account-menu-identity')
    ].filter(Boolean);

    hosts.forEach(function (host) {
      const oldBackground = host.querySelector(':scope > .ldd-shop-nameplate-bg');
      if (oldBackground) oldBackground.remove();
      host.classList.remove('ldd-shop-nameplate-host');
      if (!item || !item.asset_url) return;

      const background = createShopAssetNode(item.asset_url, 'ldd-shop-nameplate-bg');
      if (!background) return;
      host.classList.add('ldd-shop-nameplate-host');
      host.insertBefore(background, host.firstChild);
      background.onerror = function () {
        background.remove();
        host.classList.remove('ldd-shop-nameplate-host');
      };
    });
  }

  function applyNameFrame(item) {
    const classes = [
      'ldd-shop-name-frame-aurora',
      'ldd-shop-name-frame-neon-wave',
      'ldd-shop-name-frame-golden-laurel',
      'ldd-shop-name-frame-rainbow-spark'
    ];
    // Apply the account frame to the header trigger, mobile menu trigger,
    // and the identity row inside the opened account dropdown.
    const hosts = [
      $('account-trigger'),
      $('account-burger'),
      document.querySelector('#account-menu .account-menu-identity')
    ].filter(Boolean);
    hosts.forEach(function (host) {
      host.classList.remove.apply(host.classList, classes);
      if (item && item.frame_key && classes.includes('ldd-shop-name-frame-' + item.frame_key)) {
        host.classList.add('ldd-shop-name-frame-' + item.frame_key);
      }
    });

    // Remove obsolete text-only classes from older cached builds.
    [
      // #account-area is observed for session visibility changes. Never mutate
      // its class from this function; doing so can feed the observer again.
      $('account-display-name'),
      $('account-display-name-menu'),
      document.querySelector('#profile-modal [data-ldd-profile-name]')
    ].filter(Boolean).forEach(function (node) {
      // Avoid writing the observed #account-area class when there is nothing to remove.
      // Otherwise an account MutationObserver can retrigger itself during logout.
      const staleClasses = classes.filter(function (className) {
        return node.classList.contains(className);
      });
      if (staleClasses.length) node.classList.remove.apply(node.classList, staleClasses);
    });
  }

  function openShopFromAccountMenu(event) {
    if (event && typeof event.preventDefault === 'function') event.preventDefault();

    const menu = $('account-menu');
    if (menu) menu.classList.remove('open');

    const shopTab = ensureTab();
    if (!shopTab) return;

    // Use shared navigation for browser history, then enforce the selected panel.
    const navigation = window.LDDNavigation;
    if (navigation && typeof navigation.goToTab === 'function') {
      navigation.goToTab(TAB_ID, { smooth: false });
    }

    document.querySelectorAll('#inside > .main-tab-content').forEach(function (panel) {
      panel.classList.toggle('active', panel === shopTab);
    });
    document.querySelectorAll('.main-tab-btn[data-main-target]').forEach(function (button) {
      button.classList.toggle('active', button.dataset.mainTarget === TAB_ID);
    });
    document.querySelectorAll('.main-tab-dropdown-btn').forEach(function (button) {
      button.classList.remove('active');
    });

    shopTab.setAttribute('data-shop-visible', '1');
    shopTab.setAttribute('aria-hidden', 'false');
    shopTab.inert = false;
    syncShopPanelVisibility();

    try { window.scrollTo({ top: 0, left: 0, behavior: 'auto' }); } catch (_) {}
    refresh(false);
  }

  function ensureNavigation() {
    // The shop belongs in the account menu, not in the profile or main tab bar.
    const profileModal = $('profile-modal');
    if (profileModal) {
      const oldProfileLink = profileModal.querySelector('#ldd-profile-shop-link');
      if (oldProfileLink) oldProfileLink.remove();
      profileModal.querySelectorAll('.ldd-profile-shop-link').forEach(function (button) { button.remove(); });
    }

    const header = $('header-tabs-nav');
    if (header) {
      header.querySelectorAll('.ldd-shop-nav-btn, [data-main-target="' + TAB_ID + '"]').forEach(function (button) {
        if (button.classList.contains('ldd-shop-nav-btn') || button.textContent.includes('Cửa hàng điểm chăm chỉ')) button.remove();
      });
    }

    const menu = $('account-menu');
    if (!menu) return;

    let button = menu.querySelector('#ldd-shop-account-link');
    if (!button) {
      button = document.createElement('button');
      button.type = 'button';
      button.id = 'ldd-shop-account-link';
      button.className = 'account-menu-item ldd-shop-account-link';
      button.replaceChildren();
      const icon = document.createElement('span');
      icon.className = 'account-menu-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.dataset.lddIcon = 'store';
      const label = document.createElement('span');
      label.className = 'account-menu-label';
      label.textContent = 'Cửa hàng điểm chăm chỉ';
      button.append(icon, label);
      button.setAttribute('aria-label', 'Mở cửa hàng điểm chăm chỉ');
    }

    // Keep the shop entry directly above Logout, including when the account
    // menu is rebuilt or this function runs more than once.
    const logoutButton = menu.querySelector('#logout-btn');
    if (logoutButton && logoutButton.parentNode === menu) {
      menu.insertBefore(button, logoutButton);
    } else if (button.parentNode !== menu) {
      menu.appendChild(button);
    }

    if (button.dataset.lddShopNavigationBound !== '1') {
      button.dataset.lddShopNavigationBound = '1';
      button.addEventListener('click', openShopFromAccountMenu);
    }
  }

  function ensureTab() {
    const inside = $('inside');
    if (!inside) return null;
    let tab = $(TAB_ID);
    if (tab) return tab;
    tab = document.createElement('section');
    tab.id = TAB_ID;
    tab.className = 'main-tab-content';
    tab.innerHTML =
      '<div class="ldd-shop-shell">' +
        '<section class="ldd-shop-hero">' +
          '<div><span class="ldd-shop-kicker">CỬA HÀNG ĐIỂM CHĂM CHỈ</span>' +
            '<h1 class="ldd-shop-title">Cửa hàng điểm chăm chỉ</h1>' +
            '<p class="ldd-shop-description">Dùng điểm chăm chỉ để cá nhân hóa LDD theo phong cách của bạn. Mua một lần, sở hữu vĩnh viễn và có thể đổi món đang trang bị bất cứ lúc nào.</p>' +
          '</div>' +
          '<div class="ldd-shop-balance">' +
            '<span class="ldd-shop-balance-label">SỐ DƯ CÓ THỂ SỬ DỤNG</span>' +
            '<strong class="ldd-shop-balance-value" id="ldd-shop-balance">—</strong>' +
            '<span class="ldd-shop-balance-meta" id="ldd-shop-balance-meta">Điểm chăm chỉ LDD</span>' +
            '<button type="button" class="ldd-shop-balance-link" data-shop-action="view-profile-points">↗ Xem điểm chăm chỉ trong hồ sơ</button>' +
          '</div>' +
        '</section>' +
        '<div class="ldd-shop-background-settings">' +
          '<section class="ldd-shop-background-opacity" id="ldd-shop-background-opacity" hidden aria-label="Điều chỉnh độ hiển thị Background Skin">' +
          '<div class="ldd-shop-background-opacity-heading"><div><strong>Độ hiển thị Background Skin</strong><span>Điều chỉnh nền rõ hơn hoặc mờ hơn theo sở thích.</span></div><output id="ldd-shop-background-opacity-value" for="ldd-shop-background-opacity-input">80%</output></div>' +
          '<input id="ldd-shop-background-opacity-input" type="range" min="20" max="100" step="5" value="80" aria-label="Độ hiển thị Background Skin">' +
          '<div class="ldd-shop-background-opacity-scale"><span>Mờ hơn</span><button type="button" data-shop-background-opacity-reset>↺ Mặc định 80%</button><span>Rõ hơn</span></div>' +
          '</section>' +
          '<div class="ldd-shop-background-compat-note" role="note"><strong>⚠️ Lưu ý khi kết hợp giao diện:</strong> Nên dùng Background Skin tối với Web Skin tối và Background Skin sáng với Web Skin sáng. Kết hợp không tương thích có thể khiến chữ bị chìm hoặc khó đọc. Background Skin cũng thay đổi phần nền phía sau Cú ở trang chủ. <a href="https://github.com/duong2711/English-with-Ocean/blob/main/background-skins/SOURCES.md" target="_blank" rel="noopener noreferrer">Xem nguồn ảnh và giấy phép</a>.</div>' +
        '</div>' +
        '<section class="ldd-shop-admin-panel" id="ldd-shop-admin-panel" hidden>' +
          '<div class="ldd-shop-admin-heading"><div><span class="ldd-shop-admin-kicker">DÀNH CHO GIẢNG VIÊN</span><h2>Quản lý cửa hàng</h2><p>Thêm avatar bằng link trực tiếp hoặc đổi giá ngay trên từng thẻ sản phẩm. Học viên không có quyền quản lý cửa hàng.</p></div><span class="ldd-shop-admin-lock">🔐 Quản trị</span></div>' +
          '<form id="ldd-shop-avatar-form" class="ldd-shop-admin-form">' +
            '<label class="ldd-shop-admin-field">Tên avatar<input id="ldd-shop-avatar-name" name="name" type="text" maxlength="48" placeholder="Ví dụ: Ocean Star" required></label>' +
            '<label class="ldd-shop-admin-field ldd-shop-admin-url">Link ảnh động (Cloudflare CDN)<input id="ldd-shop-avatar-url" name="asset_url" type="url" placeholder="https://cdn.lddenglish.page/avatar.gif" required></label>' +
            '<label class="ldd-shop-admin-field ldd-shop-admin-price">Giá điểm<input id="ldd-shop-avatar-price" name="price" type="number" min="1" max="5000" value="250" required></label>' +
            '<label class="ldd-shop-admin-field ldd-shop-admin-description">Mô tả<textarea id="ldd-shop-avatar-description" name="description" maxlength="180" rows="2" placeholder="Mô tả ngắn về avatar"></textarea></label>' +
            '<div class="ldd-shop-admin-footer"><span>Chấp nhận link HTTPS trực tiếp kết thúc bằng .gif, .webp, .apng hoặc .png. Nếu ảnh nằm trong bucket lddenglish trên B2, hãy dùng URL cdn.lddenglish.page để phân phối qua Cloudflare.</span><button type="submit" class="ldd-shop-btn primary" id="ldd-shop-avatar-submit">＋ Thêm avatar vào shop</button></div>' +
          '</form>' +
          '<form id="ldd-shop-cosmetic-form" class="ldd-shop-admin-form ldd-shop-cosmetic-form">' +
            '<label class="ldd-shop-admin-field">Loại vật phẩm<select id="ldd-shop-cosmetic-category" name="category" required><option value="avatar_decoration">Avatar Decorations · Khung avatar</option><option value="nameplate">Nameplates · Nền tài khoản</option></select></label>' +
            '<label class="ldd-shop-admin-field">Tên vật phẩm<input id="ldd-shop-cosmetic-name" name="name" type="text" maxlength="48" placeholder="Ví dụ: Aurora Orbit" required></label>' +
            '<label class="ldd-shop-admin-field ldd-shop-admin-url">Link ảnh / video HTTPS<input id="ldd-shop-cosmetic-url" name="asset_url" type="url" maxlength="1200" placeholder="https://cdn.example.com/nameplate.webm" required></label>' +
            '<label class="ldd-shop-admin-field ldd-shop-admin-price">Giá điểm<input id="ldd-shop-cosmetic-price" name="price" type="number" min="1" max="5000" value="250" required></label>' +
            '<label class="ldd-shop-admin-field ldd-shop-admin-description">Mô tả<textarea id="ldd-shop-cosmetic-description" name="description" maxlength="180" rows="2" placeholder="Mô tả ngắn về vật phẩm"></textarea></label>' +
            '<div class="ldd-shop-admin-footer"><span>Hỗ trợ PNG, APNG, GIF, WebP, SVG, JPG, WEBM và MP4. Video sẽ tự chạy, lặp và tắt tiếng khi được trang bị.</span><button type="submit" class="ldd-shop-btn primary" id="ldd-shop-cosmetic-submit">＋ Thêm vật phẩm trang trí</button></div>' +
          '</form>' +
          '<form id="ldd-shop-background-form" class="ldd-shop-admin-form">' +
            '<label class="ldd-shop-admin-field">Tên background<input name="name" type="text" maxlength="48" placeholder="Ví dụ: Aurora Dreams" required></label>' +
            '<label class="ldd-shop-admin-field ldd-shop-admin-url">Đường dẫn SVG hoặc URL HTTPS<input name="asset_url" type="text" maxlength="1200" placeholder="background-skins/ten-anh.svg hoặc https://cdn.example.com/bg.webp" required></label>' +
            '<label class="ldd-shop-admin-field ldd-shop-admin-price">Giá điểm<input name="price" type="number" min="1" max="5000" value="150" required></label>' +
            '<label class="ldd-shop-admin-field ldd-shop-admin-description">Mô tả<textarea name="description" maxlength="180" rows="2" placeholder="Mô tả phong cách background"></textarea></label>' +
            '<div class="ldd-shop-admin-footer"><span>Background tĩnh, áp dụng toàn website. Dùng SVG trong thư mục background-skins/ hoặc ảnh HTTPS đã tối ưu.</span><button type="submit" class="ldd-shop-btn primary" id="ldd-shop-background-submit">＋ Thêm Background Skin</button></div>' +
          '</form>' +
        '</section>' +
        '<div class="ldd-shop-preview-notice" id="ldd-shop-preview-notice" hidden><span id="ldd-shop-preview-text">Bạn đang xem thử giao diện.</span><button type="button" class="ldd-shop-exit-preview" id="ldd-shop-exit-preview">Thoát xem thử</button></div>' +
        '<div class="ldd-shop-search-row">' +
          '<div class="ldd-shop-search" role="search">' +
            '<span class="ldd-shop-search-icon" aria-hidden="true">' + (window.LDDIcon ? window.LDDIcon('search') : '') + '</span>' +
            '<input id="ldd-shop-search" type="search" value="' + escapeHtml(state.searchQuery || '') + '" placeholder="Đang tải danh sách vật phẩm…" autocomplete="off" aria-label="Tìm vật phẩm trong cửa hàng">' +
            '<button type="button" class="ldd-shop-search-clear" id="ldd-shop-search-clear" data-shop-clear-search aria-label="Xóa nội dung tìm kiếm"' + (state.searchQuery ? '' : ' hidden') + '>' + (window.LDDIcon ? window.LDDIcon('close') : '×') + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="ldd-shop-toolbar">' +
          '<div class="ldd-shop-categories" id="ldd-shop-categories">' +
            '<button type="button" class="ldd-shop-category" data-category="all" aria-pressed="true">Tất cả</button>' +
            '<button type="button" class="ldd-shop-category" data-category="web_skin" aria-pressed="false">🎨 Web Skin</button>' +
            '<button type="button" class="ldd-shop-category" data-category="background_skin" aria-pressed="false">🖼️ Background Skins</button>' +
            '<button type="button" class="ldd-shop-category" data-category="companion" aria-pressed="false">🐾 Bạn đồng hành</button>' +
            '<button type="button" class="ldd-shop-category" data-category="animated_avatar" aria-pressed="false">✨ Avatar động</button>' +
            '<button type="button" class="ldd-shop-category" data-category="avatar_decoration" aria-pressed="false">🪄 Avatar Decorations</button>' +
            '<button type="button" class="ldd-shop-category" data-category="name_frame" aria-pressed="false">💫 Khung account</button>' +
            '<button type="button" class="ldd-shop-category" data-category="nameplate" aria-pressed="false">🪪 Nameplates</button>' +
            '<button type="button" class="ldd-shop-category" data-category="inventory" aria-pressed="false">🎒 Kho đồ</button>' +
            '<button type="button" class="ldd-shop-category" id="ldd-shop-hidden-category" data-category="hidden" aria-pressed="false" hidden>🙈 Đã ẩn</button>' +
          '</div>' +
        '</div>' +
        '<div class="ldd-shop-error" id="ldd-shop-error" hidden></div>' +
        '<div class="ldd-shop-grid" id="ldd-shop-grid"><div class="ldd-shop-loading">Đang tải cửa hàng…</div></div>' +
        '<nav class="ldd-shop-pagination" id="ldd-shop-pagination" aria-label="Phân trang cửa hàng" hidden></nav>' +
        '<div class="ldd-shop-toast" id="ldd-shop-toast" role="status" aria-live="polite" hidden></div>' +
      '</div>';
    inside.appendChild(tab);

    tab.addEventListener('click', function (event) {
      const opacityReset = event.target.closest('[data-shop-background-opacity-reset]');
      if (opacityReset) {
        setBackgroundOpacity(80);
        return;
      }
      const clearSearch = event.target.closest('[data-shop-clear-search]');
      if (clearSearch) {
        cancelScheduledSearchRender();
        state.searchQuery = '';
        state.page = 1;
        const input = $('ldd-shop-search');
        if (input) input.value = '';
        clearSearch.hidden = true;
        render();
        if (input) input.focus();
        return;
      }
      const category = event.target.closest('[data-category]');
      if (category) {
        cancelScheduledSearchRender();
        state.category = category.dataset.category;
        state.page = 1;
        render();
        return;
      }
      const pageButton = event.target.closest('[data-shop-page]');
      if (pageButton) {
        cancelScheduledSearchRender();
        const totalPages = Number(pageButton.dataset.totalPages) || 1;
        state.page = pageButton.dataset.shopPage === 'previous'
          ? Math.max(1, state.page - 1)
          : Math.min(totalPages, state.page + 1);
        render();
        const grid = $('ldd-shop-grid');
        if (grid) grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      const action = event.target.closest('[data-shop-action]');
      if (!action) return;
      const itemId = action.dataset.itemId;
      const kind = action.dataset.shopAction;
      if (kind === 'preview') previewSkin(itemId);
      else if (kind === 'buy') purchase(itemId, action);
      else if (kind === 'equip') equip(itemId, action);
      else if (kind === 'unequip') unequip(itemId, action);
      else if (kind === 'save-price') savePrice(itemId, action);
      else if (kind === 'edit-asset-url' || kind === 'edit-avatar-url') {
        if (!isShopAdmin() || isImpersonating()) return;
        state.editingAssetUrlItemId = itemId;
        state.editingImageItemId = null;
        state.imageAdjustmentsDraft = null;
        render();
        const input = Array.from(tab.querySelectorAll('[data-avatar-url-input]'))
          .find(node => node.dataset.itemId === itemId);
        if (input) { input.focus(); input.select(); }
      }
      else if (kind === 'close-asset-url-editor' || kind === 'close-avatar-url-editor') {
        state.editingAssetUrlItemId = null;
        render();
      }
      else if (kind === 'save-avatar-url') saveAvatarAssetUrl(itemId, action);
      else if (kind === 'save-asset-url') saveCosmeticAssetUrl(itemId, action);
      else if (kind === 'edit-image') {
        if (!isShopAdmin()) return;
        const item = currentItem(itemId);
        state.editingAssetUrlItemId = null;
        state.editingImageItemId = itemId;
        state.imageAdjustmentsDraft = normaliseImageAdjustments(item);
        render();
      }
      else if (kind === 'close-image-editor') {
        state.editingImageItemId = null;
        state.imageAdjustmentsDraft = null;
        render();
      }
      else if (kind === 'reset-image-adjustments') {
        state.imageAdjustmentsDraft = Object.assign({}, DEFAULT_IMAGE_ADJUSTMENTS);
        render();
      }
      else if (kind === 'save-image-adjustments') saveImageAdjustments(itemId, action);
      else if (kind === 'hide-item') manageItem(itemId, 'hide', action);
      else if (kind === 'restore-item') manageItem(itemId, 'restore', action);
      else if (kind === 'delete-item') manageItem(itemId, 'delete', action);
      else if (kind === 'exit-preview') exitPreview();
      else if (kind === 'view-profile-points') openProfilePoints();
    });

    function updateImageDraftFromControl(control) {
      if (!control || !isShopAdmin()) return;
      const itemId = control.dataset.itemId;
      const key = control.dataset.imageAdjust;
      const item = currentItem(itemId);
      if (!item || !key) return;
      if (state.editingImageItemId !== itemId || !state.imageAdjustmentsDraft) {
        state.editingImageItemId = itemId;
        state.imageAdjustmentsDraft = normaliseImageAdjustments(item);
      }
      let value = control.value;
      if (key === 'scale') value = Number(value) / 100;
      else if (key !== 'fit') value = Number(value);
      state.imageAdjustmentsDraft[key] = value;
      const card = control.closest('.ldd-shop-card');
      const preview = card && card.querySelector('[data-shop-image-preview]');
      applyImageAdjustments(preview, state.imageAdjustmentsDraft);
      const output = card && card.querySelector('[data-adjust-value="' + key + '"]');
      if (output) {
        output.textContent = key === 'scale' ? Math.round(Number(value) * 100) + '%' :
          (key === 'rotation' ? value + '°' : (key === 'x' || key === 'y' ? value + '%' : value + '%'));
      }
    }

    tab.addEventListener('input', function (event) {
      if (event.target && event.target.id === 'ldd-shop-background-opacity-input') {
        setBackgroundOpacity(event.target.value);
        return;
      }
      if (event.target && event.target.id === 'ldd-shop-search') {
        state.searchQuery = event.target.value || '';
        state.page = 1;
        const clearButton = $('ldd-shop-search-clear');
        if (clearButton) clearButton.hidden = !state.searchQuery;
        scheduleSearchRender();
      }
      const urlControl = event.target.closest('[data-asset-url-input], [data-avatar-url-input]');
      if (urlControl) updateCosmeticAssetUrlPreview(urlControl);
      const control = event.target.closest('[data-image-adjust]');
      if (control) updateImageDraftFromControl(control);
    });
    tab.addEventListener('change', function (event) {
      const control = event.target.closest('[data-image-adjust]');
      if (control) updateImageDraftFromControl(control);
    });
    return tab;
  }

  function showLoading() {
    const grid = $('ldd-shop-grid');
    if (grid) grid.innerHTML = '<div class="ldd-shop-loading">Đang đồng bộ điểm chăm chỉ và kho đồ…</div>';
  }

  function renderMessage(message) {
    const grid = $('ldd-shop-grid');
    const error = $('ldd-shop-error');
    if (error) { error.hidden = false; error.textContent = message; }
    if (grid) grid.innerHTML = '<div class="ldd-shop-empty"><span class="ldd-shop-empty-icon">🔐</span><strong>Cần đăng nhập</strong><p>' + escapeHtml(message) + '</p></div>';
    updateBalance();
  }

  function renderError(message) {
    const error = $('ldd-shop-error');
    if (error) { error.hidden = false; error.textContent = message; }
    const grid = $('ldd-shop-grid');
    if (grid) grid.innerHTML = '<div class="ldd-shop-empty"><span class="ldd-shop-empty-icon">⚠️</span><strong>Chưa tải được cửa hàng</strong><p>Hãy tải lại trang hoặc đăng nhập lại rồi thử lần nữa.</p></div>';
    updateBalance();
  }

  function updateBalance() {
    const balance = $('ldd-shop-balance');
    if (balance) balance.textContent = Number(state.balance || 0).toLocaleString('vi-VN');
    const meta = $('ldd-shop-balance-meta');
    if (meta) meta.textContent = 'Đã kiếm ' + Number(state.earned || 0).toLocaleString('vi-VN') + ' · Đã tiêu ' + Number(state.spent || 0).toLocaleString('vi-VN') + ' điểm';
  }

  function openProfilePoints() {
    const modal = $('profile-modal');
    const openButton = $('open-profile-btn');
    if (!modal || !openButton) return;

    const isVisible = window.getComputedStyle(modal).display !== 'none' && modal.getClientRects().length > 0;
    if (!isVisible) openButton.click();

    const scrollToPoints = function () {
      if (window.getComputedStyle(modal).display === 'none' || !modal.getClientRects().length) return;
      const section = $('profile-leaderboard-section') || $('profile-achievements-section');
      if (!section) return;

      // Scroll the profile's own scroll container, not the page behind the modal.
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const box = modal.querySelector('.profile-modal-box');
      if (box) {
        const sectionTop = section.getBoundingClientRect().top;
        const boxTop = box.getBoundingClientRect().top;
        const desiredTop = Math.max(0, box.scrollTop + sectionTop - boxTop - 14);
        box.scrollTo({ top: desiredTop, behavior: 'smooth' });
      }
    };

    [120, 360, 700].forEach(function (delay) {
      setTimeout(scrollToPoints, delay);
    });
    requestAnimationFrame(function () {
      requestAnimationFrame(scrollToPoints);
    });
  }

  function rarityLabel(value) {
    return ({common:'Common',rare:'Rare',epic:'Epic',legendary:'Legendary'})[value] || 'Common';
  }

  function renderArt(item) {
    if (item.category === 'companion') {
      const key = window.LDDCompanions && window.LDDCompanions.keyForItem(item.item_id);
      return '<div class="ldd-shop-companion-art" data-companion="' + escapeHtml(key || '') + '">' +
        (key ? window.LDDCompanions.svg(key, { preview:true }) : '<span>🐾</span>') + '</div>';
    }
    if (item.category === 'background_skin') {
      const animated = backgroundEffectMarkup(item.item_id, 'ldd-shop-background-effect-preview');
      return '<div class="ldd-shop-background-art">' + animated + '</div>';
    }
    if (item.category === 'web_skin') {
      const classes = {
        'pink-dream':'skin-pink',
        'cyber-night':'skin-cyber',
        'sky-paradise':'skin-sky',
        'nature-forest':'skin-nature',
        'galaxy-explorer':'skin-galaxy'
      };
      return '<div class="ldd-shop-art-skin"><div class="ldd-shop-mini-browser ' + (classes[item.web_skin_key] || '') + '">' +
        '<div class="ldd-shop-mini-bar"><i></i><i></i><i></i></div><div class="ldd-shop-mini-content">' +
          '<div class="ldd-shop-mini-hero"><b></b><span></span></div><div class="ldd-shop-mini-side"><i></i><i></i></div>' +
        '</div></div></div>';
    }
    if (item.category === 'animated_avatar') {
      const rawUrl = String(item.asset_url || '').trim();
      const url = resolveShopAssetUrl(rawUrl);
      return '<div class="ldd-shop-avatar-art">' + (url ?
        (isVideoAssetUrl(url)
          ? shopAssetMediaMarkup(url, 'ldd-shop-avatar-image', item.name)
          : '<img class="ldd-shop-avatar-image" src="' + escapeHtml(url) + '" alt="' + escapeHtml(item.name) + '" style="' + escapeHtml(imageAdjustmentStyle(item)) + '" loading="lazy" decoding="async">')
        : '<span>✨</span>') + '</div>';
    }
    if (item.category === 'avatar_decoration') {
      const media = shopAssetMediaMarkup(item.asset_url, 'ldd-shop-decoration-demo-overlay', item.name);
      return '<div class="ldd-shop-decoration-art"><div class="ldd-shop-decoration-demo-avatar"><span>Đ</span>' + media + '</div></div>';
    }
    if (item.category === 'nameplate') {
      const media = shopAssetMediaMarkup(item.asset_url, 'ldd-shop-nameplate-demo-bg', item.name);
      return '<div class="ldd-shop-nameplate-art"><div class="ldd-shop-nameplate-demo-trigger">' + media +
        '<span class="ldd-shop-nameplate-demo-avatar">Đ</span><strong>Đại Dương</strong><span class="ldd-shop-nameplate-demo-caret">▾</span></div>' +
        '<div class="ldd-shop-nameplate-demo-menu">' + shopAssetMediaMarkup(item.asset_url, 'ldd-shop-nameplate-demo-bg', item.name) +
        '<span class="ldd-shop-nameplate-demo-avatar">Đ</span><strong>Đại Dương</strong></div></div>';
    }
    const key = item.frame_key || '';
    return '<div class="ldd-shop-frame-art"><div class="ldd-shop-frame-demo ' + escapeHtml(key) + '">' +
      '<span class="ldd-shop-frame-preview-avatar">Đ</span>' +
      '<span class="ldd-shop-frame-preview-name">Đại Dương</span>' +
      '<span class="ldd-shop-frame-preview-caret">▾</span>' +
    '</div></div>';
  }

  function categoryTitle(category) {
    return ({
      web_skin:'Web Skin',
      animated_avatar:'Avatar động',
      avatar_decoration:'Avatar Decorations',
      name_frame:'Khung viền tên',
      nameplate:'Nameplates',
      background_skin:'Background Skins',
      companion:'Bạn đồng hành'
    })[category] || '';
  }

  function makeImageEditor(item) {
    const a = state.imageAdjustmentsDraft && state.editingImageItemId === item.item_id
      ? normaliseImageAdjustments(state.imageAdjustmentsDraft)
      : normaliseImageAdjustments(item);
    const rawUrl = String(item.asset_url || '').trim();
    const url = /^https:\/\//i.test(rawUrl) ? rawUrl : (rawUrl ? '/' + rawUrl.replace(/^\/+/, '') : '');
    if (!url) return '';

    function range(key, label, min, max, step, value, suffix) {
      const shown = key === 'scale' ? Math.round(Number(value) * 100) : value;
      return '<label class="ldd-shop-adjust-control"><span>' + label +
        '<output data-adjust-value="' + key + '">' + shown + suffix + '</output></span>' +
        '<input type="range" min="' + min + '" max="' + max + '" step="' + step +
        '" value="' + (key === 'scale' ? Math.round(a.scale * 100) : value) +
        '" data-image-adjust="' + key + '" data-item-id="' + escapeHtml(item.item_id) + '"></label>';
    }

    return '<section class="ldd-shop-image-editor" aria-label="Chỉnh ảnh và GIF">' +
      '<div class="ldd-shop-image-editor-heading"><strong>Crop & Adjust ảnh/GIF</strong>' +
        '<span>Ảnh gốc không bị thay đổi · GIF vẫn chuyển động</span></div>' +
      '<div class="ldd-shop-image-editor-layout">' +
        '<div class="ldd-shop-image-editor-preview-wrap"><div class="ldd-shop-image-editor-preview">' +
          '<img class="ldd-shop-avatar-image" data-shop-image-preview src="' + escapeHtml(url) + '" alt="Xem trước ' + escapeHtml(item.name) +
          '" style="' + escapeHtml(imageAdjustmentStyle(a)) + '">' +
        '</div><small>Xem trước khung avatar</small></div>' +
        '<div class="ldd-shop-image-editor-controls">' +
          '<label class="ldd-shop-adjust-control"><span>Cách cắt khung</span>' +
            '<select data-image-adjust="fit" data-item-id="' + escapeHtml(item.item_id) + '">' +
              '<option value="contain"' + (a.fit === 'contain' ? ' selected' : '') + '>Hiện toàn bộ ảnh</option>' +
              '<option value="cover"' + (a.fit === 'cover' ? ' selected' : '') + '>Lấp đầy khung (crop)</option>' +
            '</select></label>' +
          range('scale', 'Thu phóng / Crop', 100, 300, 1, a.scale, '%') +
          range('x', 'Dịch ngang', -50, 50, 1, a.x, '%') +
          range('y', 'Dịch dọc', -50, 50, 1, a.y, '%') +
          range('brightness', 'Độ sáng', 50, 150, 1, a.brightness, '%') +
          range('contrast', 'Tương phản', 50, 150, 1, a.contrast, '%') +
          range('saturation', 'Bão hòa màu', 0, 200, 1, a.saturation, '%') +
          range('rotation', 'Xoay', -180, 180, 1, a.rotation, '°') +
        '</div></div>' +
      '<div class="ldd-shop-image-editor-actions">' +
        '<button type="button" class="ldd-shop-btn subtle" data-shop-action="reset-image-adjustments" data-item-id="' + escapeHtml(item.item_id) + '">Đặt lại</button>' +
        '<button type="button" class="ldd-shop-btn subtle" data-shop-action="close-image-editor" data-item-id="' + escapeHtml(item.item_id) + '">Đóng</button>' +
        '<button type="button" class="ldd-shop-btn primary" data-shop-action="save-image-adjustments" data-item-id="' + escapeHtml(item.item_id) + '">Lưu chỉnh sửa</button>' +
      '</div></section>';
  }

  function makeAssetUrlEditor(item) {
    const rawUrl = String(item.asset_url || '').trim();
    const preview = shopAssetMediaMarkup(rawUrl, 'ldd-shop-asset-url-preview-media', item.name);
    return '<section class="ldd-shop-avatar-url-editor" aria-label="Đổi link ảnh hoặc video">' +
      '<div class="ldd-shop-avatar-url-editor-heading"><strong>Đổi link ảnh / video</strong>' +
        '<span>Chỉ cập nhật URL, không thay đổi vật phẩm đã bán.</span></div>' +
      '<div class="ldd-shop-avatar-url-editor-layout">' +
        '<div class="ldd-shop-avatar-url-preview" data-asset-url-preview>' + preview + '</div>' +
        '<label class="ldd-shop-admin-field">URL mới' +
          '<input type="text" maxlength="1200" required autocomplete="url" spellcheck="false" ' +
            'data-asset-url-input data-item-id="' + escapeHtml(item.item_id) + '" value="' + escapeHtml(rawUrl) + '">' +
        '</label></div>' +
      '<div class="ldd-shop-image-editor-actions">' +
        '<button type="button" class="ldd-shop-btn subtle" data-shop-action="close-asset-url-editor" data-item-id="' + escapeHtml(item.item_id) + '">Hủy</button>' +
        '<button type="button" class="ldd-shop-btn primary" data-shop-action="' + (item.category === 'animated_avatar' ? 'save-avatar-url' : 'save-asset-url') +
          '" data-item-id="' + escapeHtml(item.item_id) + '">Lưu link mới</button>' +
      '</div></section>';
  }

  function updateCosmeticAssetUrlPreview(control) {
    if (!control || !isShopAdmin()) return;
    const item = currentItem(control.dataset.itemId);
    const card = control.closest('.ldd-shop-card');
    const host = card && card.querySelector('[data-asset-url-preview]');
    if (!item || !host) return;
    let url;
    try {
      url = item.category === 'animated_avatar'
        ? normaliseAvatarAssetUrl(control.value)
        : (item.category === 'background_skin'
          ? normaliseBackgroundAssetUrl(control.value)
          : normaliseCosmeticAssetUrl(control.value, item.category));
    } catch (_) { return; }

    const wantsVideo = isVideoAssetUrl(url);
    let media = host.querySelector('img,video');
    if (!media || (media.tagName === 'VIDEO') !== wantsVideo) {
      if (media) media.remove();
      media = document.createElement(wantsVideo ? 'video' : 'img');
      media.className = 'ldd-shop-asset-url-preview-media';
      media.setAttribute('aria-hidden', 'true');
      if (wantsVideo) {
        media.autoplay = true; media.loop = true; media.muted = true; media.playsInline = true;
        media.preload = 'metadata'; media.setAttribute('muted', ''); media.setAttribute('playsinline', '');
      } else {
        media.alt = ''; media.decoding = 'async';
      }
      host.appendChild(media);
    }
    const nextUrl = resolveShopAssetUrl(url);
    if (media.getAttribute('src') !== nextUrl) media.src = nextUrl;
    if (wantsVideo) { const result = media.play(); if (result && result.catch) result.catch(function () {}); }
  }

  function makeCard(item) {
    const admin = isShopAdmin();
    const owned = state.owned.has(item.item_id);
    const equipped = state.equipped[item.slot_key] === item.item_id;
    const affordable = state.balance >= Number(item.price || 0);
    const isPreviewing = state.previewItemId === item.item_id;
    const previewButton = canPreviewItem(item)
      ? '<button type="button" class="ldd-shop-btn subtle' + (isPreviewing ? ' previewing' : '') +
        '" data-shop-action="preview" data-item-id="' + escapeHtml(item.item_id) +
        '" aria-pressed="' + String(isPreviewing) + '">' + (isPreviewing ? 'Đang xem thử' : 'Xem thử') + '</button>'
      : '';
    let actions = previewButton;
    if (admin) {
      actions += equipped ?
        '<button type="button" class="ldd-shop-btn equipped" disabled>✓ Đang sử dụng</button>' +
        '<button type="button" class="ldd-shop-btn subtle" data-shop-action="unequip" data-item-id="' + escapeHtml(item.item_id) + '">Tháo</button>' :
        '<button type="button" class="ldd-shop-btn primary" data-shop-action="equip" data-item-id="' + escapeHtml(item.item_id) + '">Trang bị miễn phí</button>';
    } else if (owned) {
      actions += equipped ?
        '<button type="button" class="ldd-shop-btn equipped" disabled>✓ Đang sử dụng</button>' +
        '<button type="button" class="ldd-shop-btn subtle" data-shop-action="unequip" data-item-id="' + escapeHtml(item.item_id) + '">Tháo</button>' :
        '<button type="button" class="ldd-shop-btn primary" data-shop-action="equip" data-item-id="' + escapeHtml(item.item_id) + '">Trang bị</button>';
    } else {
      actions += '<button type="button" class="ldd-shop-btn primary" data-shop-action="buy" data-item-id="' + escapeHtml(item.item_id) + '"' +
        (affordable ? '' : ' disabled') + '>' + (affordable ? 'Mua ngay' : 'Thiếu điểm') + '</button>';
    }
    const title = escapeHtml(item.name);
    const desc = escapeHtml(item.description || '');
    const rawPrice = Number(item.price || 0);
    const price = rawPrice.toLocaleString('vi-VN');
    const priceDisplay = isShopAdmin() && item.is_active === true ?
      '<div class="ldd-shop-price-control">' +
        '<label class="ldd-shop-admin-price-inline"><span>Giá bán</span><input type="number" min="1" max="5000" step="1" value="' + rawPrice + '" data-shop-price-input aria-label="Giá mới của ' + title + '"></label>' +
        '<button type="button" class="ldd-shop-btn subtle ldd-shop-save-price" data-shop-action="save-price" data-item-id="' + escapeHtml(item.item_id) + '">Lưu giá</button>' +
      '</div>' :
      (isShopAdmin() && item.is_active !== true ? '<strong class="ldd-shop-admin-hidden-state">Đang ẩn khỏi cửa hàng</strong>' :
        '<strong class="ldd-shop-price">' + price + ' điểm</strong>');

    const adminControls = isShopAdmin() ?
      '<div class="ldd-shop-admin-item-controls">' +
        (item.category === 'animated_avatar' ? '<button type="button" class="ldd-shop-btn subtle" data-shop-action="edit-avatar-url" data-item-id="' + escapeHtml(item.item_id) + '">' +
          (state.editingAssetUrlItemId === item.item_id ? 'Đang đổi link' : 'Đổi link') + '</button>' :
          (['avatar_decoration','nameplate'].includes(item.category) ? '<button type="button" class="ldd-shop-btn subtle" data-shop-action="edit-asset-url" data-item-id="' + escapeHtml(item.item_id) + '">' +
            (state.editingAssetUrlItemId === item.item_id ? 'Đang đổi link' : (item.category === 'background_skin' ? 'Đổi link background' : 'Đổi link media')) + '</button>' : '')) +
        (item.category === 'animated_avatar' && item.asset_url && !isVideoAssetUrl(item.asset_url) ? '<button type="button" class="ldd-shop-btn subtle" data-shop-action="edit-image" data-item-id="' + escapeHtml(item.item_id) + '">' +
          (state.editingImageItemId === item.item_id ? 'Đang chỉnh ảnh/GIF' : 'Crop & Adjust') + '</button>' : '') +
        '<button type="button" class="ldd-shop-btn subtle" data-shop-action="' + (item.is_active === true ? 'hide-item' : 'restore-item') +
          '" data-item-id="' + escapeHtml(item.item_id) + '">' + (item.is_active === true ? 'Ẩn vật phẩm' : 'Hiện lại') + '</button>' +
        '<button type="button" class="ldd-shop-btn danger" data-shop-action="delete-item" data-item-id="' + escapeHtml(item.item_id) + '">Xóa hẳn</button>' +
      '</div>' : '';

    const imageEditor = isShopAdmin() && state.editingImageItemId === item.item_id
      ? makeImageEditor(item) : '';
    const avatarUrlEditor = isShopAdmin() && state.editingAssetUrlItemId === item.item_id
      ? makeAssetUrlEditor(item) : '';

    return '<article class="ldd-shop-card' + (owned ? ' is-owned' : '') + (item.is_active === true ? '' : ' is-hidden') + '" data-item-id="' + escapeHtml(item.item_id) + '">' +
      '<div class="ldd-shop-card-art">' + renderArt(item) + '</div>' +
      '<div class="ldd-shop-card-body">' +
        '<div class="ldd-shop-card-topline"><span class="ldd-shop-rarity ' + escapeHtml(item.rarity || 'common') + '">' + rarityLabel(item.rarity) + '</span>' +
        (admin ? '<span class="ldd-shop-owned-tag">Giáo viên dùng miễn phí</span>' : (owned ? '<span class="ldd-shop-owned-tag">Đã sở hữu</span>' : '')) +
        (item.is_active !== true ? '<span class="ldd-shop-hidden-tag">Đã ẩn</span>' : '') + '</div>' +
        '<h3 class="ldd-shop-card-title">' + title + '</h3>' +
        '<p class="ldd-shop-card-description">' + desc + '</p>' +
        '<div class="ldd-shop-card-footer">' + priceDisplay + '<div class="ldd-shop-actions">' + actions + '</div></div>' +
        adminControls + avatarUrlEditor + imageEditor +
      '</div></article>';
  }

  function normaliseShopSearchText(value) {
    return String(value == null ? '' : value)
      .replace(/Đ/g, 'D')
      .replace(/đ/g, 'd')
      .normalize('NFD')
      .replace(/[\\u0300-\\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  // Cache normalized text per catalogue object; typing no longer repeats
  // diacritic normalization for every item on every keystroke.
  function getShopSearchText(item) {
    if (!item || typeof item !== 'object') return '';
    if (shopSearchTextCache.has(item)) return shopSearchTextCache.get(item);
    const text = normaliseShopSearchText([
      item.name, item.description, item.item_id, item.category
    ].join(' '));
    shopSearchTextCache.set(item, text);
    return text;
  }

  function cancelScheduledSearchRender() {
    if (searchRenderTimer !== null) {
      window.clearTimeout(searchRenderTimer);
      searchRenderTimer = null;
    }
  }

  function scheduleSearchRender() {
    cancelScheduledSearchRender();
    // Allow typed characters to paint before regenerating result cards.
    searchRenderTimer = window.setTimeout(function () {
      searchRenderTimer = null;
      render();
    }, 110);
  }

  function render() {
    updateAdminPanel();
    const grid = $('ldd-shop-grid');
    const error = $('ldd-shop-error');
    if (!grid) return;
    if (error) error.hidden = true;
    updateBalance();

    const categoryButtons = document.querySelectorAll('#ldd-shop-categories [data-category]');
    categoryButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.category === state.category)));

    // Admins can browse the full catalog, including hidden items. Students
    // receive active items plus any inactive items they already own.
    let items;
    if (state.category === 'inventory') {
      items = state.catalog.filter(item => state.owned.has(item.item_id));
    } else if (state.category === 'hidden' && isShopAdmin()) {
      items = state.catalog.filter(item => item.is_active !== true);
    } else {
      items = state.catalog.filter(item => item.is_active === true);
    }
    if (state.category !== 'all' && state.category !== 'inventory' && state.category !== 'hidden') {
      items = items.filter(item => item.category === state.category);
    }

    const itemsBeforeSearch = items.length;
    const searchQuery = normaliseShopSearchText(state.searchQuery);
    if (searchQuery) {
      items = items.filter(item => getShopSearchText(item).includes(searchQuery));
    }

    const totalItems = items.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / SHOP_PAGE_SIZE));
    state.page = Math.max(1, Math.min(totalPages, Number(state.page) || 1));

    const searchInput = $('ldd-shop-search');
    if (searchInput) {
      const countLabel = state.category === 'inventory'
        ? 'vật phẩm trong kho'
        : (state.category === 'hidden'
          ? 'vật phẩm đang ẩn'
          : (state.category === 'all'
            ? 'vật phẩm đang mở bán'
            : 'vật phẩm trong danh mục này'));
      searchInput.placeholder = 'Tìm trong ' +
        itemsBeforeSearch.toLocaleString('vi-VN') + ' ' + countLabel;
    }

    const pagination = $('ldd-shop-pagination');
    if (pagination) {
      pagination.hidden = totalPages <= 1;
      pagination.innerHTML = totalPages <= 1 ? '' :
        '<button type="button" class="ldd-shop-page-btn" data-shop-page="previous" data-total-pages="' + totalPages + '"' +
          (state.page <= 1 ? ' disabled' : '') + '>‹ Trước</button>' +
        '<span class="ldd-shop-page-label">Trang ' + state.page.toLocaleString('vi-VN') + ' / ' + totalPages.toLocaleString('vi-VN') + '</span>' +
        '<button type="button" class="ldd-shop-page-btn" data-shop-page="next" data-total-pages="' + totalPages + '"' +
          (state.page >= totalPages ? ' disabled' : '') + '>Tiếp ›</button>';
    }

    if (!totalItems) {
      const emptyTitle = searchQuery ? 'Không tìm thấy vật phẩm' : 'Chưa có vật phẩm';
      const emptyText = searchQuery
        ? 'Thử từ khóa khác hoặc xóa nội dung tìm kiếm để xem thêm vật phẩm.'
        : (state.category === 'inventory' ? 'Bạn chưa sở hữu vật phẩm nào.' :
          (state.category === 'hidden' ? 'Không có vật phẩm nào đang ẩn.' : 'Danh mục này chưa có vật phẩm.'));
      grid.innerHTML = '<div class="ldd-shop-empty"><span class="ldd-shop-empty-icon">' + (searchQuery ? '🔎' : '🎒') + '</span><strong>' + emptyTitle + '</strong><p>' + emptyText + '</p></div>';
      observeShopPreviewVideos(grid);
      updatePreviewNotice();
      return;
    }

    const start = (state.page - 1) * SHOP_PAGE_SIZE;
    const visibleItems = items.slice(start, start + SHOP_PAGE_SIZE);
    grid.innerHTML = visibleItems.map(makeCard).join('');
    observeShopPreviewVideos(grid);
    updatePreviewNotice();
  }

  async function addCustomAvatar(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const button = $('ldd-shop-avatar-submit');
    if (!isShopAdmin()) { notify('Chỉ giảng viên quản trị mới được thêm avatar.'); return; }
    const name = String(form.elements.name.value || '').trim();
    const assetUrl = String(form.elements.asset_url.value || '').trim();
    const description = String(form.elements.description.value || '').trim();
    const price = Number(form.elements.price.value);
    let parsedUrl;
    try { parsedUrl = new URL(assetUrl); } catch (_) { notify('Link avatar chưa đúng định dạng.'); return; }
    if (parsedUrl.protocol !== 'https:' || !/\.(gif|webp|apng|png)$/i.test(parsedUrl.pathname)) {
      notify('Hãy dùng link HTTPS trực tiếp kết thúc bằng .gif, .webp, .apng hoặc .png.'); return;
    }
    if (name.length < 2 || name.length > 48 || !Number.isInteger(price) || price < 1 || price > 5000) {
      notify('Tên avatar cần 2–48 ký tự; giá từ 1 đến 5.000 điểm.'); return;
    }
    const slug = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 36);
    const itemId = 'avatar-custom-' + (slug || 'new-avatar');
    if (button) { button.disabled = true; button.textContent = 'Đang thêm…'; }
    try {
      await api('/rest/v1/rpc/shop_admin_add_avatar', {
        method: 'POST',
        body: JSON.stringify({ p_item_id: itemId, p_name: name, p_description: description, p_asset_url: assetUrl, p_price: price })
      });
      state.category = 'animated_avatar';
      form.reset();
      const priceInput = $('ldd-shop-avatar-price');
      if (priceInput) priceInput.value = '250';
      state.catalog = await getCatalog();
      render();
      notify('Đã thêm avatar “' + name + '” vào cửa hàng.');
    } catch (error) {
      notify(mapError(error));
    } finally {
      if (button) { button.disabled = false; button.textContent = '＋ Thêm avatar vào shop'; }
    }
  }

  async function addCustomCosmetic(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const button = $('ldd-shop-cosmetic-submit');
    if (!isShopAdmin() || isImpersonating()) {
      notify('Chỉ tài khoản quản trị mới được thêm vật phẩm.');
      return;
    }

    const category = String(form.elements.category.value || '').trim();
    const name = String(form.elements.name.value || '').trim();
    const assetUrlRaw = String(form.elements.asset_url.value || '').trim();
    const description = String(form.elements.description.value || '').trim();
    const price = Number(form.elements.price.value);
    let assetUrl;
    try { assetUrl = normaliseCosmeticAssetUrl(assetUrlRaw, category); }
    catch (error) { notify(error && error.message ? error.message : 'Link vật phẩm không hợp lệ.'); return; }

    if (name.length < 2 || name.length > 48 || !Number.isInteger(price) || price < 1 || price > 5000) {
      notify('Tên vật phẩm cần 2–48 ký tự; giá từ 1 đến 5.000 điểm.');
      return;
    }
    const slug = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 44) || 'new-item';
    const categorySlug = category === 'avatar_decoration' ? 'avatar-decoration' : 'nameplate';
    const itemId = 'cosmetic-' + categorySlug + '-' + slug;

    if (button) { button.disabled = true; button.textContent = 'Đang thêm…'; }
    try {
      await api('/rest/v1/rpc/shop_admin_add_cosmetic', {
        method: 'POST',
        body: JSON.stringify({
          p_item_id: itemId,
          p_category: category,
          p_name: name,
          p_description: description,
          p_asset_url: assetUrl,
          p_price: price
        })
      });
      state.category = category;
      form.reset();
      const priceInput = $('ldd-shop-cosmetic-price');
      if (priceInput) priceInput.value = '250';
      state.catalog = await getCatalog();
      render();
      notify('Đã thêm ' + (category === 'avatar_decoration' ? 'Avatar Decoration' : 'Nameplate') + ' “' + name + '” vào cửa hàng.');
    } catch (error) {
      notify(mapError(error));
    } finally {
      if (button) { button.disabled = false; button.textContent = '＋ Thêm vật phẩm trang trí'; }
    }
  }

  async function addCustomBackgroundSkin(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const button = $('ldd-shop-background-submit');
    if (!isShopAdmin() || isImpersonating()) {
      notify('Chỉ tài khoản quản trị mới được thêm Background Skin.');
      return;
    }

    const name = String(form.elements.name.value || '').trim();
    const rawAssetUrl = String(form.elements.asset_url.value || '').trim();
    const description = String(form.elements.description.value || '').trim();
    const price = Number(form.elements.price.value);
    let assetUrl;
    try { assetUrl = normaliseBackgroundAssetUrl(rawAssetUrl); }
    catch (error) {
      notify(error && error.message ? error.message : 'Link background không hợp lệ.');
      return;
    }
    if (name.length < 2 || name.length > 48 || !Number.isInteger(price) || price < 1 || price > 5000) {
      notify('Tên background cần 2–48 ký tự; giá từ 1 đến 5.000 điểm.');
      return;
    }

    const slug = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 44) || 'new-background';
    const itemId = 'background-skin-' + slug;
    if (button) { button.disabled = true; button.textContent = 'Đang thêm…'; }
    try {
      await api('/rest/v1/rpc/shop_admin_add_background_skin', {
        method: 'POST',
        body: JSON.stringify({
          p_item_id: itemId,
          p_name: name,
          p_description: description,
          p_asset_url: assetUrl,
          p_price: price
        })
      });
      state.category = 'background_skin';
      state.page = 1;
      form.reset();
      if (form.elements.price) form.elements.price.value = '150';
      state.catalog = await getCatalog();
      render();
      notify('Đã thêm Background Skin “' + name + '” vào cửa hàng.');
    } catch (error) {
      notify(mapError(error));
    } finally {
      if (button) { button.disabled = false; button.textContent = '＋ Thêm Background Skin'; }
    }
  }

  async function manageItem(itemId, action, button) {
    if (!isShopAdmin() || isImpersonating()) {
      notify('Chỉ tài khoản quản trị mới được quản lý vật phẩm.');
      return;
    }
    const item = currentItem(itemId);
    if (!item) return;
    if (action === 'delete') {
      const confirmed = window.confirm(
        'Xóa vĩnh viễn vật phẩm \"' + item.name + '\"?\\n\\nTất cả học viên sẽ mất quyền sở hữu và trang bị vật phẩm này. Lịch sử giao dịch vẫn được giữ để bảo toàn số điểm đã tiêu; không hoàn lại điểm. Không thể khôi phục.'
      );
      if (!confirmed) return;
    }
    if (button) {
      button.disabled = true;
      button.textContent = action === 'delete' ? 'Đang xóa…' : (action === 'hide' ? 'Đang ẩn…' : 'Đang khôi phục…');
    }
    try {
      await api('/rest/v1/rpc/shop_admin_manage_item', {
        method: 'POST',
        body: JSON.stringify({ p_item_id: itemId, p_action: action, p_adjustments: null })
      });
      if (action === 'delete') {
        state.catalog = state.catalog.filter(row => row.item_id !== itemId);
        state.owned.delete(itemId);
        if (item.slot_key && state.equipped[item.slot_key] === itemId) {
          delete state.equipped[item.slot_key];
        }
        if (state.editingImageItemId === itemId) {
          state.editingImageItemId = null;
          state.imageAdjustmentsDraft = null;
        }
        if (state.editingAssetUrlItemId === itemId) state.editingAssetUrlItemId = null;
        if (state.previewItemId === itemId) state.previewItemId = null;
        leaderboardLooksCache = { key: '', fetchedAt: 0, promise: null };
        applyEquipped();
        document.dispatchEvent(new CustomEvent('ldd:shop-cosmetics-changed'));
        notify('Đã xóa vật phẩm "' + item.name + '", thu hồi khỏi kho và tháo trang bị. Lịch sử chi điểm vẫn được giữ.');
      } else {
        state.catalog = state.catalog.map(row => row.item_id === itemId
          ? Object.assign({}, row, { is_active: action === 'restore' })
          : row);
        notify(action === 'hide'
          ? 'Đã ẩn "' + item.name + '" khỏi cửa hàng. Học viên đã sở hữu vẫn giữ vật phẩm.'
          : 'Đã đưa "' + item.name + '" trở lại cửa hàng.');
      }
      render();
    } catch (error) {
      notify(mapError(error));
      if (button) {
        button.disabled = false;
        button.textContent = action === 'delete' ? 'Xóa hẳn' : (action === 'hide' ? 'Ẩn vật phẩm' : 'Hiện lại');
      }
    }
  }

  async function saveImageAdjustments(itemId, button) {
    if (!isShopAdmin() || isImpersonating()) {
      notify('Chỉ tài khoản quản trị mới được chỉnh ảnh/GIF.');
      return;
    }
    const item = currentItem(itemId);
    if (!item || !item.asset_url) {
      notify('Vật phẩm này không có ảnh để chỉnh sửa.');
      return;
    }
    const adjustments = normaliseImageAdjustments(state.imageAdjustmentsDraft || item);
    if (button) {
      button.disabled = true;
      button.textContent = 'Đang lưu…';
    }
    try {
      const result = normaliseRpc(await api('/rest/v1/rpc/shop_admin_manage_item', {
        method: 'POST',
        body: JSON.stringify({
          p_item_id: itemId,
          p_action: 'adjust',
          p_adjustments: adjustments
        })
      }));
      state.catalog = state.catalog.map(row => row.item_id === itemId
        ? Object.assign({}, row, { image_adjustments: result.image_adjustments || adjustments })
        : row);
      state.imageAdjustmentsDraft = normaliseImageAdjustments(result.image_adjustments || adjustments);

      // The shop demo now reflects the saved values. Re-apply those same values
      // to equipped account/profile avatars and force leaderboard cosmetics to
      // reload the updated image_adjustments instead of using the 20s cache.
      leaderboardLooksCache = { key: '', fetchedAt: 0, promise: null };
      applyEquipped();
      document.dispatchEvent(new CustomEvent('ldd:shop-cosmetics-changed'));
      render();
      notify('Đã lưu khung crop và thông số ảnh/GIF của "' + item.name + '".');
    } catch (error) {
      notify(mapError(error));
      if (button) {
        button.disabled = false;
        button.textContent = 'Lưu chỉnh sửa';
      }
    }
  }

  async function saveCosmeticAssetUrl(itemId, button) {
    if (!isShopAdmin() || isImpersonating()) {
      notify('Chỉ tài khoản quản trị mới được đổi link vật phẩm.');
      return;
    }
    const item = currentItem(itemId);
    const card = button && button.closest('.ldd-shop-card');
    const input = card && card.querySelector('[data-asset-url-input]');
    if (!item || !['animated_avatar','avatar_decoration','nameplate'].includes(item.category) || !input) return;

    let assetUrl;
    try {
      assetUrl = item.category === 'animated_avatar'
        ? normaliseAvatarAssetUrl(input.value)
        : (item.category === 'background_skin'
          ? normaliseBackgroundAssetUrl(input.value)
          : normaliseCosmeticAssetUrl(input.value, item.category));
    } catch (error) {
      notify(error && error.message ? error.message : 'Link vật phẩm không hợp lệ.');
      input.focus();
      return;
    }
    if (assetUrl === String(item.asset_url || '').trim()) {
      notify('Link vật phẩm chưa thay đổi.');
      return;
    }

    if (button) { button.disabled = true; button.textContent = 'Đang lưu…'; }
    try {
      const updateRpc = item.category === 'background_skin'
        ? 'shop_admin_update_background_asset'
        : 'shop_admin_update_cosmetic_asset';
      const result = normaliseRpc(await api('/rest/v1/rpc/' + updateRpc, {
        method: 'POST',
        body: JSON.stringify({ p_item_id: itemId, p_asset_url: assetUrl })
      }));
      const savedUrl = String(result.asset_url || assetUrl);
      state.catalog = state.catalog.map(row => row.item_id === itemId
        ? Object.assign({}, row, { asset_url: savedUrl })
        : row);
      state.editingAssetUrlItemId = null;
      leaderboardLooksCache = { key: '', fetchedAt: 0, promise: null };
      applyEquipped();
      document.dispatchEvent(new CustomEvent('ldd:shop-cosmetics-changed'));
      render();
      notify('Đã cập nhật link vật phẩm "' + item.name + '".');
    } catch (error) {
      notify(mapError(error));
      if (button) { button.disabled = false; button.textContent = 'Lưu link mới'; }
    }
  }

  async function saveAvatarAssetUrl(itemId, button) {
    if (!isShopAdmin() || isImpersonating()) {
      notify('Chỉ tài khoản quản trị mới được đổi link avatar.');
      return;
    }
    const item = currentItem(itemId);
    const card = button && button.closest('.ldd-shop-card');
    const input = card && card.querySelector('[data-asset-url-input]');
    if (!item || item.category !== 'animated_avatar' || !input) return;

    let assetUrl;
    try { assetUrl = normaliseAvatarAssetUrl(input.value); }
    catch (error) {
      notify(error && error.message ? error.message : 'Link avatar không hợp lệ.');
      input.focus();
      return;
    }
    if (assetUrl === String(item.asset_url || '').trim()) {
      notify('Link avatar chưa thay đổi.');
      return;
    }

    if (button) { button.disabled = true; button.textContent = 'Đang lưu…'; }
    try {
      const result = normaliseRpc(await api('/rest/v1/rpc/shop_admin_update_avatar_url', {
        method: 'POST',
        body: JSON.stringify({ p_item_id: itemId, p_asset_url: assetUrl })
      }));
      const savedUrl = String(result.asset_url || assetUrl);
      state.catalog = state.catalog.map(row => row.item_id === itemId
        ? Object.assign({}, row, { asset_url: savedUrl })
        : row);
      state.editingAssetUrlItemId = null;
      leaderboardLooksCache = { key: '', fetchedAt: 0, promise: null };
      applyEquipped();
      document.dispatchEvent(new CustomEvent('ldd:shop-cosmetics-changed'));
      render();
      notify('Đã cập nhật link avatar "' + item.name + '".');
    } catch (error) {
      notify(mapError(error));
      if (button) { button.disabled = false; button.textContent = 'Lưu link mới'; }
    }
  }

  async function savePrice(itemId, button) {
    if (!isShopAdmin() || isImpersonating()) {
      notify('Chỉ giảng viên quản trị mới được điều chỉnh giá cửa hàng.');
      return;
    }
    const item = currentItem(itemId);
    const card = button && button.closest('.ldd-shop-card');
    const input = card && card.querySelector('[data-shop-price-input]');
    const nextPrice = Number(input && input.value);
    if (!item || !Number.isInteger(nextPrice) || nextPrice < 1 || nextPrice > 5000) {
      notify('Giá bán phải là số nguyên từ 1 đến 5.000 điểm.');
      return;
    }
    if (nextPrice === Number(item.price)) {
      notify('Giá sản phẩm chưa thay đổi.');
      return;
    }

    if (button) { button.disabled = true; button.textContent = 'Đang lưu…'; }
    try {
      const result = normaliseRpc(await api('/rest/v1/rpc/shop_admin_update_price', {
        method:'POST',
        body:JSON.stringify({p_item_id:itemId,p_price:nextPrice})
      }));
      state.catalog = state.catalog.map(function (row) {
        return row.item_id === itemId ? Object.assign({}, row, {price:Number(result.price || nextPrice)}) : row;
      });
      render();
      notify('Đã cập nhật giá ' + item.name + ' thành ' + nextPrice.toLocaleString('vi-VN') + ' điểm.');
    } catch (error) {
      notify(mapError(error));
      if (button) { button.disabled = false; button.textContent = 'Lưu giá'; }
    }
  }

  async function purchase(itemId, button) {
    if (isImpersonating()) {
      notify('Không thể mua vật phẩm trong chế độ giảng viên xem như học viên.');
      return;
    }
    const item = currentItem(itemId);
    if (!item || state.owned.has(itemId)) return;
    if (state.balance < Number(item.price || 0)) {
      notify('Bạn chưa có đủ điểm chăm chỉ để mua vật phẩm này.');
      return;
    }
    const confirmed = window.confirm('Mua "' + item.name + '" với giá ' + Number(item.price).toLocaleString('vi-VN') + ' điểm chăm chỉ?\n\nVật phẩm sẽ được lưu vĩnh viễn trong kho của bạn.');
    if (!confirmed) return;
    if (button) { button.disabled = true; button.textContent = 'Đang mua…'; }
    try {
      const result = normaliseRpc(await api('/rest/v1/rpc/shop_purchase_item', {
        method:'POST',
        body:JSON.stringify({p_item_id:itemId})
      }));
      state.balance = Number(result.balance != null ? result.balance : state.balance - Number(item.price));
      state.owned.add(itemId);
      state.spent += Number(result.points_spent || item.price);
      notify('Đã mua ' + item.name + '. Vật phẩm đã được lưu vào Kho đồ.');
      await refresh(false);
    } catch (error) {
      notify(mapError(error));
      if (button) { button.disabled = false; button.textContent = 'Mua ngay'; }
    }
  }

  async function equip(itemId, button) {
    if (effectsAreDisabled()) {
      notify('Hãy bật hiệu ứng giao diện trước khi trang bị vật phẩm. Bộ đồ đã lưu sẽ được mặc lại khi bật hiệu ứng.');
      return;
    }
    if (isImpersonating()) {
      notify('Không thể trang bị vật phẩm trong chế độ giảng viên xem như học viên.');
      return;
    }
    const item = currentItem(itemId);
    const admin = isShopAdmin();
    if (!item || (!admin && !state.owned.has(itemId))) return;
    if (button) { button.disabled = true; button.textContent = 'Đang trang bị…'; }
    try {
      await api('/rest/v1/rpc/shop_equip_item', {
        method:'POST',
        body:JSON.stringify({p_item_id:itemId})
      });
      state.equipped[item.slot_key] = itemId;
      state.previewItemId = null;
      leaderboardLooksCache = { key: '', fetchedAt: 0, promise: null };
      applyEquipped();
      playEquipFeedback(item);
      document.dispatchEvent(new CustomEvent('ldd:shop-cosmetics-changed'));
      updatePreviewNotice();
      notify((admin ? 'Đã trang bị miễn phí ' : 'Đã trang bị ') + item.name + '.');
      render();
    } catch (error) {
      notify(mapError(error));
      if (button) { button.disabled = false; button.textContent = 'Trang bị'; }
    }
  }


  async function unequip(itemId, button) {
    if (isImpersonating()) {
      notify('Không thể tháo vật phẩm trong chế độ giảng viên xem như học viên.');
      return;
    }
    const item = currentItem(itemId);
    if (!item || state.equipped[item.slot_key] !== itemId) return;
    if (button) { button.disabled = true; button.textContent = 'Đang tháo…'; }
    try {
      await api('/rest/v1/rpc/shop_unequip_item', {
        method:'POST',
        body:JSON.stringify({p_slot_key:item.slot_key})
      });
      delete state.equipped[item.slot_key];
      state.previewItemId = null;
      leaderboardLooksCache = { key: '', fetchedAt: 0, promise: null };
      applyEquipped();
      document.dispatchEvent(new CustomEvent('ldd:shop-cosmetics-changed'));
      render();
      notify('Đã tháo ' + item.name + '.');
    } catch (error) {
      notify(mapError(error));
      if (button) { button.disabled = false; button.textContent = 'Tháo'; }
    }
  }

  function previewSkin(itemId) {
    if (effectsAreDisabled()) {
      notify('Hãy bật hiệu ứng giao diện để xem thử vật phẩm.');
      return;
    }
    const item = currentItem(itemId);
    if (!item || !canPreviewItem(item) || !state.loadedUser || isImpersonating()) return;
    if (state.previewItemId === item.item_id) {
      exitPreview();
      return;
    }
    // One browser-local preview at a time. The server equipment map is never
    // mutated here; only the local renderer temporarily substitutes one slot.
    state.previewItemId = item.item_id;
    applyEquipped();
    updatePreviewNotice();
    render();
    notify('Đang xem thử ' + item.name +
      '. Chỉ bạn trên trình duyệt này nhìn thấy; không trừ điểm, không lưu trang bị và không ảnh hưởng người khác.');
  }

  function exitPreview() {
    if (!state.previewItemId) return;
    state.previewItemId = null;
    applyEquipped();
    updatePreviewNotice();
    render();
  }

  function updatePreviewNotice() {
    const notice = $('ldd-shop-preview-notice');
    const text = $('ldd-shop-preview-text');
    const item = state.previewItemId ? currentItem(state.previewItemId) : null;
    if (notice) notice.hidden = !item;
    if (text && item) {
      text.textContent = 'Đang xem thử ' + item.name +
        '. Chỉ bạn trên trình duyệt này nhìn thấy; không lưu trang bị và không ảnh hưởng người khác.';
    }
  }

  function notify(message) {
    const toast = $('ldd-shop-toast');
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => { toast.hidden = true; }, 3200);
  }

  function mapError(error) {
    const message = String(error && error.message || '');
    if (message.includes('INSUFFICIENT_POINTS')) return 'Số dư điểm chăm chỉ không đủ. Hãy tích lũy thêm nhé!';
    if (message.includes('ITEM_ALREADY_OWNED')) return 'Bạn đã sở hữu vật phẩm này rồi.';
    if (message.includes('ITEM_NOT_AVAILABLE')) return 'Vật phẩm hiện không còn được mở bán.';
    if (message.includes('AUTH_REQUIRED')) return 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.';
    if (message.includes('ADMIN_ONLY')) return 'Tài khoản hiện tại không có quyền quản lý cửa hàng.';
    if (message.includes('ITEM_NOT_FOUND')) return 'Không tìm thấy vật phẩm trong cửa hàng.';
    if (message.includes('ITEM_HAS_NO_IMAGE')) return 'Vật phẩm này chưa có ảnh/GIF để chỉnh.';
    if (message.includes('INVALID_IMAGE_ADJUSTMENTS')) return 'Thông số crop/adjust không hợp lệ. Hãy kiểm tra lại các thanh điều chỉnh.';
    if (message.includes('INVALID_AVATAR_URL')) return 'Link phải là HTTPS trực tiếp tới file GIF, WebP, APNG hoặc PNG.';
    if (message.includes('INVALID_COSMETIC_URL')) return 'Link phải là HTTPS trực tiếp tới ảnh hoặc video được hỗ trợ.';
    if (message.includes('INVALID_COSMETIC_CATEGORY')) return 'Loại vật phẩm trang trí không hợp lệ.';
    if (message.includes('INVALID_BACKGROUND_URL')) return 'Background cần là SVG trong thư mục background-skins/ hoặc ảnh HTTPS được hỗ trợ.';
    if (message.includes('INVALID_BACKGROUND_NAME')) return 'Tên background cần từ 2 đến 48 ký tự.';
    if (message.includes('BACKGROUND_SKIN_NOT_FOUND')) return 'Không tìm thấy Background Skin cần cập nhật.';
    if (message.includes('INVALID_ITEM_ID') || message.includes('ITEM_ID_EXISTS')) return 'Tên avatar này đã được dùng. Hãy đổi tên avatar rồi thử lại.';
    if (message.includes('INVALID_AVATAR_NAME')) return 'Tên avatar cần từ 2 đến 48 ký tự.';
    if (message.includes('INVALID_AVATAR_PRICE')) return 'Giá avatar phải từ 1 đến 5.000 điểm.';
    if (message.includes('INVALID_ITEM_PRICE')) return 'Giá bán phải từ 1 đến 5.000 điểm.';
    if (message.includes('AVATAR_DESCRIPTION_TOO_LONG')) return 'Mô tả không được vượt quá 180 ký tự.';
    if (message.includes('ITEM_NOT_OWNED')) return 'Bạn chưa sở hữu vật phẩm này.';
    return message || 'Không thể hoàn tất thao tác. Vui lòng thử lại.';
  }

  function syncShopPanelVisibility() {
    const inside = $('inside');
    const shopTab = $(TAB_ID);
    if (!inside || !shopTab || shopTab.parentElement !== inside) return;

    const otherActive = Array.from(inside.children).some(function (panel) {
      return panel !== shopTab &&
        panel.classList &&
        panel.classList.contains('main-tab-content') &&
        panel.classList.contains('active');
    });

    // If any other top-level section is active, the shop is never allowed
    // to remain active/visible alongside it.
    if (otherActive && shopTab.classList.contains('active')) {
      shopTab.classList.remove('active');
    }

    const visible = !otherActive && shopTab.classList.contains('active');
    if (visible) shopTab.setAttribute('data-shop-visible', '1');
    else shopTab.removeAttribute('data-shop-visible');

    shopTab.setAttribute('aria-hidden', visible ? 'false' : 'true');
    shopTab.inert = !visible;
  }

  function installShopTabIsolation() {
    const inside = $('inside');
    if (!inside || inside.dataset.lddShopIsolation === '1') return;
    inside.dataset.lddShopIsolation = '1';

    const observer = new MutationObserver(function () {
      syncShopPanelVisibility();
      Array.from(inside.children).forEach(function (panel) {
        if (!panel || !panel.classList ||
            !panel.classList.contains('main-tab-content') ||
            panel.dataset.lddShopVisibilityObserved === '1') return;
        panel.dataset.lddShopVisibilityObserved = '1';
        observer.observe(panel, { attributes: true, attributeFilter: ['class'] });
      });
    });

    observer.observe(inside, { childList: true });
    Array.from(inside.children).forEach(function (panel) {
      if (!panel || !panel.classList || !panel.classList.contains('main-tab-content')) return;
      panel.dataset.lddShopVisibilityObserved = '1';
      observer.observe(panel, { attributes: true, attributeFilter: ['class'] });
    });

    document.addEventListener('click', function (event) {
      const trigger = event.target && event.target.closest
        ? event.target.closest('.main-tab-btn[data-main-target]')
        : null;
      if (!trigger) return;
      // Wait until the site's own tab handlers finish switching active panels.
      requestAnimationFrame(syncShopPanelVisibility);
    }, true);

    window.addEventListener('popstate', function () {
      requestAnimationFrame(syncShopPanelVisibility);
    });

    syncShopPanelVisibility();
  }

  function init() {
    if (!$('inside')) return;
    ensureTab();
    ensureNavigation();
    installShopTabIsolation();
    installBackgroundThemeObserver();
    installBackgroundPerformanceBudget();
    document.addEventListener('ldd:effects-preference-changed', function (event) {
      const detail = event && event.detail || {};
      const enabled = detail.enabled === true;
      applyEquipped();
      if (detail.persist === true) {
        queueEffectsEquipmentSync(enabled, true);
      } else if (enabled) {
        const equippedItems = EFFECTS_EQUIPMENT_SLOT_ORDER
          .map(function (slot) { return currentItem(state.equipped[slot]); })
          .filter(Boolean);
        playEquipFeedbackSequence(equippedItems);
      }
    });
    const shopTab = $(TAB_ID);
    const exitPreviewButton = $('ldd-shop-exit-preview');
    const avatarForm = $('ldd-shop-avatar-form');
    if (avatarForm) avatarForm.addEventListener('submit', addCustomAvatar);
    const cosmeticForm = $('ldd-shop-cosmetic-form');
    if (cosmeticForm) cosmeticForm.addEventListener('submit', addCustomCosmetic);
    const backgroundForm = $('ldd-shop-background-form');
    if (backgroundForm) backgroundForm.addEventListener('submit', addCustomBackgroundSkin);
    updateAdminPanel();
    if (exitPreviewButton) exitPreviewButton.addEventListener('click', exitPreview);
    document.addEventListener('click', function (event) {
      const trigger = event.target.closest('.main-tab-btn[data-main-target="' + TAB_ID + '"]');
      if (trigger) {
        if (state.previewItemId) exitPreview();
        refresh(false);
      }
    });

    const account = $('account-area');
    if (account) {
      // Track an actual authenticated -> unauthenticated transition, not every
      // class/style mutation on #account-area. Cosmetic cleanup can itself touch
      // that observed element, so the reset must be strictly one-shot per logout.
      let observedUserId = (function () {
        const session = readSession();
        return session && session.user && session.user.id || null;
      })();

      new MutationObserver(function () {
        const session = readSession();
        const userId = session && session.user && session.user.id || null;
        updateAdminPanel();

        if (userId) {
          observedUserId = userId;
          if (userId !== state.loadedUser) refresh(false);
          return;
        }

        if (!observedUserId) return;
        observedUserId = null;

        // Invalidate pending shop requests and remove all cosmetics from the signed-out account.
        ++state.request;
        state.loading = false;
        clearShopSessionState();
      }).observe(account, {attributes:true,attributeFilter:['style','class']});
    }
    const impersonationBanner = $('impersonation-banner');
    if (impersonationBanner) {
      new MutationObserver(function () {
        if (isImpersonating()) {
          clearShopSessionState();
          renderMessage('Cửa hàng đang ở chế độ chỉ xem khi giảng viên xem như học viên. Hãy quay lại tài khoản của mình để mua hoặc trang bị vật phẩm.');
        }
      }).observe(impersonationBanner, {attributes:true,attributeFilter:['style','class','hidden']});
    }
    const session = readSession();
    if (session && session.access_token) refresh(false);
    window.LDDRewardShop = Object.freeze({
      refresh: refresh,
      exitPreview: exitPreview,
      getBalance: function () { return state.balance; },
      whenThemeReady: function () { return initialThemeReadyPromise; },
      isThemeReadyFor: function (userId) {
        return !!userId &&
          initialThemeReadySettled &&
          initialThemeReadyUserId === userId &&
          state.loadedUser === userId;
      },
      getLeaderboardCosmetics: getLeaderboardCosmetics,
      applyLeaderboardLooks: applyLeaderboardLooks
    });
    document.dispatchEvent(new CustomEvent('ldd:shop-ready'));
    document.dispatchEvent(new CustomEvent('ldd:shop-cosmetics-changed'));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
  else init();
})();