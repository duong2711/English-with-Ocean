import { requestBudget, rejectBurst, boundedObject } from '../_shared/request-budget.ts';
import { parse } from "npm:acorn@8.15.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.0";

const ALLOWED_ORIGINS = new Set([
  "https://lddenglish.page",
  "https://www.lddenglish.page",
]);
const MEDIA_HOST_SUFFIXES = [".bilivideo.com", ".bilivideo.cn", ".akamaized.net"];
const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";

function json(request: Request, body: unknown, status = 200) {
  const origin = request.headers.get("Origin") || "";
  const allowedOrigin = ALLOWED_ORIGINS.has(origin) ? origin : "https://lddenglish.page";
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": allowedOrigin,
      "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Cache-Control": "private, no-store, max-age=0",
      "Vary": "Origin",
    },
  });
}

function keyOf(node: any): string {
  if (node?.type === "Identifier") return node.name;
  if (node?.type === "Literal") return String(node.value);
  throw new Error("Unsupported Bilibili state property key");
}

// Interpret only the data-serialization subset used by Bilibili TV's
// __initialState IIFE. No eval, Function constructor, browser globals, or
// arbitrary statements from the upstream page are executed.
function evaluateData(node: any, env: Map<string, any>): any {
  if (!node) return undefined;
  switch (node.type) {
    case "Literal":
      return node.value;
    case "Identifier":
      if (!env.has(node.name)) throw new Error("Unknown state variable: " + node.name);
      return env.get(node.name);
    case "ArrayExpression":
      return node.elements.map((item: any) => item ? evaluateData(item, env) : undefined);
    case "ObjectExpression": {
      const output: Record<string, any> = Object.create(null);
      for (const property of node.properties) {
        if (property.type !== "Property" || property.kind !== "init" || property.method) {
          throw new Error("Unsupported Bilibili state object member");
        }
        const key = keyOf(property.key);
        if (key === "__proto__" || key === "constructor" || key === "prototype") {
          throw new Error("Unsafe Bilibili state key");
        }
        output[key] = evaluateData(property.value, env);
      }
      return output;
    }
    case "MemberExpression": {
      const target = evaluateData(node.object, env);
      const property = node.computed ? evaluateData(node.property, env) : node.property.name;
      if (target == null) return undefined;
      return target[property];
    }
    case "CallExpression": {
      if (node.callee?.type !== "Identifier" || node.callee.name !== "Array" ||
          node.arguments.length !== 1 || node.arguments[0]?.type !== "Literal") {
        throw new Error("Unsupported Bilibili state initializer");
      }
      const length = Number(node.arguments[0].value);
      if (!Number.isInteger(length) || length < 0 || length > 10000) {
        throw new Error("Invalid Bilibili state array length");
      }
      return new Array(length);
    }
    default:
      throw new Error("Unsupported Bilibili state expression: " + node.type);
  }
}

function extractDashFromStateScript(source: string) {
  const ast = parse(source, { ecmaVersion: "latest", sourceType: "script" }) as any;
  const statement = ast.body.find((item: any) => item.type === "ExpressionStatement");
  const assignment = statement?.expression;
  if (assignment?.type !== "AssignmentExpression" || assignment.operator !== "=" ||
      assignment.left?.type !== "MemberExpression" ||
      assignment.left.object?.type !== "Identifier" || assignment.left.object.name !== "window" ||
      keyOf(assignment.left.property) !== "__initialState") {
    throw new Error("Bilibili TV state script shape changed");
  }

  const call = assignment.right;
  const fn = call?.type === "CallExpression" ? call.callee : null;
  if (fn?.type !== "FunctionExpression" || fn.body?.type !== "BlockStatement" ||
      fn.params.some((param: any) => param.type !== "Identifier") ||
      call.arguments.length !== fn.params.length || fn.body.body.length > 500) {
    throw new Error("Bilibili TV state initializer changed");
  }

  const env = new Map<string, any>();
  fn.params.forEach((param: any, index: number) => {
    env.set(param.name, evaluateData(call.arguments[index], env));
  });

  let stateRoot: any = null;
  for (const bodyItem of fn.body.body) {
    if (bodyItem.type === "ReturnStatement") {
      stateRoot = bodyItem.argument;
      break;
    }
    if (bodyItem.type !== "ExpressionStatement" ||
        bodyItem.expression?.type !== "AssignmentExpression" ||
        bodyItem.expression.operator !== "=" ||
        bodyItem.expression.left?.type !== "MemberExpression") {
      throw new Error("Bilibili TV state contains an unsupported statement");
    }
    const left = bodyItem.expression.left;
    const target = evaluateData(left.object, env);
    const property = left.computed ? evaluateData(left.property, env) : left.property.name;
    if (target == null || (typeof target !== "object" && typeof target !== "function")) {
      throw new Error("Invalid Bilibili TV state assignment target");
    }
    target[property] = evaluateData(bodyItem.expression.right, env);
  }

  if (stateRoot?.type !== "ObjectExpression") {
    throw new Error("Bilibili TV state object is missing");
  }
  const playerProperty = stateRoot.properties.find((property: any) =>
    property.type === "Property" && keyOf(property.key) === "player"
  );
  if (!playerProperty) throw new Error("Bilibili TV player metadata is missing");
  const player = evaluateData(playerProperty.value, env);
  const dash = player?.playUrl?.dash;
  if (!dash || !Array.isArray(dash.video) || !Array.isArray(dash.audio)) {
    throw new Error("Bilibili TV DASH tracks are unavailable");
  }
  return dash;
}

