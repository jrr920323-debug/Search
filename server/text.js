// Search APIs return snippets containing markup and HTML entities: Brave
// wraps matched terms in <strong>, Wikipedia returns <span class="searchmatch">
// plus entity-encoded punctuation. The frontend escapes everything it renders
// (so a malicious title can't inject HTML), which means anything left encoded
// here shows up literally on screen as "<strong>" or "&#039;". Providers run
// their text through cleanText so the frontend receives plain text.

const NAMED_ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  laquo: "«",
  raquo: "»",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
};

function decodeEntities(str) {
  return str
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => safeCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => safeCodePoint(parseInt(dec, 10)))
    .replace(/&([a-z]+);/gi, (match, name) => {
      const value = NAMED_ENTITIES[name.toLowerCase()];
      return value === undefined ? match : value;
    });
}

function safeCodePoint(code) {
  if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return "";
  try {
    return String.fromCodePoint(code);
  } catch {
    return "";
  }
}

function stripHtml(str) {
  return str.replace(/<[^>]*>/g, "");
}

/**
 * Turn an API-supplied HTML snippet into plain text.
 * Tags are stripped first, then entities decoded — the other order would let
 * an encoded "&lt;script&gt;" decode into a tag that stripping already passed.
 */
function cleanText(input) {
  if (input === null || input === undefined) return "";
  return decodeEntities(stripHtml(String(input))).replace(/\s+/g, " ").trim();
}

module.exports = { cleanText, stripHtml, decodeEntities };
