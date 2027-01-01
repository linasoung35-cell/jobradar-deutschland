// API-free public sitemap and job page validation for JobRadar Deutschland.
const BASE = "https://jobradar-deutschland.pages.dev";
const sitemapUrl = BASE + "/sitemap.xml";
const sitemapResponse = await fetch(sitemapUrl, { headers: { accept: "application/xml,text/xml" } });
if (!sitemapResponse.ok) throw new Error("Sitemap returned HTTP " + sitemapResponse.status);
const sitemap = await sitemapResponse.text();
if (!sitemap.includes("<urlset") || !sitemap.includes("</urlset>")) {
  throw new Error("Live sitemap is not a valid URL-set document.");
}
const urls = [...sitemap.matchAll(/<loc>\s*([\s\S]*?)\s*<\/loc>/gi)]
  .map(match => match[1].trim().replaceAll("&amp;", "&"))
  .filter(url => url.startsWith(BASE + "/"));
if (!urls.length) throw new Error("No canonical JobRadar URLs found in the sitemap.");
let checked = 0;
let failed = 0;
for (const url of urls) {
  try {
    const response = await fetch(url, { redirect: "follow", headers: { accept: "text/html" } });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const html = await response.text();
    if (!html.toLowerCase().includes("<html")) throw new Error("Response is not HTML");
    checked++;
    console.log("PAGE_OK " + url);
  } catch (error) {
    failed++;
    console.error("PAGE_FAILED " + url + ": " + error.message);
  }
}
console.log("API_FREE_CHECK: no Google API authentication, Search Console calls or Indexing API notifications were used.");
console.log("RESULT: sitemap URLs=" + urls.length + "; pages checked=" + checked + "; failures=" + failed);
if (failed) process.exitCode = 1;
