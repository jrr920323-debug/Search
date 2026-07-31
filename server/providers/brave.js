const { fetchJson } = require("../http");
const { cleanText } = require("../text");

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
    // Brave labels each web result with `family_friendly`, and it is accurate
    // enough to distinguish adult sites from articles *about* adult topics.
    // Map it so explicit hits get the same blur treatment as other sources.
    return (data?.web?.results || []).map((item) => ({
      type: "web",
      title: cleanText(item.title),
      url: item.url,
      snippet: cleanText(item.description),
      source: "Brave",
      nsfw: item.family_friendly === false,
    }));
  }

  // Brave's image and video endpoints honor `safesearch` on the request but,
  // unlike web, return no per-result maturity field. So with Safe Mode off we
  // genuinely cannot tell which individual results are explicit. Rather than
  // guess — blanket-blurring would hide innocuous results, blanket-clearing
  // would silently unblur explicit ones — results are marked `unrated` and the
  // UI says plainly that this source's media carries no maturity label.
  if (category === "images") {
    return (data?.results || []).map((item) => ({
      type: "image",
      title: cleanText(item.title),
      url: item.url,
      imageUrl: item.thumbnail?.src || item.properties?.url,
      source: "Brave",
      unrated: !safe,
    }));
  }

  if (category === "videos") {
    return (data?.results || []).map((item) => ({
      type: "video",
      title: cleanText(item.title),
      url: item.url,
      thumbnailUrl: item.thumbnail?.src,
      duration: item.video?.duration,
      source: "Brave",
      unrated: !safe,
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
