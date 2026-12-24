const SOURCES = new Set([
  "edge_logs",
  "function_logs",
  "function_edge_logs",
  "postgres_logs",
  "auth_logs",
  "storage_logs",
  "realtime_logs",
]);

const ATTRIBUTE_KEYS = new Set([
  "request_id",
  "execution_id",
  "response.status_code",
  "parsed.sql_state_code",
]);

const MAX_WINDOW_MS = 24 * 60 * 60 * 1000;
const REQUEST_TTL_MS = 15 * 60 * 1000;
const USAGE_SNAPSHOT_MAX_AGE_MS = 10 * 60 * 1000;
const FIVE_DAY_CAP_GB = 16;
const BILLING_CYCLE_CAP_GB = 100;
const FIVE_DAY_ANCHOR_MS = Date.parse("2026-12-23T00:00:00+07:00");
const FIVE_DAY_WINDOW_MS = 5 * 24 * 60 * 60 * 1000;
const MAX_RESPONSE_BYTES = 512 * 1024;

const OWNER_HTML = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>LDD English · Logs Approval Gate</title>
<style>
:root{color-scheme:dark;font:15px/1.5 system-ui,sans-serif;background:#10141c;color:#e8edf5}
body{max-width:980px;margin:36px auto;padding:0 18px}
h1{font-size:25px;margin:0 0 6px}p{color:#aeb9c9}.warning{padding:14px;border:1px solid #a97825;border-radius:10px;background:#302511;color:#ffe0a3}
.card{border:1px solid #364153;border-radius:12px;padding:16px;margin:14px 0;background:#171e29}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
label{display:block;font-size:13px;color:#b9c5d5}input{box-sizing:border-box;width:100%;margin-top:5px;padding:10px;border-radius:8px;border:1px solid #526078;background:#0d131c;color:#fff}
button{padding:10px 14px;border:0;border-radius:8px;background:#e0e8f7;color:#162033;font-weight:700;cursor:pointer;margin:8px 8px 0 0}
button.reject{background:#562d36;color:#ffe4e9}button:disabled{opacity:.45;cursor:not-allowed}
pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#0d131c;padding:12px;border-radius:8px;max-height:340px;overflow:auto}
small{color:#9daabd}.locked{color:#ffcc7a;font-weight:700}.ok{color:#8de0b2}
</style></head>
<body>
<h1>LDD English · Cổng phê duyệt Logs</h1>
<p>Chỉ chủ sở hữu được duyệt. Mỗi lần duyệt chỉ chạy đúng một truy vấn đã hiển thị. Kết quả chỉ hiển thị ở trang chủ sở hữu, không có API để AI tải kết quả.</p>
<div class="warning"><strong>Kiểm tra trước khi làm:</strong> Mở Supabase Organization → Usage để xem Logs Query. Không mở Logs Explorer. Không duyệt khi số liệu không xác minh được, đã vượt hạn mức, hoặc chưa khóa mọi đường truy cập Logs trực tiếp của AI.</div>
<section class="card">
<h2>Usage snapshot</h2>
<p>Nhập số liệu vừa kiểm tra trong Usage. Mốc xác minh được ghi ngay khi bấm nút.</p>
<div class="grid">
<label>Logs Query trong cửa sổ 5 ngày (GB)<input id="fiveDay" type="number" min="0" step="0.01" placeholder="Ví dụ: 2.4"></label>
<label>Logs Query trong billing cycle (GB)<input id="cycle" type="number" min="0" step="0.01" placeholder="Ví dụ: 12.7"></label>
<label>Thời điểm bắt đầu cửa sổ 5 ngày (ISO 8601)<input id="fiveDayStart" placeholder="2026-12-23T00:00:00+07:00"></label>
<label>Thời điểm bắt đầu billing cycle (ISO 8601)<input id="cycleStart" placeholder="2026-12-07T00:00:00+07:00"></label>
</div>
<label><input id="usageChecked" type="checkbox" style="width:auto"> Tôi xác nhận vừa kiểm tra Organization → Usage, không mở Logs Explorer và các con số là mới nhất.</label>\n<label><input id="latestAttemptReflected" type="checkbox" style="width:auto"> Nếu vừa có lần truy vấn trước: mức tiêu thụ của lần đó đã được phản ánh trong Usage.</label>\n<button id="reconcile">Ghi nhận Usage và hoàn tất đối soát</button>
<small id="usageStatus">Chưa có snapshot được xác minh.</small>
</section>
<section id="gateStatus" class="card"><h2>Trạng thái cổng</h2><p>Đang kiểm tra điều kiện bảo vệ…</p></section>\n<section><h2>Yêu cầu đang chờ</h2><div id="requests"><p>Đang tải…</p></div></section>
<section class="card"><h2>Kết quả vừa chạy</h2><pre id="result">Chưa có truy vấn nào được chạy.</pre></section>
<script>
const $=id=>document.getElementById(id);
let pending=[];\nlet blockers=[];
function snapshot(){return {
  fiveDayUsedGb:Number($("fiveDay").value),
  cycleUsedGb:Number($("cycle").value),
  fiveDayWindowStart:$("fiveDayStart").value.trim(),
  billingCycleStart:$("cycleStart").value.trim(),
  verifiedAt:new Date().toISOString(),
  usagePageChecked:$("usageChecked").checked,\n  latestAttemptReflected:$("latestAttemptReflected").checked
};}
async function api(path,body){
 const r=await fetch(path,{method:body?"POST":"GET",headers:body?{"content-type":"application/json"}:{},body:body?JSON.stringify(body):undefined,cache:"no-store"});
 const j=await r.json().catch(()=>({error:"Phản hồi không phải JSON"}));
 if(!r.ok)throw new Error((j.error||"HTTP "+r.status)+(j.blockers?": "+j.blockers.join("; "):""));
 return j;
}
function vnTime(iso){const p={};for(const x of new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Ho_Chi_Minh",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date(iso)))p[x.type]=x.value;return p.year+"-"+p.month+"-"+p.day+"T"+p.hour+":"+p.minute+":00+07:00";}
function render(){
 const root=$("requests");root.replaceChildren();
 if(!pending.length){root.textContent="Không có yêu cầu đang chờ.";return;}
 for(const item of pending){
  const card=document.createElement("article");card.className="card";
  const title=document.createElement("h3");title.textContent=item.purpose;card.append(title);
  const meta=document.createElement("pre");meta.textContent=[
   "Request ID: "+item.id,
   "Organization: "+item.organizationSlug,
   "Project ref: "+item.projectRef,
   "Nguồn Logs: "+item.source,
   "Bắt đầu (Asia/Ho_Chi_Minh): "+vnTime(item.startUtc)+" | UTC: "+item.startUtc,
   "Kết thúc (Asia/Ho_Chi_Minh): "+vnTime(item.endUtc)+" | UTC: "+item.endUtc,
   "Thời lượng: "+item.durationMinutes+" phút",
   "Bộ lọc đã khóa: "+JSON.stringify(item.filters),
   "Số dòng trả về tối đa: "+item.rowLimit,
   "Dung lượng quét dự kiến: CHƯA XÁC ĐỊNH — không có preflight an toàn; cổng phải từ chối truy vấn.",
   "Hết hạn yêu cầu: "+item.expiresAt,
   "SHA-256 truy vấn: "+item.querySha256,
   "",
   "SQL do gateway tự dựng (chỉ xem, không cho AI sửa):",
   item.sql
  ].join("\n");card.append(meta);
  const approve=document.createElement("button");approve.textContent="Duyệt và chạy đúng một lần";approve.disabled=blockers.length>0;
  approve.onclick=async()=>{approve.disabled=true;try{
   const j=await api("/owner/api/requests/"+encodeURIComponent(item.id)+"/approve",snapshot());
   $("result").textContent=JSON.stringify(j.result,null,2);
   $("usageStatus").textContent="Đã dùng một lần phê duyệt. Cổng đã khóa, cần đối soát Usage trước lần sau.";
   await load();
  }catch(e){$("usageStatus").textContent=e.message;approve.disabled=false;}};
  const reject=document.createElement("button");reject.className="reject";reject.textContent="Từ chối";
  reject.onclick=async()=>{reject.disabled=true;try{await api("/owner/api/requests/"+encodeURIComponent(item.id)+"/reject",{});await load();}catch(e){$("usageStatus").textContent=e.message;reject.disabled=false;}};
  card.append(approve,reject);root.append(card);
 }
}
async function load(){try{const j=await api("/owner/api/requests");pending=j.requests||[];blockers=j.blockers||[];const s=$("gateStatus");s.replaceChildren();const h=document.createElement("strong");h.textContent=blockers.length?"ĐANG KHÓA — chưa được phép chạy Logs":"ĐỦ ĐIỀU KIỆN KỸ THUẬT";s.append(h);if(blockers.length){const ul=document.createElement("ul");for(const reason of blockers){const li=document.createElement("li");li.textContent=reason;ul.append(li);}s.append(ul);}else{s.append(document.createTextNode(" Quyền truy vấn chỉ mở cho một yêu cầu sau phê duyệt."));}render();}catch(e){$("requests").textContent=e.message;$("gateStatus").textContent=e.message;}}
$("reconcile").onclick=async()=>{const b=$("reconcile");b.disabled=true;try{
 const j=await api("/owner/api/reconcile",snapshot());
 $("usageStatus").textContent=j.message||"Đối soát thành công.";
 await load();
}catch(e){$("usageStatus").textContent=e.message;}finally{b.disabled=false;}};
load();
</script></body></html>`;

let cachedJwks = { expiresAt: 0, keys: null };

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store, max-age=0",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
    },
  });
}

function secureHeaders(response) {
  const h = new Headers(response.headers);
  h.set("cache-control", "no-store, max-age=0");
  h.set("x-content-type-options", "nosniff");
  h.set("x-frame-options", "DENY");
  h.set("referrer-policy", "no-referrer");
  h.set("content-security-policy", "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  return new Response(response.body, { status: response.status, headers: h });
}

function decodeBase64Url(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4);
  return Uint8Array.from(atob(padded), c => c.charCodeAt(0));
}

function parseJwtPart(value) {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(value)));
}

async function verifyOwner(request, env) {
  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token || token.length > 20_000 || !env.CF_ACCESS_TEAM_DOMAIN || !env.CF_ACCESS_AUD || !env.OWNER_EMAIL) {
    throw new Error("OWNER_ACCESS_REQUIRED");
  }
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("INVALID_OWNER_TOKEN");
  const header = parseJwtPart(parts[0]);
  const claims = parseJwtPart(parts[1]);
  if (header.alg !== "RS256" || !header.kid) throw new Error("INVALID_OWNER_TOKEN");
  const issuer = "https://" + env.CF_ACCESS_TEAM_DOMAIN.replace(/^https?:\/\//, "").replace(/\/$/, "");
  if (claims.iss !== issuer) throw new Error("INVALID_OWNER_ISSUER");
  const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audience.includes(env.CF_ACCESS_AUD)) throw new Error("INVALID_OWNER_AUDIENCE");
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(claims.exp) || claims.exp <= now || (claims.nbf && claims.nbf > now + 30)) {
    throw new Error("EXPIRED_OWNER_TOKEN");
  }
  const email = String(claims.email || "").toLowerCase();
  if (!email || email !== env.OWNER_EMAIL.toLowerCase()) throw new Error("OWNER_EMAIL_NOT_ALLOWED");
  if (!cachedJwks.keys || cachedJwks.expiresAt < Date.now()) {
    const response = await fetch(issuer + "/cdn-cgi/access/certs", { cf: { cacheTtl: 300, cacheEverything: true } });
    if (!response.ok) throw new Error("ACCESS_KEYS_UNAVAILABLE");
    cachedJwks = { keys: (await response.json()).keys || [], expiresAt: Date.now() + 5 * 60 * 1000 };
  }
  const jwk = cachedJwks.keys.find(k => k.kid === header.kid);
  if (!jwk) throw new Error("OWNER_SIGNING_KEY_NOT_FOUND");
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    key,
    decodeBase64Url(parts[2]),
    new TextEncoder().encode(parts[0] + "." + parts[1]),
  );
  if (!valid) throw new Error("INVALID_OWNER_SIGNATURE");
  return email;
}

function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function isExplicitIsoMinute(value) {
  return typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00(?:\.000)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    Number.isFinite(Date.parse(value));
}

function toClickHouseUtc(ms) {
  return new Date(ms).toISOString().replace("T", " ").replace(".000Z", "");
}

function escapeSqlString(value) {
  return String(value).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

export function validateRequestInput(body, nowMs = Date.now()) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, error: "Body must be a JSON object." };
  const allowed = new Set(["purpose", "source", "start", "end", "messageContains", "attributeFilters", "limit"]);
  if (Object.keys(body).some(key => !allowed.has(key))) return { ok: false, error: "Unknown field. Raw SQL, project refs and custom endpoints are not accepted." };
  const purpose = typeof body.purpose === "string" ? body.purpose.trim() : "";
  if (purpose.length < 8 || purpose.length > 400) return { ok: false, error: "Purpose must be 8–400 characters." };
  if (!SOURCES.has(body.source)) return { ok: false, error: "Unsupported Logs source." };
  if (!isExplicitIsoMinute(body.start) || !isExplicitIsoMinute(body.end)) {
    return { ok: false, error: "Start and end must be explicit ISO-8601 timestamps aligned to a minute and include a timezone." };
  }
  const startMs = Date.parse(body.start);
  const endMs = Date.parse(body.end);
  if (endMs <= startMs) return { ok: false, error: "End must be after start." };
  if (endMs - startMs > MAX_WINDOW_MS) return { ok: false, error: "The absolute maximum is 24 consecutive hours." };
  if (endMs > nowMs + 60_000) return { ok: false, error: "Future log windows are not allowed." };

  const messageContains = body.messageContains == null ? "" : String(body.messageContains).trim();
  if (messageContains && (messageContains.length < 4 || messageContains.length > 120)) {
    return { ok: false, error: "messageContains must be 4–120 characters." };
  }
  const rawFilters = body.attributeFilters == null ? [] : body.attributeFilters;
  if (!Array.isArray(rawFilters) || rawFilters.length > 3) return { ok: false, error: "At most 3 exact attribute filters are allowed." };
  const attributeFilters = [];
  const seen = new Set();
  for (const item of rawFilters) {
    if (!item || typeof item !== "object" || Array.isArray(item) ||
        Object.keys(item).some(k => !["key", "equals"].includes(k)) ||
        !ATTRIBUTE_KEYS.has(item.key) || typeof item.equals !== "string" ||
        item.equals.length < 1 || item.equals.length > 128 || seen.has(item.key)) {
      return { ok: false, error: "Attribute filter is invalid or unsupported." };
    }
    seen.add(item.key);
    attributeFilters.push({ key: item.key, equals: item.equals });
  }
  if (!messageContains && attributeFilters.length === 0) {
    return { ok: false, error: "A narrow message or exact attribute filter is required in addition to source and time." };
  }
  const limit = body.limit == null ? 50 : Number(body.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) return { ok: false, error: "Result limit must be between 1 and 100." };

  return {
    ok: true,
    value: {
      purpose,
      source: body.source,
      startUtc: new Date(startMs).toISOString(),
      endUtc: new Date(endMs).toISOString(),
      startMs,
      endMs,
      messageContains,
      attributeFilters,
      limit,
    },
  };
}

export function buildSql(value) {
  const lines = [
    "SELECT timestamp, source, id, event_message",
    "FROM logs",
    "WHERE source = '" + value.source + "'",
    "  AND timestamp >= toDateTime64('" + toClickHouseUtc(value.startMs) + "', 3, 'UTC')",
    "  AND timestamp <= toDateTime64('" + toClickHouseUtc(value.endMs) + "', 3, 'UTC')",
  ];
  if (value.messageContains) {
    lines.push("  AND positionCaseInsensitive(event_message, '" + escapeSqlString(value.messageContains) + "') > 0");
  }
  for (const filter of value.attributeFilters) {
    lines.push("  AND log_attributes['" + filter.key + "'] = '" + escapeSqlString(filter.equals) + "'");
  }
  lines.push("ORDER BY timestamp DESC");
  lines.push("LIMIT " + value.limit);
  return lines.join("\n");
}

export function validateUsageSnapshot(snapshot, nowMs = Date.now()) {
  if (!snapshot || typeof snapshot !== "object" || snapshot.usagePageChecked !== true) {
    return { ok: false, error: "Owner must confirm that the Usage page was checked (not Logs Explorer)." };
  }
  const five = Number(snapshot.fiveDayUsedGb);
  const cycle = Number(snapshot.cycleUsedGb);
  const verified = Date.parse(snapshot.verifiedAt);
  const fiveStart = Date.parse(snapshot.fiveDayWindowStart);
  const cycleStart = Date.parse(snapshot.billingCycleStart);
  if (![five, cycle].every(Number.isFinite) || five < 0 || cycle < 0) {
    return { ok: false, error: "Both Usage values must be valid non-negative GB numbers." };
  }
  if (!Number.isFinite(verified) || verified > nowMs + 30_000 || nowMs - verified > USAGE_SNAPSHOT_MAX_AGE_MS) {
    return { ok: false, error: "Usage snapshot is missing, stale (>10 minutes), or from the future." };
  }
  if (!Number.isFinite(fiveStart) || !Number.isFinite(cycleStart) || fiveStart > nowMs || cycleStart > nowMs) {
    return { ok: false, error: "Both Usage window start timestamps must be explicit and not in the future." };
  }
  if (nowMs < FIVE_DAY_ANCHOR_MS) return { ok: false, error: "Five-day usage anchor has not started; deny until a valid window exists." };
  const expectedFiveDayStart = FIVE_DAY_ANCHOR_MS + Math.floor((nowMs - FIVE_DAY_ANCHOR_MS) / FIVE_DAY_WINDOW_MS) * FIVE_DAY_WINDOW_MS;
  if (Math.abs(fiveStart - expectedFiveDayStart) > 60_000) return { ok: false, error: "Five-day window start does not match the fixed 5-day Asia/Ho_Chi_Minh cycle." };
  if (!/^\d{4}-\d{2}-07T00:00:00(?:\.000)?\+07:00$/.test(snapshot.billingCycleStart)) return { ok: false, error: "Billing cycle start must be day 7 at 00:00 Asia/Ho_Chi_Minh." };
  const localNow = new Date(nowMs + 7 * 60 * 60 * 1000);
  let cycleYear = localNow.getUTCFullYear();
  let cycleMonth = localNow.getUTCMonth() + 1;
  if (localNow.getUTCDate() < 7) {
    cycleMonth -= 1;
    if (cycleMonth === 0) { cycleMonth = 12; cycleYear -= 1; }
  }
  const expectedCycleStart = Date.parse(String(cycleYear).padStart(4, "0") + "-" + String(cycleMonth).padStart(2, "0") + "-07T00:00:00+07:00");
  if (cycleStart !== expectedCycleStart) return { ok: false, error: "Billing cycle start is not the current day-7 billing window." };
  if (five >= FIVE_DAY_CAP_GB) return { ok: false, error: "Five-day Logs Query ceiling reached (16 GB). Deny." };
  if (cycle >= BILLING_CYCLE_CAP_GB) return { ok: false, error: "Billing-cycle Logs Query ceiling reached (100 GB). Deny." };
  return { ok: true, value: { fiveDayUsedGb: five, cycleUsedGb: cycle, fiveDayWindowStart: new Date(fiveStart).toISOString(), billingCycleStart: new Date(cycleStart).toISOString(), verifiedAt: new Date(verified).toISOString() } };
}

export function getExecutionBlockers(env, state, nowMs = Date.now()) {
  const blockers = [];
  if (env.LOGS_QUERY_EXECUTION_ENABLED !== "true") blockers.push("Gateway execution is disabled by default.");
  if (env.DIRECT_LOGS_CREDENTIALS_REVOKED !== "true") blockers.push("Owner has not confirmed revocation of every direct AI Logs credential/session.");
  if (env.LOGS_SCAN_CEILING_VERIFIED !== "true") blockers.push("A strict provider-side scanned-bytes ceiling has not been verified. LIMIT only bounds returned rows.");
  if (!env.SUPABASE_ACCESS_TOKEN) blockers.push("Missing server-side fine-grained Supabase Logs token.");
  if (!env.SUPABASE_PROJECT_REF || !/^[a-z0-9]{20}$/.test(env.SUPABASE_PROJECT_REF)) blockers.push("Missing or invalid fixed Supabase project ref.");
  if (!env.SUPABASE_ORG_SLUG) blockers.push("Missing fixed Supabase organization identifier.");
  if (!env.OWNER_EMAIL || !env.CF_ACCESS_AUD || !env.CF_ACCESS_TEAM_DOMAIN) blockers.push("Owner-only Cloudflare Access is not configured.");
  if (env.LOGS_LOCKED_UNTIL && Number.isFinite(Date.parse(env.LOGS_LOCKED_UNTIL)) && nowMs < Date.parse(env.LOGS_LOCKED_UNTIL)) {
    blockers.push("Existing billing-cycle Logs lock remains active until " + env.LOGS_LOCKED_UNTIL + ".");
  }
  if (!state || state.reconciliation_required !== 0 || state.active_request_id) {
    blockers.push("One-use lock is active; owner must reconcile Usage before another read.");
  }
  return blockers;
}

async function sha256(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}

async function readJson(request, maxBytes = 16 * 1024) {
  const length = Number(request.headers.get("content-length") || 0);
  if (length > maxBytes) throw new Error("REQUEST_TOO_LARGE");
  const raw = await request.text();
  if (raw.length > maxBytes) throw new Error("REQUEST_TOO_LARGE");
  return JSON.parse(raw);
}

async function audit(env, actor, event, requestId, details = {}) {
  await env.DB.prepare(
    "INSERT INTO audit_events (id, created_at, actor, event, request_id, details_json) VALUES (?, ?, ?, ?, ?, ?)",
  ).bind(crypto.randomUUID(), new Date().toISOString(), actor, event, requestId || null, JSON.stringify(details)).run();
}

function requireBearer(request, secret) {
  const auth = request.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  return Boolean(secret && constantTimeEqual(token, secret));
}

async function agentRoute(request, env, url) {
  if (!requireBearer(request, env.AGENT_REQUEST_TOKEN)) return json({ error: "UNAUTHORIZED" }, 401);
  if (request.method === "POST" && url.pathname === "/v1/requests") {
    const body = await readJson(request);
    const parsed = validateRequestInput(body);
    if (!parsed.ok) return json({ error: parsed.error }, 400);

    const hour = new Date().toISOString().slice(0, 13);
    const rate = await env.DB.prepare(
      "INSERT INTO rate_limits (bucket, hits) VALUES (?, 1) ON CONFLICT(bucket) DO UPDATE SET hits = hits + 1 WHERE hits < 5 RETURNING hits",
    ).bind("agent-global:" + hour).first();
    if (!rate) return json({ error: "RATE_LIMITED. Maximum 5 requests per UTC hour." }, 429);

    const value = parsed.value;
    const sql = buildSql(value);
    const id = crypto.randomUUID();
    const now = Date.now();
    const createdAt = new Date(now).toISOString();
    const expiresAt = new Date(now + REQUEST_TTL_MS).toISOString();
    const querySha256 = await sha256(sql);
    const filters = { messageContains: value.messageContains || null, attributeFilters: value.attributeFilters };
    await env.DB.prepare(
      `INSERT INTO requests
       (id, created_at, expires_at, purpose, source, start_utc, end_utc, filters_json, row_limit, sql_text, query_sha256, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
    ).bind(id, createdAt, expiresAt, value.purpose, value.source, value.startUtc, value.endUtc,
      JSON.stringify(filters), value.limit, sql, querySha256).run();
    await audit(env, "agent", "request_created", id, { source: value.source, startUtc: value.startUtc, endUtc: value.endUtc, querySha256 });
    return json({ requestId: id, status: "pending_owner_approval", expiresAt, querySha256 }, 201);
  }

  const match = url.pathname.match(/^\/v1\/requests\/([0-9a-f-]{36})$/i);
  if (request.method === "GET" && match) {
    const item = await env.DB.prepare(
      "SELECT id, status, created_at, expires_at, source, start_utc, end_utc, query_sha256 FROM requests WHERE id = ?",
    ).bind(match[1]).first();
    if (!item) return json({ error: "NOT_FOUND" }, 404);
    return json({ request: item });
  }
  return json({ error: "NOT_FOUND" }, 404);
}

function usageValuesAreValid(snapshot) {
  const result = validateUsageSnapshot(snapshot);
  return result;
}

async function ownerRoute(request, env, url, ownerEmail) {
  if (request.method === "GET" && url.pathname === "/owner") {
    return secureHeaders(new Response(OWNER_HTML, { headers: { "content-type": "text/html; charset=utf-8" } }));
  }

  if (request.method === "GET" && url.pathname === "/owner/api/requests") {
    const result = await env.DB.prepare(
      "SELECT id, purpose, source, start_utc, end_utc, filters_json, row_limit, sql_text, query_sha256, expires_at FROM requests WHERE status = 'pending' AND expires_at > ? ORDER BY created_at ASC LIMIT 20",
    ).bind(new Date().toISOString()).all();
    const gate = await env.DB.prepare("SELECT reconciliation_required, active_request_id FROM control_state WHERE id = 1").first();
    const blockers = getExecutionBlockers(env, gate);
    return json({
      requests: (result.results || []).map(row => ({
        id: row.id, purpose: row.purpose, organizationSlug: env.SUPABASE_ORG_SLUG || "(not configured)", projectRef: env.SUPABASE_PROJECT_REF || "(not configured)",
        source: row.source, startUtc: row.start_utc, endUtc: row.end_utc,
        durationMinutes: Math.round((Date.parse(row.end_utc) - Date.parse(row.start_utc)) / 60_000),
        filters: JSON.parse(row.filters_json), rowLimit: row.row_limit,
        sql: row.sql_text, querySha256: row.query_sha256, expiresAt: row.expires_at,
      })),
      blockers,
      mode: blockers.length ? "locked" : "ready",
    });
  }

  if (request.method === "POST" && url.pathname === "/owner/api/reconcile") {
    const snapshot = await readJson(request);
    const valid = usageValuesAreValid(snapshot);
    if (!valid.ok) return json({ error: valid.error }, 400);
    const lockDate = env.LOGS_LOCKED_UNTIL ? Date.parse(env.LOGS_LOCKED_UNTIL) : NaN;
    if (Number.isFinite(lockDate) && Date.now() < lockDate) {
      return json({ error: "Existing billing-cycle lock remains active until " + env.LOGS_LOCKED_UNTIL + "." }, 423);
    }
    const changed = await env.DB.prepare(
      "UPDATE control_state SET reconciliation_required = 0, active_request_id = NULL, last_reconciled_at = ?, last_snapshot_json = ? WHERE id = 1 AND reconciliation_required = 1 RETURNING id",
    ).bind(new Date().toISOString(), JSON.stringify(valid.value)).first();
    if (!changed) return json({ error: "No reconciliation is pending, or the gateway is already unlocked." }, 409);
    await audit(env, ownerEmail, "usage_reconciled", null, valid.value);
    return json({ ok: true, message: "Usage được đối soát. Một yêu cầu Logs mới có thể được xem xét." });
  }

  const rejectMatch = url.pathname.match(/^\/owner\/api\/requests\/([0-9a-f-]{36})\/reject$/i);
  if (request.method === "POST" && rejectMatch) {
    const updated = await env.DB.prepare(
      "UPDATE requests SET status = 'rejected', completed_at = ? WHERE id = ? AND status = 'pending' RETURNING id",
    ).bind(new Date().toISOString(), rejectMatch[1]).first();
    if (!updated) return json({ error: "Request is missing, expired, or already handled." }, 409);
    await audit(env, ownerEmail, "request_rejected", rejectMatch[1]);
    return json({ ok: true });
  }

  const approveMatch = url.pathname.match(/^\/owner\/api\/requests\/([0-9a-f-]{36})\/approve$/i);
  if (request.method === "POST" && approveMatch) {
    const snapshot = await readJson(request);
    const usage = usageValuesAreValid(snapshot);
    if (!usage.ok) return json({ error: usage.error }, 400);
    const state = await env.DB.prepare("SELECT reconciliation_required, active_request_id FROM control_state WHERE id = 1").first();
    const blockers = getExecutionBlockers(env, state);
    if (blockers.length) return json({ error: "GATE_LOCKED", blockers }, 423);

    const id = approveMatch[1];
    const now = new Date().toISOString();
    const claim = await env.DB.prepare(
      `UPDATE control_state
       SET reconciliation_required = 1, active_request_id = ?, last_attempt_at = ?, last_snapshot_json = ?
       WHERE id = 1
         AND reconciliation_required = 0
         AND active_request_id IS NULL
         AND EXISTS (SELECT 1 FROM requests WHERE id = ? AND status = 'pending' AND expires_at > ?)
       RETURNING id`,
    ).bind(id, now, JSON.stringify(usage.value), id, now).first();
    if (!claim) return json({ error: "One-use gate could not be acquired. Request may be expired or another attempt already owns the gate." }, 409);

    const item = await env.DB.prepare(
      "UPDATE requests SET status = 'executing', approved_by = ?, approved_at = ? WHERE id = ? AND status = 'pending' RETURNING *",
    ).bind(ownerEmail, now, id).first();
    if (!item) {
      await audit(env, ownerEmail, "approval_claim_failed_locked", id);
      return json({ error: "Request changed after gate claim. Gateway remains locked; do not retry." }, 409);
    }

    await audit(env, ownerEmail, "request_approved_and_consumed", id, {
      source: item.source, startUtc: item.start_utc, endUtc: item.end_utc,
      querySha256: item.query_sha256, usage: usage.value,
    });

    // Exactly one upstream request. Never retry, paginate, widen, or split.
    try {
      const response = await fetch(
        "https://api.supabase.com/v1/projects/" + encodeURIComponent(env.SUPABASE_PROJECT_REF) + "/analytics/endpoints/logs",
        {
          method: "POST",
          headers: {
            "authorization": "Bearer " + env.SUPABASE_ACCESS_TOKEN,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            sql: item.sql_text,
            iso_timestamp_start: item.start_utc,
            iso_timestamp_end: item.end_utc,
          }),
          signal: AbortSignal.timeout(20_000),
        },
      );
      const text = await response.text();
      const responseBytes = new TextEncoder().encode(text).byteLength;
      if (responseBytes > MAX_RESPONSE_BYTES) {
        await env.DB.prepare("UPDATE requests SET status = 'failed', completed_at = ?, response_status = ? WHERE id = ?")
          .bind(new Date().toISOString(), response.status, id).run();
        await audit(env, ownerEmail, "upstream_response_too_large", id, { status: response.status, bytes: responseBytes });
        return json({ error: "Response exceeded 512 KiB. Attempt consumed; gateway remains locked. No retry." }, 502);
      }
      let payload;
      try { payload = JSON.parse(text); } catch { payload = { raw: text.slice(0, 4000) }; }
      await env.DB.prepare("UPDATE requests SET status = ?, completed_at = ?, response_status = ? WHERE id = ?")
        .bind(response.ok ? "executed" : "failed", new Date().toISOString(), response.status, id).run();
      await audit(env, ownerEmail, response.ok ? "query_executed" : "query_failed", id, {
        status: response.status, rowCount: Array.isArray(payload?.result) ? payload.result.length : null,
      });
      return json({ ok: response.ok, status: response.status, result: payload, message: "Kết quả chỉ được trả về cho phiên chủ sở hữu; ticket đã tiêu thụ và gateway đang khóa." }, response.ok ? 200 : 502);
    } catch (error) {
      await env.DB.prepare("UPDATE requests SET status = 'failed', completed_at = ? WHERE id = ?")
        .bind(new Date().toISOString(), id).run();
      await audit(env, ownerEmail, "query_failed_no_retry", id, { error: String(error).slice(0, 180) });
      return json({ error: "Upstream attempt failed or timed out. The one-use approval is consumed; no retry is permitted." }, 502);
    }
  }

  return json({ error: "NOT_FOUND" }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 405, headers: { allow: "GET, POST" } });
    if (url.pathname === "/healthz" && request.method === "GET") {
      return json({ ok: true, mode: env.LOGS_QUERY_EXECUTION_ENABLED === "true" ? "configured-but-gated" : "deny-only" });
    }
    if (url.pathname.startsWith("/v1/")) {
      try { return await agentRoute(request, env, url); }
      catch (error) { return json({ error: String(error.message || error) }, 400); }
    }
    if (url.pathname === "/owner" || url.pathname.startsWith("/owner/api/")) {
      if (request.method === "POST" && request.headers.get("origin") !== url.origin) {
        return json({ error: "CSRF_ORIGIN_REJECTED" }, 403);
      }
      if (request.method === "POST" && !String(request.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) {
        return json({ error: "JSON_REQUIRED" }, 415);
      }
      try {
        const owner = await verifyOwner(request, env);
        return await ownerRoute(request, env, url, owner);
      } catch (error) {
        const status = error.message === "OWNER_ACCESS_REQUIRED" ? 401 :
          ["OWNER_EMAIL_NOT_ALLOWED", "INVALID_OWNER_SIGNATURE", "INVALID_OWNER_AUDIENCE", "INVALID_OWNER_ISSUER"].includes(error.message) ? 403 : 401;
        return json({ error: String(error.message || error) }, status);
      }
    }
    return json({ error: "NOT_FOUND" }, 404);
  },
};
