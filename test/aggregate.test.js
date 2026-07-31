const test = require("node:test");
const assert = require("node:assert");
const { searchCategory } = require("../server/aggregate");

/** Build a fake provider that resolves with the given results. */
function stub(id, results) {
  return {
    id,
    name: id,
    categories: ["web"],
    requiresKey: false,
    isConfigured: () => true,
    search: async () => results,
  };
}

/** Build a fake provider that always rejects. */
function failing(id, message = "boom") {
  return {
    id,
    name: id,
    categories: ["web"],
    requiresKey: false,
    isConfigured: () => true,
    search: async () => {
      throw new Error(message);
    },
  };
}

const result = (url, extra = {}) => ({ type: "web", title: url, url, ...extra });

test("interleaves results round-robin so one engine cannot dominate", async () => {
  const a = stub("a", [result("https://a1"), result("https://a2"), result("https://a3")]);
  const b = stub("b", [result("https://b1"), result("https://b2")]);

  const { results } = await searchCategory({
    query: "x",
    safe: true,
    category: "web",
    providers: [a, b],
  });

  assert.deepStrictEqual(
    results.map((r) => r.url),
    ["https://a1", "https://b1", "https://a2", "https://b2", "https://a3"]
  );
});

test("a failing provider is isolated and does not lose the others' results", async () => {
  const good = stub("good", [result("https://ok1"), result("https://ok2")]);
  const bad = failing("bad", "upstream exploded");

  const { results, errors } = await searchCategory({
    query: "x",
    safe: true,
    category: "web",
    providers: [good, bad],
  });

  assert.strictEqual(results.length, 2, "surviving provider's results are kept");
  assert.strictEqual(errors.length, 1);
  assert.strictEqual(errors[0].provider, "bad");
  assert.match(errors[0].message, /upstream exploded/);
});

test("every provider failing yields no results but reports each error", async () => {
  const { results, errors } = await searchCategory({
    query: "x",
    safe: true,
    category: "web",
    providers: [failing("one"), failing("two")],
  });

  assert.deepStrictEqual(results, []);
  assert.deepStrictEqual(errors.map((e) => e.provider).sort(), ["one", "two"]);
});

test("deduplicates the same URL returned by different engines", async () => {
  const a = stub("a", [result("https://same.example/page")]);
  const b = stub("b", [result("https://same.example/page")]);

  const { results } = await searchCategory({
    query: "x",
    safe: true,
    category: "web",
    providers: [a, b],
  });

  assert.strictEqual(results.length, 1);
});

test("dedupe ignores trailing slashes and case", async () => {
  const a = stub("a", [result("https://Example.com/Page")]);
  const b = stub("b", [result("https://example.com/page/")]);

  const { results } = await searchCategory({
    query: "x",
    safe: true,
    category: "web",
    providers: [a, b],
  });

  assert.strictEqual(results.length, 1);
});

test("a provider returning a non-array does not crash the merge", async () => {
  const weird = {
    id: "weird",
    name: "weird",
    categories: ["web"],
    requiresKey: false,
    isConfigured: () => true,
    search: async () => null,
  };
  const good = stub("good", [result("https://ok")]);

  const { results } = await searchCategory({
    query: "x",
    safe: true,
    category: "web",
    providers: [weird, good],
  });

  assert.deepStrictEqual(results.map((r) => r.url), ["https://ok"]);
});

test("reports which providers were queried", async () => {
  const { providersQueried } = await searchCategory({
    query: "x",
    safe: true,
    category: "web",
    providers: [stub("a", []), stub("b", [])],
  });

  assert.deepStrictEqual(providersQueried, ["a", "b"]);
});
