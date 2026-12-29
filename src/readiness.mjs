// Provisioning only. These requests never carry credentials or follow redirects.
async function read(origin, path, fetcher) {
  try {
    return await fetcher(origin + path, {
      method: "GET",
      redirect: "manual",
      credentials: "omit",
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw Error(
      "Cannot reach " + path + ". Check the network and deployment status.",
    );
  }
}
export async function checkAdmin(origin, issuer, fetcher = fetch) {
  const response = await read(origin, "/admin", fetcher);
  const dest = new URL(response.headers.get("location") || "/", origin);
  await response.body?.cancel();
  if (![302, 303, 307].includes(response.status) || dest.origin !== issuer)
    throw Error(
      "Expected an Access sign-in redirect. Check the /admin path and team URL.",
    );
}
export async function checkAssistantRoutes(origin, fetcher = fetch) {
  const meta = "/.well-known/oauth-protected-resource/mcp";
  const challenge = await read(origin, "/mcp", fetcher);
  const auth = challenge.headers.get("www-authenticate") || "";
  await challenge.body?.cancel();
  if (
    challenge.status !== 401 ||
    !auth.includes('resource_metadata="' + origin + meta + '"')
  ) {
    throw Error(
      "Missing OAuth challenge at /mcp. Check the /admin Access policy and allow time for Worker updates.",
    );
  }
  const readJSON = async (path) => {
    const r = await read(origin, path, fetcher);
    const data =
      r.status === 200 &&
      r.headers.get("content-type")?.includes("application/json")
        ? await r.json().catch(() => null)
        : null;
    if (!data)
      throw Error(
        "Cannot read " +
          path +
          ". Check whether Access blocks OAuth discovery.",
      );
    return data;
  };
  const resource = await readJSON(meta);
  if (
    resource.resource !== origin + "/mcp" ||
    !resource.authorization_servers?.includes(origin)
  )
    throw Error("The MCP endpoint and OAuth metadata disagree.");
  const config = await readJSON("/.well-known/oauth-authorization-server");
  if (
    config.issuer !== origin ||
    config.authorization_endpoint !== origin + "/authorize" ||
    config.token_endpoint !== origin + "/token" ||
    config.registration_endpoint !== origin + "/register" ||
    !config.code_challenge_methods_supported?.includes("S256")
  )
    throw Error("Incomplete OAuth endpoints or pairing configuration.");
}
