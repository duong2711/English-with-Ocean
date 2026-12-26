import { requestBudget, rejectBurst, boundedObject } from '../_shared/request-budget.ts';
import { createClient } from "npm:@supabase/supabase-js@2.57.0";

const origin = "https://lddenglish.page";
const headers = {
  "Content-Type": "application/json; charset=utf-8",
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "private, no-store",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers });

const shortHosts = new Set(["bili.im", "b23.tv"]);
const allowedHosts = new Set([
  "bili.im",
  "b23.tv",
  "bilibili.com",
  "www.bilibili.com",
  "m.bilibili.com",
  "player.bilibili.com",
  "bilibili.tv",
  "www.bilibili.tv",
]);

function canonicalVideoUrl(input: URL): string | null {
  const host = input.hostname.toLowerCase();
  if (!allowedHosts.has(host)) return null;

  if (host === "player.bilibili.com" && input.pathname === "/player.html") {
    const bvid = input.searchParams.get("bvid") || "";
    const aid = input.searchParams.get("aid") || "";
    const episodeId = input.searchParams.get("episodeId") || "";
    const page = Math.max(1, Math.min(1000, Number(input.searchParams.get("p")) || 1));
    if (/^BV[0-9A-Za-z]{10}$/.test(bvid)) {
      return "https://www.bilibili.com/video/" + bvid + (page > 1 ? "/?p=" + page : "/");
    }
    if (/^\d{1,15}$/.test(aid)) {
      return "https://www.bilibili.com/video/av" + aid + (page > 1 ? "/?p=" + page : "/");
    }
    if (/^\d{1,15}$/.test(episodeId)) {
      return "https://www.bilibili.com/bangumi/play/ep" + episodeId + "/";
    }
    return null;
  }

  // Bilibili TV (international/Bstar) uses a numeric video ID and a
  // locale-prefixed route such as /en/video/4801865070812160.
  if (["bilibili.tv", "www.bilibili.tv"].includes(host)) {
    const tvVideo = input.pathname.match(/^\/([a-z]{2})\/video\/(\d{1,20})\/?$/i) ||
      input.pathname.match(/^\/video\/(\d{1,20})\/?$/i);
    if (!tvVideo) return null;
    const locale = tvVideo.length === 3 ? tvVideo[1].toLowerCase() : "en";
    return "https://www.bilibili.tv/" + locale + "/video/" + tvVideo[tvVideo.length - 1];
  }

  if (!["bilibili.com", "www.bilibili.com", "m.bilibili.com"].includes(host)) return null;
  const video = input.pathname.match(/^\/video\/(BV[0-9A-Za-z]{10}|av\d+)\/?$/i);
  if (video) {
    const id = video[1];
    const page = Math.max(1, Math.min(1000, Number(input.searchParams.get("p")) || 1));
    return "https://www.bilibili.com/video/" + id + (page > 1 ? "/?p=" + page : "/");
  }
  const episode = input.pathname.match(/^\/bangumi\/play\/ep(\d+)\/?$/i);
  if (episode) return "https://www.bilibili.com/bangumi/play/ep" + episode[1] + "/";
  return null;
}

