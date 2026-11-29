# Boardwalk Newsletter

The scraping workflow refreshes BeltLine, Atlanta, U.S. and global skating headlines from Google News RSS at 06:00 UTC on every other day of the month, or when manually requested. GitHub scheduled runs can be delayed; month boundaries can produce a shorter interval. Opening the dashboard does not scrape.

The dashboard's newsletter editor, publishing, subscriber signup and email delivery are not implemented. Scraped headlines are not automatically published as a newsletter.

## Cloudflare Pages setup

The Pages build output directory is `public`; leave the build command empty. The `functions` directory must be at the repository root. Enable production deployments from the default branch.

Protect both `/dashboard/*` and `/api/scrape` with Cloudflare Access applications/policies allowing only the owner. Set these Pages production environment variables and redeploy:

* `ACCESS_TEAM_DOMAIN`: the Access team hostname without `https://`, for example `your-team.cloudflareaccess.com`.
* `ACCESS_AUD`: the application audience tag for the Access application protecting `/api/scrape`.
* `GITHUB_PAT`: a secret GitHub fine-grained token with Contents read/write permission on this repository, used only to send the `scrape_content` repository dispatch. Never put this token in browser code.

If separate Access applications protect the dashboard and API, the browser must authenticate to the API application too. The endpoint verifies the signed Access JWT and rejects cross-origin requests. A successful response means GitHub accepted the request, not that scraping finished.

Enable GitHub Actions with workflow write permissions. A successful run commits scraped data to the default branch; Cloudflare must redeploy that branch for changes to appear. Check the **Refresh skating news** workflow for failures. A failed feed leaves the existing data unchanged.

Local checks: `npm ci` followed by `npm test`. `npm run scrape` makes live network requests; it does not run as part of a Pages build.
