#!/usr/bin/env bun
/**
 * stats.ts — Terminal traffic dashboard for usegati.com on gati-01.
 *
 * Queries /opt/gati-analytics/gati-stats (nanots time series) and Caddy's
 * JSON access log over a single SSH call, classifies real browsers vs.
 * scanners/bots, and prints a formatted report. Zero external dependencies.
 */

interface GatiStatsSeries {
  from: string;
  to: string;
  bucket: "day" | "hour" | "minute";
  points: [string, number][];
  total: number;
}

interface CliOptions {
  days: number;
  all: boolean;
  from?: string;
  to?: string;
  bucket: "day" | "hour" | "minute";
  bucketExplicit: boolean;
  host: string;
  local: boolean;
  noRaw: boolean;
  limit: number;
  json: boolean;
  noColor: boolean;
}

interface RootHit {
  ts: number;
  ip: string;
  ua: string;
  ref: string;
}

interface CategoryStats {
  views: number;
  uniqueIps: number;
}

interface RealVisit {
  ts: number;
  iso: string;
  ip: string;
  referrer: string;
  client: string;
  userAgent: string;
}

interface RawLogSummary {
  present: boolean;
  totalRequests: number;
  uniqueIps: number;
  firstTs: number | null;
  lastTs: number | null;
  statusCounts: Record<string, number>;
  countedViews: number;
  countedUniqueIps: number;
  countedByUtcDay: Record<string, number>;
  breakdown: {
    fullBrowser: CategoryStats;
    partialAsset: CategoryStats;
    unfilteredScanner: CategoryStats;
    htmlOnly: CategoryStats;
    filteredBot: CategoryStats;
  };
  topReferrers: { referrer: string; views: number }[];
  recentRealVisits: RealVisit[];
  topNonAssetPaths: { path: string; hits: number }[];
}

const SECTION_PRIMARY = "__GATI_SECTION_PRIMARY__";
const SECTION_HOURLY = "__GATI_SECTION_HOURLY__";
const SECTION_LOG = "__GATI_SECTION_LOG__";

// Must match BOT_MARKERS in /opt/gati-analytics/pvcollect.py on gati-01.
const BOT_MARKERS = [
  "bot",
  "crawler",
  "spider",
  "slurp",
  "headless",
  "curl",
  "wget",
  "python-requests",
  "go-http-client",
  "facebookexternalhit",
  "preview",
  "semrush",
  "ahrefs",
  "yandex",
  "bing",
  "monitoring",
  "uptime",
  "scan",
];

// Additional automated scanners/monitors not filtered by pvcollect.py.
const EXTRA_SCANNER_MARKERS = [
  "understory",
  "siteradar",
  "spherescout",
  "page-title-reader",
  "research-reader",
  "certificate monitor",
  "censys",
  "shodan",
  "zgrab",
  "nuclei",
  "nikto",
  "sqlmap",
  "masscan",
  "httpx",
  "l9explore",
  "netcraft",
];

const VULN_PROBE_PREFIXES = [
  "/.env",
  "/.git",
  "/.vscode",
  "/@vite/env",
  "/wp-admin",
  "/wp-login",
  "/xmlrpc.php",
  "/phpmyadmin",
  "/.aws",
];

const SITE_ASSETS = new Set([
  "/styles.css",
  "/script.js",
  "/favicon-32x32.png",
  "/favicon.ico",
  "/gati-mark-light.png",
  "/gati-mark-dark.png",
]);

const STATIC_EXTENSIONS = [
  ".js",
  ".css",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".svg",
  ".ico",
  ".woff",
  ".woff2",
  ".ttf",
  ".map",
  ".json",
  ".txt",
  ".xml",
];

