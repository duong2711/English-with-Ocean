import { createClient } from "npm:@supabase/supabase-js@2.57.0";

const PROJECT_ORIGIN = "https://lddenglish.page";
const CDN_BASE = "https://cdn.lddenglish.page";
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const ALLOWED_ORIGINS = new Set([PROJECT_ORIGIN, "https://www.lddenglish.page"]);

function corsHeaders(request: Request): Record<string, string> {
  const requested = request.headers.get("origin") || PROJECT_ORIGIN;
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.has(requested) ? requested : PROJECT_ORIGIN,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-ldd-action, x-ldd-lesson-id, x-ldd-video-url",
    "Access-Control-Max-Age": "3600",
    "Vary": "Origin",
    "Cache-Control": "no-store",
  };
}

function json(request: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(request), "Content-Type": "application/json; charset=utf-8" },
  });
}

function getEnv(...names: string[]): string {
  for (const name of names) {
    const value = (Deno.env.get(name) || "").trim();
    if (value) return value;
  }
  return "";
}

type B2Auth = {
  accountId: string;
  apiUrl: string;
  downloadUrl: string;
  authorizationToken: string;
  allowed?: { bucketId?: string; capabilities?: string[] };
};

let cachedB2: { auth: B2Auth; expiresAt: number } | null = null;

