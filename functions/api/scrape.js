export async function onRequestPost({ env }) {
  try {
    if (!env.GITHUB_PAT) {
      return Response.json(
        { error: "GITHUB_PAT is not configured" },
        { status: 500 }
      );
    }

    const response = await fetch(
      "https://api.github.com/repos/boardwalkclay1/Newsletter/dispatches",
      {
        method: "POST",
        headers: {
          "Accept": "application/vnd.github+json",
          "Authorization": `Bearer ${env.GITHUB_PAT}`,
          "User-Agent": "Boardwalk-Newsletter",
          "X-GitHub-Api-Version": "2022-11-28",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          event_type: "scrape_content"
        })
      }
    );

    const responseText = await response.text();

    if (!response.ok) {
      return Response.json(
        {
          error: `GitHub API returned ${response.status}`,
          details: responseText
        },
        { status: response.status }
      );
    }

    return Response.json(
      {
        success: true,
        message: "Scrape job triggered successfully."
      },
      { status: 202 }
    );
  } catch (error) {
    return Response.json(
      {
        error: error?.message || "Unknown server error"
      },
      { status: 500 }
    );
  }
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      "Allow": "POST, OPTIONS"
    }
  });
}
