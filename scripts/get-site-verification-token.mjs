import { GoogleAuth } from "google-auth-library";

const base = "https://jobradar-deutschland.pages.dev";
const auth = new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform", "https://www.googleapis.com/auth/siteverification"] });
const client = await auth.getClient();
const identity = await auth.getCredentials();
const response = await client.request({ url: "https://www.googleapis.com/siteVerification/v1/webResource", method: "GET" });
const resources = response.data?.items || [];
const site = resources.find(item => item.site?.type === "SITE" && String(item.site?.identifier || "").replace(/\/+$/, "") === base);
console.log("Authenticated service account:", identity.client_email);
console.log("Existing verified site:", Boolean(site), "Service account owner:", Boolean(site?.owners?.includes(identity.client_email)));
const tokenResponse = await client.request({
  url: "https://www.googleapis.com/siteVerification/v1/token",
  method: "POST",
  data: { site: { type: "SITE", identifier: base + "/" }, verificationMethod: "META" }
});
console.log("GOOGLE_SITE_VERIFICATION_META_TOKEN=" + tokenResponse.data.token);
