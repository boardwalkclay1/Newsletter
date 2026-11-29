import { load } from "cheerio";
import { mkdir, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const sources = [
  { file: "beltline-news.json", query: '"Atlanta BeltLine" skating', pattern: /beltline/i },
  { file: "skate-news-local.json", query: 'Atlanta (roller skating OR skateboarding OR skatepark)', pattern: /skate|skating|skateboard|skatepark/i },
  { file: "skate-news-national.json", query: '"roller skating" OR skateboarding United States', pattern: /skate|skating|skateboard|skatepark/i },
  { file: "skate-news-global.json", query: '"roller skating" OR skateboarding world', pattern: /skate|skating|skateboard|skatepark/i }
];

export function parseFeed(xml, pattern) {
  const $ = load(xml, { xmlMode: true });
  if (!$("rss channel").length) throw new Error("Response is not an RSS feed");
  const seen = new Set();
  const items = [];
  $("item").each((_, item) => {
    const title = $(item).find("title").first().text().trim();
    const url = $(item).find("link").first().text().trim();
    const source = $(item).find("source").first().text().trim();
    const date = new Date($(item).find("pubDate").first().text().trim());
    let parsed;
    try { parsed = new URL(url); } catch { return; }
    if (!title || !pattern.test(title) || !["http:", "https:"].includes(parsed.protocol) ||
        !Number.isFinite(date.getTime()) || seen.has(url)) return;
    seen.add(url);
    items.push({ title, url, source, date: date.toISOString() });
  });
  return items.slice(0, 30);
}

export async function scrape(fetcher = fetch) {
  const results = [];
  for (const source of sources) {
    const url = new URL("https://news.google.com/rss/search");
    url.search = new URLSearchParams({ q: source.query, hl: "en-US", gl: "US", ceid: "US:en" }).toString();
    const response = await fetcher(url, {
      headers: { "User-Agent": "BoardwalkNewsletter/1.0" },
      signal: AbortSignal.timeout(20000)
    });
    if (!response.ok) throw new Error(`${source.file}: RSS request failed (${response.status})`);
    const items = parseFeed(await response.text(), source.pattern);
    if (!items.length) throw new Error(`${source.file}: RSS feed contained no matching articles; existing data was not replaced`);
    results.push({ ...source, items });
  }
  await mkdir("public/data/scraped", { recursive: true });
  for (const result of results) {
    await writeFile(`public/data/scraped/${result.file}`, `${JSON.stringify(result.items, null, 2)}\n`);
    console.log(`${result.file}: ${result.items.length} articles`);
  }
  await writeFile("public/data/scraped/status.json", `${JSON.stringify({ updatedAt: new Date().toISOString() }, null, 2)}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  scrape().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
