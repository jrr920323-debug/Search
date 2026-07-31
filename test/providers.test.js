const test = require("node:test");
const assert = require("node:assert");
const brave = require("../server/providers/brave");
const { getProviders, listStatus } = require("../server/providers");

/** Serve a canned JSON payload to whatever the provider fetches. */
function withStubbedFetch(payload, fn) {
  return async () => {
    const original = global.fetch;
    global.fetch = async () => ({ ok: true, status: 200, json: async () => payload });
    try {
      await fn();
    } finally {
      global.fetch = original;
    }
  };
}

test(
  "brave web results map family_friendly=false onto the nsfw flag",
  withStubbedFetch(
    {
      web: {
        results: [
          { title: "Adult site", url: "https://adult.example", description: "d", family_friendly: false },
          { title: "News piece", url: "https://news.example", description: "d", family_friendly: true },
          { title: "Unlabelled", url: "https://other.example", description: "d" },
        ],
      },
    },
    async () => {
      const results = await brave.search({ query: "x", safe: false, category: "web" });
      assert.deepStrictEqual(
        results.map((r) => r.nsfw),
        [true, false, false],
        "only an explicit family_friendly=false marks a result nsfw"
      );
    }
  )
);

test(
  "brave media results are marked unrated only when Safe Mode is off",
  withStubbedFetch(
    { results: [{ title: "img", url: "https://e.example", thumbnail: { src: "https://t" } }] },
    async () => {
      const unsafe = await brave.search({ query: "x", safe: false, category: "images" });
      assert.strictEqual(unsafe[0].unrated, true, "no maturity label available with safesearch off");

      const safe = await brave.search({ query: "x", safe: true, category: "images" });
      assert.strictEqual(safe[0].unrated, false, "nothing to warn about while filtered");
    }
  )
);

test(
  "brave video results carry through the duration Brave reports",
  withStubbedFetch(
    {
      results: [
        { title: "v", url: "https://v.example", thumbnail: { src: "https://t" }, video: { duration: "12:42" } },
      ],
    },
    async () => {
      const results = await brave.search({ query: "x", safe: true, category: "videos" });
      assert.strictEqual(results[0].duration, "12:42");
      assert.strictEqual(results[0].type, "video");
    }
  )
);

test("brave requests an unknown category safely", async () => {
  const results = await brave.search({ query: "x", safe: true, category: "nonsense" });
  assert.deepStrictEqual(results, []);
});

test("getProviders only returns configured providers for the category", () => {
  for (const category of ["web", "images", "videos"]) {
    for (const p of getProviders({ category })) {
      assert.ok(p.categories.includes(category), `${p.id} declares ${category}`);
      assert.ok(p.isConfigured(), `${p.id} is configured`);
    }
  }
});

test("key-less providers are always active so the app works with no .env", () => {
  const active = listStatus().filter((p) => !p.requiresKey);
  assert.ok(active.length >= 4);
  for (const p of active) {
    assert.strictEqual(p.active, true, `${p.id} should need no configuration`);
  }
});

test("every provider declares the shape the registry depends on", () => {
  for (const p of listStatus()) {
    assert.ok(Array.isArray(p.categories) && p.categories.length > 0, `${p.id} has categories`);
    assert.strictEqual(typeof p.requiresKey, "boolean");
    assert.strictEqual(typeof p.adultOnly, "boolean");
  }
});
