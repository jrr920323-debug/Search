const { fetchJson } = require("../http");

const API_KEY = process.env.YOUTUBE_API_KEY;

async function search({ query, safe }) {
  const params = new URLSearchParams({
    key: API_KEY,
    q: query,
    part: "snippet",
    type: "video",
    maxResults: "15",
    safeSearch: safe ? "strict" : "none",
  });
  const data = await fetchJson(`https://www.googleapis.com/youtube/v3/search?${params.toString()}`);
  const items = data?.items || [];

  return items.map((item) => ({
    type: "video",
    title: item.snippet?.title,
    url: `https://www.youtube.com/watch?v=${item.id?.videoId}`,
    thumbnailUrl: item.snippet?.thumbnails?.medium?.url,
    source: "YouTube",
    attribution: item.snippet?.channelTitle,
  }));
}

module.exports = {
  id: "youtube",
  name: "YouTube",
  categories: ["videos"],
  requiresKey: true,
  isConfigured: () => Boolean(API_KEY),
  search,
};