function isAllowedMediaUrl(raw: unknown): raw is string {
  if (typeof raw !== "string" || raw.length > 8192) return false;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" && !url.username && !url.password &&
      MEDIA_HOST_SUFFIXES.some((suffix) => url.hostname.toLowerCase().endsWith(suffix));
  } catch {
    return false;
  }
}

function safeTrack(track: any, type: "video" | "audio") {
  const url = track?.baseUrl || track?.base_url;
  const segment = track?.SegmentBase || track?.segmentBase || track?.segment_base || {};
  const initialization = segment?.Initialization || segment?.initialization;
  const indexRange = segment?.indexRange || segment?.index_range;
  if (!isAllowedMediaUrl(url) ||
      typeof initialization !== "string" || !/^\d+-\d+$/.test(initialization) ||
      typeof indexRange !== "string" || !/^\d+-\d+$/.test(indexRange) ||
      !/^\d+(\.\d+)?$/.test(String(track?.bandwidth || "")) ||
      typeof track?.codecs !== "string" || !track.codecs ||
      (type === "video" && (!Number.isFinite(Number(track.width)) || !Number.isFinite(Number(track.height))))) {
    throw new Error("Bilibili TV returned an incomplete " + type + " DASH track");
  }
  const backupRaw = track?.backupUrl || track?.backup_url || [];
  const backups = Array.isArray(backupRaw) ? backupRaw.filter(isAllowedMediaUrl).slice(0, 2) : [];
  return {
    baseUrl: url,
    backupUrl: backups,
    mimeType: String(track?.mimeType || track?.mime_type || (type === "video" ? "video/mp4" : "audio/mp4")),
    codecs: track.codecs,
    bandwidth: Number(track.bandwidth),
    ...(type === "video" ? { width: Number(track.width), height: Number(track.height) } : {}),
    initialization,
    indexRange,
  };
}

async function probeBrowserAccess(rawUrl: string, origin: string) {
  // Do not let upstream CDN redirects turn this metadata resolver into an
  // unrestricted server-side request. Every redirect target stays on an
  // explicitly allowed Bilibili media CDN hostname.
  let currentUrl = rawUrl;
  let response: Response | null = null;
  for (let hop = 0; hop <= 4; hop++) {
    response = await fetch(currentUrl, {
      method: "GET",
      redirect: "manual",
      headers: {
        "Origin": origin,
        "Referer": origin + "/",
        "User-Agent": USER_AGENT,
        "Range": "bytes=0-1",
      },
      signal: AbortSignal.timeout(10000),
    });
    if (![301, 302, 303, 307, 308].includes(response.status)) break;
    const location = response.headers.get("location");
    try { await response.body?.cancel(); } catch { /* release redirect response */ }
    if (!location || hop === 4) throw new Error("CDN luồng video chuyển hướng quá nhiều lần");
    const next = new URL(location, currentUrl);
    if (!isAllowedMediaUrl(next.href)) {
      throw new Error("CDN luồng video chuyển hướng ra ngoài máy chủ media được cho phép");
    }
    currentUrl = next.href;
    response = null;
  }
  if (!response) throw new Error("CDN luồng video không trả về phản hồi hợp lệ");

  const allowOrigin = response.headers.get("access-control-allow-origin") || "";
  const contentRange = response.headers.get("content-range") || "";
  const allowed = allowOrigin === "*" || allowOrigin === origin;
  const supportsRange = response.status === 206 && /^bytes\s+0-1\//i.test(contentRange);
  try { await response.body?.cancel(); } catch { /* release the small range probe */ }
  if (!allowed) throw new Error("CDN luồng video không cấp quyền CORS cho LDD");
  if (!supportsRange) throw new Error("CDN luồng video không hỗ trợ yêu cầu byte-range của DASH");
}

