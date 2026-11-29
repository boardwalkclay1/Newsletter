import { test } from "node:test";
import assert from "node:assert/strict";
import { parseFeed } from "../scripts/aggregate-news.js";
import { onRequestPost } from "../functions/api/scrape.js";

test("RSS parsing keeps matching dated articles with safe links and removes duplicates", () => {
  const xml = `<rss><channel>
    <item><title>Atlanta roller skating night</title><link>https://example.com/a</link><source>Example</source><pubDate>Mon, 10 Nov 2025 06:00:00 GMT</pubDate></item>
    <item><title>Atlanta roller skating night</title><link>https://example.com/a</link><pubDate>Mon, 10 Nov 2025 06:00:00 GMT</pubDate></item>
    <item><title>Atlanta skating</title><link>javascript:alert(1)</link><pubDate>Mon, 10 Nov 2025 06:00:00 GMT</pubDate></item>
    <item><title>Atlanta skating</title><link>https://example.com/b</link><pubDate>not a date</pubDate></item>
    <item><title>Atlanta restaurant opens</title><link>https://example.com/c</link><pubDate>Mon, 10 Nov 2025 06:00:00 GMT</pubDate></item>
  </channel></rss>`;
  assert.deepEqual(parseFeed(xml, /skating/i), [{
    title: "Atlanta roller skating night", url: "https://example.com/a",
    source: "Example", date: "2025-11-10T06:00:00.000Z"
  }]);
  assert.throws(() => parseFeed("<html></html>", /skate/i), /not an RSS feed/);
});

test("scrape endpoint rejects cross-origin and unauthenticated requests", async () => {
  const env = { ACCESS_TEAM_DOMAIN: "example.cloudflareaccess.com", ACCESS_AUD: "aud" };
  const crossOrigin = new Request("https://example.com/api/scrape", {
    method: "POST", headers: { Origin: "https://attacker.example" }
  });
  assert.equal((await onRequestPost({ request: crossOrigin, env })).status, 403);
  const anonymous = new Request("https://example.com/api/scrape", {
    method: "POST", headers: { Origin: "https://example.com" }
  });
  assert.equal((await onRequestPost({ request: anonymous, env })).status, 401);
});
