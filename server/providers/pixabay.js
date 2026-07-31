const { fetchJson } = require("../http");

const API_KEY = process.env.PIXABAY_API_KEY;

async function search({ query, safe, category }) {
  if (category === "images") {
    const params = new URLSearchParams({
      key: API_KEY,
      q: query,
      safesearch: safe ? "true" : "false",
      per_page: "20",
    });
    const data = await fetchJson(`https://pixabay.com/api/?${params.toString()}`);
    return (data?.hits || []).map((item) => ({
      type: "image",
      title: item.tags || query,
      url: item.pageURL,
      imageUrl: item.webformatURL,
      source: "Pixabay",
      attribution: item.user,
    }));
  }

  if (category === "videos") {
    const params = new URLSearchParams({
      key: API_KEY,
      q: query,
      safesearch: safe ? "true" : "false",
      per_page: "20",
    });
    const data = await fetchJson(`https://pixabay.com/api/videos/?${params.toString()}`);
    return (data?.hits || []).map((item) => ({
      type: "video",
      title: item.tags || query,
      url: item.pageURL,
      thumbnailUrl: item.videos?.tiny?.thumbnail,
      duration: item.duration,
      source: "Pixabay",
    }));
  }

  return [];
}

module.exports = {
  id: "pixabay",
  name: "Pixabay",
  categories: ["images", "videos"],
  requiresKey: true,
  isConfigured: () => Boolean(API_KEY),
  search,
};