const takeRequest = requestBudget(6, 5000);

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin") || "";
  if (request.method === "OPTIONS") {
    if (!ALLOWED_ORIGINS.has(origin)) return new Response(null, { status: 403 });
    return json(request, {});
  }
  if (request.method !== "POST") return json(request, { error: "POST required" }, 405);
  if (!ALLOWED_ORIGINS.has(origin)) return json(request, { error: "Origin not allowed" }, 403);

  const authorization = request.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) return json(request, { error: "Login required" }, 401);
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !anonKey) return json(request, { error: "Authentication is not configured" }, 503);

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } =
    await authClient.auth.getUser(authorization.slice(7));
  if (authError || !user) return json(request, { error: "Login required" }, 401);

  try {
    const wait = takeRequest(user.id);
    if (wait) return rejectBurst(json(request, { error: 'Thao tác quá nhanh. Vui lòng thử lại sau.', code: 'RATE_LIMITED' }, 429), wait);
    const body = await boundedObject(request, 8192, status =>
      json(request, { error: status === 413 ? 'Dữ liệu quá lớn.' : 'Dữ liệu không hợp lệ.' }, status));
    if (body instanceof Response) return body;
    const videoId = String(body?.videoId || "").trim();
    if (!/^\d{1,20}$/.test(videoId)) {
      return json(request, { error: "Bilibili TV video ID không hợp lệ" }, 400);
    }

    const pageUrl = "https://www.bilibili.tv/en/video/" + videoId;
    const upstream = await fetch(pageUrl, {
      method: "GET",
      redirect: "follow",
      headers: {
        "Accept": "text/html,application/xhtml+xml",
        "User-Agent": USER_AGENT,
        "Referer": "https://www.bilibili.tv/",
      },
      signal: AbortSignal.timeout(15000),
    });
    if (!upstream.ok) {
      return json(request, { error: "Bilibili TV không trả về trang video (HTTP " + upstream.status + ")" }, 502);
    }
    const finalUrl = new URL(upstream.url || pageUrl);
    if (!["bilibili.tv", "www.bilibili.tv"].includes(finalUrl.hostname.toLowerCase())) {
      return json(request, { error: "Bilibili TV chuyển hướng ra ngoài miền video được hỗ trợ" }, 502);
    }

    const html = await upstream.text();
    if (html.length > 6_000_000) {
      return json(request, { error: "Trang video Bilibili TV vượt giới hạn xử lý an toàn" }, 502);
    }
    const stateStart = html.indexOf("window.__initialState=");
    const scriptEnd = stateStart >= 0 ? html.indexOf("</script>", stateStart) : -1;
    if (stateStart < 0 || scriptEnd < 0 || scriptEnd - stateStart > 500_000) {
      return json(request, { error: "Trang Bilibili TV không chứa dữ liệu player có thể đọc được" }, 502);
    }

    const dash = extractDashFromStateScript(html.slice(stateStart, scriptEnd));
    const duration = Number(dash.duration);
    if (!Number.isFinite(duration) || duration <= 0 || duration > 36000) {
      return json(request, { error: "Thời lượng video Bilibili TV không hợp lệ" }, 502);
    }

    const videos = dash.video.filter((track: any) => /^avc1\./i.test(String(track?.codecs || "")));
    const videoSource = (videos.length ? videos : dash.video)
      .slice()
      .sort((a: any, b: any) =>
        Number(b?.height || 0) - Number(a?.height || 0) ||
        Number(b?.bandwidth || 0) - Number(a?.bandwidth || 0)
      )[0];
    const audioSource = dash.audio.slice().sort((a: any, b: any) =>
      Number(b?.bandwidth || 0) - Number(a?.bandwidth || 0)
    )[0];
    if (!videoSource || !audioSource) {
      return json(request, { error: "Bilibili TV không cung cấp đủ luồng hình và tiếng" }, 502);
    }

    const video = safeTrack(videoSource, "video");
    const audio = safeTrack(audioSource, "audio");

    // Verify the exact cross-origin/Range request shape the browser player will use.
    // Media bytes are never proxied through Supabase or stored in the database.
    await Promise.all([
      probeBrowserAccess(video.baseUrl, origin),
      probeBrowserAccess(audio.baseUrl, origin),
    ]);

    return json(request, {
      videoId,
      duration,
      video,
      audio,
      fetchedAt: new Date().toISOString(),
    });
  } catch (error) {
    const message = String((error as Error)?.message || error || "Unknown resolver error");
    const safeMessage = /CORS|byte-range|DASH|Bilibili TV|Bilibili|luồng/i.test(message)
      ? message.slice(0, 220)
      : "Không thể phân tích dữ liệu phát của Bilibili TV";
    return json(request, { error: safeMessage }, 502);
  }
});
