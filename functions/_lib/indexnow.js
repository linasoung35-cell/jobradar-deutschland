const INDEXNOW_KEY = "6521528013c90b949f6ffe74a59e1f6f";
const SITE = "https://jobradar-deutschland.pages.dev";

export async function notifyIndexNow(url, env, deleted = false) {
  try {
    const response = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: "jobradar-deutschland.pages.dev",
        key: INDEXNOW_KEY,
        keyLocation: SITE + "/" + INDEXNOW_KEY + ".txt",
        urlList: [url]
      })
    });
    if (!response.ok) console.error("IndexNow submission failed:", response.status, await response.text());
  } catch (error) {
    console.error("IndexNow submission failed:", error);
  }
}
