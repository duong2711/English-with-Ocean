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
- Open `dist/LDD-English-V2.html` directly for the offline demo. Sample answers are embedded in that file. Never put actual exam data or credentials in this bundle. The listening demo uses an available system speech voice and shows text if playback fails. The short speaking quiz uses dialogue choices. The full speaking page uses the read-aloud flow described below.
- In a **local checkout** run `npm run pack -- --host` to create a separate `ldd-notebook-preview.html` beside the original index. Serve the repo root over localhost with the normal LDD development setup. Open only that preview path to try the overlay after signing in. The script refuses to overwrite an existing copy. Remove the generated preview HTML after testing. Keep both it and the generated bundle out of commits. This mode uses the existing site's login, data and network behavior. It offers no standalone login.

## Boundaries

The optional host adapter watches the authenticated home panel. It reads the current name, streak, marked days, mission buttons and top five from LDD's existing DOM. It calls existing tab and mission buttons, removes its overlay on exit, and leaves the underlying study screens intact. Missing targets fall back to the old UI. Select **Về bản cũ** in the sidebar or settings to dismiss it. The generated host preview uses the existing authenticated client for IPA comments and the opt-in vocabulary integrations below. It does not expose credentials or create a new client. All demo data is separate. The existing app remains the authority on access and progress.

The adapter is experimental. Check it against a signed-in staging session before deployment, including teacher mode, expiry, account changes, mobile keyboards and a real assignment. The standalone demo does not replicate the existing curriculum or personal progress.

## Tests

Run `python -m pip install playwright` and `python -m playwright install chromium` for the browser test, or point `CHROMIUM` to a local Chromium executable. Run `python tests/browser.py` after packing. To test the Nuxt version, set `TEST_URL` to a local server such as `http://127.0.0.1:3000`. The host test uses a small synthetic DOM. No student credentials are needed.

The icons and layout are implemented locally. The logo is a resized copy of the existing LDD brand image. Fonts are served from the installed Fontsource packages.

## Study pages

Use the notebook sidebar, bottom dock or a direct fragment such as `#/phien-am`, `#/tu-vung` or `#/ngu-phap`. The dashboard's daily buttons still open the short drills. Study pages also offer short drills under “Kiểm tra nhanh”. Vocabulary uses “Từ vựng đã lưu” for self-tests. In host mode the corresponding header action opens the existing app tab instead. Existing assignment and progress flows stay with LDD.

- IPA covers all 44 chart entries. Playback uses an English system voice. Recording needs a supported secure context and microphone permission. It stops after ten seconds and is discarded when switching sounds, leaving the page or hiding the document for navigation. The recorder does not upload, transcribe or grade the clip.
- Opening one sound replaces the chart with one Vimeo player and the teacher note. Online playback requires Vimeo access. Going back unloads the player, stops the microphone, and restores the selected group and focus. The generated catalog checks the 44 video links and original symbol keys in the root index. The standalone HTML and Nuxt demo use labeled sample grades and notes.
- Only `pack -- --host` produces a preview copy of the V1 phonetics script in `dist/ipa-host.js`. The original script stays unchanged. Chart colors follow the existing dashboard DOM. The dashboard lacks teacher text, so selecting a sound in this preview reads at most one latest recording row for the signed-in learner and original symbol, selecting only grade flags and text. No audio is requested. A typical short note costs a few hundred bytes of JSON, with actual size dependent on note length. Requests are shared for 30 seconds within the mounted lesson and invalidated on grade changes. No polling, database writes or feedback storage. The regular login and V1 submission flow still apply.
- Vocabulary uses text from the existing root-level grade and topic data files. Run these scripts from a full checkout. The npm lifecycle runs `scripts/curriculum.mjs` before dev, tests, packing and building. Acorn parses literal data without executing it. Generated sets stay out of Git. The Nuxt client imports sets on demand. The downloadable and adapter builds include all sets. Typing practice uses the full unit. Search and bookmark filters only affect card review.
- Eight short grammar lessons provide 24 practice questions. The Nuxt version uses the same grading endpoint as the daily drills. These lessons are independent of the private grammar folders in the current app.
- Demo marks, the last deck position and saved cards live in local storage. Clear them under settings. The host adapter keeps study marks in memory only. These activities are practice and never award real XP.
- Run `python tests/study.py` and `python tests/workshop.py` alongside the original browser check. Chromium uses a simulated microphone, including a check for the unsupported-device message. This does not validate physical microphones, operating-system voices or logged-in student sessions.

