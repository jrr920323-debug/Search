const { fetchJson } = require("../http");

const API_KEY = process.env.BING_API_KEY;

const ENDPOINTS = {
  web: "https://api.bing.microsoft.com/v7.0/search",
  images: "https://api.bing.microsoft.com/v7.0/images/search",
  videos: "https://api.bing.microsoft.com/v7.0/videos/search",
};

async function search({ query, safe, category }) {
  const endpoint = ENDPOINTS[category];
  if (!endpoint) return [];

  const params = new URLSearchParams({
    q: query,
    safeSearch: safe ? "Strict" : "Off",
    count: "12",
  });

  const data = await fetchJson(`${endpoint}?${params.toString()}`, {
    headers: { "Ocp-Apim-Subscription-Key": API_KEY },
  });

  if (category === "web") {
    return (data?.webPages?.value || []).map((item) => ({
      type: "web",
      title: item.name,
      url: item.url,
      snippet: item.snippet,
      source: "Bing",
    }));
  }

  if (category === "images") {
    return (data?.value || []).map((item) => ({
      type: "image",
      title: item.name,
      url: item.hostPageUrl,
      imageUrl: item.thumbnailUrl || item.contentUrl,
      source: "Bing",
    }));
  }

  if (category === "videos") {
    return (data?.value || []).map((item) => ({
      type: "video",
      title: item.name,
      url: item.contentUrl,
      thumbnailUrl: item.thumbnailUrl,
      duration: item.duration,
      source: "Bing",
    }));
  }

  return [];
}

module.exports = {
  id: "bing",
  name: "Bing",
  categories: ["web", "images", "videos"],
  requiresKey: true,
  isConfigured: () => Boolean(API_KEY),
  search,
};
