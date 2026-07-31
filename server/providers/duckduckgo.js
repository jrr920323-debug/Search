const cheerio = require("cheerio");
const { fetchText } = require("../http");

// DuckDuckGo's key-less HTML endpoint. kp=1 forces SafeSearch strict,
// kp=-2 turns it off. This is the same toggle duckduckgo.com's own UI uses.
async function search({ query, safe }) {
  const params = new URLSearchParams({
    q: query,
    kp: safe ? "1" : "-2",
  });
  const html = await fetchText(`https://html.duckduckgo.com/html/?${params.toString()}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });

  // This is a scraped HTML endpoint, not an API, so DuckDuckGo may serve an
  // anti-bot challenge instead of results — especially from datacenter/cloud
  // IPs. Detect it and fail loudly; otherwise the provider silently reports
  // "0 results" and looks like the query simply matched nothing.
  if (html.includes("anomaly.js") || html.includes("anomaly-modal")) {
    throw new Error(
      "DuckDuckGo served an anti-bot challenge instead of results (common from cloud/datacenter IPs)"
    );
  }

  const $ = cheerio.load(html);
  const results = [];

  $(".result").each((_, el) => {
    const titleEl = $(el).find(".result__a").first();
    const title = titleEl.text().trim();
    let url = titleEl.attr("href") || "";
    const snippet = $(el).find(".result__snippet").text().trim();

    // DuckDuckGo's HTML endpoint wraps outbound links in a redirect that
    // carries the real target in the `uddg` query param.
    const match = url.match(/[?&]uddg=([^&]+)/);
    if (match) {
      url = decodeURIComponent(match[1]);
    }

    if (title && url) {
      results.push({
        type: "web",
        title,
        url,
        snippet,
        source: "DuckDuckGo",
      });
    }
  });

  return results.slice(0, 20);
}

module.exports = {
  id: "duckduckgo",
  name: "DuckDuckGo",
  categories: ["web"],
  requiresKey: false,
  isConfigured: () => true,
  search,
};
