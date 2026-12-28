# LDD English V2

The notebook dashboard lives beside the existing site. Building this package does not deploy it. Use Node 22.12+ or Node 24 and run the following commands inside `v2`.

```sh
npm ci
npm test
npm run build
npm run pack
```

## Three ways to preview

- Run `npm run preview` after building to serve the Nuxt app. The Nitro POST route `/api/practice` checks a single sample response and returns a result with a short explanation. It has no database or auth dependency and grants no points.
- Open `dist/LDD-English-V2.html` directly for the offline demo. Sample answers are embedded in that file. Never put actual exam data or credentials in this bundle. The listening demo uses an available system speech voice and shows text if playback fails. The speaking card practices dialogue choices and does not grade audio.
- In a **local checkout** run `npm run pack -- --host` to create a separate `ldd-notebook-preview.html` beside the original index. Serve the repo root over localhost with the normal LDD development setup. Open only that preview path to try the overlay after signing in. The script refuses to overwrite an existing copy. Remove the generated preview HTML after testing. Keep both it and the generated bundle out of commits. This mode uses the existing site's login, data and network behavior. It offers no standalone login.

## Boundaries

The optional host adapter watches the authenticated home panel. It reads the current name, streak, marked days, mission buttons and top five from LDD's existing DOM. It calls existing tab and mission buttons, removes its overlay on exit, and leaves the underlying study screens intact. Missing targets fall back to the old UI. Select **Về bản cũ** in the sidebar or settings to dismiss it. There is no Supabase client, additional API call, service worker or access to session tokens in the adapter. All demo data is separate. The existing app remains the authority on access and progress.

The adapter is experimental. Check it against a signed-in staging session before deployment, including teacher mode, expiry, account changes, mobile keyboards and a real assignment. The standalone demo does not replicate the existing curriculum or personal progress.

## Tests

Run `python -m pip install playwright` and `python -m playwright install chromium` for the browser test, or point `CHROMIUM` to a local Chromium executable. Run `python tests/browser.py` after packing. To test the Nuxt version, set `TEST_URL` to a local server such as `http://127.0.0.1:3000`. The host test uses a small synthetic DOM. No student credentials are needed.

The icons and layout are implemented locally. The logo is a resized copy of the existing LDD brand image. Fonts are served from the installed Fontsource packages.
