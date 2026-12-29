// Optional, explicit Access automation. Never edit an organization, IdP or existing policy.
const api = "https://api.cloudflare.com/client/v4/accounts/";
const id = /^[a-f0-9-]{32,36}$/i;
export function autoAccessSettings(env) {
  if (!env.MICECREW_ACCESS_TOKEN || !id.test(env.MICECREW_IDP_ID || ""))
    throw Error(
      "Set MICECREW_ACCESS_TOKEN and MICECREW_IDP_ID locally, or use manual Access setup.",
    );
  return { token: env.MICECREW_ACCESS_TOKEN, idp: env.MICECREW_IDP_ID };
}
export async function ensureAccess(
  { account, name, origin, email, token, idp },
  request = fetch,
) {
  if (!/^[a-f0-9]{32}$/i.test(account) || !id.test(idp) || !token)
    throw Error("Invalid Access settings.");
  const url = api + account + "/access/apps";
  const domain = new URL(origin).hostname + "/admin";
  const title = "MiceCrew " + name.slice(-12);
  const call = async (suffix, data) => {
    let payload;
    try {
      const res = await request(url + suffix, {
        method: data ? "POST" : "GET",
        redirect: "error",
        signal: AbortSignal.timeout(20000),
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: data ? JSON.stringify(data) : undefined,
      });
      if (res.ok) payload = await res.json();
      else await res.body?.cancel();
    } catch {
      /* No response bodies, server text or credentials in diagnostic output. */
    }
    if (!payload?.success || !payload.result)
      throw Error(
        "Access API failed. Check token scope, Zero Trust setup and /admin in the dashboard. Retry or finish manually.",
      );
    if (payload.result_info?.total_pages > 1)
      throw Error("Multiple Access results. Review /admin manually.");
    return payload.result;
  };
  const apps = await call("?exact=true&domain=" + encodeURIComponent(domain));
  if (!Array.isArray(apps) || apps.length > 1)
    throw Error("Ambiguous Access applications.");
  const app =
    apps[0] ||
    (await call("", {
      name: title,
      domain,
      type: "self_hosted",
      session_duration: "24h",
      allowed_idps: [idp],
      app_launcher_visible: false,
      policies: [
        {
          name: "MiceCrew owner",
          decision: "allow",
          precedence: 1,
          include: [{ email: { email } }],
          exclude: [],
          require: [],
        },
      ],
    }));
  const same = (a, v) => Array.isArray(a) && a.length === 1 && a[0] === v;
  if (
    !id.test(app.id || "") ||
    app.domain !== domain ||
    app.name !== title ||
    app.type !== "self_hosted" ||
    !same(app.allowed_idps, idp) ||
    (app.self_hosted_domains?.length &&
      !same(app.self_hosted_domains, domain)) ||
    (app.destinations?.length &&
      (app.destinations.length !== 1 ||
        app.destinations[0].type !== "public" ||
        app.destinations[0].uri !== domain)) ||
    !/^[a-zA-Z0-9_-]{20,150}$/.test(app.aud || "")
  )
    throw Error(
      "Access application mismatch. No existing app was edited. Inspect /admin in the dashboard.",
    );
  const policies = await call("/" + app.id + "/policies");
  const p = policies[0];
  if (
    !Array.isArray(policies) ||
    policies.length !== 1 ||
    p?.decision !== "allow" ||
    p.include?.length !== 1 ||
    Object.keys(p.include[0]).length !== 1 ||
    p.include[0].email?.email?.toLowerCase() !== email
  )
    throw Error(
      "Expected a single owner-only Allow policy. Review Access manually.",
    );
  return app.aud;
}
