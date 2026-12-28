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

The optional host adapter watches the authenticated home panel. It reads the current name, streak, marked days, mission buttons and top five from LDD's existing DOM. It calls existing tab and mission buttons, removes its overlay on exit, and leaves the underlying study screens intact. Missing targets fall back to the old UI. Select **Về bản cũ** in the sidebar or settings to dismiss it. The generated host preview uses the existing authenticated client for the scoped IPA feedback read described below. It does not expose credentials or create a new client. All demo data is separate. The existing app remains the authority on access and progress.

The adapter is experimental. Check it against a signed-in staging session before deployment, including teacher mode, expiry, account changes, mobile keyboards and a real assignment. The standalone demo does not replicate the existing curriculum or personal progress.

## Tests

Run `python -m pip install playwright` and `python -m playwright install chromium` for the browser test, or point `CHROMIUM` to a local Chromium executable. Run `python tests/browser.py` after packing. To test the Nuxt version, set `TEST_URL` to a local server such as `http://127.0.0.1:3000`. The host test uses a small synthetic DOM. No student credentials are needed.

The icons and layout are implemented locally. The logo is a resized copy of the existing LDD brand image. Fonts are served from the installed Fontsource packages.

## Study pages

Use the notebook sidebar, bottom dock or a direct fragment such as `#/phien-am`, `#/tu-vung` or `#/ngu-phap`. The dashboard's daily buttons still open the short drills. The three study pages also expose those drills under “Kiểm tra nhanh”. In host mode the corresponding header action opens the existing app tab instead. Existing assignment and progress flows stay with LDD.

- IPA covers all 44 chart entries. Playback uses an English system voice. Recording needs a supported secure context and microphone permission. It stops after ten seconds and is discarded when switching sounds, leaving the page or hiding the document for navigation. The recorder does not upload, transcribe or grade the clip.
- Opening one sound replaces the chart with one Vimeo player and the teacher note. Online playback requires Vimeo access. Going back unloads the player, stops the microphone, and restores the selected group and focus. The generated catalog checks the 44 video links and original symbol keys in the root index. The standalone HTML and Nuxt demo use labeled sample grades and notes.
- Only `pack -- --host` produces a preview copy of the V1 phonetics script in `dist/ipa-host.js`. The original script stays unchanged. Chart colors follow the existing dashboard DOM. The dashboard lacks teacher text, so selecting a sound in this preview reads at most one latest recording row for the signed-in learner and original symbol, selecting only grade flags and text. No audio is requested. A typical short note costs a few hundred bytes of JSON, with actual size dependent on note length. Requests are shared for 30 seconds within the mounted lesson and invalidated on grade changes. No polling, database writes or feedback storage. The regular login and V1 submission flow still apply.
- Vocabulary uses text from the existing root-level grade and topic data files. Run these scripts from a full checkout. The npm lifecycle runs `scripts/curriculum.mjs` before dev, tests, packing and building. Acorn parses literal data without executing it. Generated sets stay out of Git. The Nuxt client imports sets on demand. The downloadable and adapter builds include all sets. Typing practice uses the filtered cards and gives first-try credit only for unaided responses.
- Eight short grammar lessons provide 24 practice questions. The Nuxt version uses the same grading endpoint as the daily drills. These lessons are independent of the private grammar folders in the current app.
- Demo marks, the last deck position and saved cards live in local storage. Clear them under settings. The host adapter keeps study marks in memory only. These activities are practice and never award real XP.
- Run `python tests/study.py` alongside the original browser check. Chromium uses a simulated microphone, including a check for the unsupported-device message. This does not validate physical microphones, operating-system voices or logged-in student sessions.
