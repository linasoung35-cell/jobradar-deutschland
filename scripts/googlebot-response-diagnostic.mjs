import { createHash } from "node:crypto";

const BASE = "https://jobradar-deutschland.pages.dev";
const paths = [
  "/robots.txt",
  "/sitemap.xml",
  "/",
  "/stellenangebote",
  "/stellenangebot/online-angebotsbetreuung",
  "/stellenangebot/2",
  "/stellenangebot/3",
  "/stellenangebot/4",
  "/stellenangebot/5",
  "/stellenangebot/6"
];
const agents = {
  browser: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
  googlebot: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  googlebotSmartphone: "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"
};

const requiredJobLinks = [
  "/stellenangebot/online-angebotsbetreuung",
  "/stellenangebot/2",
  "/stellenangebot/3",
  "/stellenangebot/4",
  "/stellenangebot/5",
  "/stellenangebot/6"
];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

console.log("JobRadar live response comparison — no Search Console requests");
for (const path of paths) {
  console.log("\nPATH", path);
  const results = [];
  for (const [label, userAgent] of Object.entries(agents)) {
    try {
      let response, body;
      const attempts = path === "/stellenangebote" && label === "browser" ? 12 : 1;
      for (let attempt = 0; attempt < attempts; attempt++) {
        response = await fetch(BASE + path, {
          redirect: "manual",
          headers: { "user-agent": userAgent, "accept": path.endsWith(".xml") ? "application/xml,text/xml,*/*" : "*/*" }
        });
        body = await response.text();
        const ready = path !== "/stellenangebote" || requiredJobLinks.every(url => body.includes(`href="${url}"`));
        if (ready || attempt === attempts - 1) break;
        console.log(`Waiting for Cloudflare Pages deployment of ${path} (attempt ${attempt + 1}/${attempts})`);
        await sleep(5000);
      }
      const headers = response.headers;
      const result = {
        agent: label,
        hasAllJobLinks: path === "/" || path === "/stellenangebote" ? requiredJobLinks.every((url) => body.includes(`href="${url}"`)) : undefined,
        status: response.status,
        redirected: response.status >= 300 && response.status < 400,
        location: headers.get("location"),
        contentType: headers.get("content-type"),
        contentLength: headers.get("content-length"),
        xRobotsTag: headers.get("x-robots-tag"),
        cacheStatus: headers.get("cf-cache-status"),
        server: headers.get("server"),
        bodyBytes: Buffer.byteLength(body),
        sha256: createHash("sha256").update(body).digest("hex"),
        bodyStart: body.slice(0, 100).replace(/\s+/g, " ")
      };
      if (path === "/sitemap.xml") {
        result.urlCount = (body.match(/<loc>/g) || []).length;
        result.hasUrlset = /<urlset[\s>]/i.test(body);
        result.hasSitemapLoc = body.includes(BASE + "/stellenangebot/");
      }
      if (path === "/robots.txt") {
        result.hasSitemapDirective = /^Sitemap:\s*https:\/\/jobradar-deutschland\.pages\.dev\/sitemap\.xml\s*$/im.test(body);
      }
      if (path.startsWith("/stellenangebot/")) {
        result.hasSelfCanonical = body.includes('<link rel="canonical" href="' + BASE + path + '"');
        result.hasJobPosting = body.includes('"@type":"JobPosting"') || body.includes('"@type": "JobPosting"');
        result.hasNoindex = /<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(body);
      }
      results.push(result);
    } catch (error) {
      results.push({ agent: label, error: error.message });
    }
  }
  for (const result of results) console.log(JSON.stringify(result));
  const hashes = [...new Set(results.filter(r => r.sha256).map(r => r.sha256))];
  if (hashes.length > 1 && path !== "/" && path !== "/stellenangebote") throw new Error(`Response body differs by User-Agent on ${path}`);
  if (results.some(r => r.error || r.status !== 200)) throw new Error(`Non-200 response on ${path}`);
  if (path === "/sitemap.xml" && results.some(r => r.urlCount !== 8 || !r.hasUrlset || !r.hasSitemapLoc)) {
    throw new Error("Sitemap is missing expected URLs or has invalid XML structure");
  }
  if ((path === "/" || path === "/stellenangebote") && results.some(r => !r.hasAllJobLinks)) {
    throw new Error(`${path} is missing one or more crawlable links to the six job pages`);
  }
  if (path.startsWith("/stellenangebot/") && results.some(r => !r.hasSelfCanonical || !r.hasJobPosting || r.hasNoindex)) {
    throw new Error(`Job page SEO validation failed on ${path}`);
  }
  if (hashes.length === 1) console.log("PASS: body identical across tested User-Agents");
  else if (path === "/" || path === "/stellenangebote") console.log(`PASS: crawlable job links are present for all User-Agents on ${path}; dynamic content is excluded from byte-for-byte comparison`);

}
