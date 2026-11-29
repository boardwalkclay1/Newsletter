function decodeBase64Url(value) {
  const raw = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, char => char.charCodeAt(0));
}

async function authenticated(request, env) {
  const team = env.ACCESS_TEAM_DOMAIN;
  const audience = env.ACCESS_AUD;
  if (!team || !audience || !/^[a-z0-9-]+\.cloudflareaccess\.com$/i.test(team)) {
    throw new Error("Cloudflare Access is not configured");
  }
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  let header, payload, signature;
  try {
    header = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[0])));
    payload = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[1])));
    signature = decodeBase64Url(parts[2]);
  } catch {
    return false;
  }
  const now = Math.floor(Date.now() / 1000);
  if (header.alg !== "RS256" || typeof header.kid !== "string" ||
      payload.iss !== `https://${team}` || !Array.isArray(payload.aud) ||
      !payload.aud.includes(audience) || !Number.isFinite(payload.exp) ||
      payload.exp <= now || (payload.nbf != null && (!Number.isFinite(payload.nbf) || payload.nbf > now))) return false;
  const response = await fetch(`https://${team}/cdn-cgi/access/certs`);
  if (!response.ok) throw new Error("Could not retrieve Cloudflare Access signing keys");
  const { keys } = await response.json();
  const jwk = keys?.find(key => key.kid === header.kid && key.kty === "RSA");
  if (!jwk) return false;
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  return crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, signature, new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
}

export async function onRequestPost({ request, env }) {
  try {
    if (request.headers.get("Origin") !== new URL(request.url).origin) {
      return Response.json({ error: "Invalid request origin" }, { status: 403 });
    }
    if (!await authenticated(request, env)) {
      return Response.json({ error: "Cloudflare Access authentication required" }, { status: 401 });
    }
    if (!env.GITHUB_PAT) throw new Error("GitHub dispatch token is not configured");
    const response = await fetch("https://api.github.com/repos/boardwalkclay1/Newsletter/dispatches", {
      method: "POST",
      headers: {
        "Accept": "application/vnd.github+json",
        "Authorization": `Bearer ${env.GITHUB_PAT}`,
        "User-Agent": "Boardwalk-Newsletter",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ event_type: "scrape_content" })
    });
    if (!response.ok) throw new Error(`GitHub rejected the scrape request (${response.status})`);
    return Response.json({ message: "Scrape requested. Check GitHub Actions for completion." }, { status: 202 });
  } catch (error) {
    console.error(error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}
