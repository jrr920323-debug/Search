const { getProviders } = require("./providers");

function normalizeUrl(url = "") {
  return url.trim().replace(/\/+$/, "").toLowerCase();
}

/** Round-robin interleave so one engine can't bury everyone else's results. */
function interleave(buckets) {
  const out = [];
  const max = Math.max(0, ...buckets.map((b) => b.length));
  for (let i = 0; i < max; i++) {
    for (const bucket of buckets) {
      if (bucket[i]) out.push(bucket[i]);
    }
  }
  return out;
}

// `providers` is injectable so tests can exercise the merge/dedupe/isolation
// logic without touching the network.
async function searchCategory({ query, safe, category, providers: injected }) {
  const providers = injected || getProviders({ category });

  const settled = await Promise.allSettled(
    providers.map((p) => p.search({ query, safe, category }))
  );

  const buckets = [];
  const errors = [];

  settled.forEach((result, i) => {
    const provider = providers[i];
    if (result.status === "fulfilled") {
      buckets.push(Array.isArray(result.value) ? result.value : []);
    } else {
      buckets.push([]);
      errors.push({ provider: provider.id, message: String(result.reason?.message || result.reason) });
    }
  });

  const merged = interleave(buckets);

  const seen = new Set();
  const deduped = merged.filter((item) => {
    const key = normalizeUrl(item.url || item.imageUrl || item.title);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return { results: deduped, errors, providersQueried: providers.map((p) => p.id) };
}

async function searchAll({ query, safe }) {
  const categories = ["web", "images", "videos"];
  const entries = await Promise.all(
    categories.map(async (category) => [category, await searchCategory({ query, safe, category })])
  );
  return Object.fromEntries(entries);
}

module.exports = { searchCategory, searchAll };
