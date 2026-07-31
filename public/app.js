const form = document.getElementById("search-form");
const input = document.getElementById("query");
const safeModeInput = document.getElementById("safe-mode");
const nsfwBanner = document.getElementById("nsfw-banner");
const app = document.getElementById("app");
const tabs = document.querySelectorAll(".tab");
const engineStatus = document.getElementById("engine-status");

const SAFE_MODE_KEY = "omnisearch.safeMode";
const AGE_OK_KEY = "omnisearch.ageConfirmed";
const ageGate = document.getElementById("age-gate");
let activeTab = "web";
let lastData = null;

function isAgeConfirmed() {
  return localStorage.getItem(AGE_OK_KEY) === "yes";
}

// Safe Mode defaults to ON. A prior opt-out is only honored if the age
// confirmation is also still on record — clearing one must re-gate the other,
// so revoking consent can never leave explicit results reachable.
safeModeInput.checked = !(localStorage.getItem(SAFE_MODE_KEY) === "off" && isAgeConfirmed());
updateNsfwBanner();

safeModeInput.addEventListener("change", () => {
  // Turning Safe Mode OFF is the gated direction. Turning it back on is
  // always allowed without friction.
  if (!safeModeInput.checked && !isAgeConfirmed()) {
    // Hold the toggle in the safe position until the gate is satisfied, so a
    // dismissed dialog can never leave adult sources enabled.
    safeModeInput.checked = true;
    updateNsfwBanner();
    ageGate.classList.remove("hidden");
    return;
  }
  applySafeModeChange();
});

document.getElementById("age-confirm").addEventListener("click", () => {
  localStorage.setItem(AGE_OK_KEY, "yes");
  ageGate.classList.add("hidden");
  safeModeInput.checked = false;
  applySafeModeChange();
});

document.getElementById("age-cancel").addEventListener("click", () => {
  ageGate.classList.add("hidden");
  safeModeInput.checked = true;
  applySafeModeChange();
});

// Lets someone withdraw the age confirmation, which re-arms the gate.
document.getElementById("revoke-age").addEventListener("click", () => {
  localStorage.removeItem(AGE_OK_KEY);
  safeModeInput.checked = true;
  applySafeModeChange();
});

function applySafeModeChange() {
  localStorage.setItem(SAFE_MODE_KEY, safeModeInput.checked ? "on" : "off");
  updateNsfwBanner();
  if (input.value.trim()) runSearch(input.value.trim());
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const q = input.value.trim();
  if (q) runSearch(q);
});

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    tabs.forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    activeTab = tab.dataset.tab;
    if (lastData) render();
  });
});

function updateNsfwBanner() {
  nsfwBanner.classList.toggle("hidden", safeModeInput.checked);
}

async function loadProviders() {
  try {
    const res = await fetch("/api/providers");
    const data = await res.json();
    engineStatus.innerHTML =
      "Engines: " +
      data.providers
        .map(
          (p) =>
            `<span class="engine-chip ${p.active ? "active" : "inactive"}" title="${p.categories.join(", ")}${p.requiresKey ? " · needs API key" : ""}">${p.name}</span>`
        )
        .join("");
  } catch {
    engineStatus.textContent = "Could not load engine list.";
  }
}

