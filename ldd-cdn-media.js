/* LDD MEDIA URL NORMALIZER
   Backblaze B2 remains the storage origin. Public browser delivery for the
   lddenglish bucket is routed through Cloudflare CDN.
*/
(function () {
  'use strict';
  if (window.LDDMedia && window.LDDMedia.version) return;

  const CDN_BASE = 'https://cdn.lddenglish.page';
  const B2_BUCKET_URL = /https?:\/\/[^/]+\.backblazeb2\.com\/file\/lddenglish(?=\/|[?#]|$)/gi;

  // Cheap literal pre-check: innerHTML/setAttribute/fetch all route through
  // here and almost never contain a B2 URL, so skip the full URL pattern then.
  const B2_HOST_HINT = /backblazeb2\.com/i;

  function toCdnUrl(value) {
    if (typeof value !== 'string' || !value) return value;
    if (!B2_HOST_HINT.test(value)) return value;
    return value.replace(B2_BUCKET_URL, CDN_BASE);
  }

  function patchUrlProperty(proto, property) {
    if (!proto) return;
    const descriptor = Object.getOwnPropertyDescriptor(proto, property);
    if (!descriptor || typeof descriptor.set !== 'function' || typeof descriptor.get !== 'function') return;
    try {
      Object.defineProperty(proto, property, {
        configurable: descriptor.configurable,
        enumerable: descriptor.enumerable,
        get: descriptor.get,
        set: function (value) {
          return descriptor.set.call(this, toCdnUrl(value));
        }
      });
    } catch (_) {}
  }

  if (typeof Element !== 'undefined') {
    const originalSetAttribute = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (name, value) {
      const key = String(name || '').toLowerCase();
      if (key === 'src' || key === 'href' || key === 'poster' || key === 'srcset') {
        value = toCdnUrl(String(value));
      }
      return originalSetAttribute.call(this, name, value);
    };

    const htmlDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
    if (htmlDescriptor && htmlDescriptor.get && htmlDescriptor.set) {
      try {
        Object.defineProperty(Element.prototype, 'innerHTML', {
          configurable: htmlDescriptor.configurable,
          enumerable: htmlDescriptor.enumerable,
          get: htmlDescriptor.get,
          set: function (value) {
            return htmlDescriptor.set.call(this, toCdnUrl(String(value)));
          }
        });
      } catch (_) {}
    }

    if (Element.prototype.insertAdjacentHTML) {
      const originalInsertAdjacentHTML = Element.prototype.insertAdjacentHTML;
      Element.prototype.insertAdjacentHTML = function (position, markup) {
        return originalInsertAdjacentHTML.call(this, position, toCdnUrl(String(markup)));
      };
    }
  }

  patchUrlProperty(window.HTMLImageElement && HTMLImageElement.prototype, 'src');
  patchUrlProperty(window.HTMLImageElement && HTMLImageElement.prototype, 'srcset');
  patchUrlProperty(window.HTMLMediaElement && HTMLMediaElement.prototype, 'src');
  patchUrlProperty(window.HTMLSourceElement && HTMLSourceElement.prototype, 'src');
  patchUrlProperty(window.HTMLAnchorElement && HTMLAnchorElement.prototype, 'href');
  patchUrlProperty(window.HTMLLinkElement && HTMLLinkElement.prototype, 'href');
  patchUrlProperty(window.HTMLVideoElement && HTMLVideoElement.prototype, 'poster');
  patchUrlProperty(window.HTMLIFrameElement && HTMLIFrameElement.prototype, 'src');

  // Normalize direct fetch() calls and Supabase JSON write payloads before
  // they leave the browser. Object paths and query strings remain unchanged.
  if (typeof window.fetch === 'function') {
    const originalFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      let nextInput = input;
      try {
        if (typeof input === 'string') nextInput = toCdnUrl(input);
        else if (typeof URL !== 'undefined' && input instanceof URL) nextInput = toCdnUrl(input.href);
        else if (typeof Request !== 'undefined' && input instanceof Request) {
          const normalizedUrl = toCdnUrl(input.url);
          if (normalizedUrl !== input.url) nextInput = new Request(normalizedUrl, input);
        }
      } catch (_) {}

      let nextInit = init;
      if (init && typeof init === 'object') {
        nextInit = Object.assign({}, init);
        if (typeof init.body === 'string') nextInit.body = toCdnUrl(init.body);
        else if (typeof URLSearchParams !== 'undefined' && init.body instanceof URLSearchParams) {
          nextInit.body = new URLSearchParams(toCdnUrl(init.body.toString()));
        }
      }
      return originalFetch(nextInput, nextInit);
    };
  }

  if (window.XMLHttpRequest && XMLHttpRequest.prototype.open) {
    const originalOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (method, url) {
      const args = Array.prototype.slice.call(arguments);
      args[1] = toCdnUrl(String(url));
      return originalOpen.apply(this, args);
    };
  }

  if (typeof window.open === 'function') {
    const originalWindowOpen = window.open.bind(window);
    window.open = function (url) {
      const args = Array.prototype.slice.call(arguments);
      if (typeof args[0] === 'string') args[0] = toCdnUrl(args[0]);
      return originalWindowOpen.apply(window, args);
    };
  }

  window.LDDMedia = Object.freeze({ version: '1.0.0', toCdnUrl: toCdnUrl });
})();
