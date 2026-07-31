const { fetchJson } = require("../http");

const API_KEY = process.env.BRAVE_API_KEY;

const ENDPOINTS = {
  web: "https://api.search.brave.com/res/v1/web/search",
  images: "https://api.search.brave.com/res/v1/images/search",
  videos: "https://api.search.brave.com/res/v1/videos/search",
};

async function search({ query, safe, category }) {
  const endpoint = ENDPOINTS[category];
  if (!endpoint) return [];

  const params = new URLSearchParams({
    q: query,
    safesearch: safe ? "strict" : "off",
    count: "12",
  });

  const data = await fetchJson(`${endpoint}?${params.toString()}`, {
    headers: {
      Accept: "application/json",
      "X-Subscription-Token": API_KEY,
    },
  });

  if (category === "web") {
    return (data?.web?.results || []).map((item) => ({
      type: "web",
      title: item.title,
      url: item.url,
      snippet: item.description,
      source: "Brave",
    }));
  }

  if (category === "images") {
    return (data?.results || []).map((item) => ({
      type: "image",
      title: item.title,
      url: item.url,
      imageUrl: item.thumbnail?.src || item.properties?.url,
      source: "Brave",
    }));
  }

  if (category === "videos") {
    return (data?.results || []).map((item) => ({
      type: "video",
      title: item.title,
      url: item.url,
      thumbnailUrl: item.thumbnail?.src,
      duration: item.video?.duration,
      source: "Brave",
    }));
  }

  return [];
}

module.exports = {
  id: "brave",
  name: "Brave",
  categories: ["web", "images", "videos"],
  requiresKey: true,
  isConfigured: () => Boolean(API_KEY),
  search,
};