async function runSearch(query) {
  app.innerHTML = '<p class="loading">Searching every engine…</p>';
  try {
    const params = new URLSearchParams({ q: query, safe: String(safeModeInput.checked) });
    const res = await fetch(`/api/search?${params.toString()}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Search failed");
    lastData = data;
    render();
  } catch (err) {
    app.innerHTML = `<p class="error">${escapeHtml(err.message)}</p>`;
  }
}

function render() {
  if (!lastData) return;
  const section = lastData[activeTab];
  const errors = section?.errors || [];

  if (!section || !section.results || section.results.length === 0) {
    // Distinguish "nothing matched" from "every engine failed" — otherwise a
    // blocked or misconfigured engine looks like an empty result set.
    const detail = errors.length
      ? `<div class="engine-errors">${errors
          .map((e) => `<div><strong>${escapeHtml(e.provider)}</strong>: ${escapeHtml(e.message)}</div>`)
          .join("")}</div>`
      : "";
    const noEngines = (section?.providersQueried || []).length === 0;
    app.innerHTML = `<p class="no-results">${
      noEngines
        ? "No engines are configured for this category — add an API key in .env."
        : "No results in this category."
    }</p>${detail}`;
    return;
  }

  const warning = renderUnfilteredNotice(section.results) + renderUnratedNotice(section.results);

  if (activeTab === "web") {
    app.innerHTML = `${warning}<div class="web-results">${section.results.map(renderWebResult).join("")}</div>`;
  } else {
    app.innerHTML = `${warning}<div class="media-grid">${section.results.map((r) => renderMediaCard(r, activeTab)).join("")}</div>`;
  }
}

// Some engines expose no safesearch parameter at all. When Safe Mode is on we
// say so plainly rather than implying every result was filtered.
function renderUnfilteredNotice(results) {
  if (!safeModeInput.checked) return "";
  const sources = [...new Set(results.filter((r) => r.unfiltered).map((r) => r.source))];
  if (sources.length === 0) return "";
  return `<div class="unfiltered-notice">Safe Mode is on, but ${escapeHtml(
    sources.join(", ")
  )} provides no safe-search filter — those results are unfiltered.</div>`;
}

// Distinct from the notice above: these sources *did* honor the safe-search
// request, but return no per-result maturity label, so nothing from them can
// be selectively blurred. Only relevant once Safe Mode is off.
function renderUnratedNotice(results) {
  if (safeModeInput.checked) return "";
  const sources = [...new Set(results.filter((r) => r.unrated).map((r) => r.source))];
  if (sources.length === 0) return "";
  return `<div class="unfiltered-notice">${escapeHtml(
    sources.join(", ")
  )} labels no individual result as explicit, so media from ${
    sources.length > 1 ? "those sources" : "that source"
  } is shown unblurred.</div>`;
}

function renderWebResult(item) {
  return `
    <div class="web-result">
      <div class="result-source">${escapeHtml(item.source)}</div>
      <a class="result-title" href="${escapeAttr(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.title)}</a>
      <div class="result-url">${escapeHtml(item.url)}</div>
      ${item.snippet ? `<div class="result-snippet">${escapeHtml(item.snippet)}</div>` : ""}
    </div>
  `;
}

function renderMediaCard(item, kind) {
  const thumb = kind === "images" ? item.imageUrl : item.thumbnailUrl;
  const isNsfw = Boolean(item.nsfw) && !safeModeInput.checked;
  return `
    <a class="media-card" href="${escapeAttr(item.url)}" target="_blank" rel="noopener noreferrer">
      <div class="media-thumb-wrap ${isNsfw ? "nsfw-blur" : ""}">
        ${thumb ? `<img src="${escapeAttr(thumb)}" loading="lazy" alt="${escapeAttr(item.title || "")}" />` : ""}
        ${item.nsfw ? '<span class="nsfw-badge">NSFW</span>' : ""}
        ${isNsfw ? '<span class="nsfw-reveal-hint">Explicit content — click to view</span>' : ""}
        ${kind === "videos" ? `<span class="play-badge${isLive(item.duration) ? " live" : ""}">${formatDuration(item.duration)}</span>` : ""}
      </div>
      <div class="media-info">
        <div class="media-title">${escapeHtml(item.title || "")}</div>
        <div class="media-source">${escapeHtml(item.source)}</div>
      </div>
    </a>
  `;
}

// Piped reports a duration of -1 for live streams.
function isLive(d) {
  return Number(d) < 0;
}

function formatDuration(d) {
  if (isLive(d)) return "● LIVE";
  const n = Number(d);
  // Bing returns ISO-8601 durations (e.g. "PT4M42S") rather than seconds —
  // pass through anything that isn't a plain seconds count.
  if (!Number.isFinite(n) || n <= 0) return d ? String(d) : "▶";

  const hrs = Math.floor(n / 3600);
  const mins = Math.floor((n % 3600) / 60);
  const secs = Math.floor(n % 60);
  const pad = (x) => String(x).padStart(2, "0");
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${mins}:${pad(secs)}`;
}

function escapeHtml(str = "") {
  return String(str).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

function escapeAttr(str = "") {
  return escapeHtml(str);
}

loadProviders();
