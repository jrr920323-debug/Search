const { fetchJson } = require("../http");
const { cleanText } = require("../text");

// Adult video source, via the platform's public webmaster API — a sanctioned,
// documented JSON endpoint intended for exactly this kind of syndication. No
// key, no scraping, and no bot-protection circumvention, which makes it far
// more stable than scraping a tube site's markup.
//
// SAFETY CONTRACT: this provider is adult-only and returns nothing at all
// when Safe Mode is on. It is the one provider whose entire output is gated
// on the toggle, so the check is first and unconditional. Results link out
// to the source platform rather than rehosting, keeping moderation and
// content-provenance responsibility with the platform that staffs for it.
async function search({ query, safe }) {
  if (safe) return [];

  const params = new URLSearchParams({
    data: "redtube.Videos.searchVideos",
    output: "json",
    search: query,
    thumbsize: "medium",
  });

  const data = await fetchJson(`https://api.redtube.com/?${params.toString()}`);
  const videos = data?.videos || [];

  return videos.slice(0, 15).map(({ video }) => ({
    type: "video",
    title: cleanText(video.title),
    url: video.url,
    thumbnailUrl: video.default_thumb || video.thumb,
    // The API reports duration pre-formatted as "MM:SS", not as a number.
    duration: video.duration,
    source: "RedTube",
    nsfw: true,
  }));
}

module.exports = {
  id: "redtube",
  name: "RedTube",
  categories: ["videos"],
  requiresKey: false,
  adultOnly: true,
  isConfigured: () => true,
  search,
};
