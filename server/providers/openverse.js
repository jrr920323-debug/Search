const { fetchJson } = require("../http");

// Openverse indexes openly-licensed (CC) images and exposes a `mature`
// flag that includes/excludes explicit results — the same mechanism
// mainstream engines use for their safe-search toggle, just openly documented.
async function search({ query, safe }) {
  const params = new URLSearchParams({
    q: query,
    mature: safe ? "false" : "true",
    page_size: "20",
  });
  const data = await fetchJson(`https://api.openverse.org/v1/images/?${params.toString()}`);
  const results = data?.results || [];

  return results.map((item) => ({
    type: "image",
    title: item.title || query,
    url: item.foreign_landing_url || item.url,
    imageUrl: item.thumbnail || item.url,
    source: "Openverse",
    nsfw: !!item.mature,
    attribution: item.creator ? `${item.creator} (${item.license || "CC"})` : item.license,
  }));
}

module.exports = {
  id: "openverse",
  name: "Openverse",
  categories: ["images"],
  requiresKey: false,
  isConfigured: () => true,
  search,
};