async function getB2Auth(): Promise<B2Auth> {
  if (cachedB2 && cachedB2.expiresAt > Date.now()) return cachedB2.auth;
  const keyId = getEnv("B2_COMICS_APPLICATION_KEY_ID", "B2_APPLICATION_KEY_ID", "B2_KEY_ID");
  const appKey = getEnv("B2_COMICS_APPLICATION_KEY", "B2_APPLICATION_KEY");
  if (!keyId || !appKey) throw new Error("B2 credentials have not been configured.");

  const response = await fetch("https://api.backblazeb2.com/b2api/v2/b2_authorize_account", {
    headers: { Authorization: "Basic " + btoa(keyId + ":" + appKey) },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("B2 authorization failed (" + response.status + ").");
  const auth = await response.json() as B2Auth;
  if (!auth.apiUrl || !auth.authorizationToken || !auth.accountId)
    throw new Error("B2 returned incomplete account authorization.");
  cachedB2 = { auth, expiresAt: Date.now() + 10 * 60 * 60 * 1000 };
  return auth;
}

function bucketConfig(auth: B2Auth): { bucketId: string; bucketName: string } {
  const bucketId = getEnv("B2_COMICS_BUCKET_ID", "B2_BUCKET_ID") || auth.allowed?.bucketId || "";
  const bucketName = getEnv("B2_COMICS_BUCKET_NAME", "B2_BUCKET_NAME") || "lddenglish";
  if (!bucketId) throw new Error("B2 bucket ID is missing.");
  if (bucketName !== "lddenglish") throw new Error("Thumbnail uploads are restricted to the lddenglish bucket.");
  return { bucketId, bucketName };
}

function originMatches(origins: unknown, origin: string): boolean {
  if (!Array.isArray(origins)) return false;
  return origins.some((value) => {
    const rule = String(value);
    if (rule === "*" || rule === "https" || rule === origin) return true;
    if (rule.startsWith("https://*.")) {
      const suffix = rule.slice("https://*".length);
      return origin.startsWith("https://") && origin.slice("https://".length).endsWith(suffix);
    }
    return false;
  });
}

function ruleCovers(rule: any, origin: string): boolean {
  const operations = Array.isArray(rule?.allowedOperations) ? rule.allowedOperations : [];
  const headers = Array.isArray(rule?.allowedHeaders)
    ? rule.allowedHeaders.map((value: unknown) => String(value).toLowerCase())
    : [];
  const hasDownload = operations.includes("b2_download_file_by_name") &&
    operations.includes("b2_download_file_by_id");
  const hasRange = headers.includes("range");
  return originMatches(rule?.allowedOrigins, origin) && hasDownload && hasRange;
}

async function ensureB2Cors(): Promise<{ configured: boolean; changed: boolean; bucket: string }> {
  const auth = await getB2Auth();
  const config = bucketConfig(auth);
  const listResponse = await fetch(auth.apiUrl + "/b2api/v2/b2_list_buckets", {
    method: "POST",
    headers: {
      Authorization: auth.authorizationToken,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ accountId: auth.accountId, bucketId: config.bucketId }),
    signal: AbortSignal.timeout(15000),
  });
  if (!listResponse.ok) {
    const detail = (await listResponse.text()).slice(0, 240);
    throw new Error("B2 không cho đọc cấu hình bucket (" + listResponse.status + "). " + detail);
  }
  const listed = await listResponse.json();
  const bucket = (listed.buckets || []).find((item: any) =>
    item.bucketId === config.bucketId || item.bucketName === config.bucketName
  );
  if (!bucket) throw new Error("Không tìm thấy bucket lddenglish trong tài khoản B2.");

  const oldRules = Array.isArray(bucket.corsRules) ? bucket.corsRules : [];
  const origins = [PROJECT_ORIGIN, "https://www.lddenglish.page"];
  const missing = origins.filter((origin) => !oldRules.some((rule: any) => ruleCovers(rule, origin)));
  if (!missing.length) return { configured: true, changed: false, bucket: config.bucketName };
  if (oldRules.length + missing.length > 100) throw new Error("Bucket đã có quá nhiều CORS rules.");

  const newRules = oldRules.slice();
  for (const origin of missing) {
    newRules.push({
      corsRuleName: origin === PROJECT_ORIGIN
        ? "lddenglishMovieVideoFrameCapture"
        : "lddenglishWwwMovieVideoFrameCapture",
      allowedOrigins: [origin],
      allowedOperations: ["b2_download_file_by_name", "b2_download_file_by_id"],
      allowedHeaders: ["range", "if-none-match", "if-modified-since"],
      exposeHeaders: [
        "content-type", "content-length", "content-range", "accept-ranges",
        "etag", "x-bz-file-name", "x-bz-content-sha1",
      ],
      maxAgeSeconds: 3600,
    });
  }

  const updateResponse = await fetch(auth.apiUrl + "/b2api/v2/b2_update_bucket", {
    method: "POST",
    headers: {
      Authorization: auth.authorizationToken,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ bucketId: config.bucketId, corsRules: newRules }),
    signal: AbortSignal.timeout(15000),
  });
  if (!updateResponse.ok) {
    const detail = (await updateResponse.text()).slice(0, 260);
    throw new Error(
      "B2 không cho cập nhật CORS. Application Key cần quyền writeBuckets. " +
      "HTTP " + updateResponse.status + ": " + detail
    );
  }
  return { configured: true, changed: true, bucket: config.bucketName };
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes).map((value) => value.toString(16).padStart(2, "0")).join("");
}

async function digest(bytes: Uint8Array, algorithm: "SHA-1" | "SHA-256"): Promise<string> {
  return bytesToHex(new Uint8Array(await crypto.subtle.digest(algorithm, bytes)));
}

function extensionForMime(mime: string): string {
  if (mime === "image/jpeg") return ".jpg";
  if (mime === "image/png") return ".png";
  if (mime === "image/webp") return ".webp";
  throw new Error("Chỉ nhận ảnh JPEG, PNG hoặc WebP.");
}

