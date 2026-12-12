import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { GoogleAuth } from "google-auth-library";

const BASE = "https://jobradar-deutschland.pages.dev";
const JOBS_API = BASE + "/api/jobs";
const STATE_PATH = "indexing-state.json";
const credentialsText = process.env.GOOGLE_INDEXING_SERVICE_ACCOUNT_JSON;

if (!credentialsText) throw new Error("Missing GitHub secret GOOGLE_INDEXING_SERVICE_ACCOUNT_JSON.");

const credentials = JSON.parse(credentialsText);
const auth = new GoogleAuth({
  credentials,
  scopes: ["https://www.googleapis.com/auth/indexing"]
});
const client = await auth.getClient();

async function googleNotify(url, type) {
  await client.request({
    url: "https://indexing.googleapis.com/v3/urlNotifications:publish",
    method: "POST",
    data: { url, type },
    headers: { "content-type": "application/json" }
  });
}

const response = await fetch(JOBS_API, { headers: { accept: "application/json" } });
if (!response.ok) throw new Error(`JobRadar API returned HTTP ${response.status}`);
const payload = await response.json();
if (!Array.isArray(payload.jobs)) throw new Error("JobRadar API response did not contain a jobs array.");

// The public sitemap is the complete URL inventory. Supplement API records with
// any live listing pages that are not returned by the current jobs API.
const sitemapResponse = await fetch(BASE + "/sitemap.xml");
if (!sitemapResponse.ok) throw new Error(`JobRadar sitemap returned HTTP ${sitemapResponse.status}`);
const sitemapXml = await sitemapResponse.text();
const jobsById = new Map(payload.jobs.map(job => [String(job?.id ?? "").trim(), job]));
let sitemapOnly = 0;
for (const match of sitemapXml.matchAll(/<loc>\\s*(https?:[^<]+?)\\s*<\\/loc>/gi)) {
  let parsed;
  try { parsed = new URL(match[1]); } catch { continue; }
  if (parsed.origin !== BASE || !parsed.pathname.startsWith("/stellenangebot/")) continue;
  const segment = parsed.pathname.slice("/stellenangebot/".length);
  if (!segment || segment.includes("/")) continue;
  let id;
  try { id = decodeURIComponent(segment); } catch { continue; }
  if (!jobsById.has(id)) {
    jobsById.set(id, { id, title: id, description: "", company: "", location: "" });
    sitemapOnly++;
  }
}
const allJobs = [...jobsById.values()];
console.log(`JobRadar URL inventory: ${payload.jobs.length} API jobs + ${sitemapOnly} sitemap-only listing pages.`);

let previous = {};
try { previous = JSON.parse(await readFile(STATE_PATH, "utf8")); } catch {}
const next = {};
const activeUrls = new Set();

let updated = 0, unchanged = 0, deleted = 0, failed = 0;
for (const job of allJobs) {
  // JobRadar contains both numeric IDs and slug-based listing IDs.
  // Keep the API's actual path segment instead of coercing slugs to Number.
  const id = String(job?.id ?? "").trim();
  if (!id || !/^[A-Za-z0-9_-]+$/.test(id)) {
    console.warn("Skipping job with missing or unsafe listing ID.");
    continue;
  }
  const url = `${BASE}/stellenangebot/${encodeURIComponent(id)}`;
  activeUrls.add(url);
  const fingerprint = createHash("sha256").update(JSON.stringify({
    title: job.title ?? "",
    company: job.company ?? "",
    location: job.location ?? "",
    employment_type: job.employment_type ?? "",
    category: job.category ?? "",
    description: job.description ?? "",
    published_at: job.published_at ?? ""
  })).digest("hex");

  if (previous[id]?.active && previous[id]?.fingerprint === fingerprint) {
    next[id] = { url, fingerprint, active: true };
    unchanged++;
    continue;
  }

  try {
    await googleNotify(url, "URL_UPDATED");
    next[id] = { url, fingerprint, active: true };
    updated++;
    console.log(`Google accepted notification: URL_UPDATED ${url}`);
  } catch (error) {
    failed++;
    console.error(`Google notification failed for ${url}: ${error.message}`);
    if (previous[id]) next[id] = previous[id];
  }
}

for (const [id, old] of Object.entries(previous)) {
  if (old.active && old.url && !activeUrls.has(old.url)) {
    try {
      await googleNotify(old.url, "URL_DELETED");
      next[id] = { ...old, active: false };
      deleted++;
      console.log(`Google accepted notification: URL_DELETED ${old.url}`);
    } catch (error) {
      failed++;
      console.error(`Google deletion notification failed for ${old.url}: ${error.message}`);
      next[id] = old;
    }
  } else if (!next[id] && !old.active) {
    next[id] = old;
  }
}

await writeFile(STATE_PATH, JSON.stringify(next, null, 2) + "\\n");
console.log(`Finished. Listing URLs: ${allJobs.length}; accepted update notifications: ${updated}; accepted delete notifications: ${deleted}; unchanged: ${unchanged}; failed: ${failed}.`);
if (failed > 0) process.exitCode = 1;
