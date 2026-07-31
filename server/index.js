require("dotenv").config();
const path = require("path");
const express = require("express");
const { searchAll, searchCategory } = require("./aggregate");
const { listStatus } = require("./providers");

const app = express();
const PORT = process.env.PORT || 3000;
const VALID_CATEGORIES = new Set(["web", "images", "videos"]);

app.use(express.static(path.join(__dirname, "..", "public")));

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
  if (category && !VALID_CATEGORIES.has(category)) {
    return res.status(400).json({ error: `category must be one of: ${[...VALID_CATEGORIES].join(", ")}` });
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

app.listen(PORT, () => {
  console.log(`OmniSearch listening on http://localhost:${PORT}`);
});