async function uploadToB2(
  bytes: Uint8Array,
  mime: string,
  lessonId: number,
): Promise<string> {
  if (bytes.length < 200 || bytes.length > MAX_IMAGE_BYTES)
    throw new Error("Ảnh thumbnail rỗng hoặc vượt quá 4 MB.");

  const auth = await getB2Auth();
  const config = bucketConfig(auth);
  const sha1 = await digest(bytes, "SHA-1");
  const sha256 = await digest(bytes, "SHA-256");
  const key = "movie-thumbnails/" + lessonId + "/" + sha256.slice(0, 20) + extensionForMime(mime);

  const urlResponse = await fetch(auth.apiUrl + "/b2api/v2/b2_get_upload_url", {
    method: "POST",
    headers: {
      Authorization: auth.authorizationToken,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ bucketId: config.bucketId }),
    signal: AbortSignal.timeout(15000),
  });
  if (!urlResponse.ok) throw new Error("B2 không cấp upload URL (" + urlResponse.status + ").");
  const uploadInfo = await urlResponse.json();
  const uploaded = await fetch(uploadInfo.uploadUrl, {
    method: "POST",
    headers: {
      Authorization: uploadInfo.authorizationToken,
      "X-Bz-File-Name": encodeURIComponent(key).replace(/%2F/gi, "/"),
      "Content-Type": mime,
      "X-Bz-Content-Sha1": sha1,
      "Content-Length": String(bytes.length),
    },
    body: bytes,
    signal: AbortSignal.timeout(30000),
  });
  if (!uploaded.ok) {
    const detail = (await uploaded.text()).slice(0, 240);
    throw new Error("B2 upload lỗi (" + uploaded.status + "): " + detail);
  }
  return CDN_BASE + "/" + key;
}

type Lesson = {
  id: number;
  title: string;
  video_url: string;
  provider: string;
  thumbnail_url: string | null;
};

async function getTeacherAndClient(request: Request) {
  const authorization = request.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) throw new Error("Login required.");

  const projectUrl = Deno.env.get("SUPABASE_URL") || "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  if (!projectUrl || !anonKey) throw new Error("Supabase configuration missing.");

  const token = authorization.slice(7);
  const client = createClient(projectUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization } },
  });
  const { data: { user }, error } = await client.auth.getUser(token);
  if (error || !user) throw new Error("Login required.");
  if (String(user.email || "").toLowerCase() !== "lddbaiu@gmail.com")
    throw new Error("Teacher only.");
  return client;
}

async function getLesson(client: any, lessonId: number, expectedUrl = ""): Promise<Lesson> {
  if (!Number.isSafeInteger(lessonId) || lessonId <= 0) throw new Error("Invalid lesson ID.");
  const { data, error } = await client.from("movie_lessons")
    .select("id,title,video_url,provider,thumbnail_url")
    .eq("id", lessonId)
    .single();
  if (error || !data) throw new Error("Không tìm thấy video trong thư viện.");
  if (expectedUrl && data.video_url !== expectedUrl)
    throw new Error("Link video đã thay đổi. Hãy tải lại thư viện rồi thử lại.");
  return data as Lesson;
}

async function saveThumbnail(client: any, lesson: Lesson, thumbnailUrl: string) {
  const { data, error } = await client.from("movie_lessons")
    .update({ thumbnail_url: thumbnailUrl })
    .eq("id", lesson.id)
    .eq("video_url", lesson.video_url)
    .select("id,thumbnail_url")
    .single();
  if (error || !data) throw new Error("Không lưu được thumbnail vào thư viện: " + (error?.message || "No row updated."));
  return data;
}

function imageUrlAllowed(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return false;
    const host = url.hostname.toLowerCase();
    return host === "i.ytimg.com" || host === "ytimg.com" || host.endsWith(".ytimg.com") ||
      host === "hdslb.com" || host.endsWith(".hdslb.com") ||
      host === "bilivideo.com" || host.endsWith(".bilivideo.com") ||
      host === "fbcdn.net" || host.endsWith(".fbcdn.net") ||
      host === "facebook.com" || host.endsWith(".facebook.com");
  } catch {
    return false;
  }
}

