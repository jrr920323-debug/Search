const form = document.getElementById("search-form");
const input = document.getElementById("query");
const safeModeInput = document.getElementById("safe-mode");
const nsfwBanner = document.getElementById("nsfw-banner");
const app = document.getElementById("app");
const tabs = document.querySelectorAll(".tab");
const engineStatus = document.getElementById("engine-status");

const SAFE_MODE_KEY = "omnisearch.safeMode";
let activeTab = "web";
let lastData = null;

// Safe Mode defaults to ON. Only an explicit prior opt-out is remembered.
safeModeInput.checked = localStorage.getItem(SAFE_MODE_KEY) !== "off";
updateNsfwBanner();

safeModeInput.addEventListener("change", () => {
  localStorage.setItem(SAFE_MODE_KEY, safeModeInput.checked ? "on" : "off");
  updateNsfwBanner();
  if (input.value.trim()) runSearch(input.value.trim());
});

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
  if (!section || !section.results || section.results.length === 0) {
    app.innerHTML = '<p class="no-results">No results in this category.</p>';
    return;
  }

  if (activeTab === "web") {
    app.innerHTML = `<div class="web-results">${section.results.map(renderWebResult).join("")}</div>`;
  } else {
    app.innerHTML = `<div class="media-grid">${section.results.map((r) => renderMediaCard(r, activeTab)).join("")}</div>`;
  }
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
        ${kind === "videos" ? `<span class="play-badge">${item.duration ? formatDuration(item.duration) : "▶"}</span>` : ""}
      </div>
      <div class="media-info">
        <div class="media-title">${escapeHtml(item.title || "")}</div>
        <div class="media-source">${escapeHtml(item.source)}</div>
      </div>
    </a>
  `;
}

function formatDuration(d) {
  const n = Number(d);
  if (!Number.isFinite(n) || n <= 0) return d;
  const mins = Math.floor(n / 60);
  const secs = Math.floor(n % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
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
