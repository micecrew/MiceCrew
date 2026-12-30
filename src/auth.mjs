import { browserCopy } from "./browser-copy.mjs";
import {
  createRemoteJWKSet,
  jwtVerify,
  CompactEncrypt,
  compactDecrypt,
} from "jose";
import { agents, check, hash, key, str } from "./tools.mjs";
import { createHash, timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";
const callbacks = {
  muse: ["https://agent.meta.ai/api/hatch/oauth/callback"],
  grok: [
    "https://www.cursor.com/agents/mcp/oauth/callback",
    "https://www.cursor.com/bot/mcp/oauth/callback",
    "https://cursor.com/agents/mcp/oauth/callback",
    "https://cursor.com/bot/mcp/oauth/callback",
    "http://localhost:8787/callback",
    "cursor://anysphere.cursor-mcp/oauth/callback",
  ],
  duet: [
    "https://claude.ai/api/mcp/auth_callback",
    "https://claude.com/api/mcp/auth_callback",
  ],
  dot: ["https://chatgpt.com/connector_platform_oauth_redirect"],
};
export function provider(url) {
  if (/^https:\/\/chatgpt\.com\/connector\/oauth\/[a-zA-Z0-9_-]+$/.test(url))
    return "dot";
  return Object.keys(callbacks).find((a) => callbacks[a].includes(url));
}
const jwks = new Map();
const scope = "tasks";
// A provider can ask for a browser sign-in after the pairing code is approved.
const authorizationCodeMinutes = 3;
export function configured(env) {
  return (
    /^https:\/\/[a-z0-9][a-z0-9.-]+[a-z0-9]$/.test(env.ORIGIN || "") &&
    /^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(
      env.ACCESS_ISSUER || "",
    ) &&
    /^[a-zA-Z0-9_-]{20,150}$/.test(env.ACCESS_AUD || "") &&
    /^[^@\s*,;<>]+@[^@\s*,;<>]+\.[^@\s*,;<>]+$/.test(env.OWNER_EMAIL || "") &&
    /^[a-f0-9]{64}$/.test(env.HUB_KEY || "")
  );
}
export async function owner(req, env) {
  const jwt = req.headers.get("Cf-Access-Jwt-Assertion");
  if (!jwt || jwt.length > 16000 || !configured(env)) return false;
  try {
    const issuer = env.ACCESS_ISSUER;
    if (!jwks.has(issuer))
      jwks.set(
        issuer,
        createRemoteJWKSet(new URL(issuer + "/cdn-cgi/access/certs"), {
          timeoutDuration: 4500,
          cacheMaxAge: 300000,
        }),
      );
    const { payload: p } = await jwtVerify(jwt, jwks.get(issuer), {
      algorithms: ["RS256"],
      issuer,
      audience: env.ACCESS_AUD,
      requiredClaims: ["exp", "email", "sub", "iat"],
    });
    return typeof p.sub === "string" &&
      !!p.sub &&
      typeof p.email === "string" &&
      p.email.toLowerCase() === env.OWNER_EMAIL.toLowerCase() &&
      p.type === "app"
      ? { sessionUntil: p.exp * 1000 }
      : false;
  } catch {
    return false;
  }
}
// Signed and encrypted client registrations avoid public registration writes to D1.
export async function seal(env, kind, value) {
  const bytes = new TextEncoder().encode(
    JSON.stringify({ origin: env.ORIGIN, kind, value }),
  );
  return new CompactEncrypt(bytes)
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .encrypt(Buffer.from(env.HUB_KEY, "hex"));
}
export async function open(env, kind, token) {
  const { plaintext } = await compactDecrypt(
    token,
    Buffer.from(env.HUB_KEY, "hex"),
    {
      keyManagementAlgorithms: ["dir"],
      contentEncryptionAlgorithms: ["A256GCM"],
    },
  );
  const v = JSON.parse(new TextDecoder().decode(plaintext));
  check(v.kind === kind && v.origin === env.ORIGIN);
  return v.value;
}
export function metadata(origin) {
  return {
    issuer: origin,
    authorization_endpoint: origin + "/authorize",
    token_endpoint: origin + "/token",
    registration_endpoint: origin + "/register",
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: [
      "none",
      "client_secret_post",
      "client_secret_basic",
    ],
    scopes_supported: [scope, "offline_access"],
    authorization_response_iss_parameter_supported: true,
  };
}
export async function register(env, b) {
  const urls = b.redirect_uris;
  check(
    Array.isArray(urls) &&
      urls.length &&
      urls.length <= 8 &&
      urls.every(
        (u) =>
          typeof u === "string" &&
          u.length < 360 &&
          provider(u) &&
          provider(u) === provider(urls[0]),
      ),
  );
  const agent = provider(urls[0]),
    mode = b.token_endpoint_auth_method || "client_secret_basic";
  check(
    metadata(env.ORIGIN).token_endpoint_auth_methods_supported.includes(mode),
  );
  const secret = mode === "none" ? undefined : key();
  const client_id = await seal(env, "client", {
    urls,
    agent,
    mode,
    digest: secret ? hash(secret) : null,
  });
  return {
    client_id,
    client_secret: secret,
    redirect_uris: urls,
    grant_types: metadata(env.ORIGIN).grant_types_supported,
    response_types: ["code"],
    token_endpoint_auth_method: mode,
    scope,
  };
}
const audience = (e, b) =>
  !b.resource || [e.ORIGIN, e.ORIGIN + "/mcp"].includes(b.resource);
const htmlName = (name) =>
  name.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const pairStyle = `
:root{color-scheme:light dark;font:15px/1.6 system-ui,sans-serif}
body{min-height:100svh;display:grid;place-items:center;margin:0}
main{width:min(390px,86%);padding:22px 0;overflow-wrap:anywhere}
header{display:flex;align-items:center;gap:9px;font-weight:650;font-size:14px}
header:before{content:"";width:10px;height:10px;border-radius:50%;background:#18ab80}
h1{font-size:22px;line-height:1.35;margin:22px 0 12px}
p{margin:12px 0}small{opacity:.76;display:block}
code{display:block;text-align:center;font:600 clamp(20px,7vw,30px)/1.7 ui-monospace,monospace;letter-spacing:.12em;padding:14px 6px;border-radius:14px;background:color-mix(in srgb,CanvasText 6%,Canvas)}
a{display:block;font-weight:600;border-radius:12px;background:CanvasText;color:Canvas;text-decoration:none;text-align:center;padding:11px;margin:18px 0}
`;
export const pairStyleHash = createHash("sha256")
  .update(pairStyle)
  .digest("base64");
function pairingPage(copy, status, name, title, body, ticket) {
  const refresh =
    status === 200
      ? '<meta http-equiv="refresh" content="4;url=/confirm">'
      : "";
  return new Response(
    `<!doctype html><html lang="${copy.lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${refresh}<title>MiceCrew · ${title}</title><style>${pairStyle}</style><main><header>MiceCrew${name ? " · " + htmlName(name) : ""}</header><h1>${title}</h1>${body}</main></html>`,
    {
      status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        ...(ticket
          ? {
              "Set-Cookie":
                "__Host-pair=" +
                ticket +
                "; Path=/; Max-Age=300; Secure; HttpOnly; SameSite=Lax",
            }
          : {}),
      },
    },
  );
}
const page = (copy, name, code, ticket) =>
  pairingPage(
    copy,
    200,
    name,
    copy.title,
    `<p>${copy.code}</p><code>${htmlName(code)}</code><p>${copy.verify}</p><small>${copy.keepOpen}</small>`,
    ticket,
  );
