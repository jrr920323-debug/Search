const DEFAULT_TIMEOUT_MS = 8000;

/**
 * fetch() wrapper with a hard timeout so one slow engine never stalls the
 * whole aggregated search.
 */
async function fetchWithTimeout(url, options = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; OmniSearchBot/1.0; +https://github.com/) OmniSearch",
        ...(options.headers || {}),
      },
    });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJson(url, options) {
  const res = await fetchWithTimeout(url, options);
  if (!res.ok) {
    throw new Error(`${url} responded ${res.status}`);
  }
  return res.json();
}

async function fetchText(url, options) {
  const res = await fetchWithTimeout(url, options);
  if (!res.ok) {
    throw new Error(`${url} responded ${res.status}`);
  }
  return res.text();
}

module.exports = { fetchWithTimeout, fetchJson, fetchText };
