const test = require("node:test");
const assert = require("node:assert");
const { createApp } = require("../server/app");

// These tests only exercise request-validation paths, which return before any
// provider runs — so no third-party API is ever contacted.

async function withServer(app, fn) {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await fn(base);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test("rejects a request with no query", async () => {
  await withServer(createApp({ enableRateLimit: false }), async (base) => {
    const res = await fetch(`${base}/api/search`);
    assert.strictEqual(res.status, 400);
    assert.match((await res.json()).error, /Missing required query param/);
  });
});

test("rejects a whitespace-only query", async () => {
  await withServer(createApp({ enableRateLimit: false }), async (base) => {
    const res = await fetch(`${base}/api/search?q=%20%20`);
    assert.strictEqual(res.status, 400);
  });
});

test("rejects an unknown category", async () => {
  await withServer(createApp({ enableRateLimit: false }), async (base) => {
    const res = await fetch(`${base}/api/search?q=cats&category=bogus`);
    assert.strictEqual(res.status, 400);
    assert.match((await res.json()).error, /category must be one of/);
  });
});

test("rejects an over-long query instead of forwarding it upstream", async () => {
  await withServer(createApp({ enableRateLimit: false }), async (base) => {
    const res = await fetch(`${base}/api/search?q=${"a".repeat(500)}`);
    assert.strictEqual(res.status, 400);
    assert.match((await res.json()).error, /too long/i);
  });
});

test("healthz responds ok", async () => {
  await withServer(createApp({ enableRateLimit: false }), async (base) => {
    const res = await fetch(`${base}/healthz`);
    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(await res.json(), { ok: true });
  });
});

test("providers endpoint lists engines and marks adult-only ones", async () => {
  await withServer(createApp({ enableRateLimit: false }), async (base) => {
    const res = await fetch(`${base}/api/providers`);
    assert.strictEqual(res.status, 200);
    const { providers } = await res.json();
    assert.ok(providers.length >= 9);
    for (const p of providers) {
      assert.ok(typeof p.id === "string" && p.id.length > 0);
      assert.ok(Array.isArray(p.categories));
      assert.strictEqual(typeof p.adultOnly, "boolean");
    }
    assert.ok(providers.some((p) => p.adultOnly), "adult-only flag is exposed");
  });
});

test("rate limiter blocks a burst on the search route", async () => {
  process.env.SEARCH_RATE_MAX = "3";
  process.env.SEARCH_RATE_WINDOW_MS = "60000";
  try {
    // Requests are missing `q`, so they 400 without contacting any provider —
    // the limiter still counts them, which is what we're asserting.
    await withServer(createApp(), async (base) => {
      const codes = [];
      for (let i = 0; i < 5; i++) {
        codes.push((await fetch(`${base}/api/search`)).status);
      }
      assert.deepStrictEqual(codes.slice(0, 3), [400, 400, 400], "first 3 allowed through");
      assert.deepStrictEqual(codes.slice(3), [429, 429], "the rest are rate limited");
    });
  } finally {
    delete process.env.SEARCH_RATE_MAX;
    delete process.env.SEARCH_RATE_WINDOW_MS;
  }
});

test("rate limiting is not applied to static assets", async () => {
  process.env.SEARCH_RATE_MAX = "1";
  try {
    await withServer(createApp(), async (base) => {
      for (let i = 0; i < 4; i++) {
        assert.strictEqual((await fetch(`${base}/`)).status, 200);
      }
    });
  } finally {
    delete process.env.SEARCH_RATE_MAX;
  }
});