function attribute(tag: string, name: string): string {
  const lower = tag.toLowerCase();
  const key = name.toLowerCase();
  const position = lower.indexOf(key);
  if (position < 0) return "";
  let cursor = position + key.length;
  while (cursor < tag.length && /\s/.test(tag[cursor])) cursor++;
  if (tag[cursor] !== "=") return "";
  cursor++;
  while (cursor < tag.length && /\s/.test(tag[cursor])) cursor++;
  const quote = tag[cursor];
  if (quote !== '"' && quote !== "'") return "";
  const end = tag.indexOf(quote, cursor + 1);
  return end < 0 ? "" : tag.slice(cursor + 1, end)
    .replace(/&amp;/g, "&").replace(/&#38;/g, "&");
}

function extractOpenGraphImage(html: string): string {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const property = (attribute(tag, "property") || attribute(tag, "name")).toLowerCase();
    if (property === "og:image" || property === "og:image:url" || property === "twitter:image") {
      const content = attribute(tag, "content");
      if (content) {
        try {
          const url = new URL(content);
          if (imageUrlAllowed(url.href)) return url.href;
        } catch { /* Ignore an invalid image URL. */ }
      }
    }
  }
  return "";
}

async function remoteThumbnailUrl(lesson: Lesson): Promise<string> {
  let source: URL;
  try { source = new URL(lesson.video_url); }
  catch { throw new Error("Link video không hợp lệ."); }

  const host = source.hostname.toLowerCase();
  if (host === "youtube.com" || host.endsWith(".youtube.com") || host === "youtu.be") {
    const videoId = host === "youtu.be"
      ? source.pathname.split("/")[1]
      : source.searchParams.get("v") || source.pathname.match(/\/(?:embed|shorts|live)\/([^/?]+)/)?.[1];
    if (!/^[A-Za-z0-9_-]{11}$/.test(videoId || "")) throw new Error("Không đọc được mã YouTube.");
    const candidates = [
      "https://i.ytimg.com/vi/" + videoId + "/maxresdefault.jpg",
      "https://i.ytimg.com/vi/" + videoId + "/hqdefault.jpg",
    ];
    for (const candidate of candidates) {
      const response = await fetch(candidate, { signal: AbortSignal.timeout(12000) });
      if (response.ok && (response.headers.get("content-type") || "").startsWith("image/")) {
        const data = new Uint8Array(await response.arrayBuffer());
        if (data.length > 1000 && data.length <= MAX_IMAGE_BYTES) return candidate;
      }
    }
  }

  if (host === "bilibili.com" || host === "www.bilibili.com" || host === "m.bilibili.com") {
    const bvid = source.pathname.match(/\/video\/(BV[A-Za-z0-9]{10})/i)?.[1];
    const aid = source.pathname.match(/\/video\/av(\d+)/i)?.[1];
    const query = bvid ? "?bvid=" + encodeURIComponent(bvid) : aid ? "?aid=" + encodeURIComponent(aid) : "";
    if (query) {
      const apiResponse = await fetch("https://api.bilibili.com/x/web-interface/view" + query, {
        headers: { "Referer": "https://www.bilibili.com/", "User-Agent": "Mozilla/5.0" },
        signal: AbortSignal.timeout(12000),
      });
      if (apiResponse.ok) {
        const result = await apiResponse.json().catch(() => ({}));
        const picture = String(result?.data?.pic || "");
        if (picture && imageUrlAllowed(picture)) return picture;
      }
    }
  }

  if (host === "facebook.com" || host.endsWith(".facebook.com") || host === "fb.watch" || host === "fb.com") {
    const oembedUrl = "https://www.facebook.com/plugins/video/oembed.json/?url=" +
      encodeURIComponent(lesson.video_url) + "&format=json";
    const oembed = await fetch(oembedUrl, {
      headers: { "User-Agent": "facebookexternalhit/1.1", "Accept": "application/json" },
      signal: AbortSignal.timeout(12000),
    }).catch(() => null);
    if (oembed?.ok) {
      const data = await oembed.json().catch(() => ({}));
      const picture = String(data?.thumbnail_url || "");
      if (picture && imageUrlAllowed(picture)) return picture;
    }
  }

  const pageResponse = await fetch(lesson.video_url, {
    headers: {
      "Accept": "text/html,application/xhtml+xml",
      "User-Agent": "facebookexternalhit/1.1",
      "Referer": host.includes("bilibili") ? "https://www.bilibili.com/" : "https://www.facebook.com/",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(15000),
  });
  if (!pageResponse.ok) throw new Error("Nguồn video không trả thumbnail (HTTP " + pageResponse.status + ").");
  const html = (await pageResponse.text()).slice(0, 1_000_000);
  const og = extractOpenGraphImage(html);
  if (og) return og;
  throw new Error("Nguồn này không công khai ảnh bìa. Có thể tải ảnh thủ công cho video này.");
}

async function uploadRemoteThumbnail(client: any, lesson: Lesson): Promise<{ id: number; thumbnail_url: string }> {
  const imageUrl = await remoteThumbnailUrl(lesson);
  const imageResponse = await fetch(imageUrl, {
    headers: { "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8" },
    signal: AbortSignal.timeout(15000),
  });
  if (!imageResponse.ok) throw new Error("Không tải được ảnh bìa từ nguồn video.");
  const mime = (imageResponse.headers.get("content-type") || "").split(";")[0].toLowerCase();
  if (!["image/jpeg", "image/png", "image/webp"].includes(mime))
    throw new Error("Nguồn ảnh bìa không trả về JPEG, PNG hoặc WebP.");
  const bytes = new Uint8Array(await imageResponse.arrayBuffer());
  if (bytes.length > MAX_IMAGE_BYTES) throw new Error("Ảnh bìa nguồn vượt quá 4 MB.");
  const thumbnailUrl = await uploadToB2(bytes, mime, lesson.id);
  return await saveThumbnail(client, lesson, thumbnailUrl);
}

async function uploadCapturedFrame(
  client: any,
  lesson: Lesson,
  request: Request,
): Promise<{ id: number; thumbnail_url: string }> {
  const mime = (request.headers.get("content-type") || "").split(";")[0].toLowerCase();
  if (mime !== "image/jpeg") throw new Error("Video frame phải được gửi dưới dạng JPEG.");
  const length = Number(request.headers.get("content-length") || 0);
  if (length > MAX_IMAGE_BYTES) throw new Error("Thumbnail vượt quá 4 MB.");
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length < 200 || bytes.length > MAX_IMAGE_BYTES ||
      bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
    throw new Error("Dữ liệu thumbnail JPEG không hợp lệ.");
  }
  const thumbnailUrl = await uploadToB2(bytes, mime, lesson.id);
  return await saveThumbnail(client, lesson, thumbnailUrl);
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request) });
  if (request.method !== "POST") return json(request, { error: "POST required" }, 405);

  try {
    const client = await getTeacherAndClient(request);
    const action = request.headers.get("x-ldd-action") || "";

    if (action === "upload-frame") {
      const lessonId = Number(request.headers.get("x-ldd-lesson-id") || 0);
      const videoUrl = decodeURIComponent(request.headers.get("x-ldd-video-url") || "");
      const lesson = await getLesson(client, lessonId, videoUrl);
      if (lesson.provider !== "mp4") throw new Error("Chỉ nhận frame của video MP4 đã lưu.");
      const saved = await uploadCapturedFrame(client, lesson, request);
      return json(request, { ok: true, ...saved });
    }

    const body = await request.json().catch(() => ({}));
    const bodyAction = String(body?.action || action || "");
    if (bodyAction === "ensure-cors") {
      const cors = await ensureB2Cors();
      return json(request, { ok: true, ...cors });
    }
    if (bodyAction === "from-url") {
      const lesson = await getLesson(client, Number(body?.lesson_id), String(body?.video_url || ""));
      if (lesson.thumbnail_url) return json(request, { ok: true, existing: true, id: lesson.id, thumbnail_url: lesson.thumbnail_url });
      if (lesson.provider === "mp4") throw new Error("MP4 cần chụp frame bằng trình duyệt.");
      const saved = await uploadRemoteThumbnail(client, lesson);
      return json(request, { ok: true, ...saved });
    }
    return json(request, { error: "Unknown action." }, 400);
  } catch (error) {
    const message = String((error as Error)?.message || error || "Unexpected error");
    const status = message === "Login required." ? 401 :
      message === "Teacher only." ? 403 : 422;
    return json(request, { ok: false, error: message }, status);
  }
});
