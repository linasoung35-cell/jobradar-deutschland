import { GoogleAuth } from "google-auth-library";

const BASE = "https://jobradar-deutschland.pages.dev";
const SITE = BASE + "/";
const URLS = [
  BASE + "/stellenangebot/online-angebotsbetreuung",
  BASE + "/stellenangebot/verkaufsbetreuung-flexibel",
  ...["2","3","4","5"].map(id => BASE + "/stellenangebot/" + id)
];

const auth = new GoogleAuth({scopes:["https://www.googleapis.com/auth/webmasters"]});
const client = await auth.getClient();

console.log("READ-ONLY GOOGLE URL INSPECTION");
console.log("Property:", SITE);
for (const inspectionUrl of URLS) {
  try {
    const response = await client.request({
      url: "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect",
      method: "POST",
      data: {inspectionUrl, siteUrl:SITE, languageCode:"de-DE"}
    });
    const result = response.data?.inspectionResult || {};
    const index = result.indexStatusResult || {};
    const rich = result.richResultsResult || {};
    console.log(JSON.stringify({
      url: inspectionUrl,
      verdict:index.verdict ?? null,
      coverageState:index.coverageState ?? null,
      indexingState:index.indexingState ?? null,
      robotsTxtState:index.robotsTxtState ?? null,
      pageFetchState:index.pageFetchState ?? null,
      googleCanonical:index.googleCanonical ?? null,
      userCanonical:index.userCanonical ?? null,
      lastCrawlTime:index.lastCrawlTime ?? null,
      crawledAs:index.crawledAs ?? null,
      referringUrls:index.referringUrls ?? [],
      sitemap:index.sitemap ?? [],
      richResults:rich.detectedItems ?? []
    }));
  } catch (error) {
    console.log(JSON.stringify({
      url:inspectionUrl,
      inspectionError:error.message,
      httpStatus:error.response?.status ?? null,
      googleError:error.response?.data ?? null
    }));
  }
}
