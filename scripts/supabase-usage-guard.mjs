import { appendFileSync } from 'node:fs';

const API_BASE = 'https://api.supabase.com';
const TIME_ZONE = 'Asia/Ho_Chi_Minh';
const CYCLE_DAY = Number(process.env.SUPABASE_BILLING_CYCLE_DAY || 7);
const SAFETY_RATIO = 0.8;
const BUDGET_DAYS = 31;
const ORG_SLUG = process.env.SUPABASE_ORG_SLUG || 'ihqicmyimbahnipcwmem';
const ACCESS_TOKEN = process.env.SUPABASE_ACCESS_TOKEN || '';

const meters = [
  { id: 'logs_queried', label: 'Log Query', quota: 100, daily: true },
  { id: 'logs_ingested', label: 'Log Ingestion', quota: 1, daily: true },
  { id: 'database_size', label: 'Database Size', quota: 0.5, gauge: true },
  { id: 'storage_size', label: 'Storage Size', quota: 1, gauge: true },
  { id: 'function_invocations', label: 'Edge Function Invocations', quota: 500000, daily: true },
  { id: 'realtime_messages', label: 'Realtime Messages', quota: 2000000, daily: true },
  { id: 'realtime_peak_connections', label: 'Realtime Concurrent Peak Connections', quota: 200, gauge: true },
  { id: 'monthly_active_users', label: 'Monthly Active Users', quota: 50000, gauge: true },
  { id: 'image_transformations', label: 'Storage Image Transformations', quota: 0, blocked: true, optional: true },
];

function writeOutput(name, value) {
  const path = process.env.GITHUB_OUTPUT;
  if (!path) return;
  const delimiter = 'LDD_USAGE_REPORT_EOF';
  appendFileSync(path, `${name}<<${delimiter}\n${String(value ?? '')}\n${delimiter}\n`);
}

function localDate(now) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const get = type => parts.find(part => part.type === type)?.value;
  return { year: Number(get('year')), month: Number(get('month')), day: Number(get('day')) };
}

function dateAtLocalMidnight(year, month, day) {
  // Ho Chi Minh City uses UTC+07:00 year-round.
  return new Date(Date.UTC(year, month - 1, day, -7, 0, 0));
}

function getCycleStart(now) {
  const { year, month, day } = localDate(now);
  if (day >= CYCLE_DAY) return dateAtLocalMidnight(year, month, CYCLE_DAY);
  const previousMonth = new Date(Date.UTC(year, month - 2, 1));
  return dateAtLocalMidnight(previousMonth.getUTCFullYear(), previousMonth.getUTCMonth() + 1, CYCLE_DAY);
}

