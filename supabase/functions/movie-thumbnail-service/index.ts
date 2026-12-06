import { createClient } from "npm:@supabase/supabase-js@2.57.0";

const PROJECT_ORIGIN = "https://lddenglish.page";
const CDN_BASE = "https://cdn.lddenglish.page";
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const ALLOWED_ORIGINS = new Set([PROJECT_ORIGIN, "https://www.lddenglish.page"]);

function corsHeaders(request: Request): Record<string, string> {
  const requested = request.headers.get("origin") || PROJECT_ORIGIN;
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.has(requested) ? requested : PROJECT_ORIGIN,
    "Access-Control-Allow-Methods": "GET, HEAD, POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, range, if-range, x-client-info, x-ldd-action, x-ldd-lesson-id, x-ldd-video-url",
    "Access-Control-Expose-Headers": "content-type, content-length, content-range, accept-ranges, etag, last-modified",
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
  const key = "comics/dung-duong/movie-thumbnails/" + lessonId + "/" + sha256.slice(0, 20) + extensionForMime(mime);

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
      host === "bstarstatic.com" || host.endsWith(".bstarstatic.com") ||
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
  if (!imageUrlAllowed(imageResponse.url || imageUrl))
    throw new Error("Nguồn ảnh bìa chuyển hướng tới một miền không được hỗ trợ.");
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


async function proxySecretKey(): Promise<CryptoKey> {
  const secret = getEnv("SUPABASE_SERVICE_ROLE_KEY");
  if (!secret) throw new Error("Thumbnail proxy signing secret is not configured.");
  return await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

async function signProxyLesson(lessonId: number, expires: number): Promise<string> {
  const key = await proxySecretKey();
  const payload = new TextEncoder().encode(lessonId + "." + expires);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, payload));
  return Array.from(signature).map((value) => value.toString(16).padStart(2, "0")).join("");
}

async function mintVideoProxyUrl(request: Request, client: any, body: any): Promise<Response> {
  const lesson = await getLesson(client, Number(body?.lesson_id), String(body?.video_url || ""));
  if (lesson.provider !== "mp4") throw new Error("Chỉ video MP4 mới cần proxy cắt frame.");
  const url = new URL(lesson.video_url);
  if (url.hostname.toLowerCase() !== "cdn.lddenglish.page" || !/\.mp4$/i.test(url.pathname))
    throw new Error("Video MP4 phải được lưu qua CDN LDD English.");
  const expires = Math.floor(Date.now() / 1000) + 5 * 60;
  const signature = await signProxyLesson(lesson.id, expires);
  const projectUrl = Deno.env.get("SUPABASE_URL") || "";
  const proxy = new URL(projectUrl.replace(/\/+$/, "") + "/functions/v1/movie-thumbnail-service");
  proxy.searchParams.set("proxy", String(lesson.id));
  proxy.searchParams.set("expires", String(expires));
  proxy.searchParams.set("sig", signature);
  return json(request, { ok: true, proxy_url: proxy.href, expires_at: expires });
}

async function proxyVideoRange(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const lessonId = Number(url.searchParams.get("proxy") || 0);
  const expires = Number(url.searchParams.get("expires") || 0);
  const signature = String(url.searchParams.get("sig") || "");
  if (!Number.isSafeInteger(lessonId) || lessonId <= 0 ||
      !Number.isSafeInteger(expires) || expires < Math.floor(Date.now() / 1000) ||
      expires > Math.floor(Date.now() / 1000) + 6 * 60 || !/^[a-f0-9]{64}$/i.test(signature)) {
    return json(request, { error: "Video proxy token is invalid or expired." }, 403);
  }

  const key = await proxySecretKey();
  const payload = new TextEncoder().encode(lessonId + "." + expires);
  const signatureBytes = new Uint8Array(signature.match(/.{2}/g)!.map((part) => parseInt(part, 16)));
  const valid = await crypto.subtle.verify("HMAC", key, signatureBytes, payload);
  if (!valid) return json(request, { error: "Video proxy signature is invalid." }, 403);

  const projectUrl = Deno.env.get("SUPABASE_URL") || "";
  const serviceRoleKey = getEnv("SUPABASE_SERVICE_ROLE_KEY");
  if (!projectUrl || !serviceRoleKey) throw new Error("Supabase proxy configuration is incomplete.");
  const admin = createClient(projectUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: lesson, error } = await admin.from("movie_lessons")
    .select("video_url,provider")
    .eq("id", lessonId)
    .single();
  if (error || !lesson) return json(request, { error: "Video not found." }, 404);
  if (lesson.provider !== "mp4") return json(request, { error: "Only MP4 videos can use the frame proxy." }, 403);

  let videoUrl: URL;
  try { videoUrl = new URL(lesson.video_url); }
  catch { return json(request, { error: "Stored video URL is invalid." }, 422); }
  if (videoUrl.protocol !== "https:" || videoUrl.hostname.toLowerCase() !== "cdn.lddenglish.page" ||
      !/\.mp4$/i.test(videoUrl.pathname)) {
    return json(request, { error: "Video proxy only accepts LDD English CDN MP4 objects." }, 403);
  }

  const upstreamHeaders = new Headers({ Accept: "video/mp4,*/*;q=0.8" });
  const range = request.headers.get("range");
  const ifRange = request.headers.get("if-range");
  if (range) upstreamHeaders.set("Range", range);
  if (ifRange) upstreamHeaders.set("If-Range", ifRange);

  const upstream = await fetch(videoUrl.href, {
    method: request.method,
    headers: upstreamHeaders,
    redirect: "error",
    signal: AbortSignal.timeout(25000),
  });
  if (![200, 206, 416].includes(upstream.status)) {
    return json(request, { error: "CDN could not stream the video range (" + upstream.status + ")." }, 502);
  }

  const headers = new Headers(corsHeaders(request));
  for (const name of ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified"]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set("Cache-Control", "private, max-age=60");
  return new Response(request.method === "HEAD" ? null : upstream.body, {
    status: upstream.status,
    headers,
  });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request) });
  if (request.method === "GET" || request.method === "HEAD") {
    try { return await proxyVideoRange(request); }
    catch (error) {
      return json(request, { error: String((error as Error)?.message || error || "Video proxy error") }, 502);
    }
  }
  if (request.method !== "POST") return json(request, { error: "GET, HEAD or POST required" }, 405);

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
    if (bodyAction === "mint-video-proxy") {
      return await mintVideoProxyUrl(request, client, body);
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