function canonicalFromHtml(html: string): string | null {
  // Bilibili TV serializes shareInfo URLs with escaped slashes in its app state.
  const decoded = html.replace(/\\u002f/gi, "/").replace(/\\\//g, "/");
  const candidates = [
    decoded.match(/https?:\/\/(?:www\.)?bilibili\.tv\/(?:[a-z]{2}\/)?video\/\d{1,20}/i)?.[0],
    decoded.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i)?.[1],
    decoded.match(/<meta[^>]+property=["']og:url["'][^>]+content=["']([^"']+)["']/i)?.[1],
    html.match(/https?:\\?\/\\?\/(?:www\\?\.)?bilibili\\?\.com\\?\/(?:video\\?\/(?:BV[0-9A-Za-z]{10}|av[0-9]+)|bangumi\\?\/play\\?\/ep[0-9]+)/i)?.[0],
  ].filter(Boolean) as string[];

  for (const candidate of candidates) {
    try {
      const url = new URL(candidate.replace(/&amp;/g, "&").replace(/\\\//g, "/"));
      const canonical = canonicalVideoUrl(url);
      if (canonical) return canonical;
    } catch {
      // Ignore malformed metadata and continue checking other candidates.
    }
  }
  return null;
}

const takeRequest = requestBudget(6, 5000);

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return json({});
  if (request.method !== "POST") return json({ error: "POST required" }, 405);

  const authorization = request.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) return json({ error: "Login required" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !anonKey) return json({ error: "Authentication is not configured" }, 503);

  const client = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await client.auth.getUser(authorization.slice(7));
  if (authError || !user) return json({ error: "Login required" }, 401);
  if (String(user.email || "").toLowerCase() !== "lddbaiu@gmail.com") {
    return json({ error: "Only the LDD teacher can resolve Bilibili share links" }, 403);
  }

  const wait = takeRequest(user.id);
  if (wait) return rejectBurst(json({ error: 'Thao tác quá nhanh. Vui lòng thử lại sau.', code: 'RATE_LIMITED' }, 429), wait);
  const body = await boundedObject(request, 8192, status =>
    json({ error: status === 413 ? 'Dữ liệu quá lớn.' : 'Dữ liệu không hợp lệ.' }, status));
  if (body instanceof Response) return body;
  const raw = String(body?.url || "").trim();
  if (!raw || raw.length > 2048) return json({ error: "Invalid link" }, 400);

  let current: URL;
  try {
    current = new URL(raw);
  } catch {
    return json({ error: "Invalid Bilibili link" }, 400);
  }
  if (current.protocol !== "https:" || current.username || current.password ||
      !shortHosts.has(current.hostname.toLowerCase())) {
    return json({ error: "Only Bilibili share links from bili.im or b23.tv can be expanded" }, 422);
  }

  try {
    for (let step = 0; step < 6; step++) {
      const direct = canonicalVideoUrl(current);
      if (direct) return json({ url: direct });

      if (!allowedHosts.has(current.hostname.toLowerCase())) {
        return json({ error: "The share link redirected outside Bilibili" }, 422);
      }
      const upstream = await fetch(current.href, {
        method: "GET",
        redirect: "manual",
        headers: {
          "Accept": "text/html,application/xhtml+xml",
          "User-Agent": "Mozilla/5.0 (compatible; LDD-English/1.0)",
          "Referer": "https://www.bilibili.com/",
        },
        signal: AbortSignal.timeout(10000),
      });

      if ([301, 302, 303, 307, 308].includes(upstream.status)) {
        const location = upstream.headers.get("Location");
        if (!location) return json({ error: "Bilibili returned an incomplete redirect" }, 502);
        const next = new URL(location, current);
        if (next.protocol !== "https:" || next.username || next.password ||
            !allowedHosts.has(next.hostname.toLowerCase())) {
          return json({ error: "The share link redirected outside supported Bilibili domains" }, 422);
        }
        current = next;
        continue;
      }

      if (!upstream.ok) {
        return json({ error: "Bilibili could not resolve this share link (HTTP " + upstream.status + ")" }, 502);
      }
      const html = (await upstream.text()).slice(0, 250000);
      const canonical = canonicalFromHtml(html);
      if (canonical) return json({ url: canonical });
      return json({
        error: "This short link did not expose a supported bilibili.com video. Open it in a browser and paste the final bilibili.com/video/BV… address.",
      }, 422);
    }
    return json({ error: "Too many redirects while resolving the Bilibili link" }, 422);
  } catch (error) {
    return json({
      error: "Could not resolve this Bilibili share link",
      detail: String(error).slice(0, 160),
    }, 502);
  }
});
