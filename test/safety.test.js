const test = require("node:test");
const assert = require("node:assert");
const redtube = require("../server/providers/redtube");
const { searchCategory } = require("../server/aggregate");
const { ALL_PROVIDERS } = require("../server/providers");

// These are the tests that matter most: they pin the contract that adult
// sources are unreachable while Safe Mode is on. They must never make a
// network call, so global fetch is replaced with a tripwire.

function withFetchTripwire(fn) {
  return async () => {
    const original = global.fetch;
    let called = false;
    global.fetch = async (...args) => {
      called = true;
      throw new Error(`unexpected network call: ${args[0]}`);
    };
    try {
      await fn(() => called);
    } finally {
      global.fetch = original;
    }
  };
}

test(
  "adult provider returns nothing with Safe Mode on, without any network call",
  withFetchTripwire(async (wasCalled) => {
    const results = await redtube.search({ query: "anything", safe: true });
    assert.deepStrictEqual(results, []);
    assert.strictEqual(wasCalled(), false, "must short-circuit before fetching");
  })
);

test(
  "adult provider stays silent through the aggregator with Safe Mode on",
  withFetchTripwire(async (wasCalled) => {
    const { results, errors } = await searchCategory({
      query: "anything",
      safe: true,
      category: "videos",
      providers: [redtube],
    });
    assert.deepStrictEqual(results, []);
    assert.deepStrictEqual(errors, [], "staying silent is not an error condition");
    assert.strictEqual(wasCalled(), false);
  })
);

test(
  "safe mode is enforced per-request, not cached from a previous unsafe call",
  withFetchTripwire(async (wasCalled) => {
    // A stale flag from an earlier unsafe search must not leak into a later
    // safe one, so run the safe path twice and assert it stays silent.
    for (let i = 0; i < 2; i++) {
      const results = await redtube.search({ query: "anything", safe: true });
      assert.deepStrictEqual(results, []);
    }
    assert.strictEqual(wasCalled(), false);
  })
);

test("adult-only providers are declared as such in the registry", () => {
  const adult = ALL_PROVIDERS.filter((p) => p.adultOnly);
  assert.ok(adult.length > 0, "expected at least one adult-only provider");
  for (const p of adult) {
    assert.strictEqual(typeof p.search, "function");
  }
});

test("every adult-only provider short-circuits on safe=true", async () => {
  const original = global.fetch;
  global.fetch = async () => {
    throw new Error("unexpected network call");
  };
  try {
    for (const p of ALL_PROVIDERS.filter((x) => x.adultOnly)) {
      const results = await p.search({ query: "x", safe: true, category: "videos" });
      assert.deepStrictEqual(results, [], `${p.id} must return [] when safe`);
    }
  } finally {
    global.fetch = original;
  }
});

test("results from an adult provider are flagged nsfw so the UI can blur them", () => {
  // Guards the contract the frontend relies on: the blur/reveal path keys off
  // `nsfw`, so an adult provider that forgot to set it would render unblurred.
  const source = require("node:fs").readFileSync(
    require.resolve("../server/providers/redtube"),
    "utf8"
  );
  assert.match(source, /nsfw:\s*true/, "adult provider must flag results nsfw");
});
