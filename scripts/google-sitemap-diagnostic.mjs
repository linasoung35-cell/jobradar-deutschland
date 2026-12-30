import { GoogleAuth } from "google-auth-library";

const BASE = "https://jobradar-deutschland.pages.dev";
const SITE = `${BASE}/`;
const SITEMAP_URL = `${BASE}/sitemap.xml`;

const auth = new GoogleAuth({
  scopes: ["https://www.googleapis.com/auth/webmasters"]
});
const client = await auth.getClient();

console.log("Read-only Google Search Console sitemap diagnostic");
console.log("Property:", SITE);
console.log("Target sitemap:", SITEMAP_URL);

try {
  const response = await client.request({
    url: `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE)}/sitemaps`,
    method: "GET"
  });

  const entries = response.data?.sitemap || [];
  console.log("Sitemaps returned by Google:", entries.length);

  const matching = entries.filter(entry =>
    entry.path === SITEMAP_URL ||
    entry.path === BASE + "/sitemap.xml" ||
    entry.path?.endsWith("/sitemap.xml")
  );

  if (matching.length === 0) {
    console.log("Google returned no sitemap entry matching /sitemap.xml.");
    console.log("All returned sitemap entries:");
    console.log(JSON.stringify(entries, null, 2));
  } else {
    for (const entry of matching) {
      console.log("Google sitemap record:");
      console.log(JSON.stringify({
        path: entry.path ?? null,
        type: entry.type ?? null,
        lastSubmitted: entry.lastSubmitted ?? null,
        lastDownloaded: entry.lastDownloaded ?? null,
        isPending: entry.isPending ?? null,
        isSitemapsIndex: entry.isSitemapsIndex ?? null,
        errors: entry.errors ?? null,
        warnings: entry.warnings ?? null
      }, null, 2));

      // If Google has left the sitemap pending for more than seven days,
      // submit it once more. The updated lastSubmitted value prevents hourly repeats.
      const lastSubmittedAt = Date.parse(entry.lastSubmitted || "");
      const stalePending = entry.isPending === true &&
        !entry.lastDownloaded &&
        Number.isFinite(lastSubmittedAt) &&
        Date.now() - lastSubmittedAt > 7 * 24 * 60 * 60 * 1000;
      if (stalePending) {
        const submit = await client.request({
          url: `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE)}/sitemaps/${encodeURIComponent(SITEMAP_URL)}`,
          method: "PUT"
        });
        console.log("SITEMAP_RESUBMIT_ACCEPTED:", submit.status, SITEMAP_URL);
      } else {
        console.log("SITEMAP_RESUBMIT_SKIPPED: sitemap is not pending beyond the seven-day threshold.");
      }
    }
  }
} catch (error) {
  console.error("Google Search Console sitemap API request failed.");
  console.error("Message:", error.message);
  if (error.response?.status) console.error("HTTP status:", error.response.status);
  if (error.response?.data) {
    console.error("Google API response:", JSON.stringify(error.response.data, null, 2));
  }
  process.exitCode = 1;
}
