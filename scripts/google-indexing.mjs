// One-time re-notification after server-side SEO and canonical updates.
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { GoogleAuth } from "google-auth-library";

const BASE = "https://jobradar-deutschland.pages.dev";
const JOBS_API = BASE + "/api/jobs";
const STATE_PATH = "indexing-state.json";
// GitHub Actions authenticates through Workload Identity Federation (OIDC).
const auth = new GoogleAuth({
  scopes: [
    "https://www.googleapis.com/auth/cloud-platform",
    "https://www.googleapis.com/auth/indexing",
    "https://www.googleapis.com/auth/siteverification",
    "https://www.googleapis.com/auth/webmasters"
  ]
});
const client = await auth.getClient();
const SITE = `${BASE}/`;
const identity = await auth.getCredentials();
const serviceAccount = identity.client_email;
const resourcesResponse = await client.request({
  url: "https://www.googleapis.com/siteVerification/v1/webResource",
  method: "GET"
});
const resources = resourcesResponse.data?.items || [];
const ownedSite = resources.find(resource =>
  resource.site?.type === "SITE" &&
  String(resource.site?.identifier || "").replace(/\/+$/, "") === BASE
);
if (!ownedSite?.owners?.includes(serviceAccount)) {
  const token = (await readFile("google-site-verification-meta-token.txt", "utf8")).trim();
  let tokenPublished = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      const homepage = await fetch(BASE + "/", { cache: "no-store" });
      const html = homepage.ok ? await homepage.text() : "";
      if (html.includes(`name="google-site-verification" content="${token}"`)) {
        tokenPublished = true;
        break;
      }
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 5000));
  }
  if (!tokenPublished) throw new Error("Google META verification token is not publicly visible on the JobRadar homepage.");
  const verified = await client.request({
    url: "https://www.googleapis.com/siteVerification/v1/webResource?verificationMethod=META",
    method: "POST",
    data: { site: { type: "SITE", identifier: SITE } }
  });
  if (!verified.data?.owners?.includes(serviceAccount)) {
    throw new Error("Google Site Verification API did not confirm the indexing service account as an owner.");
  }
  console.log("Google Search Console ownership verified for: " + serviceAccount);
} else {
  console.log("Google Search Console ownership already verified for: " + serviceAccount);
}

// Site Verification ownership and Search Console property registration are separate.
// Ensure the verified JobRadar URL-prefix property is actually present in Search Console.
const searchConsoleSites = await client.request({
  url: "https://searchconsole.googleapis.com/webmasters/v3/sites",
  method: "GET"
});
const registeredSites = searchConsoleSites.data?.siteEntry || [];
const registeredJobRadar = registeredSites.find(entry => entry.siteUrl === SITE);
if (!registeredJobRadar) {
  await client.request({
    url: `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE)}`,
    method: "PUT"
  });
  console.log("Search Console property registration requested for JobRadar: " + SITE);
} else {
  console.log("Search Console property already present for JobRadar: " +
    registeredJobRadar.siteUrl + " (" + registeredJobRadar.permissionLevel + ")");
}
// Re-read the property list after registration. URL Inspection requires an owner
// or full-user permission; merely adding a property is not proof of access.
const verifiedSitesResponse = await client.request({
  url: "https://searchconsole.googleapis.com/webmasters/v3/sites",
  method: "GET"
});
const verifiedJobRadar = (verifiedSitesResponse.data?.siteEntry || [])
  .find(entry => entry.siteUrl === SITE);