const label = (id) => id.slice(0, 8);
export async function begin(env, q, req) {
  const copy = browserCopy(req);
  const c = await open(env, "client", str(q.client_id, 6000));
  check(
    c.urls.includes(q.redirect_uri) &&
      q.response_type === "code" &&
      q.code_challenge_method === "S256" &&
      /^[\w-]{43}$/.test(q.code_challenge || "") &&
      audience(env, q) &&
      (!q.scope ||
        q.scope
          .split(" ")
          .every((n) => [scope, "offline_access"].includes(n))) &&
      (q.state || "").length <= 2000,
  );
  const id = key(),
    ticket = key(),
    now = Date.now();
  const metadata = JSON.stringify({
    client: hash(q.client_id),
    redirect_uri: q.redirect_uri,
    challenge: q.code_challenge,
    state: q.state || "",
  });
  const r = await env.DB.prepare(
    "UPDATE roles SET armed=0,pair_id=?,ticket=?,oauth=?,expires=?,approval=NULL WHERE provider=? AND archived=0 AND armed>? AND grant_id IS NULL RETURNING agent,name,provider",
  )
    .bind(id, hash(ticket), metadata, now + 300000, c.agent, now)
    .first();
  if (!r)
    return pairingPage(
      copy,
      403,
      agents[c.agent],
      copy.open,
      `<p>${copy.closed}</p><a href="">${copy.retry}</a><small>${copy.pending}</small>`,
    );
  return page(copy, r.name + " · " + r.agent.slice(0, 8), label(id), ticket);
}
export async function confirmPair(env, req) {
  const ticket = req.headers
    .get("cookie")
    ?.match(/(?:^|;\s*)__Host-pair=([\w-]{43})(?:;|$)/)?.[1];
  check(ticket);
  const row = await env.DB.prepare(
    "SELECT pair_id,agent,name,oauth,approval FROM roles WHERE ticket=? AND expires>?",
  )
    .bind(hash(ticket), Date.now())
    .first();
  const copy = browserCopy(req);
  if (!row)
    return pairingPage(copy, 400, "", copy.ended, "<p>" + copy.resume + "</p>");
  if (!row.approval)
    return page(
      copy,
      row.name + " · " + row.agent.slice(0, 8),
      label(row.pair_id),
    );
  const code = key(),
    q = JSON.parse(row.oauth),
    url = new URL(q.redirect_uri);
  const done = await env.DB.prepare(
    "UPDATE roles SET ticket=NULL,pair_id=NULL,approval=NULL,client=?,code_hash=?,code_until=? WHERE agent=? AND ticket=? AND approval=? AND expires>?",
  )
    .bind(
      q.client,
      hash(code),
      Date.now() + authorizationCodeMinutes * 60_000,
      row.agent,
      hash(ticket),
      row.approval,
      Date.now(),
    )
    .run();
  check(done.meta.changes);
  url.searchParams.set("code", code);
  if (q.state) url.searchParams.set("state", q.state);
  url.searchParams.set("iss", env.ORIGIN);
  return new Response(null, {
    status: 302,
    headers: {
      Location: url.href,
      "Set-Cookie":
        "__Host-pair=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax",
    },
  });
}
export async function token(env, b, auth) {
  let cid = b.client_id,
    secret = b.client_secret;
  const basic = auth?.startsWith("Basic ");
  if (basic)
    [cid, secret] = Buffer.from(auth.slice(6), "base64")
      .toString()
      .split(":")
      .map(decodeURIComponent);
  const c = await open(env, "client", str(cid, 6000));
  check(
    audience(env, b) &&
      (!c.digest ||
        ((c.mode === "client_secret_basic") === !!basic &&
          timingSafeEqual(
            Buffer.from(c.digest),
            Buffer.from(hash(str(secret))),
          ))),
  );
  const refresh = b.grant_type === "refresh_token";
  check(refresh || b.grant_type === "authorization_code");
  const now = Date.now(),
    access_token = key(),
    refresh_token = key();
  const where = refresh
    ? "refresh_hash=? AND refresh_until>? AND grant_id IS NOT NULL"
    : "code_hash=? AND code_until>? AND json_extract(oauth,'$.redirect_uri')=? AND json_extract(oauth,'$.challenge')=?";
  const args = [hash(str(refresh ? b.refresh_token : b.code)), now];
  if (!refresh) {
    check(/^[a-zA-Z0-9._~-]{43,128}$/.test(b.code_verifier || ""));
    args.push(str(b.redirect_uri), hash(b.code_verifier));
  }
  const result = await env.DB.prepare(
    `UPDATE roles SET access_hash=?,access_until=?,refresh_hash=?,refresh_until=?,grant_id=coalesce(grant_id,?),code_hash=NULL,code_until=0,oauth=NULL WHERE provider=? AND archived=0 AND client=? AND ${where}`,
  )
    .bind(
      hash(access_token),
      now + 3600000,
      hash(refresh_token),
      now + 30 * 86400000,
      key(),
      c.agent,
      hash(cid),
      ...args,
    )
    .run();
  check(result.meta.changes);
  return {
    access_token,
    refresh_token,
    expires_in: 3600,
    scope,
    token_type: "Bearer",
  };
}
export async function identity(env, req) {
  const bearer = req.headers
    .get("authorization")
    ?.match(/^Bearer ([\w-]{43})$/i)?.[1];
  return bearer
    ? env.DB.prepare(
        "SELECT agent,provider,grant_id,seen,tracking FROM roles WHERE archived=0 AND access_hash=? AND access_until>?",
      )
        .bind(hash(bearer), Date.now())
        .first()
    : null;
}
