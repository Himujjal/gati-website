#!/usr/bin/env bun
/**
 * stats.ts — Terminal traffic dashboard for usegati.com on gati-01.
 *
 * Queries /opt/gati-analytics/gati-stats (nanots time series) and Caddy's
 * JSON access log over a single SSH call, classifies real browsers vs.
 * scanners/bots vs. AI/LLM agents reading the site (llms.txt manifests and
 * agent page reads), and prints a formatted report. Zero external
 * dependencies.
 *
 * Offline: --log <file> and/or --stats <file> read local fixtures instead of
 * SSH, so the classifier can be exercised without touching gati-01.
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
  logFile?: string;
  statsFile?: string;
}

interface RootHit {
  ts: number;
  ip: string;
  ua: string;
  ref: string;
  /** Raw origin-form request URI (query string included, tag detection needs it). */
  uri: string;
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

/** One request attributable to an AI/LLM client (agent or llms.txt fetch). */
interface LlmRead {
  ts: number;
  iso: string;
  ip: string;
  path: string;
  agent: string;
}

/** AI/LLM traffic separated from humans, other bots, and scanners. */
interface LlmSummary {
  present: boolean;
  totalRequests: number;
  uniqueIps: number;
  docRequests: number;
  docUniqueIps: number;
  pageRequests: number;
  pageUniqueIps: number;
  docPaths: { path: string; hits: number }[];
  byAgent: { agent: string; requests: number; uniqueIps: number }[];
  recentReads: LlmRead[];
  /** How agents found the site: manifest first, manifest then pages, pages only. */
  docFirstIps: number;
  docThenPagesIps: number;
  pageOnlyIps: number;
  referrals: {
    /** Human visits carrying any AI signal: a tag, an assistant referrer, or both. */
    views: number;
    uniqueIps: number;
    /** Of those views, how many were identified by a utm_source tag / android-app referrer. */
    taggedViews: number;
    taggedUniqueIps: number;
    /** Visits that carried both a tag and an assistant referrer (dedupe proof). */
    bothSignals: number;
    bySource: { source: string; views: number }[];
  };
}

/** Document paths answered with the SPA/HTML fallback instead of a 404. */
interface Soft404Summary {
  requests: number;
  uniqueIps: number;
  byPath: { path: string; hits: number }[];
  hard404: number;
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
    llmAgent: CategoryStats;
  };
  llm: LlmSummary;
  soft404: Soft404Summary;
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

/* ---------- AI / LLM identification ----------
   The site ships llms.txt manifests (root, /pricing/, /about/, /products/…)
   so agents stop scraping HTML. Four independent signals identify AI
   traffic: a known AI user agent, a request for an llms.txt manifest, a
   referrer from an AI assistant (a human clicking through an answer), and a
   utm_source tag on the request URI (a human clicking through an answer whose
   referrer the assistant stripped — ChatGPT mostly does).

   AI user agents are matched BEFORE BOT_MARKERS: "bot" alone would swallow
   GPTBot/ClaudeBot/PerplexityBot into the generic bot bucket and hide the
   split we actually care about. */
const LLM_AGENT_MARKERS: { name: string; re: RegExp }[] = [
  { name: "GPTBot", re: /gptbot/i },
  { name: "OAI-SearchBot", re: /oai-searchbot/i },
  { name: "ChatGPT-User", re: /chatgpt-user/i },
  { name: "ClaudeBot", re: /claudebot/i },
  { name: "Claude-User", re: /claude-user|claude-web/i },
  { name: "anthropic-ai", re: /anthropic-ai/i },
  { name: "PerplexityBot", re: /perplexitybot/i },
  { name: "Perplexity-User", re: /perplexity-user/i },
  { name: "Google-Extended", re: /google-extended/i },
  { name: "Gemini-Deep-Research", re: /gemini-deep-research/i },
  { name: "CCBot", re: /ccbot/i },
  { name: "CommonCrawl", re: /commoncrawl/i },
  { name: "Bytespider", re: /bytespider/i },
  { name: "Amazonbot", re: /amazonbot/i },
  { name: "Applebot-Extended", re: /applebot-extended/i },
  { name: "cohere-ai", re: /cohere-(?:ai|training)/i },
  { name: "Meta-ExternalAgent", re: /meta-externalagent|meta-externalfetcher/i },
  { name: "DuckAssistBot", re: /duckassistbot/i },
  { name: "YouBot", re: /youbot/i },
  { name: "MistralAI", re: /mistralai/i },
  { name: "Diffbot", re: /diffbot/i },
  { name: "Omgilibot", re: /omgili/i },
  { name: "Timpibot", re: /timpibot/i },
  { name: "ImagesiftBot", re: /imagesiftbot/i },
  { name: "Firecrawl", re: /firecrawl/i },
  { name: "AI agent (scripted)", re: /(?:llm|ai)[-_ ]?(?:agent|crawler|reader|scraper)/i },
];