const permission = verifiedJobRadar?.permissionLevel || "missing";
console.log("JobRadar Search Console permission for service account: " + permission);
if (!["siteOwner", "siteFullUser"].includes(permission)) {
  throw new Error("JobRadar Search Console permission is insufficient for URL Inspection. " +
    "Expected siteOwner or siteFullUser; received: " + permission);
}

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
for (const match of sitemapXml.matchAll(/<loc>\s*(https?:[^<]+?)\s*<\/loc>/gi)) {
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
const next = Object.fromEntries(Object.entries(previous).filter(([, old]) => !old.url?.startsWith(BASE + "/")));
const activeUrls = new Set();

let updated = 0, unchanged = 0, failed = 0;
for (const job of allJobs) {
  // JobRadar contains both numeric IDs and slug-based listing IDs.
  // Keep the API's actual path segment instead of coercing slugs to Number.
  const id = String(job?.id ?? "").trim();
  if (!id || !/^[A-Za-z0-9_-]+$/.test(id)) {
    console.warn("Skipping job with missing or unsafe listing ID.");
    continue;
  }
  const url = job.url || `${BASE}/stellenangebot/${encodeURIComponent(id)}`;
  activeUrls.add(url);
  const fingerprint = createHash("sha256").update(JSON.stringify({
    seoMetaVersion: "jobradar-meta-title-and-description-v3",
    sourceFingerprint: job.fingerprint ?? "",
    title: job.title ?? "",
    company: job.company ?? "",
    location: job.location ?? "",
    employment_type: job.employment_type ?? "",
    category: job.category ?? "",
    description: job.description ?? "",
    published_at: job.published_at ?? ""
  })).digest("hex");

  const oldEntry = previous[id];
  const sameContent = oldEntry?.active && oldEntry?.fingerprint === fingerprint;
  const lastNotifiedAt = oldEntry?.lastNotifiedAt ? Date.parse(oldEntry.lastNotifiedAt) : 0;
  const retryDue = !lastNotifiedAt || !Number.isFinite(lastNotifiedAt) ||
    Date.now() - lastNotifiedAt >= 24 * 60 * 60 * 1000;

  // Re-notify unchanged JobPosting URLs at most once per 24 hours. Google may
  // accept a notification without having crawled or indexed the page yet.
  if (sameContent && !retryDue) {
    next[id] = oldEntry;
    unchanged++;
    continue;
  }

  try {
    await googleNotify(url, "URL_UPDATED");
    next[id] = {
      url,
      fingerprint,
      active: true,
      lastNotifiedAt: new Date().toISOString()
    };
    updated++;
    console.log(`Google accepted notification: URL_UPDATED ${url}` +
      (sameContent ? " (24-hour retry)" : ""));
  } catch (error) {
    failed++;
    console.error(`Google notification failed for ${url}: ${error.message}`);
    if (oldEntry) next[id] = oldEntry;
  }
}

// Never tell Google that a listing was deleted merely because it is
// temporarily absent from the API or sitemap. Missing inventory is not proof
// that an active job was removed; preserve prior state and leave the URL alone.
for (const [id, old] of Object.entries(previous)) {
  if (!next[id]) {
    next[id] = old;
    if (old.active && old.url?.startsWith(BASE + "/") && !activeUrls.has(old.url)) {
      console.warn(`Preserving previously active URL without sending URL_DELETED: ${old.url}`);
    }
  }
}

await writeFile(STATE_PATH, JSON.stringify(next, null, 2) + "\n");
// Search Console API is managed in Google Cloud; do not attempt to enable it on every run.

// Read Google's current index status for every submitted listing where the URL Inspection API is available.
let inspected = 0;
for (const job of allJobs) {
  const id = String(job?.id ?? "").trim();
  if (!id) continue;
  const url = job.url || `${BASE}/stellenangebot/${encodeURIComponent(id)}`;
  const siteUrl = SITE;
  try {
    const result = await client.request({
      url: "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect",
      method: "POST",
      data: { inspectionUrl: url, siteUrl }
    });
    const status = result.data?.inspectionResult?.indexStatusResult || {};
    console.log(`Google index status: ${url} | ${status.verdict || "unknown"} | ${status.coverageState || "no coverage state"} | last crawl: ${status.lastCrawlTime || "not available"}`);
    inspected++;
  } catch (error) {
    console.error(`Google URL Inspection failed for ${url} (property ${siteUrl}): ${error.message}`);
    // One property's inspection failure must not hide results for other properties.
    continue;
  }
}
console.log(`Google URL Inspection results: ${inspected} of ${allJobs.length} listing URLs.`);

console.log(`Finished. Listing URLs: ${allJobs.length}; accepted update notifications: ${updated}; delete notifications: disabled; unchanged: ${unchanged}; failed: ${failed}.`);
if (failed > 0) process.exitCode = 1;
