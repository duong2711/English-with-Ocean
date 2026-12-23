# LDD English — Supabase Egress Policy

**Project:** `ywqbaksmmtvwbojcgsdd`  
**Last repository audit:** 2026-12-24

Supabase Egress is a limited resource. Treat Supabase primarily as the identity, database, realtime and business-logic layer. Serve recurring media from Cloudflare R2 / Backblaze B2 through the LDD CDN, or directly from the original media provider when appropriate.

This policy is about reducing bytes delivered by Supabase. It is not a directive to disable Auth, Database, Realtime or useful Edge Functions.

## Egress boundary

Supabase describes Egress as data transferred from Supabase services to connected clients. Storage object downloads and Edge Function response bodies can therefore be meaningful media-delivery paths. An Edge Function that only returns a small JSON result is not the same as an Edge Function that returns an MP4 body.

Reference: [Supabase — Manage usage and Egress](https://supabase.com/docs/guides/platform/manage-your-usage/egress).

## Default rule

Use the browser first. Use Supabase when data must be authenticated, persisted or synchronized between users/devices.

Preferred order:

1. Pure UI, animation, countdowns and deterministic calculations — local JavaScript.
2. Data already fetched in the current session — reuse/cache locally.
3. Data changed by the current user's action — update UI optimistically, then persist once.
4. Shared live state — one initial fetch plus a narrowly scoped Realtime subscription.
5. Periodic polling — last resort only, with a documented reason and conservative interval.
6. Media playback and downloads — R2/B2/CDN or an approved original provider; do not stream media through Supabase.

## Media delivery rules

- MP4, MP3, podcast audio, lesson audio, thumbnails, avatars, backgrounds and downloadable files must use R2/B2/CDN or an approved provider URL.
- Browser code must not call Supabase Storage `.download()`, embed Supabase Storage object URLs as media sources, or call the legacy `storage-proxy` / `get-secure-media` endpoints.
- Edge Functions may return metadata, signed external URLs and small JSON results. They must not return upstream video/audio/image response bodies to the browser.
- A byte-range probe is permitted only when it reads a tiny requested range, cancels the upstream body, and returns metadata only.
- Uploads to B2 through an Edge Function are not browser media downloads. Keep upload size, file count and MIME type bounded.
- Server-side processing of a CDN file for a specific teacher action is not a browser playback proxy. Keep the result response small and avoid returning file bytes to the caller.
- Never replace a known asset URL with a guessed CDN path. Verify that the object exists and is publicly accessible before changing the reference.

## Verified repository audit — 2026-12-24

### Safe media paths already in place

- Film MP4 playback and MP4 thumbnail frame capture use the direct R2/CDN URL in the browser.
- `movie-thumbnail-service` rejects GET/HEAD video streaming with HTTP 410 and rejects the old `mint-video-proxy` action with HTTP 410. Its remaining media work is bounded thumbnail handling (JPEG frame upload is capped at 4 MB).
- The Bilibili TV resolver returns DASH metadata only. It probes direct provider CDN access with `Range: bytes=0-1`, checks CORS/206, and cancels each probe body. The browser player then requests the provider CDN directly.
- Podcast MP3 playback uses the stored external MP3 URL; the old Supabase podcast synthesis endpoint is disabled.
- Comic ZIP import uploads bounded image files from an authenticated teacher action to Backblaze B2 and returns image URLs/metadata. It is not a browser media-download endpoint.
- The local pronunciation backend writes `audio_url: null` for new grading results and only removes legacy audio objects; it does not upload new student recordings into Supabase Storage.

### Known remaining Storage exception

`ldd-zalo-official-edge-function.ts` creates a 5-minute signed URL for:

`ldd-reminder-media/ldd-reminder-2.jpg`

It passes that URL to Zalo's `sendPhoto` operation. Zalo fetches the image from Supabase Storage, so this is a real, small Storage media-egress exception. Keep it working until the same image has been copied to R2/B2 and verified. Then replace the signed-URL code with the verified CDN URL and remove the exception from this policy and its test. Do not guess the CDN path or disable Zalo reminders as a shortcut.

### Legacy deployed Storage endpoints

The primary project currently has these deployed functions ACTIVE:

- `get-secure-media` — deployed version 29; creates signed URLs for Supabase Storage objects and maintains the legacy per-user bandwidth counter.
- `storage-proxy` — deployed version 1; checks file metadata/quota and returns a signed Supabase Storage URL.

A repository search found no browser call sites for either endpoint in the current `main` source. This is evidence that the current website code does not call them, not proof that no old cached page or external client does. They have **not** been disabled or deleted. Do not add new callers. Retire them only after confirming there are no external/legacy consumers and migrating any required assets.

### Server-side media processing — not a browser playback path

The deployed `movie-transcribe-mp4` workflow fetches a teacher-selected MP4 from the LDD CDN and uploads it to Gemini for transcription. It returns transcript/status JSON, not the MP4 to the browser. Keep this teacher-only workflow separate from normal student playback; do not disable it as an Egress fix without evidence that it is sending media bytes back to a browser.

## REST, Realtime and writes

- Never poll for animations, countdown clocks, deterministic game movement or UI-only state.
- Subscribe to Realtime only while the relevant feature is open; filter by the smallest scope and unsubscribe on exit.
- Prefer one initial fetch plus scoped Realtime over repeated REST polling.
- Select only columns used by the screen. Filter by user, room, grade, date or another narrow key. Use `limit` where appropriate.
- Do not write animation/frame/timer state to Supabase.
- Batch or debounce writes when correctness allows. Do not immediately re-fetch a full table if the UI can update from the known result.
- `ldd-egress-guard.js` currently deduplicates and caches selected Supabase REST GETs. It is not a global Egress cap and does not govern Storage downloads, signed URLs, Edge Function response bodies or third-party traffic.

## CI enforcement

`scripts/supabase-egress-guard.mjs` runs in the LDD Site Health workflow. It rejects:

- browser-side Supabase Storage object downloads and direct Storage object URLs;
- browser calls to the legacy `storage-proxy` and `get-secure-media` endpoints;
- known upstream-body passthrough patterns in checked-in Edge Function source; and
- new `createSignedUrl` call sites unless explicitly reviewed and documented.

The one Zalo reminder image above is an explicit temporary exception. The guard is a source-code regression check, not a provider-side firewall or a mathematical hard cap. It does not inspect deployed function code that is absent from the repository, external consumers, or dynamically constructed URLs.

## Review checklist for every new Supabase call

1. Can this run locally?
2. Is the data already in memory?
3. Can an existing event update the UI instead of another request?
4. If synchronization is required, can scoped Realtime replace polling?
5. Is the smallest possible payload being selected?
6. Is any media body being served from Supabase? If yes, move delivery to R2/B2/CDN or an approved provider before release.
7. If an Edge Function fetches a media asset, does it return only a small result to the caller rather than the media body?
8. Does the Egress Guard and the relevant feature regression test pass?

Do not disable Auth, Database, normal logging, Realtime or a useful Edge Function merely to make the Egress figure look smaller. The goal is to remove unnecessary media delivery and redundant data transfer without breaking LDD English.