/* Hosts whose referrer means a person clicked through from an AI answer —
   human traffic, but earned by AI visibility rather than search. */
const AI_REFERRER_HOSTS: { host: string; name: string }[] = [
  { host: "chatgpt.com", name: "ChatGPT" },
  { host: "chat.openai.com", name: "ChatGPT" },
  { host: "perplexity.ai", name: "Perplexity" },
  { host: "claude.ai", name: "Claude" },
  { host: "copilot.microsoft.com", name: "Copilot" },
  { host: "gemini.google.com", name: "Gemini" },
  { host: "grok.com", name: "Grok" },
  { host: "you.com", name: "You.com" },
  { host: "phind.com", name: "Phind" },
  { host: "poe.com", name: "Poe" },
  { host: "kagi.com", name: "Kagi" },
  { host: "deepseek.com", name: "DeepSeek" },
  { host: "chat.mistral.ai", name: "Le Chat" },
];

/* utm_source values assistants append to the links they serve. ChatGPT is the
   reason this exists: OpenAI tags every link it hands out with
   utm_source=chatgpt.com and mostly strips the Referer, so the referrer check
   above sees a fraction of one percent of the traffic it actually earned.
   Names deliberately match AI_REFERRER_HOSTS so both signals collapse into
   one report row. */
const AI_TAG_SOURCES: { tag: string; name: string }[] = [
  { tag: "chatgpt.com", name: "ChatGPT" },
  { tag: "chatgpt", name: "ChatGPT" },
  { tag: "openai.com", name: "ChatGPT" },
  { tag: "openai", name: "ChatGPT" },
  { tag: "perplexity.ai", name: "Perplexity" },
  { tag: "claude.ai", name: "Claude" },
  { tag: "copilot.microsoft.com", name: "Copilot" },
  { tag: "gemini.google.com", name: "Gemini" },
  { tag: "grok.com", name: "Grok" },
  { tag: "you.com", name: "You.com" },
  { tag: "poe.com", name: "Poe" },
  { tag: "kagi.com", name: "Kagi" },
  { tag: "deepseek.com", name: "DeepSeek" },
];

/* The Android ChatGPT app sends a package-URI referrer instead of a site URL:
   android-app://com.openai.chatgpt/ . Same signal as a tag, different shape. */
const AI_ANDROID_APP_REFERRERS: { prefix: string; name: string }[] = [
  { prefix: "android-app://com.openai.chatgpt", name: "ChatGPT" },
];

/* Search/social crawlers that also touch llms.txt but are not AI readers.
   Their fetches stay in the ordinary bot bucket so the AI split stays honest. */
const NON_AI_BOT_MARKERS = [
  "googlebot",
  "bingbot",
  "slurp",
  "baiduspider",
  "yandex",
  "duckduckbot",
  "semrush",
  "ahrefs",
  "facebookexternalhit",
  "slackbot",
  "discordbot",
  "telegrambot",
  "linkedinbot",
  "twitterbot",
  "pinterestbot",
  "monitoring",
  "uptime",
];

function detectLlmAgent(ua: string): string | null {
  if (!ua) return null;
  for (const marker of LLM_AGENT_MARKERS) {
    if (marker.re.test(ua)) return marker.name;
  }
  return null;
}

/** Any llms.txt manifest, root or per-section (/pricing/llms.txt, …). */
function isLlmDocPath(pathname: string): boolean {
  return /\/llms(?:-full)?\.txt$/i.test(pathname);
}

/* Extensions that name a document a client asked for by name. HTML pages,
   directory indexes and extensionless routes are deliberately absent. */
