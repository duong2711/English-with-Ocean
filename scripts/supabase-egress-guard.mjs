#!/usr/bin/env node
/**
 * LDD English Supabase Egress Guard.
 * This is a source-code regression guard, not a network firewall or a claim
 * that total Supabase Egress is zero.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE_EXTENSIONS = new Set([".html", ".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx"]);
const CLIENT_EXTENSIONS = new Set([".html", ".js", ".mjs", ".jsx"]);
const CLIENT_SKIP_TOP_LEVEL = new Set(["tests", "scripts", "supabase", "local_pronunciation"]);
const SKIP_DIRS = new Set([".git", "node_modules", ".next", "coverage", "dist", "build"]);
const LEGACY_CLIENT_STORAGE_FILE = "scriptphonetics.js";
const APPROVED_LEGACY_BUCKET_MARKERS = [
  "const AUDIO_BUCKET_NAME = 'audio_comments'",
  "const AVATAR_BUCKET_NAME = 'avatars'",
  "const ILT_AUDIO_BUCKET = 'ielts_listening_audio'",
  "const ILT_IMAGE_BUCKET = 'ielts_listening_images'",
  "const IRT_IMAGE_BUCKET = 'ielts_reading_images'",
  "const LN3_IMAGE_BUCKET = 'listening_lv3_images'",
  "LN_STAGE_AUDIO_BUCKET"
];
const APPROVED_SIGNED_URL_SOURCES = new Set(["ldd-zalo-official-edge-function.ts"]);

function listFiles(dir, relative = "") {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const found = [];
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      found.push(...listFiles(path.join(dir, entry.name), path.join(relative, entry.name)));
      continue;
    }
    if (!entry.isFile()) continue;
    if (!SOURCE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) continue;
    found.push({
      absolute: path.join(dir, entry.name),
      relative: path.join(relative, entry.name).replaceAll("\\", "/")
    });
  }
  return found;
}

function fail(message, errors) {
  errors.push(message);
}

function checkClientSources(files, errors) {
  for (const file of files) {
    if (!CLIENT_EXTENSIONS.has(path.extname(file.relative).toLowerCase())) continue;
    const source = fs.readFileSync(file.absolute, "utf8");

    if (/\.storage\s*\.\s*from\s*\([^)]{1,180}\)\s*\.download\s*\(/i.test(source)) {
      fail(file.relative + ": browser-side Supabase Storage .download() is forbidden; serve media from R2/B2/CDN.", errors);
    }

    if (/\.storage\s*\.\s*from\s*\([^)]{1,180}\)\s*\.upload\s*\(/i.test(source) &&
        file.relative !== LEGACY_CLIENT_STORAGE_FILE) {
      fail(file.relative + ": new browser-side Supabase Storage .upload() is forbidden; use the approved R2/B2 upload flow.", errors);
    }

    // Count only URLs whose hostname is a Supabase project host. An unrelated
    // storage domain (e.g. byetoeic.com) is not attributed to this project.
    const directSupabaseStorageUrl =
      /https?:\/\/[a-z0-9.-]+\.supabase\.co\/storage\/v1\/object\/(?:public|sign|authenticated)\//i.test(source) ||
      /\$\{[a-zA-Z_$][\w$]*\}\.supabase\.co\/storage\/v1\/object\//i.test(source);

    if (directSupabaseStorageUrl && file.relative !== LEGACY_CLIENT_STORAGE_FILE) {
      fail(file.relative + ": direct URL to Supabase Storage found in client source; migrate the asset to R2/B2/CDN.", errors);
    }

    const usesStorageProxy =
      source.includes("/functions/v1/storage-proxy") ||
      /functions\.invoke\s*\(\s*["']storage-proxy["']/i.test(source);
    if (usesStorageProxy) {
      fail(file.relative + ": client calls retired legacy media endpoint storage-proxy.", errors);
    }

    const usesGetSecureMedia =
      source.includes("/functions/v1/get-secure-media") ||
      /functions\.invoke\s*\(\s*["']get-secure-media["']/i.test(source);
    if (usesGetSecureMedia && file.relative !== LEGACY_CLIENT_STORAGE_FILE) {
      fail(file.relative + ": new client call to legacy get-secure-media requires migration review.", errors);
    }
  }

  // The only reviewed legacy browser Storage implementation is in
  // scriptphonetics.js. Pin the current buckets/quota path so adding a new
  // client file or changing this approved legacy path forces a policy review.
  const legacy = files.find(file => file.relative === LEGACY_CLIENT_STORAGE_FILE);
  if (legacy) {
    const source = fs.readFileSync(legacy.absolute, "utf8");
    for (const marker of APPROVED_LEGACY_BUCKET_MARKERS) {
      if (!source.includes(marker)) {
        fail(LEGACY_CLIENT_STORAGE_FILE + ": reviewed legacy Storage bucket marker changed: " + marker, errors);
      }
    }

    const legacyUploadCalls = (source.match(/\\.storage\\s*\\.\\s*from\\s*\\([^)]{1,180}\\)\\s*\\.upload\\s*\\(/g) || []).length;
    if (legacyUploadCalls !== 8) {
      fail(LEGACY_CLIENT_STORAGE_FILE + ": legacy Supabase Storage upload-call count changed (expected 8, found " + legacyUploadCalls + "). Review before allowing more uploads.", errors);
    }
    const legacySecureMediaCallSites = (source.match(/fetch\\s*\\(\\s*`\\$\\{SUPABASE_URL\\}\\/functions\\/v1\\/get-secure-media`/g) || []).length;
    if (legacySecureMediaCallSites !== 1) {
      fail(LEGACY_CLIENT_STORAGE_FILE + ": get-secure-media call-site count changed (expected 1, found " + legacySecureMediaCallSites + "). Review before allowing changes.", errors);
    }
    if (!source.includes("/functions/v1/get-secure-media") ||
        !source.includes("fetchSecureMediaUrl(publicUrl)")) {
      fail(LEGACY_CLIENT_STORAGE_FILE + ": reviewed get-secure-media audio path changed; re-audit before updating the allowlist.", errors);
    }
  }
}

function checkEdgeFunctionSources(files, errors) {
  for (const file of files) {
    if (!file.relative.startsWith("supabase/functions/") || !file.relative.endsWith(".ts")) continue;
    const source = fs.readFileSync(file.absolute, "utf8");

    const bodyForwarders = [
      /new\s+Response\s*\(\s*(?:await\s+)?(?:upstream|response|media|video|audio|file|source)\.body\b/i,
      /new\s+Response\s*\(\s*(?:await\s+)?(?:upstream|response|media|video|audio|file|source)\.(?:arrayBuffer|blob)\s*\(/i,
      /return\s+(?:upstream|media|video|audio|file)\s*;/i
    ];
    if (bodyForwarders.some(pattern => pattern.test(source))) {
      fail(file.relative + ": possible upstream body passthrough; Edge Functions must return metadata, not media bytes.", errors);
    }

    if (/new\s+Response\s*\([\s\S]{0,500}?(?:video\/|audio\/|image\/)/i.test(source) &&
        /(?:upstream|media|video|audio|file)\.body\b/i.test(source)) {
      fail(file.relative + ": media MIME response combined with an upstream body reference.", errors);
    }
  }
}

function checkSignedUrlSources(files, errors) {
  const signedUrlFiles = files.filter(file => file.relative.endsWith(".ts")).filter(file => {
    const source = fs.readFileSync(file.absolute, "utf8");
    return /\.createSignedUrl\s*\(/.test(source);
  });

  for (const file of signedUrlFiles) {
    if (!APPROVED_SIGNED_URL_SOURCES.has(file.relative)) {
      fail(file.relative + ": new Supabase Storage signed-URL use requires an explicit media-egress review.", errors);
    }
  }

  const approved = files.find(file => file.relative === "ldd-zalo-official-edge-function.ts");
  if (approved) {
    const source = fs.readFileSync(approved.absolute, "utf8");
    const exactKnownUse =
      /admin\.storage\.from\(["']ldd-reminder-media["']\)\.createSignedUrl\(["']ldd-reminder-2\.jpg["'],\s*300\)/.test(source) &&
      /zalo\(["']sendPhoto["']/.test(source);
    if (!exactKnownUse) {
      fail("ldd-zalo-official-edge-function.ts: reviewed Zalo reminder photo exception changed; review and update EGRESS_POLICY.md.", errors);
    }
  }
}

const allFiles = listFiles(ROOT);
const clientFiles = allFiles.filter(file =>
  CLIENT_EXTENSIONS.has(path.extname(file.relative).toLowerCase()) &&
  !CLIENT_SKIP_TOP_LEVEL.has(file.relative.split("/")[0])
);
const edgeFiles = allFiles.filter(file => file.relative.startsWith("supabase/functions/"));
const errors = [];

checkClientSources(clientFiles, errors);
checkEdgeFunctionSources(edgeFiles, errors);
checkSignedUrlSources(allFiles, errors);

if (errors.length) {
  console.error("Supabase Egress Guard: FAILED");
  for (const error of errors) console.error("- " + error);
  process.exitCode = 1;
} else {
  console.log("Supabase Egress Guard: passed");
  console.log("Scanned " + clientFiles.length + " client source files and " + edgeFiles.length + " checked-in Edge Function source files.");
  console.log("No unreviewed Supabase Storage downloads/URLs, new legacy media endpoint calls, or known Edge media-body passthrough patterns found.");
  console.log("Tracked legacy exceptions: scriptphonetics.js Storage uploads/playback and one Zalo reminder JPG; see EGRESS_POLICY.md.");
}