function printHelp(): void {
  console.log(`usegati.com traffic stats (via SSH to gati-01)

Usage:
  ./stats.ts [options]
  bun stats.ts [options]

Options:
  --days <N>                 Last N days for nanots series (default: 7)
  --all                      Show all stored days from nanots
  --from <YYYY-MM-DD>        Start date (UTC)
  --to <YYYY-MM-DD>          End date (UTC, inclusive)
  --bucket <day|hour|minute> Primary series granularity (default: day)
  --host <ssh-host>          SSH host alias (default: GATI_STATS_HOST or "gati-01")
  --local                    Display timestamps in local timezone (default: UTC)
  --no-raw                   Skip Caddy raw access log analysis (nanots only)
  --limit <N>                Max recent real visits to display (default: 15)
  --json                     Emit machine-readable JSON
  --no-color                 Disable ANSI colors
  -h, --help                 Show this help`);
}

function failCli(msg: string): never {
  console.error(`error: ${msg}`);
  console.error("Run with --help for usage.");
  process.exit(2);
}

function parsePositiveInt(value: string | undefined, flag: string): number {
  if (!value || !/^\d+$/.test(value)) {
    failCli(`${flag} expects a positive integer, got ${JSON.stringify(value)}`);
  }
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    failCli(`${flag} expects a positive integer, got ${JSON.stringify(value)}`);
  }
  return parsed;
}

function validateIsoDate(value: string | undefined, flag: string): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    failCli(`${flag} expects YYYY-MM-DD, got ${JSON.stringify(value)}`);
  }
  const d = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) {
    failCli(`${flag} is not a valid calendar date: ${value}`);
  }
  return value;
}

function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    days: 7,
    all: false,
    bucket: "day",
    bucketExplicit: false,
    host: process.env.GATI_STATS_HOST || "gati-01",
    local: false,
    noRaw: false,
    limit: 15,
    json: false,
    noColor: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      printHelp();
      process.exit(0);
    } else if (arg === "--all") {
      opts.all = true;
    } else if (arg === "--local") {
      opts.local = true;
    } else if (arg === "--no-raw") {
      opts.noRaw = true;
    } else if (arg === "--json") {
      opts.json = true;
    } else if (arg === "--no-color") {
      opts.noColor = true;
    } else if (arg === "--days") {
      opts.days = parsePositiveInt(argv[++i], "--days");
    } else if (arg === "--limit") {
      opts.limit = parsePositiveInt(argv[++i], "--limit");
    } else if (arg === "--from") {
      opts.from = validateIsoDate(argv[++i], "--from");
    } else if (arg === "--to") {
      opts.to = validateIsoDate(argv[++i], "--to");
    } else if (arg === "--bucket") {
      const val = argv[++i];
      if (val !== "day" && val !== "hour" && val !== "minute") {
        failCli(`--bucket must be day, hour, or minute; got ${JSON.stringify(val)}`);
      }
      opts.bucket = val;
      opts.bucketExplicit = true;
    } else if (arg === "--host") {
      const val = argv[++i];
      if (!val || !/^[a-zA-Z0-9._@-]+$/.test(val)) {
        failCli(`--host contains invalid characters: ${JSON.stringify(val)}`);
      }
      opts.host = val;
    } else {
      failCli(`unknown option: ${arg}`);
    }
  }

  if (opts.from && opts.to && opts.from > opts.to) {
    failCli(`--from (${opts.from}) is after --to (${opts.to})`);
  }

  return opts;
}

