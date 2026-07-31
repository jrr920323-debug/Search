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

### Adult content and the age gate

One provider (RedTube) is **adult-only**: it returns nothing whatsoever when
Safe Mode is on, and is the only source whose entire output is gated on the
toggle. It uses the platform's public webmaster API — a documented JSON
endpoint intended for syndication — rather than scraping, so there's no
markup to break and no bot protection to work around. Results link out to
the source platform rather than being rehosted, which keeps moderation and
content-provenance responsibility with the platform that staffs for it.

Turning Safe Mode off is gated behind an **18+ confirmation dialog**. The
toggle is held in the safe position until the gate is satisfied, so
cancelling or dismissing the dialog can never leave adult sources enabled.
The confirmation persists across reloads and can be withdrawn with the
"Re-enable" button in the warning banner, which re-arms the gate. Turning
Safe Mode back on is never gated.

This is deliberately a client-side gate — it satisfies the "confirm you are
of age" pattern but it is **not** the "highly effective age assurance"
required by the UK Online Safety Act, nor the verification mandated by the
US state laws (Texas HB1181 and roughly twenty similar statutes) that apply
where adult material is a significant share of a site's content. If you
deploy this publicly with adult sources enabled, check whether those regimes
reach you and swap in real verification if so.

### Unrated media results

Brave honors the safesearch parameter on every category, but only its **web**
results carry a per-result `family_friendly` label. Its image and video
endpoints return no maturity field at all, so with Safe Mode off there is no
way to tell which individual media results are explicit.

Rather than guess — blanket-blurring would hide innocuous results, and
blanket-clearing would silently unblur explicit ones — those results are
marked `unrated` and the UI states plainly that media from that source is
shown unblurred. This means the blur behaviour is deliberately inconsistent
by source: the adult provider's results always blur because it knows they're
adult, Brave's web results blur when `family_friendly` is false, and Brave's
media results never blur because nothing tells us which ones should.

**One engine cannot honor the toggle:** Piped (the key-less video source)
exposes no safesearch parameter, so its results are never filtered either
way. They're marked `unfiltered` in the API and the UI prints a notice
naming the source when Safe Mode is on, rather than implying everything on
screen was filtered. Piped is still included in Safe Mode because YouTube's
platform policy already prohibits pornography — broadly safe, not
guaranteed. For a video source that genuinely honors the toggle, add a
Bing, Brave, or YouTube key.

## Quick start

```bash
npm install
cp .env.example .env   # optional — add API keys to unlock more engines
npm start
```

Then open http://localhost:3000.

**Zero configuration required.** Wikipedia (web), Openverse (images), and
Piped (videos) need no API key, so all three tabs return results out of the
box. Every other engine activates automatically the moment you add its key
to `.env` — no code changes needed.

Two caveats on the key-less engines, both known and both visible in the UI
rather than silent:

- **DuckDuckGo** has no public API, so this provider scrapes the HTML
  endpoint. DuckDuckGo frequently answers cloud/datacenter IPs with an
  anti-bot challenge instead of results — it returned nothing from the
  environment this was built in. The provider detects the challenge and
  reports it as an error in the `errors` array instead of pretending the
  query matched nothing. It may work fine from a residential IP. For
  reliable general web search, add a Google, Bing, or Brave key.
- **Piped** runs on volunteer public instances that go up and down. The
  provider tries a list of them in order and uses the first that responds;
  if all are down, the Videos tab falls back to whichever keyed engines you
  have configured.

## Tests

```bash
npm test
```

Runs on Node's built-in test runner — no test framework dependency. The
suite never touches the network: the aggregator takes an injectable provider
list, and the safety tests replace `global.fetch` with a tripwire that fails
the test if anything tries to make a request.

The tests that matter most pin the **adult-content contract**: that the
adult provider returns nothing with Safe Mode on, short-circuits *before*
reaching the network, stays silent through the aggregator, and flags its
results `nsfw` so the UI blurs them. Those are the assertions to keep green
if you refactor anything in this area.

The rest cover merge behavior (round-robin interleaving, URL dedupe
including trailing-slash/case variants, one failing engine never taking down
the others) and request validation (missing/over-long query, unknown
category, rate-limit enforcement).

## Rate limiting

`/api/search` fans out to every configured engine, so a single request spends
third-party quota across several APIs. It is limited separately and more
tightly than the metadata routes — 30 searches per IP per minute by default,
with all `/api/` traffic capped at 300 per 15 minutes. Static assets are not
limited. Both limits are configurable via `.env`.

If you run behind a reverse proxy, set `TRUST_PROXY` to the number of proxies
in front of the app, otherwise every request appears to come from the proxy
and the limiter treats the whole internet as one client. Do not set it higher
than your real proxy count — an inflated value lets clients spoof
`X-Forwarded-For` and walk past the limiter.

## Engines

| Engine | Categories | API key needed? |
| --- | --- | --- |
| Wikipedia | Web | No |
| Openverse | Images | No |
| Piped (YouTube) | Videos | No — but no safesearch support |
| RedTube | Videos | No — **adult only**, silent unless Safe Mode is off |
| DuckDuckGo | Web | No — but often blocked by anti-bot challenge |
| Google Programmable Search | Web, Images | Yes (`GOOGLE_API_KEY` + `GOOGLE_CX`) |
| Bing Search | Web, Images, Videos | Yes (`BING_API_KEY`) |
| Brave Search | Web, Images, Videos | Yes (`BRAVE_API_KEY`) |
| Pexels | Images, Videos | Yes (`PEXELS_API_KEY`) |
| Pixabay | Images, Videos | Yes (`PIXABAY_API_KEY`) |
| YouTube | Videos | Yes (`YOUTUBE_API_KEY`) |

See `.env.example` for where to get each key. The footer of the app also
shows which engines are currently active (key present) vs. inactive.

### Verification status

Honest accounting of what has actually been run against a live endpoint:

- **Verified working:** Wikipedia, Openverse, Piped, RedTube — exercised end
  to end, returning real results through the aggregator and UI. The adult
  provider's gating was verified in both directions: silent with Safe Mode
  on (and on the default no-parameter request), returning flagged, blurred
  results only with Safe Mode off.
- **Verified failing (environment-specific):** DuckDuckGo — reached the
  endpoint but received the anti-bot challenge described above.
- **Wired but inert:** Openverse's `mature` parameter. Identical queries
  with `mature=true` and `mature=false` return identical result sets, and
  no item ever comes back flagged — so on that index the toggle changes
  nothing in practice. The parameter is still sent correctly; there just
  appears to be no mature content behind it.
- **Verified working (keyed):** Brave — exercised live across all three
  categories with a real key, including safesearch on and off. Its
  `family_friendly` field is mapped onto the `nsfw` flag for web results and
  is accurate in practice, correctly separating adult sites from articles
  *about* adult topics. Its image and video endpoints expose no equivalent
  field (see below).
- **Unverified:** Google, Bing, Pexels, Pixabay, YouTube. These were
  written against each API's documented request/response shape but have
  never been executed with a real key, because none was available. Response
  shapes drift, so expect that one or two may need a field-mapping fix the
  first time you add a key. They fail isolated — a broken provider surfaces
  in `errors` and never takes down the others.

**What this means for NSFW results:** all three tabs now work. Explicit
*video* works with no key at all via the adult provider; explicit *web* and
*images* work once a Brave key is present, verified live in both directions
— strict returns nothing for an explicit query, off returns adult results.
Without a Brave (or Google/Bing) key, the web and images tabs stay
effectively safe regardless of the toggle, because the key-less engines for
those categories carry no adult content.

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