const DOCUMENT_EXTENSIONS = [
  ".txt",
  ".xml",
  ".json",
  ".webmanifest",
  ".md",
  ".csv",
  ".yaml",
  ".yml",
];

/* A soft 404 is Caddy's try_files fallback answering a document request with
   the homepage: HTTP 200, text/html, and no document in the body. It recurs
   whenever a new file type or a mangled URL meets a blanket fallback, so the
   classifier must keep reporting it even after the Caddyfile is fixed. */
function isSoft404(
  pathname: string,
  respHeaders: Record<string, unknown>,
): boolean {
  const lower = pathname.toLowerCase();
  if (!DOCUMENT_EXTENSIONS.some((ext) => lower.endsWith(ext))) return false;
  const contentType = firstHeader(respHeaders, "Content-Type");
  if (!contentType) return false;
  return contentType.toLowerCase().startsWith("text/html");
}

function detectAiReferrer(referrer: string): string | null {
  if (!referrer || referrer === "(direct)") return null;
  let host: string;
  try {
    host = new URL(referrer).hostname.toLowerCase();
  } catch {
    return null;
  }
  if (!host) return null;
  for (const entry of AI_REFERRER_HOSTS) {
    if (host === entry.host || host.endsWith(`.${entry.host}`)) {
      return entry.name;
    }
  }
  return null;
}

function decodeQueryComponent(value: string): string {
  try {
    return decodeURIComponent(value.replace(/\+/g, " "));
  } catch {
    return value;
  }
}

/* Every value of one query parameter in an origin-form URI. Hand-rolled
   rather than `new URL(uri)`: the log carries relative URIs like
   "/pricing/?utm_source=chatgpt.com", which URL() rejects without a base. */
function queryValues(uri: string, name: string): string[] {
  const qIndex = uri.indexOf("?");
  if (qIndex < 0) return [];
  let query = uri.slice(qIndex + 1);
  const hash = query.indexOf("#");
  if (hash >= 0) query = query.slice(0, hash);

  const values: string[] = [];
  for (const pair of query.split("&")) {
    if (!pair) continue;
    const eq = pair.indexOf("=");
    const key = eq < 0 ? pair : pair.slice(0, eq);
    if (decodeQueryComponent(key).trim().toLowerCase() !== name) continue;
    values.push(eq < 0 ? "" : decodeQueryComponent(pair.slice(eq + 1)));
  }
  return values;
}

/* A utm_source value reduced to a bare host: lowercase, no scheme, no leading
   www., no path or trailing slash. */
function normalizeAiTag(value: string): string {
  let tag = value.trim().toLowerCase();
  const scheme = tag.indexOf("://");
  if (scheme >= 0) tag = tag.slice(scheme + 3);
  const slash = tag.indexOf("/");
  if (slash >= 0) tag = tag.slice(0, slash);
  if (tag.startsWith("www.")) tag = tag.slice(4);
  return tag;
}

/* A durable assistant signal that survives referrer stripping: the
   utm_source tag an assistant puts on the links it serves, or the Android
   app's package-URI referrer. Kept separate from detectAiReferrer because a
   tagged visit often has no referrer at all, and a referrer visit may carry
   no tag — the two are independent evidence for the same visit. */