## Vocabulary workshop

Choose a textbook, one of the 20 topics, or one of three introductory level pairs. The level sets have 36 locally written cards in six small lessons. Treat their levels as approximate. The original 2,641 textbook and topic words use the sentence forms actually required by the gap. Exceptions where the original example lacks the term are listed in `scripts/examples.mjs`.

- Every activity starts with a fresh allowance of five mistakes. Incorrect gaps and pairs count individually. The sixth mistake ends the activity. In typing, a mistake returns the learner to sentence one, keeping previously passed readings in the current run. A reading must score strictly above 40 to pass. Skips are shown separately. Speech failures do not consume the allowance.
- Puzzle accepts a start and end cell, or mouse drag. Selecting letters has no scoring effect until the learner confirms. Matching also allows revisions before confirmation.
- School stories use the 680 text frames in the 12 source books. Their local image fields are empty. In the optional authenticated preview, only opening a story requests the selected grade and unit (up to 24 rows with four fields, reused within that workshop). HTTPS panel images appear after correct entry. Story markup is rendered as text and input controls. Preview unlocks do not change the original story progress.
- Standalone and Nuxt demo reading uses browser speech recognition when available. The browser may send speech to its recognition provider. The percentage measures transcript similarity only. Reports are text exports, with the latest 30 also available locally in the demo when explicitly saved. Nothing is automatically sent to a teacher. The optional authenticated preview invokes the existing Azure sentence scorer only on a user-initiated recording. Single saved words use the existing word scorer. Never use real recordings in automated tests.
- Local saved words support a quick self-test with up to 20 words and one pending badge after the saved list changes. The authenticated preview takes its badge from the real weekly-test counter, hands off assigned tests to V1, and reads the user's existing vocabulary through the V1 loader only when opening the shelf. New preview bookmarks are separate. Account word management stays in V1.
- Production verification still needs a signed-in staging test with permission to use the microphone, the speech service and the teacher's hosted panels. Browser tests use fixtures and block outbound requests.

## Listening, reading, speaking and writing

Use the menu or open `#/luyen-nghe`, `#/luyen-doc`, `#/luyen-noi` or `#/luyen-viet`. Each page has three sample lessons. Going back from a lesson restores the chapter header. In the optional host preview, use the header action to return to the full LDD curriculum.

- Listening uses speech synthesis at four selectable speeds with an expandable transcript. Reading includes the source passage. There are 18 listening and reading questions plus four Vietnamese-to-English translations. The Nuxt API checks them against the keys in `server/skills.mjs`. The standalone bundle checks them locally. All questions must be answered before review. Translation feedback uses a limited list of accepted variants.
- Each speaking lesson has three read-aloud turns using the vocabulary recording flow. Skipping advances the prompt without granting completion credit. Browser recognition measures text similarity. A score above 40% passes a turn.
- Email and essay exercises have minimum lengths of 60 and 250 words. Completion requires checking every self-review item. These exercises provide a text download and no automated writing score. Drafts and completion markers use local storage in the demo where available. Host previews keep them in component memory only.

## Entertainment

Open `#/giai-tri` for memory, matching and word search games using book or topic vocabulary. The reader provides four text panels per textbook unit across 170 units. It can show existing illustrations through the same optional signed-in preview adapter as vocabulary stories.

Film and dubbing exercises include an original four-line dialogue. Choose a local video plus UTF-8 English SRT or WebVTT subtitles up to 3 MB. Cue times and overlaps come from the source. The film exercise skips cues without a suitable gap and pauses after each selected line. Each correct line grants five demo points once. Only correct answers for the built-in sample persist in the standalone demo. LDD does not upload selected files. Speech synthesis without video may use the device's voice service. Dubbing recordings last up to 30 seconds. Download before switching lines or leaving the screen. This preview has no film catalog or cloud recording store.

Run `python tests/skills.py` alongside the other Playwright checks. The test uses fake speech recognition and a simulated microphone. Install ffmpeg with libvpx to include the local video timing and seeking check. Run against both the packed HTML and local Nuxt with the same CHROMIUM and TEST_URL settings as above.
