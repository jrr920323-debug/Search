const duckduckgo = require("./duckduckgo");
const wikipedia = require("./wikipedia");
const openverse = require("./openverse");
const piped = require("./piped");
const redtube = require("./redtube");
const google = require("./google");
const bing = require("./bing");
const brave = require("./brave");
const pexels = require("./pexels");
const pixabay = require("./pixabay");
const youtube = require("./youtube");

// The full engine roster. Add a new engine by dropping a module in this
// folder (same shape: id/name/categories/requiresKey/isConfigured/search)
// and listing it here — nothing else in the app needs to change.
const ALL_PROVIDERS = [
  duckduckgo,
  wikipedia,
  openverse,
  piped,
  redtube,
  google,
  bing,
  brave,
  pexels,
  pixabay,
  youtube,
];

function getProviders({ category } = {}) {
  return ALL_PROVIDERS.filter(
    (p) => (!category || p.categories.includes(category)) && p.isConfigured()
  );
}

function listStatus() {
  return ALL_PROVIDERS.map((p) => ({
    id: p.id,
    name: p.name,
    categories: p.categories,
    requiresKey: p.requiresKey,
    adultOnly: Boolean(p.adultOnly),
    active: p.isConfigured(),
  }));
}

module.exports = { ALL_PROVIDERS, getProviders, listStatus };