function buildRemoteCommand(opts: CliOptions): {
  cmd: string;
  includeHourly: boolean;
  includeLog: boolean;
} {
  const primaryArgs: string[] = [];
  if (opts.all) {
    primaryArgs.push("--all");
  } else if (opts.from || opts.to) {
    if (opts.from) primaryArgs.push("--from", opts.from);
    if (opts.to) primaryArgs.push("--to", opts.to);
  } else {
    primaryArgs.push("--days", String(opts.days));
  }
  primaryArgs.push("--bucket", opts.bucket, "--json");

  const gatiCmd = (args: string[]): string => {
    const joined = args.join(" ");
    return `(/opt/gati-analytics/gati-stats ${joined} 2>/dev/null || sudo -n /opt/gati-analytics/gati-stats ${joined})`;
  };

  const parts: string[] = [
    `printf '%s\\n' '${SECTION_PRIMARY}'`,
    gatiCmd(primaryArgs),
  ];

  const includeHourly = opts.bucket === "day";
  if (includeHourly) {
    parts.push(
      `printf '%s\\n' '${SECTION_HOURLY}'`,
      gatiCmd(["--bucket", "hour", "--days", "2", "--json"]),
    );
  }

  const includeLog = !opts.noRaw;
  if (includeLog) {
    parts.push(
      `printf '%s\\n' '${SECTION_LOG}'`,
      `(cat ~/gati-deploy/logs/usegati-access.log 2>/dev/null || sudo -n cat ~/gati-deploy/logs/usegati-access.log 2>/dev/null || true)`,
    );
  }

  return {
    cmd: parts.join("\n"),
    includeHourly,
    includeLog,
  };
}

async function fetchRemoteData(
  host: string,
  remoteCmd: string,
): Promise<string> {
  const proc = Bun.spawn(
    [
      "ssh",
      "-o",
      "BatchMode=yes",
      "-o",
      "ConnectTimeout=10",
      host,
      remoteCmd,
    ],
    {
      stdout: "pipe",
      stderr: "pipe",
    },
  );

  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);

  if (exitCode !== 0) {
    const msg = stderr.trim() || `ssh exited with code ${exitCode}`;
    console.error(`ssh error (${host}): ${msg}`);
    process.exit(1);
  }

  return stdout;
}

function splitSections(rawOutput: string): Record<string, string> {
  const markers = new Set([SECTION_PRIMARY, SECTION_HOURLY, SECTION_LOG]);
  const sections: Record<string, string[]> = {};
  let current: string | null = null;

  for (const line of rawOutput.split("\n")) {
    const trimmed = line.trim();
    if (markers.has(trimmed)) {
      current = trimmed;
      sections[current] = [];
      continue;
    }
    if (current !== null) {
      sections[current].push(line);
    }
  }

  const result: Record<string, string> = {};
  for (const [k, lines] of Object.entries(sections)) {
    result[k] = lines.join("\n").trim();
  }
  return result;
}

function parseStatsJson(text: string | undefined): GatiStatsSeries | null {
  if (!text) return null;
  try {
    const parsed = JSON.parse(text);
    if (
      parsed &&
      typeof parsed === "object" &&
      Array.isArray(parsed.points) &&
      typeof parsed.total === "number"
    ) {
      return parsed as GatiStatsSeries;
    }
  } catch {
    // Ignore malformed section
  }
  return null;
}

function firstHeader(
  headers: Record<string, unknown>,
  name: string,
): string | undefined {
  const val = headers[name];
  if (Array.isArray(val) && typeof val[0] === "string" && val[0].length > 0) {
    return val[0];
  }
  if (typeof val === "string" && val.length > 0) {
    return val;
  }
  return undefined;
}

function extractClientIp(
  req: Record<string, unknown>,
  headers: Record<string, unknown>,
): string {
  const cf = firstHeader(headers, "Cf-Connecting-Ip");
  if (cf) return cf.trim();
  const xff = firstHeader(headers, "X-Forwarded-For");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  if (typeof req.client_ip === "string" && req.client_ip) return req.client_ip;
  if (typeof req.remote_ip === "string" && req.remote_ip) return req.remote_ip;
  return "unknown";
}