async function apiGet(path, params = {}) {
  const url = new URL(path, API_BASE);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
  }
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${ACCESS_TOKEN}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(20000),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Supabase Usage API ${response.status} at ${url.pathname}: ${text.slice(0, 500)}`);
  }
  try { return JSON.parse(text); }
  catch { throw new Error(`Supabase returned invalid JSON for ${url.pathname}.`); }
}

function displayQuantity(attributes, variantId = null) {
  const divisor = Number(attributes?.display_divisor) || 1;
  const summary = attributes?.summary || {};
  if (variantId) {
    const variant = (summary.variants || []).find(item => item.variant === variantId);
    if (!variant) throw new Error(`Usage API did not return the '${variantId}' variant.`);
    return Number(variant.quantity || 0) / divisor;
  }
  return Number(summary.quantity || 0) / divisor;
}

function fmt(value, unit) {
  const digits = value >= 1000 ? 0 : value >= 10 ? 1 : 3;
  return `${value.toLocaleString('en-US', { maximumFractionDigits: digits })} ${unit}`;
}

async function readMeter(meterId, startAt, endAt) {
  const payload = await apiGet(
    `/v2/organizations/${encodeURIComponent(ORG_SLUG)}/usage/meters/${encodeURIComponent(meterId)}`,
    { start_at: startAt.toISOString(), end_at: endAt.toISOString() },
  );
  const attributes = payload?.data?.attributes;
  if (!attributes?.summary) throw new Error(`Meter '${meterId}' returned no summary.`);
  return attributes;
}

async function main() {
  const now = new Date();
  const cycleStart = getCycleStart(now);
  const todayStartParts = localDate(now);
  const todayStart = dateAtLocalMidnight(todayStartParts.year, todayStartParts.month, todayStartParts.day);
  const elapsedDays = Math.max(1 / 24, (now.getTime() - cycleStart.getTime()) / 86400000);
  const cycleTargetDays = Math.min(BUDGET_DAYS, Math.max(1, Math.ceil(elapsedDays)));

  if (!ACCESS_TOKEN) throw new Error('Missing GitHub Actions secret SUPABASE_ACCESS_TOKEN.');
  if (!ORG_SLUG) throw new Error('Missing SUPABASE_ORG_SLUG.');
  if (!Number.isInteger(CYCLE_DAY) || CYCLE_DAY < 1 || CYCLE_DAY > 28)
    throw new Error('SUPABASE_BILLING_CYCLE_DAY must be an integer from 1 to 28.');

  const catalog = await apiGet('/v2/public/usage-meter-catalog');
  const catalogRows = Array.isArray(catalog?.data) ? catalog.data : [];
  const definitions = new Map(catalogRows.map(item => [item.id, item.attributes || {}]));
  const report = [
    `LDD English — Supabase usage check (${TIME_ZONE})`,
    `Checked: ${now.toISOString()}`,
    `Billing cycle start: ${cycleStart.toISOString()} | budget basis: ${BUDGET_DAYS} days`,
    `Warning threshold: ${Math.round(SAFETY_RATIO * 100)}% of each included quota`,
    '',
  ];
  const alerts = [];
  const notes = [];

  // Egress has two independent variants and therefore two independent quotas.
  const egressDefinition = definitions.get('egress');
  if (!egressDefinition || egressDefinition.status === 'inactive')
    throw new Error('The egress meter is missing or inactive in the Usage Meter catalog.');

  const [egressCycle, egressToday] = await Promise.all([
    readMeter('egress', cycleStart, now),
    readMeter('egress', todayStart, now),
  ]);
  const egressDivisor = Number(egressDefinition.display_divisor) || 1;
  for (const metric of [
    { id: 'uncached', label: 'Egress', quota: 5 },
    { id: 'cached', label: 'Cached Egress', quota: 5 },
  ]) {
    const cycleVariant = (egressCycle.summary.variants || []).find(item => item.variant === metric.id);
    const todayVariant = (egressToday.summary.variants || []).find(item => item.variant === metric.id);
    if (!cycleVariant || !todayVariant)
      throw new Error(`Usage API omitted the '${metric.id}' egress variant; cannot safely monitor Egress.`);
    const cycleUsed = Number(cycleVariant.quantity || 0) / egressDivisor;
    const todayUsed = Number(todayVariant.quantity || 0) / egressDivisor;
    const dailyLimit = metric.quota * SAFETY_RATIO / BUDGET_DAYS;
    const monthLimit = metric.quota * SAFETY_RATIO;
    const paceLimit = dailyLimit * cycleTargetDays;
    report.push(`- ${metric.label}: ${fmt(cycleUsed, 'GB')} / ${metric.quota} GB; today ${fmt(todayUsed, 'GB')} / ${fmt(dailyLimit, 'GB')} daily safety budget.`);
    if (cycleUsed > monthLimit) alerts.push(`${metric.label}: ${fmt(cycleUsed, 'GB')} has exceeded the 80% monthly safety ceiling of ${fmt(monthLimit, 'GB')}.`);
    if (todayUsed > dailyLimit) alerts.push(`${metric.label}: today's usage ${fmt(todayUsed, 'GB')} exceeded the daily safety budget ${fmt(dailyLimit, 'GB')}.`);
    if (cycleUsed > paceLimit) alerts.push(`${metric.label}: cycle-to-date usage is ahead of the 31-day safety budget pace (${fmt(cycleUsed, 'GB')} vs ${fmt(paceLimit, 'GB')} by today).`);
  }

  for (const meter of meters) {
    const definition = definitions.get(meter.id);
    if (!definition || definition.status === 'inactive') {
      if (meter.optional) {
        notes.push(`${meter.label}: not exposed as an active meter on this organization/plan.`);
        continue;
      }
      throw new Error(`Required meter '${meter.id}' (${meter.label}) is not active in the Usage Meter catalog.`);
    }

    const cycleAttributes = await readMeter(meter.id, cycleStart, now);
    const divisor = Number(definition.display_divisor) || 1;
    const cycleUsed = Number(cycleAttributes.summary.quantity || 0) / divisor;
    const unit = definition.display_unit || definition.unit || 'units';
    const safetyLimit = meter.quota * SAFETY_RATIO;

    if (meter.blocked) {
      report.push(`- ${meter.label}: ${fmt(cycleUsed, unit)} / 0 (not included in Free).`);
      if (cycleUsed > 0) alerts.push(`${meter.label}: ${fmt(cycleUsed, unit)} used although this feature is unavailable on the Free plan.`);
      continue;
    }

    report.push(`- ${meter.label}: ${fmt(cycleUsed, unit)} / ${fmt(meter.quota, unit)}; safety ceiling ${fmt(safetyLimit, unit)}.`);
    if (cycleUsed > safetyLimit)
      alerts.push(`${meter.label}: ${fmt(cycleUsed, unit)} exceeded the 80% safety ceiling ${fmt(safetyLimit, unit)}.`);

    if (meter.daily) {
      const todayAttributes = await readMeter(meter.id, todayStart, now);
      const todayUsed = Number(todayAttributes.summary.quantity || 0) / divisor;
      const dailyLimit = meter.quota * SAFETY_RATIO / BUDGET_DAYS;
      const paceLimit = dailyLimit * cycleTargetDays;
      report.push(`  Today's use: ${fmt(todayUsed, unit)} / ${fmt(dailyLimit, unit)} daily safety budget.`);
      if (todayUsed > dailyLimit)
        alerts.push(`${meter.label}: today's use ${fmt(todayUsed, unit)} exceeded the daily safety budget ${fmt(dailyLimit, unit)}.`);
      if (cycleUsed > paceLimit)
        alerts.push(`${meter.label}: cycle-to-date use is ahead of the 31-day safety budget pace (${fmt(cycleUsed, unit)} vs ${fmt(paceLimit, unit)} by today).`);
    }
  }

  if (!definitions.has('monthly_active_third_party_users'))
    notes.push('Monthly Active Third-Party Users: no separate meter was present in the current Usage Meter catalog; verify this item manually in the dashboard.');
  if (!definitions.has('monthly_active_sso_users'))
    notes.push('Monthly Active SSO Users: unavailable on the current Free plan / not exposed as a separate meter.');
  if (notes.length) report.push('', 'Coverage notes:', ...notes.map(note => `- ${note}`));

  report.push('', alerts.length ? 'ALERTS:' : 'Status: all monitored meters are within the configured safety budgets.');
  for (const alert of alerts) report.push(`- ${alert}`);

  const status = alerts.length ? 'alert' : 'ok';
  const body = report.join('\n');
  writeOutput('status', status);
  writeOutput('report', body);
  process.stdout.write(body + '\n');
}

main().catch(error => {
  const body = [
    'LDD English — Supabase usage monitor could not complete.',
    `Time: ${new Date().toISOString()}`,
    `Error: ${String(error?.message || error)}`,
    'Do not assume usage is within budget until the monitor runs successfully.',
  ].join('\n');
  writeOutput('status', 'error');
  writeOutput('report', body);
  process.stdout.write(body + '\n');
});
