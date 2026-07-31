const { fetchJson } = require("../http");

const API_KEY = process.env.GOOGLE_API_KEY;
const CX = process.env.GOOGLE_CX;

async function search({ query, safe, category }) {
  const params = new URLSearchParams({
    key: API_KEY,
    cx: CX,
    q: query,
    safe: safe ? "active" : "off",
    num: "10",
  });
  if (category === "images") {
    params.set("searchType", "image");
  }

  const data = await fetchJson(`https://www.googleapis.com/customsearch/v1?${params.toString()}`);
  const items = data?.items || [];

  if (category === "images") {
    return items.map((item) => ({
      type: "image",
      title: item.title,
      url: item.image?.contextLink || item.link,
      imageUrl: item.link,
      source: "Google",
    }));
  }

  return items.map((item) => ({
    type: "web",
    title: item.title,
    url: item.link,
    snippet: item.snippet,
    source: "Google",
  }));
}

module.exports = {
  id: "google",
  name: "Google",
  categories: ["web", "images"],
  requiresKey: true,
  isConfigured: () => Boolean(API_KEY && CX),
  search,
};
