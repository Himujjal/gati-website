#!/usr/bin/env bun
/**
 * check.ts — offline regression check for stats.ts AI/LLM vs. human split.
 *
 * Runs the real CLI against the synthetic fixtures (no SSH, no gati-01) and
 * asserts the classification numbers, so a change to BOT_MARKERS,
 * LLM_AGENT_MARKERS, or the llms.txt detection cannot silently reclassify
 * traffic. Exit code 1 on any mismatch.
 *
 *   bun stats-fixtures/check.ts
 */

const here = import.meta.dir;

const proc = Bun.spawn(
  [
    process.execPath,
    `${here}/../stats.ts`,
    "--log",
    `${here}/caddy-access.sample.jsonl`,
    "--stats",
    `${here}/gati-stats.sample.json`,
    "--json",
  ],
  { stdout: "pipe", stderr: "pipe" },
);

const [stdout, stderr, exitCode] = await Promise.all([
  new Response(proc.stdout).text(),
  new Response(proc.stderr).text(),
  proc.exited,
]);

if (exitCode !== 0) {
  console.error(`stats.ts failed (exit ${exitCode}):\n${stderr}`);
  process.exit(1);
}

type Report = {
  primary: { total: number } | null;
  raw: {
    totalRequests: number;
    countedViews: number;
    breakdown: Record<string, { views: number; uniqueIps: number }>;
    soft404: {
      requests: number;
      uniqueIps: number;
      byPath: { path: string; hits: number }[];
      hard404: number;
    };
    llm: {
      totalRequests: number;
      docRequests: number;
      pageRequests: number;
      uniqueIps: number;
      docFirstIps: number;
      docThenPagesIps: number;
      pageOnlyIps: number;
      docPaths: { path: string; hits: number }[];
      byAgent: { agent: string; requests: number }[];
      recentReads: { agent: string; path: string }[];
      referrals: {
        views: number;
        uniqueIps: number;
        taggedViews: number;
        taggedUniqueIps: number;
        bothSignals: number;
        bySource: { source: string; views: number }[];
      };
    };
  };
};

const report = JSON.parse(stdout) as Report;
const raw = report.raw;
const llm = raw.llm;
const soft404 = raw.soft404;

let failures = 0;

function check(label: string, actual: unknown, expected: unknown): void {
  if (Object.is(actual, expected)) {
    console.log(`  ok    ${label} = ${String(actual)}`);
    return;
  }
  failures++;
  console.log(`  FAIL  ${label}: expected ${String(expected)}, got ${String(actual)}`);
}

function agentCount(name: string): number {
  return llm.byAgent.find((a) => a.agent === name)?.requests ?? 0;
}

function docHits(path: string): number {
  return llm.docPaths.find((d) => d.path === path)?.hits ?? 0;
}

function soft404Hits(path: string): number {
  return soft404.byPath.find((d) => d.path === path)?.hits ?? 0;
}

console.log("fixture traffic (offline)");
check("total requests parsed", raw.totalRequests, 32);
check("humans: full browser loads", raw.breakdown.fullBrowser.views, 2);
check("humans: counted views", raw.countedViews, 4);

console.log("\nAI / LLM split");
check("AI manifest fetches", llm.docRequests, 9);
check("AI page reads", llm.pageRequests, 5);
check("AI requests total", llm.totalRequests, 14);
check("AI unique IPs", llm.uniqueIps, 6);
check("discovery: manifest first", llm.docFirstIps, 2);
check("discovery: manifest then pages", llm.docThenPagesIps, 1);
check("discovery: pages only", llm.pageOnlyIps, 6);
check("root hits attributed to AI agents", raw.breakdown.llmAgent.views, 3);
check("root hits left in the bot bucket", raw.breakdown.filteredBot.views, 4);

console.log("\nagents");
check("GPTBot", agentCount("GPTBot"), 4);
check("ClaudeBot", agentCount("ClaudeBot"), 3);
check("PerplexityBot", agentCount("PerplexityBot"), 2);
check("CCBot", agentCount("CCBot"), 2);
check("unlabeled manifest fetchers", agentCount("unlabeled client"), 3);

console.log("\nllms.txt manifests and false positives");
check("root /llms.txt hits", docHits("/llms.txt"), 4);
check("pricing manifest hits", docHits("/pricing/llms.txt"), 2);
check("Googlebot kept out of the AI bucket", agentCount("Googlebot"), 0);
check(
  "Googlebot /llms.txt request not counted as AI",
  llm.recentReads.some((r) => r.agent === "Googlebot"),
  false,
);

console.log("\nsoft 404s (document path served the HTML fallback)");
check("soft-404 requests", soft404.requests, 1);
check("soft-404 unique IPs", soft404.uniqueIps, 1);
check(
  "mangled manifest link reported as a soft 404",
  soft404Hits("/pricing/llms.txt](https://usegati.com/pricing/llms.txt"),
  1,
);
check(
  "mangled link did not inflate AI manifest fetches",
  llm.docRequests,
  9,
);
check(
  "mangled link not attributed to an AI client",
  llm.recentReads.some((r) =>
    r.path.includes("](https://usegati.com"),
  ),
  false,
);
check("hard 404s counted separately", soft404.hard404, 2);

console.log("\nAI referrals (humans from AI answers)");
check("referral visits", llm.referrals.views, 3);
check("visits proven by a utm_source tag", llm.referrals.taggedViews, 2);
check("tagged unique IPs", llm.referrals.taggedUniqueIps, 2);
check("visits carrying both signals", llm.referrals.bothSignals, 1);
check(
  "referral source",
  llm.referrals.bySource[0]?.source ?? "(none)",
  "ChatGPT",
);
check(
  "tag and referrer collapse into one row",
  llm.referrals.bySource.length,
  1,
);
// referrer-only 1 + tagged 2 − both 1 = 3: the visit with both signals is
// counted once, not twice.
check(
  "ChatGPT row counts each visit once",
  llm.referrals.bySource[0]?.views ?? 0,
  llm.referrals.views,
);

console.log("");
if (failures > 0) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("all checks passed");
