# LDD English — Supabase Egress Policy

**Primary Supabase project:** `ywqbaksmmtvwbojcgsdd`  
**Repository audit:** 2026-12-24

Supabase should remain the identity, database, realtime and business-logic layer. Cloudflare R2 / Backblaze B2 and approved source providers should serve recurring media. The objective is to remove unnecessary media delivery and redundant data transfer without breaking LDD English.

This policy does **not** mean disabling Auth, Database, Realtime, normal logging or useful Edge Functions.

## What counts as Egress

Supabase defines Egress as data transferred from Supabase services to connected clients. It can include database results, Storage object downloads and Edge Function response bodies. Realtime can contribute too. An Edge Function that returns a small JSON response is different from one that streams an MP4 to a browser.

Reference: [Supabase — Manage usage and Egress](https://supabase.com/docs/guides/platform/manage-your-usage/egress).

## Default architecture

- **R2/B2/CDN or original providers:** video, audio, podcast MP3, lesson recordings, thumbnails, avatars, illustrations, backgrounds and downloadable files.
- **Supabase Database:** learner accounts and profiles, progress, tests, scores, vocabularies, game state and business records.
- **Supabase Auth:** sign-in, sessions and roles.
- **Supabase Realtime:** only genuinely live features, with narrow filters and subscriptions active only while the feature is open.
- **Supabase Edge Functions:** authentication, validation, short JSON business operations, AI orchestration and bounded upload/processing tasks. Do not use an Edge Function as a media download proxy.

Prefer local calculation and cached data before another Supabase request. Select only required columns, filter narrowly, limit lists, batch writes when safe, and avoid polling UI-only state.

## Media delivery rules

1. New MP4, MP3, image or file assets must not be stored in Supabase Storage for routine browser delivery.
2. Browser code must not add Supabase Storage `.download()`, new Supabase Storage object URLs, or new calls to legacy media endpoints.
3. Edge Functions may return metadata, signed external URLs and small JSON results. They must not return upstream video/audio/image response bodies to the browser.
4. A provider availability probe may request a tiny byte range only if the upstream body is cancelled and only metadata is returned.
5. Teacher uploads to B2 through a bounded Edge Function are ingress to external storage, not media Egress to the browser. Keep file size, count and MIME checks.
6. Server-side AI processing of a CDN file is not the same as browser playback. Keep the result to small metadata/transcript JSON; do not stream the media body back to the caller.
7. Never invent a CDN object path. Copy/verify the object and test the final URL before changing database records or client code.

## Verified audit — 2026-12-24

### Paths already moved off Supabase media delivery

- Film MP4 playback and MP4 thumbnail frame capture use the direct LDD R2/CDN URL in the browser.
- `movie-thumbnail-service` rejects GET/HEAD video streaming with HTTP 410 and rejects `mint-video-proxy` with HTTP 410. The remaining thumbnail operation is bounded; captured JPEG uploads are capped at 4 MB.
- The Bilibili TV resolver returns DASH metadata only. It probes direct provider CDN support with `Range: bytes=0-1`, cancels the probe body and lets the browser player request the provider CDN directly.
- Podcast MP3 playback uses an external MP3 URL; the old Supabase podcast synthesis function is disabled.
- Comic ZIP import accepts a bounded teacher upload, transfers the image files to Backblaze B2 and returns URL/metadata JSON.
- The deployed teacher-only `movie-transcribe-mp4` workflow fetches a teacher-selected MP4 from the LDD CDN and uploads it to Gemini for transcription. It returns transcript/status JSON, not the MP4 to the browser. Do not disable this workflow as a blunt Egress reduction.

### Active legacy Supabase Storage paths — still to migrate

The repository audit found that `scriptphonetics.js` still uploads and/or plays assets through the primary project’s Supabase Storage. These are real remaining media paths and mean that LDD English has **not yet moved every media asset to R2/B2**:

- `audio_comments`: student pronunciation and speaking recordings. New recordings are uploaded from the browser; audio URLs are written to `comments` and `speaking_comments`. When played later, these objects create Supabase Storage Egress.
- `avatars`: profile avatar upload and public avatar URL mirrored into auth metadata and `diligence_scores`.
- `ielts_listening_audio`: teacher audio upload and browser playback (the current client permits files up to 60 MB).
- `ielts_listening_images`: IELTS Listening question images.
- `ielts_reading_images`: IELTS Reading images.
- `listening_lv3_images`: Listening Level 3 images.
- `LN_STAGE_AUDIO_BUCKET`: listening-stage audio uploads and playback; the current client code names this bucket through a constant.
- `get-secure-media`: the browser calls this active deployed Edge Function from `scriptphonetics.js` to obtain a signed Supabase Storage URL for legacy audio. The browser caches that signed URL in memory, but the actual media still comes from Supabase Storage. The old client comments describe a 200 MB weekly quota; this quota is not a provider-side Egress cap and must not be treated as one.

Some other Storage audio/image players in the same client code assign public Storage URLs directly rather than going through `get-secure-media`. That means the legacy per-user quota helper does not necessarily account for every Storage download.

**Do not delete these buckets, remove the helper, rewrite their URLs, or disable `get-secure-media` until the underlying objects and database references have been migrated and verified.** That could break audio recordings, tests, teacher authoring, avatars or historical learner work.

The separate local pronunciation backend stores `audio_url: null` for its new grading path and cleans legacy recordings; that does not eliminate the browser-based Storage recording flows above.

### Migration plan

Migrate in controlled stages, maintaining a rollback path:

1. **Inventory first:** enumerate objects, sizes, content types and references for each legacy bucket; identify every table/profile field that stores those URLs. Do not read Supabase Logs for this work.
2. **Read-only teaching assets:** copy IELTS audio/images and listening-stage audio to B2/R2, verify object count, byte size, CORS, Range playback and representative lessons, then update only the corresponding database URLs.
3. **Avatars:** copy images and update Auth user metadata and `diligence_scores.avatar_url`; verify account menus, profile screens and leaderboards before removing the old copies.
4. **Student recordings:** introduce bounded direct-to-B2 uploads or a secure upload flow, preserve ownership checks and cleanup behavior, migrate historical recordings, and revise the weekly quota UI so it measures the new storage path accurately. Do not simply expose service credentials in the browser.
5. **Zalo reminder photo:** copy and verify the one reminder image in B2/R2, then replace its Storage signed URL with the verified CDN URL.

Do one stage at a time. Keep old objects until the new paths are verified in a real browser and a rollback window has passed.

### Storage inventory snapshot — primary project

Read-only metadata inventory on 2026-12-24 (no object bytes or Supabase Logs were read):

| Bucket | Objects | Reported object bytes | Notes |
|---|---:|---:|---|
| `audio_comments` | 280 | 47,525,119 | 267 pronunciation recordings (46,746,205 bytes) and 13 speaking recordings (778,914 bytes). |
| `avatars` | 3 | 176,123 | Two avatar URL rows found in Auth metadata and `diligence_scores`. |
| `ldd-reminder-media` | 1 | 158,017 | Current Zalo reminder image. |
| `ielts_listening_audio` | 0 | 0 | No objects currently stored. |
| `ielts_listening_images` | 0 | 0 | No objects currently stored. |
| `ielts_reading_images` | 0 | 0 | No objects currently stored. |
| `listening_stage_audio` | 0 | 0 | No objects currently stored. |
| `dubbing-videos` | 1 | 0 | Metadata reports a zero-byte object. |

Among `audio_comments`, 150 distinct object keys were referenced by the current `comments` and `speaking_comments` tables; 130 objects were not referenced by those two tables. That does **not** prove the 130 objects are disposable: other tables or historical records may reference them. Do not delete any of them as part of an Egress migration.

The IELTS and listening-stage buckets are currently empty, so their code paths are dormant with respect to current stored bytes. They still need to be redirected or guarded before future uploads can create new Storage Egress.

### Known small Zalo Storage exception

`ldd-zalo-official-edge-function.ts` currently creates a five-minute signed URL for:

`ldd-reminder-media/ldd-reminder-2.jpg`

It passes that URL to Zalo’s `sendPhoto` operation. Zalo fetches the image from Supabase Storage, so this is a real but small Storage Egress exception. Keep the reminder working until the same image exists at a verified B2/R2 URL. Do not guess the CDN path or disable reminders as a shortcut.

### External vocabulary image host — attribution unresolved

`topics-data.js` contains approximately 988 illustration URLs under:

`https://byetoeic.com/storage/v1/object/public/vocabulary-images/...`

Those URLs use a custom `byetoeic.com` hostname rather than the primary project’s `ywqbaksmmtvwbojcgsdd.supabase.co` hostname. Their actual origin/project and billing owner have not been verified in this audit. They are **not** attributed to the primary LDD Supabase project until that verification is done. Keep the images intact; do not replace their paths based on guesswork.

### Legacy deployed Storage functions

- `get-secure-media` — deployed version 29; has an active call site in `scriptphonetics.js` and creates signed URLs for legacy Storage assets.
- `storage-proxy` — deployed version 1; checks quota and returns a signed Supabase Storage URL. No current client call site was found in the repository. It remains deployed; do not add callers. Retire it only after checking for old cached/external consumers.
- Neither function was disabled during this repository-only guard work.

## REST, Realtime and writes

- Never poll for animations, countdown clocks, deterministic game movement or UI-only state.
- Subscribe to Realtime only while the feature is active; use the narrowest filter and unsubscribe on exit.
- Prefer one initial fetch followed by scoped Realtime over repeated REST polling.
- Select only columns used by the current screen; filter by user, room, grade or date; use `limit` for small lists.
- Do not write animation/frame/timer state to Supabase.
- Batch or debounce repeated writes where correctness allows. Do not re-fetch a full table when the UI can update from the known result.
- `ldd-egress-guard.js` deduplicates and caches selected REST GETs. It is not a global Egress cap and does not govern Storage downloads, signed URLs, Edge response bodies, Auth, Realtime or external traffic.

## CI enforcement

`scripts/supabase-egress-guard.mjs` runs in the LDD Site Health repository-integrity job. It blocks:

- new browser-side Supabase Storage `.download()` or `.upload()` calls outside the tracked legacy client file;
- new direct Supabase Storage object URLs outside the explicitly tracked `scriptphonetics.js` legacy implementation;
- new client calls to `storage-proxy` or new `get-secure-media` call sites outside the reviewed legacy file;
- known Edge Function upstream-body passthrough patterns; and
- new server-side `createSignedUrl` call sites unless explicitly reviewed.

The legacy `scriptphonetics.js` Storage implementation and the Zalo reminder image remain explicit migration debt, not approved architecture for new features. `topics-data.js` uses the separately hosted `byetoeic.com` domain and is tracked as unresolved external-origin media.

This guard is a source-code regression check, not a provider-side firewall, full semantic analysis or mathematical hard cap. It cannot prove what an old cached client or external integration calls, and it does not automatically inspect deployed functions that are absent from the repository.

## Review checklist for every new Supabase call

1. Can this run locally?
2. Is the data already in memory?
3. Can an existing event update the UI instead of another request?
4. Can scoped Realtime replace polling?
5. Is the payload limited to the columns and rows actually needed?
6. Is any media body being delivered from Supabase? If yes, move delivery to R2/B2/CDN or an approved provider before release.
7. If an Edge Function fetches a media asset, does it return a small result rather than the media body?
8. Does the Egress Guard and relevant feature regression test pass?

Do not disable Auth, Database, normal logging, Realtime or a useful Edge Function just to make the Egress figure look smaller. Remove unnecessary media delivery and redundant data transfer without breaking LDD English.
