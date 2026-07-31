const { fetchJson } = require("../http");

const API_KEY = process.env.PEXELS_API_KEY;

// Pexels' catalog is curated/stock and always safe-for-work — it has no
// safe-search knob because there's nothing NSFW to filter.
async function search({ query, category }) {
  if (category === "images") {
    const params = new URLSearchParams({ query, per_page: "15" });
    const data = await fetchJson(`https://api.pexels.com/v1/search?${params.toString()}`, {
      headers: { Authorization: API_KEY },
    });
    return (data?.photos || []).map((item) => ({
      type: "image",
      title: item.alt || query,
      url: item.url,
      imageUrl: item.src?.medium,
      source: "Pexels",
      attribution: item.photographer,
    }));
  }

  if (category === "videos") {
    const params = new URLSearchParams({ query, per_page: "15" });
    const data = await fetchJson(`https://api.pexels.com/videos/search?${params.toString()}`, {
      headers: { Authorization: API_KEY },
    });
    return (data?.videos || []).map((item) => ({
      type: "video",
      title: query,
      url: item.url,
      thumbnailUrl: item.image,
      duration: item.duration,
      source: "Pexels",
    }));
  }

  return [];
}

module.exports = {
  id: "pexels",
  name: "Pexels",
  categories: ["images", "videos"],
  requiresKey: true,
  isConfigured: () => Boolean(API_KEY),
  search,
};
