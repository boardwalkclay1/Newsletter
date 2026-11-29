const status = document.getElementById("scrapeStatus");
const button = document.getElementById("scrapeBtn");
const news = document.getElementById("scrapedNews");
const feeds = [
  ["BeltLine", "beltline-news.json"],
  ["Atlanta skating", "skate-news-local.json"],
  ["U.S. skating", "skate-news-national.json"],
  ["Global skating", "skate-news-global.json"]
];

async function loadNews() {
  try {
    const [statusResponse, ...responses] = await Promise.all([
      fetch("/data/scraped/status.json", { cache: "no-store" }),
      ...feeds.map(([, file]) => fetch(`/data/scraped/${file}`, { cache: "no-store" }))
    ]);
    if (responses.some(response => !response.ok)) throw new Error("Unable to load scraped news");
    const articles = await Promise.all(responses.map(response => response.json()));
    if (statusResponse.ok) {
      const { updatedAt } = await statusResponse.json();
      status.textContent = `Last refreshed: ${new Date(updatedAt).toLocaleString()}`;
    } else {
      status.textContent = "No successful news refresh recorded yet.";
    }
    news.replaceChildren();
    feeds.forEach(([name], index) => {
      const heading = document.createElement("h3");
      heading.textContent = name;
      const list = document.createElement("ul");
      for (const article of articles[index]) {
        let url;
        try { url = new URL(article.url); } catch { continue; }
        if (!["http:", "https:"].includes(url.protocol)) continue;
        const item = document.createElement("li");
        const link = document.createElement("a");
        link.href = url.href;
        link.textContent = article.title;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        item.append(link);
        list.append(item);
      }
      if (!list.childElementCount) {
        const item = document.createElement("li");
        item.textContent = "No articles available.";
        list.append(item);
      }
      news.append(heading, list);
    });
  } catch (error) {
    status.textContent = `Could not load news: ${error.message}`;
  }
}

button.addEventListener("click", async () => {
  button.disabled = true;
  status.textContent = "Requesting refresh...";
  try {
    const response = await fetch("/api/scrape", { method: "POST" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || `Request failed (${response.status})`);
    status.textContent = "Refresh requested. It may take a few minutes; check GitHub Actions for the result, then reload this page.";
  } catch (error) {
    status.textContent = `Refresh failed: ${error.message}`;
  } finally {
    button.disabled = false;
  }
});

loadNews();
