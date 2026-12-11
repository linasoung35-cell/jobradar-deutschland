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

let previous = {};
try { previous = JSON.parse(await readFile(STATE_PATH, "utf8")); } catch {}
const next = {};
const activeUrls = new Set();

let updated = 0, unchanged = 0, deleted = 0;
for (const job of payload.jobs) {
  const id = Number(job.id);
  if (!Number.isSafeInteger(id) || id <= 0) continue;
  const url = `${BASE}/stellenangebot/${id}`;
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

  if (previous[String(id)]?.active && previous[String(id)]?.fingerprint === fingerprint) {
    next[String(id)] = { url, fingerprint, active: true };
    unchanged++;
    continue;
  }

  try {
    await googleNotify(url, "URL_UPDATED");
    next[String(id)] = { url, fingerprint, active: true };
    updated++;
    console.log(`Google notified: URL_UPDATED ${url}`);
  } catch (error) {
    console.error(`Google notification failed for ${url}: ${error.message}`);
    if (previous[String(id)]) next[String(id)] = previous[String(id)];
  }
}

for (const [id, old] of Object.entries(previous)) {
  if (old.active && old.url && !activeUrls.has(old.url)) {
    try {
      await googleNotify(old.url, "URL_DELETED");
      next[id] = { ...old, active: false };
      deleted++;
      console.log(`Google notified: URL_DELETED ${old.url}`);
    } catch (error) {
      console.error(`Google deletion notification failed for ${old.url}: ${error.message}`);
      next[id] = old;
    }
  } else if (!next[id] && !old.active) {
    next[id] = old;
  }
}

await writeFile(STATE_PATH, JSON.stringify(next, null, 2) + "\n");
console.log(`Finished. Approved jobs: ${payload.jobs.length}; updated notifications: ${updated}; deleted notifications: ${deleted}; unchanged: ${unchanged}.`);
