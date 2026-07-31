const test = require("node:test");
const assert = require("node:assert");
const { cleanText, decodeEntities, stripHtml } = require("../server/text");

test("strips the markup search APIs wrap around matched terms", () => {
  assert.strictEqual(
    cleanText("Cat is <strong>a member of the family Felidae</strong>."),
    "Cat is a member of the family Felidae."
  );
  assert.strictEqual(
    cleanText('8 million <span class="searchmatch">cats</span> live in the US'),
    "8 million cats live in the US"
  );
});

test("decodes the entities that would otherwise render literally", () => {
  assert.strictEqual(cleanText("Old Possum&#039;s Book"), "Old Possum's Book");
  assert.strictEqual(cleanText("Cats &amp; Dogs"), "Cats & Dogs");
  assert.strictEqual(cleanText("&quot;quoted&quot;"), '"quoted"');
  assert.strictEqual(cleanText("caf&#xe9;"), "café");
  assert.strictEqual(cleanText("a&nbsp;b"), "a b");
});

test("strips tags before decoding so encoded markup cannot survive as a tag", () => {
  // Decoding first would turn &lt;script&gt; into a real tag *after* stripping
  // had already run, letting it through. Order matters here.
  const out = cleanText("&lt;script&gt;alert(1)&lt;/script&gt;");
  assert.strictEqual(out, "<script>alert(1)</script>");
  assert.ok(!/<script>/.test(stripHtml(out)), "a second strip pass removes it");
});

test("collapses whitespace and trims", () => {
  assert.strictEqual(cleanText("  lots   of\n\tspace  "), "lots of space");
});

test("handles null, undefined, and non-strings without throwing", () => {
  assert.strictEqual(cleanText(null), "");
  assert.strictEqual(cleanText(undefined), "");
  assert.strictEqual(cleanText(42), "42");
});

test("leaves unknown entities untouched rather than mangling them", () => {
  assert.strictEqual(decodeEntities("&notarealentity;"), "&notarealentity;");
});

test("ignores out-of-range numeric references instead of throwing", () => {
  assert.strictEqual(cleanText("&#99999999999;"), "");
});
