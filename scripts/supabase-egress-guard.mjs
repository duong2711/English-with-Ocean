#!/usr/bin/env node
/**
 * LDD English Supabase Egress Guard.
 * Narrow regression guard, not a network firewall or a claim that total
 * Supabase Egress is zero.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE_EXTENSIONS = new Set([".html", ".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx"]);
const CLIENT_EXTENSIONS = new Set([".html", ".js", ".mjs", ".jsx"]);
const SKIP_DIRS = new Set([".git", "node_modules", ".next", "coverage", "dist", "build"]);
const CLIENT_SKIP_TOP_LEVEL = new Set(["tests", "scripts", "supabase", "local_pronunciation"]);
const LEGACY_MEDIA_FUNCTIONS = ["storage-proxy", "get-secure-media"];
const LEGACY_CLIENT_STORAGE_FILE = "scriptphonetics.js";
const APPROVED_LEGACY_BUCKET_MARKERS = [
  "const AUDIO_BUCKET_NAME = 'audio_comments'",
  "const AVATAR_BUCKET_NAME = 'avatars'",
  "const ILT_AUDIO_BUCKET = 'ielts_listening_audio'",
  "const ILT_IMAGE_BUCKET = 'ielts_listening_images'",
  "const IRT_IMAGE_BUCKET = 'ielts_reading_images'",
  "const LN3_IMAGE_BUCKET = 'listening_lv3_images'",
  "const LN_STAGE_AUDIO_BUCKET"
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

    if (/\\.storage\\s*\\.\\s*from\\s*\\([^)]{1,180}\\)\\s*\\.download\\s*\\(/i.test(source)) {
      fail(file.relative + ": browser-side Supabase Storage .download() is forbidden; serve media from R2/B2/CDN.", errors);
    }

    // Only flag URLs that belong to a Supabase host. Other object-storage hosts
    // (for example byetoeic.com) are tracked separately and are not attributed
    // to the primary LDD Supabase project without provider verification.
    const directSupabaseStorageUrl =
      /https?:\\/\\/[a-z0-9.-]+\\.supabase\\.co\\/storage\\/v1\\/object\\/(?:public|sign|authenticated)\\//i.test(source) ||
      /\\$\\{[a-zA-Z_$][\\w$]*\\}\\.supabase\\.co\\/storage\\/v1\\/object\\//i.test(source);

    if (directSupabaseStorageUrl && file.relative !== LEGACY_CLIENT_STORAGE_FILE) {
      fail(file.relative + ": direct URL to Supabase Storage found in client source; migrate the asset to R2/B2/CDN.", errors);
    }

    for (const endpoint of LEGACY_MEDIA_FUNCTIONS) {
      const escaped = endpoint.replace(/[.*+?^$()|[\\]\\\\]/g, "\\\\$&");
      const endpointPattern = new RegExp(
        "(?:/functions/v1/|functions\\\\.invoke\\\\s*\\\\(\\\\s*[\\\\\\"'])" + escaped + "(?:[\\\\\\"'/?]|$)",
        "i"
      );
      if (endpointPattern.test(source) &&
          !(endpoint === "get-secure-media" && file.relative === LEGACY_CLIENT_STORAGE_FILE)) {
        fail(file.relative + ': client calls legacy Supabase media endpoint "' + endpoint + '".', errors);
      }
    }
  }

  // The only reviewed legacy browser Storage implementation is in
  // scriptphonetics.js. Pin the existing buckets and quota endpoint so adding
  // another bucket or moving a caller to a new file requires policy review.
  const legacy = files.find(file => file.relative === LEGACY_CLIENT_STORAGE_FILE);
  if (legacy) {
    const source = fs.readFileSync(legacy.absolute, "utf8");
    for (const marker of APPROVED_LEGACY_BUCKET_MARKERS) {
      if (!source.includes(marker)) {
        fail(LEGACY_CLIENT_STORAGE_FILE + ": reviewed legacy Storage bucket marker changed: " + marker, errors);
      }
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
      /return\s+(?:upstream|media|video|audio|file)\s*;/i,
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
  console.log("No browser Supabase Storage downloads, legacy media endpoint calls, or known Edge media-body passthrough patterns found.");
  console.log("Reviewed exception: one small Zalo reminder JPG sent by URL to Zalo; see EGRESS_POLICY.md.");
}
