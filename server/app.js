const path = require("path");
const express = require("express");
const rateLimit = require("express-rate-limit");
const { searchAll, searchCategory } = require("./aggregate");
const { listStatus } = require("./providers");

const VALID_CATEGORIES = new Set(["web", "images", "videos"]);
const MAX_QUERY_LENGTH = 200;

function num(envValue, fallback) {
  const n = Number(envValue);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function createApp({ enableRateLimit = true } = {}) {
  const app = express();

  // Rate limiting keys on client IP, so behind a reverse proxy every request
  // would otherwise look like it came from the proxy itself. Set TRUST_PROXY
  // to the number of proxies in front of this app. It defaults to off because
  // trusting the header blindly lets a client spoof X-Forwarded-For and walk
  // straight past the limiter.
  const trustProxy = process.env.TRUST_PROXY;
  if (trustProxy) {
    app.set("trust proxy", /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy);
  }

  app.use(express.static(path.join(__dirname, "..", "public")));

  if (enableRateLimit) {
    // /api/search is the expensive route: one request fans out to every
    // configured engine, spending third-party quota. Limit it separately and
    // more tightly than the cheap metadata routes.
    app.use(
      "/api/search",
      rateLimit({
        windowMs: num(process.env.SEARCH_RATE_WINDOW_MS, 60_000),
        limit: num(process.env.SEARCH_RATE_MAX, 30),
        standardHeaders: "draft-7",
        legacyHeaders: false,
        message: { error: "Too many searches — please slow down." },
      })
    );

    app.use(
      "/api/",
      rateLimit({
        windowMs: num(process.env.API_RATE_WINDOW_MS, 15 * 60_000),
        limit: num(process.env.API_RATE_MAX, 300),
        standardHeaders: "draft-7",
        legacyHeaders: false,
        message: { error: "Too many requests — please slow down." },
      })
    );
  }

  app.get("/api/providers", (req, res) => {
    res.json({ providers: listStatus() });
  });

  app.get("/api/search", async (req, res) => {
    const query = String(req.query.q || "").trim();
    // Safe Mode defaults to ON unless the client explicitly turns it off.
    const safe = req.query.safe !== "false";
    const category = req.query.category ? String(req.query.category) : null;

    if (!query) {
      return res.status(400).json({ error: "Missing required query param: q" });
    }
    if (query.length > MAX_QUERY_LENGTH) {
      return res
        .status(400)
        .json({ error: `Query too long (max ${MAX_QUERY_LENGTH} characters)` });
    }
    if (category && !VALID_CATEGORIES.has(category)) {
      return res
        .status(400)
        .json({ error: `category must be one of: ${[...VALID_CATEGORIES].join(", ")}` });
    }

    try {
      if (category) {
        const data = await searchCategory({ query, safe, category });
        return res.json({ query, safe, category, ...data });
      }
      const data = await searchAll({ query, safe });
      return res.json({ query, safe, ...data });
    } catch (err) {
      console.error("search failed", err);
      return res.status(502).json({ error: "Search failed", detail: String(err.message || err) });
    }
  });

  app.get("/healthz", (req, res) => res.json({ ok: true }));

  return app;
}

module.exports = { createApp, VALID_CATEGORIES, MAX_QUERY_LENGTH };
