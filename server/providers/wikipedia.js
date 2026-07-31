const { fetchJson } = require("../http");

// Wikipedia has no adult content and no safe-search knob — it's always safe,
// so it's a good "always on" baseline web source regardless of the toggle.
async function search({ query }) {
  const params = new URLSearchParams({
    action: "query",
    list: "search",
    srsearch: query,
    format: "json",
    srlimit: "8",
    origin: "*",
  });
  const data = await fetchJson(`https://en.wikipedia.org/w/api.php?${params.toString()}`);
  const hits = data?.query?.search || [];

  return hits.map((hit) => ({
    type: "web",
    title: stripHtml(hit.title),
    url: `https://en.wikipedia.org/wiki/${encodeURIComponent(hit.title.replace(/ /g, "_"))}`,
    snippet: stripHtml(hit.snippet),
    source: "Wikipedia",
  }));
}

function stripHtml(str = "") {
  return str.replace(/<[^>]+>/g, "");
}

module.exports = {
  id: "wikipedia",
  name: "Wikipedia",
  categories: ["web"],
  requiresKey: false,
  isConfigured: () => true,
  search,
};
