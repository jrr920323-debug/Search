const { fetchJson } = require("../http");
const { cleanText } = require("../text");

// Piped is an open API frontend for YouTube. It needs no API key, which
// makes it the fallback that keeps the Videos tab populated on a zero-key
// install. Public instances go up and down constantly, so we try them in
// order and take the first that actually returns results.
//
// SAFE MODE CAVEAT: the Piped search API exposes no safesearch parameter,
// so this provider cannot vary its output with the toggle. It is included
// in both modes because YouTube's platform policy already prohibits
// pornography, making the baseline broadly (not guaranteed) safe. Results
// are tagged `unfiltered: true` so the UI can be honest that this one
// source was not filtered. If you need a video source that genuinely
// honors Safe Mode, add a Bing/Brave/YouTube API key.
const INSTANCES = [
  "https://api.piped.private.coffee",
  "https://pipedapi.drgns.space",
  "https://pipedapi.ducks.party",
  "https://piped-api.lunar.icu",
  "https://pipedapi.kavin.rocks",
];

async function search({ query }) {
  const params = new URLSearchParams({ q: query, filter: "videos" });
  const errors = [];

  for (const base of INSTANCES) {
    try {
      const data = await fetchJson(`${base}/search?${params.toString()}`);
      const items = (data?.items || []).filter((i) => i.type === "stream" && i.url);
      if (items.length === 0) continue;

      return items.slice(0, 15).map((item) => ({
        type: "video",
        title: cleanText(item.title),
        // Piped returns site-relative watch paths; link to YouTube proper.
        url: `https://www.youtube.com${item.url}`,
        thumbnailUrl: item.thumbnail,
        duration: item.duration,
        source: "Piped",
        attribution: item.uploaderName,
        unfiltered: true,
      }));
    } catch (err) {
      errors.push(`${base}: ${err.message}`);
    }
  }

  throw new Error(`no Piped instance reachable (${errors.join("; ") || "all returned empty"})`);
}

module.exports = {
  id: "piped",
  name: "Piped",
  categories: ["videos"],
  requiresKey: false,
  isConfigured: () => true,
  search,
};