function detectAiTag(uri: string, referrer: string): string | null {
  for (const value of queryValues(uri, "utm_source")) {
    const normalized = normalizeAiTag(value);
    if (!normalized) continue;
    for (const entry of AI_TAG_SOURCES) {
      if (normalized === entry.tag) return entry.name;
    }
  }

  const ref = referrer.trim().toLowerCase();
  if (ref) {
    for (const entry of AI_ANDROID_APP_REFERRERS) {
      if (ref.startsWith(entry.prefix)) return entry.name;
    }
  }
  return null;
}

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
  --log <file>               Read a local Caddy JSON access log instead of SSH
  --stats <file>             Read a local gati-stats JSON series instead of SSH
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
    } else if (arg === "--log") {
      opts.logFile = argv[++i];
      if (!opts.logFile) failCli("--log expects a file path");
    } else if (arg === "--stats") {
      opts.statsFile = argv[++i];
      if (!opts.statsFile) failCli("--stats expects a file path");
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
      llmAgent: { views: 0, uniqueIps: 0 },
    },
    llm: {
      present: false,
      totalRequests: 0,
      uniqueIps: 0,
      docRequests: 0,
      docUniqueIps: 0,
      pageRequests: 0,
      pageUniqueIps: 0,
      docPaths: [],
      byAgent: [],
      recentReads: [],
      docFirstIps: 0,
      docThenPagesIps: 0,
      pageOnlyIps: 0,
      referrals: {
        views: 0,
        uniqueIps: 0,
        taggedViews: 0,
        taggedUniqueIps: 0,
        bothSignals: 0,
        bySource: [],
      },
    },
    soft404: { requests: 0, uniqueIps: 0, byPath: [], hard404: 0 },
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

  /* AI/LLM tallies, filled per request below. */
  let llmTotalRequests = 0;
  let llmDocRequests = 0;
  let llmPageRequests = 0;
  const llmIps = new Set<string>();
  const llmDocIps = new Set<string>();
  const llmPageIps = new Set<string>();
  const llmDocPaths = new Map<string, number>();
  const llmAgents = new Map<string, { requests: number; ips: Set<string> }>();
  const llmReads: LlmRead[] = [];

  /* Soft-404 tallies: document requests the HTML fallback swallowed. */
  let soft404Requests = 0;
  let hard404Count = 0;
  const soft404Ips = new Set<string>();
  const soft404Paths = new Map<string, number>();

  /* Per-IP request timeline, used in a post-pass for the discovery-path split
     (was the llms.txt manifest seen before any HTML page, or never?). */
  const ipTimeline = new Map<
    string,
    { ts: number; manifest: boolean; page: boolean }[]
  >();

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
    const respHeaders =
      (rec.resp_headers as Record<string, unknown> | undefined) ?? {};
    const ip = extractClientIp(req, headers);
    allIps.add(ip);

    const uri = typeof req.uri === "string" ? req.uri : "";
    const uriPath = uri.split("?", 1)[0] || "/";

    if (status === 404) hard404Count++;
    const soft404 = isSoft404(uriPath, respHeaders);
    if (soft404) {
      soft404Requests++;
      soft404Ips.add(ip);
      soft404Paths.set(uriPath, (soft404Paths.get(uriPath) ?? 0) + 1);
    }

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
        uri,
      });
    }

    /* AI/LLM attribution: a known AI user agent, or any llms.txt manifest
       fetch (which is agent-facing even when the UA is unremarkable — but
       search/social crawlers also poke llms.txt, so they stay excluded).
       A manifest path that got the HTML fallback is a document request the
       server could not answer, so it must not inflate the manifest counts. */
    const ua = firstHeader(headers, "User-Agent") ?? "";
    const llmAgent = detectLlmAgent(ua);
    const uaLower = ua.toLowerCase();
    const nonAiBot = NON_AI_BOT_MARKERS.some((marker) =>
      uaLower.includes(marker),
    );
    const docPath = isLlmDocPath(uriPath) && !nonAiBot;
    const llmDoc = docPath && !soft404;

    let timeline = ipTimeline.get(ip);
    if (!timeline) {
      timeline = [];
      ipTimeline.set(ip, timeline);
    }
    timeline.push({
      ts: ts ?? 0,
      manifest: isLlmDocPath(uriPath) && !soft404,
      page:
        status === 200 &&
        (uriPath === "/" || uriPath === "/index.html" || uriPath.endsWith("/")),
    });

    if (llmAgent || llmDoc) {
      const agentName = llmAgent ?? "unlabeled client";
      llmTotalRequests++;
      llmIps.add(ip);

      const agentStats = llmAgents.get(agentName) ?? {
        requests: 0,
        ips: new Set<string>(),
      };
      agentStats.requests++;
      agentStats.ips.add(ip);
      llmAgents.set(agentName, agentStats);

      if (llmDoc) {
        llmDocRequests++;
        llmDocIps.add(ip);
        llmDocPaths.set(uriPath, (llmDocPaths.get(uriPath) ?? 0) + 1);
      } else if (!docPath) {
        /* pageRequests keeps its old meaning: real page reads, not document
           requests that failed. A soft-404 manifest is neither. */
        llmPageRequests++;
        llmPageIps.add(ip);
      }

      llmReads.push({
        ts: ts ?? 0,
        iso: ts !== null ? new Date(ts * 1000).toISOString() : "",
        ip,
        path: uriPath,
        agent: agentName,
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
  const llmAgentIps = new Set<string>();
  const aiReferralIps = new Set<string>();
  const aiReferralSources = new Map<string, number>();
  const aiTaggedIps = new Set<string>();

  let fullBrowserViews = 0;
  let partialAssetViews = 0;
  let scannerViews = 0;
  let htmlOnlyViews = 0;
  let filteredBotViews = 0;
  let llmAgentViews = 0;
  let aiReferralViews = 0;
  let aiTaggedViews = 0;
  let aiBothSignals = 0;

  const realVisits: RealVisit[] = [];

  for (const hit of rootHits) {
    const uaLower = hit.ua.toLowerCase();

    /* AI agents are checked first: BOT_MARKERS contains "bot", which would
       otherwise absorb GPTBot/ClaudeBot/PerplexityBot page reads. */
    if (detectLlmAgent(hit.ua)) {
      llmAgentViews++;
      llmAgentIps.add(hit.ip);
      continue;
    }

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

    /* Humans who arrived from an AI answer still count as human traffic —
       this just tags where the visit came from. Two independent signals:
       the assistant's referrer and the assistant's utm_source tag. A visit
       carrying both is one visit, not two. */
    const aiReferrer = detectAiReferrer(hit.ref);
    const aiTag = detectAiTag(hit.uri, hit.ref);
    const aiSource = aiTag ?? aiReferrer;
    if (aiSource) {
      aiReferralViews++;
      aiReferralIps.add(hit.ip);
      aiReferralSources.set(aiSource, (aiReferralSources.get(aiSource) ?? 0) + 1);
    }
    if (aiTag) {
      aiTaggedViews++;
      aiTaggedIps.add(hit.ip);
      if (aiReferrer) aiBothSignals++;
    }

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

  /* Discovery path per IP, in request order: did the agent read the real
     llms.txt manifest first, read it and then fetch HTML pages anyway, or
     only ever fetch HTML pages (and so never saw a manifest)? */
  let docFirstIps = 0;
  let docThenPagesIps = 0;
  let pageOnlyIps = 0;

  for (const hits of ipTimeline.values()) {
    const ordered = [...hits].sort((a, b) => a.ts - b.ts);
    const firstManifest = ordered.findIndex((h) => h.manifest);
    const sawPage = ordered.some((h) => h.page);
    if (firstManifest === 0) docFirstIps++;
    if (
      firstManifest >= 0 &&
      ordered.some((h, idx) => idx > firstManifest && h.page)
    ) {
      docThenPagesIps++;
    }
    if (sawPage && firstManifest < 0) pageOnlyIps++;
  }

  const llm: LlmSummary = {
    present: llmTotalRequests > 0,
    totalRequests: llmTotalRequests,
    uniqueIps: llmIps.size,
    docRequests: llmDocRequests,
    docUniqueIps: llmDocIps.size,
    pageRequests: llmPageRequests,
    pageUniqueIps: llmPageIps.size,
    docPaths: Array.from(llmDocPaths.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([path, hits]) => ({ path, hits })),
    byAgent: Array.from(llmAgents.entries())
      .sort((a, b) => b[1].requests - a[1].requests)
      .slice(0, 10)
      .map(([agent, stats]) => ({
        agent,
        requests: stats.requests,
        uniqueIps: stats.ips.size,
      })),
    recentReads: llmReads.sort((a, b) => b.ts - a.ts).slice(0, limit),
    docFirstIps,
    docThenPagesIps,
    pageOnlyIps,
    referrals: {
      views: aiReferralViews,
      uniqueIps: aiReferralIps.size,
      taggedViews: aiTaggedViews,
      taggedUniqueIps: aiTaggedIps.size,
      bothSignals: aiBothSignals,
      bySource: Array.from(aiReferralSources.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([source, views]) => ({ source, views })),
    },
  };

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
      llmAgent: { views: llmAgentViews, uniqueIps: llmAgentIps.size },
    },
    llm,
    soft404: {
      requests: soft404Requests,
      uniqueIps: soft404Ips.size,
      byPath: Array.from(soft404Paths.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([path, hits]) => ({ path, hits })),
      hard404: hard404Count,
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
  magenta: (s: string) => string;
}

function makePalette(enabled: boolean): Palette {
  if (!enabled) {
    const id = (s: string) => s;
    return { bold: id, dim: id, cyan: id, green: id, yellow: id, magenta: id };
  }
  return {
    bold: (s) => `\x1b[1m${s}\x1b[0m`,
    dim: (s) => `\x1b[2m${s}\x1b[0m`,
    cyan: (s) => `\x1b[36m${s}\x1b[0m`,
    green: (s) => `\x1b[32m${s}\x1b[0m`,
    yellow: (s) => `\x1b[33m${s}\x1b[0m`,
    magenta: (s) => `\x1b[35m${s}\x1b[0m`,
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
    const llm = raw.llm;
    if (llm.present) {
      out.push(
        `  ${"AI / LLM reads".padEnd(18)} ${p.magenta(p.bold(String(llm.totalRequests)))} requests ${p.dim(`(${llm.docRequests} llms.txt · ${llm.pageRequests} pages · ${llm.uniqueIps} IPs)`)}`,
      );
      if (fb.views + llm.pageRequests > 0) {
        const humanPct = Math.round(
          (fb.views / (fb.views + llm.pageRequests)) * 100,
        );
        out.push(
          `  ${"Human : AI pages".padEnd(18)} ${fb.views} : ${llm.pageRequests} ${p.dim(`(${humanPct}% human)`)}`,
        );
      }
    }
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
      ["AI agent (excluded)", raw.breakdown.llmAgent, p.magenta],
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

    out.push("");
    out.push(p.bold("AI / LLM reads (raw log)"));
    if (!raw.llm.present) {
      out.push(
        p.dim("  no llms.txt fetches or known AI agents in this window"),
      );
    } else {
      const llm = raw.llm;
      out.push(
        `  ${"llms.txt manifests".padEnd(22)} ${String(llm.docRequests).padStart(4, " ")}  ${p.dim(`${llm.docUniqueIps} IPs`)}`,
      );
      out.push(
        `  ${"agent page reads".padEnd(22)} ${String(llm.pageRequests).padStart(4, " ")}  ${p.dim(`${llm.pageUniqueIps} IPs`)}`,
      );
      out.push(
        `  ${"all AI requests".padEnd(22)} ${String(llm.totalRequests).padStart(4, " ")}  ${p.dim(`${llm.uniqueIps} IPs`)}`,
      );

      out.push("");
      out.push(p.dim("  discovery path"));
      const discoveryRows: [string, number][] = [
        ["manifest first (no HTML before it)", llm.docFirstIps],
        ["manifest → pages", llm.docThenPagesIps],
        ["pages only (never read a manifest)", llm.pageOnlyIps],
      ];
      for (const [label, count] of discoveryRows) {
        out.push(`  ${String(count).padStart(4, " ")}  ${label}`);
      }

      if (llm.docPaths.length > 0) {
        out.push("");
        out.push(p.dim("  manifests fetched"));
        const maxDoc = Math.max(...llm.docPaths.map((d) => d.hits), 0);
        for (const doc of llm.docPaths) {
          const bar = renderBar(doc.hits, maxDoc, 14, p.magenta, p.dim);
          out.push(
            `  ${String(doc.hits).padStart(4, " ")}  ${doc.path.padEnd(28)}  ${bar}`,
          );
        }
      }

      if (llm.byAgent.length > 0) {
        out.push("");
        out.push(p.dim("  agents seen"));
        const maxAgent = Math.max(...llm.byAgent.map((a) => a.requests), 0);
        const agentWidth = Math.max(
          ...llm.byAgent.map((a) => a.agent.length),
          8,
        );
        for (const agent of llm.byAgent) {
          const bar = renderBar(agent.requests, maxAgent, 14, p.magenta, p.dim);
          out.push(
            `  ${String(agent.requests).padStart(4, " ")}  ${agent.agent.padEnd(agentWidth)}  ${p.dim(`${agent.uniqueIps} IPs`.padStart(7, " "))}  ${bar}`,
          );
        }
      }

      if (llm.recentReads.length > 0) {
        out.push("");
        out.push(
          p.dim(`  recent AI reads (up to ${opts.limit})`),
        );
        const timeWidth = 11;
        const ipWidth = Math.max(
          15,
          ...llm.recentReads.map((r) => r.ip.length),
        );
        const pathWidth = Math.max(
          16,
          ...llm.recentReads.map((r) => r.path.length),
        );
        for (const read of llm.recentReads) {
          out.push(
            `  ${p.dim(formatShortTime(read.ts, opts.local).padEnd(timeWidth))}  ${read.ip.padEnd(ipWidth)}  ${p.magenta(read.path.padEnd(pathWidth))}  ${read.agent}`,
          );
        }
      }
    }

    /* Deliberately outside the "AI / LLM reads" branch: these are humans
       arriving from AI answers, not agent fetches, so a month in which
       ChatGPT stripped every referrer still has to report its tagged visits
       even if no crawler read a manifest. */
    if (raw.llm.referrals.views > 0 || raw.llm.referrals.taggedViews > 0) {
      const refs = raw.llm.referrals;
      out.push("");
      out.push(p.bold("Humans arriving from AI answers"));
      const maxSrc = Math.max(...refs.bySource.map((s) => s.views), 0);
      for (const src of refs.bySource) {
        const bar = renderBar(src.views, maxSrc, 14, p.green, p.dim);
        out.push(
          `  ${String(src.views).padStart(4, " ")}  ${src.source.padEnd(14)}  ${bar}`,
        );
      }
      out.push(
        p.dim(
          `  ${refs.views} visits from AI assistants across ${refs.uniqueIps} IPs`,
        ),
      );
      if (refs.taggedViews > 0) {
        const both =
          refs.bothSignals > 0
            ? ` · ${refs.bothSignals} had both signals`
            : "";
        out.push(
          p.dim(
            `  of which ${refs.taggedViews} came via a utm_source tag (referrer stripped)${both}`,
          ),
        );
      }
    }

    if (raw.soft404.requests > 0) {
      const s404 = raw.soft404;
      out.push("");
      out.push(p.bold("Soft 404s (document path served the HTML fallback)"));
      out.push(
        p.dim(
          "  Caddy try_files falls back to /index.html, so these 200s contain no document.",
        ),
      );
      out.push(
        `  ${"fallback responses".padEnd(22)} ${String(s404.requests).padStart(4, " ")}  ${p.dim(`${s404.uniqueIps} IPs`)}`,
      );
      const rowsShown = s404.byPath.slice(0, 5);
      const maxPath = Math.max(...rowsShown.map((r) => r.hits), 0);
      const pathWidth = Math.max(...rowsShown.map((r) => r.path.length), 16);
      for (const row of rowsShown) {
        const bar = renderBar(row.hits, maxPath, 14, p.yellow, p.dim);
        out.push(
          `  ${String(row.hits).padStart(4, " ")}  ${row.path.padEnd(pathWidth)}  ${bar}`,
        );
      }
      if (s404.hard404 > 0) {
        out.push(
          p.dim(`  plus ${s404.hard404} properly hard 404s (status 404)`),
        );
      }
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
    out.push(
      p.dim(
        opts.statsFile && !opts.logFile
          ? "No access log supplied — add --log <file> for the raw-log split."
          : "Raw Caddy access log was empty or unreadable.",
      ),
    );
  }

  return out.join("\n");
}

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));

  /* Offline mode: read fixtures from disk instead of SSH, so the
     classification can be exercised with synthetic traffic. */
  const offline = Boolean(opts.logFile || opts.statsFile);
  let sections: Record<string, string>;

  if (offline) {
    sections = {};
    if (opts.statsFile) {
      sections[SECTION_PRIMARY] = await Bun.file(opts.statsFile).text();
    }
    if (opts.logFile) {
      sections[SECTION_LOG] = await Bun.file(opts.logFile).text();
    }
  } else {
    const { cmd } = buildRemoteCommand(opts);
    sections = splitSections(await fetchRemoteData(opts.host, cmd));
  }

  const primary = parseStatsJson(sections[SECTION_PRIMARY]);
  const hourly = parseStatsJson(sections[SECTION_HOURLY]);
  const raw = opts.noRaw
    ? null
    : analyzeRawLog(sections[SECTION_LOG], opts.limit);

  if (opts.json) {
    console.log(
      JSON.stringify(
        {
          host: offline ? "offline" : opts.host,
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