function summarizeUserAgent(ua: string): string {
  if (!ua) return "Unknown";

  let os = "Other";
  if (/iPhone/i.test(ua)) os = "iPhone";
  else if (/iPad/i.test(ua)) os = "iPad";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/Windows NT/i.test(ua)) os = "Windows";
  else if (/Linux/i.test(ua)) os = "Linux";

  let browser = "Browser";
  const edg = ua.match(/Edg\/(\d+)/);
  const ff = ua.match(/Firefox\/(\d+)/);
  const chrome = ua.match(/Chrome\/(\d+)/);
  const safari = ua.match(/Version\/(\d+)/);

  if (edg) browser = `Edge ${edg[1]}`;
  else if (ff) browser = `Firefox ${ff[1]}`;
  else if (chrome) browser = `Chrome ${chrome[1]}`;
  else if (/Safari/i.test(ua)) browser = safari ? `Safari ${safari[1]}` : "Safari";
  else if (/Mobile\//i.test(ua) && /AppleWebKit/i.test(ua) && (os === "iPhone" || os === "iPad")) {
    browser = "WebKit (in-app)";
  }

  return `${browser} · ${os}`;
}

function analyzeRawLog(rawLog: string | undefined, limit: number): RawLogSummary {
  const empty: RawLogSummary = {
    present: false,
    totalRequests: 0,
    uniqueIps: 0,
    firstTs: null,
    lastTs: null,
    statusCounts: {},
    countedViews: 0,
    countedUniqueIps: 0,
    countedByUtcDay: {},
    breakdown: {
      fullBrowser: { views: 0, uniqueIps: 0 },
      partialAsset: { views: 0, uniqueIps: 0 },
      unfilteredScanner: { views: 0, uniqueIps: 0 },
      htmlOnly: { views: 0, uniqueIps: 0 },
      filteredBot: { views: 0, uniqueIps: 0 },
    },
    topReferrers: [],
    recentRealVisits: [],
    topNonAssetPaths: [],
  };

  if (!rawLog) return empty;

  let totalRequests = 0;
  let firstTs: number | null = null;
  let lastTs: number | null = null;
  const allIps = new Set<string>();
  const statusCounts: Record<string, number> = {};
  const ipPaths = new Map<string, Set<string>>();
  const nonAssetPaths = new Map<string, number>();
  const rootHits: RootHit[] = [];

  for (const rawLine of rawLog.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;

    let rec: Record<string, unknown>;
    try {
      rec = JSON.parse(line);
    } catch {
      continue;
    }

    totalRequests++;
    const ts = typeof rec.ts === "number" ? rec.ts : null;
    if (ts !== null) {
      if (firstTs === null || ts < firstTs) firstTs = ts;
      if (lastTs === null || ts > lastTs) lastTs = ts;
    }

    const status = typeof rec.status === "number" ? rec.status : 0;
    if (status > 0) {
      const key = String(status);
      statusCounts[key] = (statusCounts[key] ?? 0) + 1;
    }

    const req = (rec.request as Record<string, unknown> | undefined) ?? {};
    const headers = (req.headers as Record<string, unknown> | undefined) ?? {};
    const ip = extractClientIp(req, headers);
    allIps.add(ip);

    const uri = typeof req.uri === "string" ? req.uri : "";
    const uriPath = uri.split("?", 1)[0] || "/";
    let paths = ipPaths.get(ip);
    if (!paths) {
      paths = new Set<string>();
      ipPaths.set(ip, paths);
    }
    paths.add(uriPath);

    if (
      uriPath !== "/" &&
      uriPath !== "/index.html" &&
      !STATIC_EXTENSIONS.some((ext) => uriPath.endsWith(ext))
    ) {
      nonAssetPaths.set(uriPath, (nonAssetPaths.get(uriPath) ?? 0) + 1);
    }

    if (
      req.method === "GET" &&
      status === 200 &&
      req.host === "usegati.com" &&
      (uriPath === "/" || uriPath === "/index.html")
    ) {
      rootHits.push({
        ts: ts ?? 0,
        ip,
        ua: firstHeader(headers, "User-Agent") ?? "",
        ref: firstHeader(headers, "Referer") ?? "(direct)",
      });
    }
  }

  if (totalRequests === 0) return empty;

  const countedIps = new Set<string>();
  const countedByUtcDay: Record<string, number> = {};
  const refCounts = new Map<string, number>();

  const fullBrowserIps = new Set<string>();
  const partialAssetIps = new Set<string>();
  const scannerIps = new Set<string>();
  const htmlOnlyIps = new Set<string>();
  const filteredBotIps = new Set<string>();

  let fullBrowserViews = 0;
  let partialAssetViews = 0;
  let scannerViews = 0;
  let htmlOnlyViews = 0;
  let filteredBotViews = 0;

  const realVisits: RealVisit[] = [];

  for (const hit of rootHits) {
    const uaLower = hit.ua.toLowerCase();
    if (BOT_MARKERS.some((marker) => uaLower.includes(marker))) {
      filteredBotViews++;
      filteredBotIps.add(hit.ip);
      continue;
    }

    countedIps.add(hit.ip);
    if (hit.ts > 0) {
      const utcDay = new Date(hit.ts * 1000).toISOString().slice(0, 10);
      countedByUtcDay[utcDay] = (countedByUtcDay[utcDay] ?? 0) + 1;
    }
    refCounts.set(hit.ref, (refCounts.get(hit.ref) ?? 0) + 1);

    const paths = ipPaths.get(hit.ip) ?? new Set<string>();
    const isScannerOrProber =
      EXTRA_SCANNER_MARKERS.some((marker) => uaLower.includes(marker)) ||
      Array.from(paths).some((p) =>
        VULN_PROBE_PREFIXES.some((prefix) => p.startsWith(prefix)),
      );

    if (isScannerOrProber) {
      scannerViews++;
      scannerIps.add(hit.ip);
    } else if (paths.has("/styles.css") && paths.has("/script.js")) {
      fullBrowserViews++;
      fullBrowserIps.add(hit.ip);
      realVisits.push({
        ts: hit.ts,
        iso: hit.ts > 0 ? new Date(hit.ts * 1000).toISOString() : "",
        ip: hit.ip,
        referrer: hit.ref,
        client: summarizeUserAgent(hit.ua),
        userAgent: hit.ua,
      });
    } else if (Array.from(paths).some((p) => SITE_ASSETS.has(p))) {
      partialAssetViews++;
      partialAssetIps.add(hit.ip);
    } else {
      htmlOnlyViews++;
      htmlOnlyIps.add(hit.ip);
    }
  }

  realVisits.sort((a, b) => b.ts - a.ts);

  const topReferrers = Array.from(refCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([referrer, views]) => ({ referrer, views }));

  const topNonAssetPaths = Array.from(nonAssetPaths.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([path, hits]) => ({ path, hits }));

  return {
    present: true,
    totalRequests,
    uniqueIps: allIps.size,
    firstTs,
    lastTs,
    statusCounts,
    countedViews:
      fullBrowserViews + partialAssetViews + scannerViews + htmlOnlyViews,
    countedUniqueIps: countedIps.size,
    countedByUtcDay,
    breakdown: {
      fullBrowser: { views: fullBrowserViews, uniqueIps: fullBrowserIps.size },
      partialAsset: {
        views: partialAssetViews,
        uniqueIps: partialAssetIps.size,
      },
      unfilteredScanner: { views: scannerViews, uniqueIps: scannerIps.size },
      htmlOnly: { views: htmlOnlyViews, uniqueIps: htmlOnlyIps.size },
      filteredBot: { views: filteredBotViews, uniqueIps: filteredBotIps.size },
    },
    topReferrers,
    recentRealVisits: realVisits.slice(0, limit),
    topNonAssetPaths,
  };
}

