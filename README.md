# OmniSearch

A universal search aggregator: one search box that fans out to multiple
search engines in parallel and merges the results into three tabs —
**Web**, **Images**, and **Videos**.

## Safe Mode

Safe Mode is **on by default**. It maps directly onto each engine's own
native safe-search parameter (Google `safe=active`, Bing `safeSearch=Strict`,
Brave `safesearch=strict`, DuckDuckGo `kp=1`, Pixabay/Openverse
`safesearch`/`mature`, YouTube `safeSearch=strict`). Turning it off relaxes
those same parameters so engines that support explicit/mature content
(NSFW) will include it — the app doesn't run its own adult content index,
it just passes the toggle through to engines that already support it, the
same way their own websites do. Images/videos an engine flags as mature are
shown blurred with a click-to-reveal when Safe Mode is off, and a banner
reminds you it's off.

## Quick start

```bash
npm install
cp .env.example .env   # optional — add API keys to unlock more engines
npm start
```

Then open http://localhost:3000.

**Zero configuration required.** DuckDuckGo, Wikipedia, and Openverse work
with no API key at all, so search works out of the box. Every other engine
activates automatically the moment you add its key to `.env` — no code
changes needed.

## Engines

| Engine | Categories | API key needed? |
| --- | --- | --- |
| DuckDuckGo | Web | No |
| Wikipedia | Web | No |
| Openverse | Images | No |
| Google Programmable Search | Web, Images | Yes (`GOOGLE_API_KEY` + `GOOGLE_CX`) |
| Bing Search | Web, Images, Videos | Yes (`BING_API_KEY`) |
| Brave Search | Web, Images, Videos | Yes (`BRAVE_API_KEY`) |
| Pexels | Images, Videos | Yes (`PEXELS_API_KEY`) |
| Pixabay | Images, Videos | Yes (`PIXABAY_API_KEY`) |
| YouTube | Videos | Yes (`YOUTUBE_API_KEY`) |

See `.env.example` for where to get each key. The footer of the app also
shows which engines are currently active (key present) vs. inactive.

## How it works

- `server/providers/*.js` — one module per engine. Each exports
  `{ id, name, categories, requiresKey, isConfigured, search }`. `search`
  takes `{ query, safe, category }` and returns a flat array of result
  items for that category.
- `server/aggregate.js` — fans a query out to every configured provider for
  a category with `Promise.allSettled` (so one slow/broken engine never
  breaks the rest), round-robin interleaves the results so no single engine
  dominates, and dedupes by URL.
- `server/index.js` — Express app exposing:
  - `GET /api/search?q=<query>&safe=<true|false>&category=<web|images|videos>`
    — omit `category` to get all three at once.
  - `GET /api/providers` — which engines are configured/active.
- `public/` — a plain HTML/CSS/JS frontend (no build step) with the search
  bar, Safe Mode toggle, and Web/Images/Videos tabs.

## Adding another engine

Drop a new file in `server/providers/`, following the same shape as the
existing ones, and add it to the list in `server/providers/index.js`.
That's the entire integration surface — the aggregator, API, and frontend
all pick it up automatically.