interface Palette {
  bold: (s: string) => string;
  dim: (s: string) => string;
  cyan: (s: string) => string;
  green: (s: string) => string;
  yellow: (s: string) => string;
}

function makePalette(enabled: boolean): Palette {
  if (!enabled) {
    const id = (s: string) => s;
    return { bold: id, dim: id, cyan: id, green: id, yellow: id };
  }
  return {
    bold: (s) => `\x1b[1m${s}\x1b[0m`,
    dim: (s) => `\x1b[2m${s}\x1b[0m`,
    cyan: (s) => `\x1b[36m${s}\x1b[0m`,
    green: (s) => `\x1b[32m${s}\x1b[0m`,
    yellow: (s) => `\x1b[33m${s}\x1b[0m`,
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatEpoch(sec: number, local: boolean): string {
  const d = new Date(sec * 1000);
  if (local) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
  }
  return d.toISOString().replace("T", " ").slice(0, 19);
}

function formatShortTime(sec: number, local: boolean): string {
  const d = new Date(sec * 1000);
  if (local) {
    return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }
  return `${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())} ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}

function formatBucketLabel(
  label: string,
  bucket: "day" | "hour" | "minute",
  local: boolean,
): string {
  if (!local || bucket === "day") return label;
  const iso =
    bucket === "hour"
      ? `${label.replace(" ", "T")}:00Z`
      : `${label.replace(" ", "T")}:00Z`;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return label;
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const mins = Math.floor(seconds / 60);
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d ${hours % 24}h`;
  if (hours > 0) return `${hours}h ${mins % 60}m`;
  return `${mins}m`;
}

function localTzLabel(): string {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return tz || "local";
}

function renderBar(
  value: number,
  max: number,
  width: number,
  colorFn: (s: string) => string,
  dimFn: (s: string) => string,
): string {
  if (max <= 0 || value <= 0) return dimFn("·");
  const filled = Math.max(1, Math.round((value / max) * width));
  return colorFn("█".repeat(filled));
}

function renderSeriesSection(
  title: string,
  series: GatiStatsSeries,
  local: boolean,
  p: Palette,
  trimLeadingZeros: boolean,
): string[] {
  const lines: string[] = [];
  let points = series.points;

  if (trimLeadingZeros && points.length > 0) {
    const firstNonZero = points.findIndex(([, v]) => v > 0);
    if (firstNonZero >= 0) {
      points = points.slice(firstNonZero);
    } else {
      points = points.slice(-12);
    }
  }

  const bucketNote =
    series.bucket === "day" && local ? " (UTC days)" : "";
  lines.push(p.bold(`${title}${bucketNote}`));

  if (points.length === 0) {
    lines.push(p.dim("  (no data points)"));
    return lines;
  }

  const formatted = points.map(([label, val]) => ({
    label: formatBucketLabel(label, series.bucket, local),
    val,
  }));

  const maxVal = Math.max(...formatted.map((pt) => pt.val), 0);
  const labelWidth = Math.max(...formatted.map((pt) => pt.label.length), 10);
  const countWidth = Math.max(String(maxVal).length, 3);
  const barWidth = 26;

  for (const pt of formatted) {
    const countStr = String(pt.val).padStart(countWidth, " ");
    const bar = renderBar(pt.val, maxVal, barWidth, p.cyan, p.dim);
    lines.push(
      `  ${pt.label.padEnd(labelWidth)}  ${pt.val > 0 ? countStr : p.dim(countStr)}  ${bar}`,
    );
  }

  const total = formatted.reduce((acc, pt) => acc + pt.val, 0);
  const mean = total / formatted.length;
  lines.push(
    p.dim(
      `  total ${total} · mean ${mean.toFixed(1)}/${series.bucket} · peak ${maxVal}`,
    ),
  );
  return lines;
}

function computePendingCron(
  primary: GatiStatsSeries | null,
  hourly: GatiStatsSeries | null,
  raw: RawLogSummary | null,
): number {
  if (!raw || !raw.present || raw.firstTs === null) return 0;
  const firstRawDay = new Date(raw.firstTs * 1000).toISOString().slice(0, 10);
  const lastRawDay =
    raw.lastTs !== null
      ? new Date(raw.lastTs * 1000).toISOString().slice(0, 10)
      : firstRawDay;

  // Compare only on the latest UTC day when the raw log covers the start of
  // that day or when today is the day logging began.
  let nanotsOnDay = 0;
  if (primary && primary.bucket === "day") {
    const pt = primary.points.find(([d]) => d === lastRawDay);
    if (pt) nanotsOnDay = pt[1];
  } else if (hourly) {
    nanotsOnDay = hourly.points
      .filter(([label]) => label.startsWith(lastRawDay))
      .reduce((sum, [, v]) => sum + v, 0);
  } else {
    return 0;
  }

  const rawOnDay = raw.countedByUtcDay[lastRawDay] ?? 0;
  if (firstRawDay === lastRawDay && rawOnDay > nanotsOnDay) {
    return rawOnDay - nanotsOnDay;
  }
  return 0;
}

function renderReport(
  opts: CliOptions,
  primary: GatiStatsSeries | null,
  hourly: GatiStatsSeries | null,
  raw: RawLogSummary | null,
): string {
  const useColor =
    !opts.noColor &&
    !opts.json &&
    Boolean(process.stdout.isTTY) &&
    !process.env.NO_COLOR;
  const p = makePalette(useColor);
  const tzLabel = opts.local ? localTzLabel() : "UTC";
  const out: string[] = [];

  out.push(
    `${p.bold("usegati.com")} ${p.dim("·")} ${p.cyan("traffic")}  ${p.dim(`[${opts.host} · ${tzLabel}]`)}`,
  );
  out.push("");

  // Overview
  out.push(p.bold("Overview"));
  if (raw && raw.present && raw.firstTs !== null && raw.lastTs !== null) {
    const span = formatDuration(raw.lastTs - raw.firstTs);
    out.push(
      `  ${"Log window".padEnd(18)} ${formatEpoch(raw.firstTs, opts.local)} → ${formatEpoch(raw.lastTs, opts.local)} ${p.dim(`(${span})`)}`,
    );
  } else if (primary) {
    out.push(
      `  ${"Series window".padEnd(18)} ${primary.from.slice(0, 16).replace("T", " ")} → ${primary.to.slice(0, 16).replace("T", " ")} ${p.dim("(UTC)")}`,
    );
  }

  if (primary) {
    const pending = computePendingCron(primary, hourly, raw);
    const pendingNote =
      pending > 0 ? p.dim(` (+${pending} pending cron)`) : "";
    out.push(
      `  ${"gati-stats views".padEnd(18)} ${p.bold(String(primary.total))}${pendingNote}`,
    );
  } else {
    out.push(`  ${"gati-stats views".padEnd(18)} ${p.dim("unavailable")}`);
  }

  if (raw && raw.present) {
    const fb = raw.breakdown.fullBrowser;
    out.push(
      `  ${"Real browser".padEnd(18)} ${p.green(p.bold(String(fb.views)))} full loads ${p.dim(`(${fb.uniqueIps} unique IPs)`)}`,
    );
    const statusParts = Object.entries(raw.statusCounts)
      .sort((a, b) => Number(a[0]) - Number(b[0]))
      .map(([code, count]) => `${code}: ${count}`)
      .join(" · ");
    out.push(
      `  ${"Raw HTTP".padEnd(18)} ${raw.totalRequests} requests across ${raw.uniqueIps} IPs ${p.dim(`(${statusParts})`)}`,
    );
  }

  // Primary series
  if (primary) {
    out.push("");
    const title =
      primary.bucket === "day"
        ? "Daily page views (nanots)"
        : primary.bucket === "hour"
          ? "Hourly page views (nanots)"
          : "Minute page views (nanots)";
    out.push(...renderSeriesSection(title, primary, opts.local, p, false));
  }

  // Secondary hourly series when primary is day
  if (hourly) {
    out.push("");
    out.push(
      ...renderSeriesSection(
        "Recent hourly views (nanots)",
        hourly,
        opts.local,
        p,
        true,
      ),
    );
  }

  // Raw log sections
  if (raw && raw.present) {
    out.push("");
    out.push(p.bold("Root GET / breakdown (raw log)"));
    const rows: [string, CategoryStats, (s: string) => string][] = [
      ["Full browser load", raw.breakdown.fullBrowser, p.green],
      ["Partial asset load", raw.breakdown.partialAsset, p.cyan],
      ["Unfiltered scanner", raw.breakdown.unfilteredScanner, p.yellow],
      ["HTML-only (no assets)", raw.breakdown.htmlOnly, p.dim],
      ["Filtered bot (excluded)", raw.breakdown.filteredBot, p.dim],
    ];
    const maxCat = Math.max(...rows.map(([, c]) => c.views), 0);
    for (const [label, stats, color] of rows) {
      const viewsStr = String(stats.views).padStart(4, " ");
      const ipsStr = `${stats.uniqueIps} IPs`.padStart(7, " ");
      const bar = renderBar(stats.views, maxCat, 18, color, p.dim);
      out.push(
        `  ${label.padEnd(24)} ${viewsStr}  ${p.dim(ipsStr)}  ${bar}`,
      );
    }

    if (raw.topReferrers.length > 0) {
      out.push("");
      out.push(p.bold("Top referrers (counted GET /)"));
      const maxRef = Math.max(...raw.topReferrers.map((r) => r.views), 0);
      for (const r of raw.topReferrers) {
        const bar = renderBar(r.views, maxRef, 14, p.cyan, p.dim);
        out.push(
          `  ${String(r.views).padStart(4, " ")}  ${r.referrer.padEnd(28)}  ${bar}`,
        );
      }
    }

    if (raw.recentRealVisits.length > 0) {
      out.push("");
      out.push(
        p.bold(
          `Recent real browser visits (up to ${opts.limit})`,
        ),
      );
      const timeWidth = 11;
      const ipWidth = Math.max(
        15,
        ...raw.recentRealVisits.map((v) => v.ip.length),
      );
      const refWidth = Math.max(
        10,
        ...raw.recentRealVisits.map((v) => v.referrer.length),
      );
      for (const v of raw.recentRealVisits) {
        const t = formatShortTime(v.ts, opts.local).padEnd(timeWidth);
        const ip = v.ip.padEnd(ipWidth);
        const ref = v.referrer.padEnd(refWidth);
        out.push(
          `  ${p.dim(t)}  ${ip}  ${p.cyan(ref)}  ${v.client}`,
        );
      }
    }

    if (raw.topNonAssetPaths.length > 0) {
      out.push("");
      out.push(p.bold("Top non-asset / probed paths"));
      for (const item of raw.topNonAssetPaths) {
        out.push(`  ${String(item.hits).padStart(4, " ")}  ${p.dim(item.path)}`);
      }
    }
  } else if (!opts.noRaw && raw && !raw.present) {
    out.push("");
    out.push(p.dim("Raw Caddy access log was empty or unreadable."));
  }

  return out.join("\n");
}

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));
  const { cmd, includeHourly, includeLog } = buildRemoteCommand(opts);
  const rawOutput = await fetchRemoteData(opts.host, cmd);
  const sections = splitSections(rawOutput);

  const primary = parseStatsJson(sections[SECTION_PRIMARY]);
  const hourly = includeHourly ? parseStatsJson(sections[SECTION_HOURLY]) : null;
  const raw = includeLog ? analyzeRawLog(sections[SECTION_LOG], opts.limit) : null;

  if (opts.json) {
    console.log(
      JSON.stringify(
        {
          host: opts.host,
          timezone: opts.local ? localTzLabel() : "UTC",
          primary,
          hourly,
          raw,
        },
        null,
        2,
      ),
    );
    return;
  }

  console.log(renderReport(opts, primary, hourly, raw));
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
