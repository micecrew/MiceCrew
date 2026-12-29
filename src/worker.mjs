import { browserCopy } from "./browser-copy.mjs";
import {
  fileOps,
  stageInput,
  ownerFile,
  transfer,
  collectFiles,
} from "./files.mjs";
import {
  identity,
  configured,
  owner,
  register,
  begin,
  confirmPair,
  pairStyleHash,
  token,
  metadata,
} from "./auth.mjs";
import { events, dispatch, retries } from "./wake.mjs";
import { tools, instructions, check } from "./tools.mjs";
import {
  ownerSchedule,
  scheduleGuide,
  scheduleOps,
  tickSchedules,
} from "./schedules.mjs";
import { snapshot, manage, call } from "./tasks.mjs";
const json = (data, status = 200, headers = {}) =>
  Response.json(data, { status, headers });
const deny = () => json({ error: "forbidden" }, 403);
async function parse(r, form = false) {
  check(r.body && Number(r.headers.get("content-length") || 0) <= 65536);
  const reader = r.body.getReader(),
    decoder = new TextDecoder();
  let raw = "",
    size = 0;
  for (;;) {
    const p = await reader.read();
    if (p.done) break;
    size += p.value.length;
    if (size > 65536) {
      await reader.cancel();
      check(false);
    }
    raw += decoder.decode(p.value, { stream: true });
  }
  raw += decoder.decode();
  if (
    form &&
    r.headers
      .get("content-type")
      ?.startsWith("application/x-www-form-urlencoded")
  )
    return Object.fromEntries(new URLSearchParams(raw));
  check(r.headers.get("content-type")?.startsWith("application/json"));
  const b = JSON.parse(raw);
  check(b && typeof b === "object" && !Array.isArray(b));
  return b;
}
async function mcp(env, req) {
  const s = await identity(env, req);
  if (!s)
    return json({ error: "unauthorized" }, 401, {
      "WWW-Authenticate":
        'Bearer resource_metadata="' +
        env.ORIGIN +
        '/.well-known/oauth-protected-resource/mcp", scope="tasks"',
    });
  if (req.method !== "POST") return json({}, 405, { Allow: "POST" });
  const msg = await parse(req),
    b = msg.params || {},
    id = msg.id;
  if (msg.method?.startsWith("notifications/") && id === undefined)
    return new Response(null, { status: 202 });
  const reply = (result) => json({ jsonrpc: "2.0", id, result }),
    err = (code, message, data) =>
      json({ jsonrpc: "2.0", id: id ?? null, error: { code, message, data } });
  if (msg.jsonrpc !== "2.0" || id === undefined)
    return err(-32600, "Invalid request");
  switch (msg.method) {
    case "initialize":
      return reply({
        protocolVersion: ["2025-03-26", "2025-06-18", "2025-11-25"].includes(
          b.protocolVersion,
        )
          ? b.protocolVersion
          : "2025-11-25",
        capabilities: {
          tools: {},
          ...(s.provider === "dot" ? { events: {} } : {}),
        },
        serverInfo: { name: "micecrew", version: "0.20.5" },
        instructions:
          (s.tracking ? scheduleGuide + "\n" : "") +
          instructions(!!env.FILES, s.tracking),
      });
    case "ping":
      return reply({});
    case "tools/list":
      return reply({
        tools: tools.filter(
          (t) =>
            (s.tracking ||
              (t.name !== "track_existing" && !scheduleOps.includes(t.name))) &&
            (env.FILES || !fileOps.includes(t.name)),
        ),
      });
    case "tools/call":
      try {
        const answer = await call(env, s, b.name, b.arguments || {});
        return reply({
          content: [{ type: "text", text: JSON.stringify(answer) }],
        });
      } catch (e) {
        return reply({
          isError: true,
          content: [
            {
              type: "text",
              text: e.public
                ? e.message
                : "Unable to process the tool request.",
            },
          ],
        });
      }
    default:
      if (s.provider === "dot" && msg.method?.startsWith("events/")) {
        try {
          return reply(await events(env, s, msg.method, b));
        } catch {
          return err(-32015, "CallbackEndpointError", {
            reason: "challenge_failed",
          });
        }
      }
      return err(-32601, "Method not found");
  }
}
async function route(req, env, ctx) {
  const u = new URL(req.url),
    path = u.pathname,
    verb = req.method;
  if (!configured(env) || u.origin !== env.ORIGIN) return deny();
  if (req.headers.get("origin") && req.headers.get("origin") !== u.origin)
    return deny();
  if (path === "/admin") {
    const verified = await owner(req, env);
    if (!verified) return deny();
    if (verb === "GET" && req.headers.get("x-hub") === "probe") {
      // Compile against the migrated schema without fetching task or file contents.
      try {
        await env.DB.prepare(
          "SELECT r.tracking,t.schedule_id,s.next_due,f.id FROM roles r, tasks t, schedules s, files f LIMIT 0",
        ).all();
        return json({ ok: true, database: true, files: !!env.FILES });
      } catch {
        return json({ ok: false }, 503);
      }
    }
    if (verb === "GET" && !req.headers.has("x-hub"))
      return new Response(browserCopy(req).signedIn, {
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    if (req.headers.get("x-hub") !== "owner") return deny();
    try {
      if (verb === "GET")
        return json({
          ...(await snapshot(env, u.searchParams.get("rev"))),
          sessionUntil: verified.sessionUntil,
        });
      if (verb === "POST") {
        if (u.searchParams.get("upload") === "input") {
          check(env.FILES, "附件服務未啟用");
          return await stageInput(env, req);
        }
        const body = await parse(req);
        if (
          ["download_result", "confirm_download", "discard_input"].includes(
            body.op,
          )
        ) {
          check(env.FILES, "附件服務未啟用");
          return await ownerFile(env, body);
        }
        if (
          [
            "create_schedule",
            "set_schedule_state",
            "update_schedule",
            "schedule_runs",
          ].includes(body.op)
        )
          return json(await ownerSchedule(env, body));
        const notify = await manage(env, body);
        if (notify) ctx.waitUntil(dispatch(env, notify));
        return json({ ok: true });
      }
      return json({}, 405);
    } catch (e) {
      return json(
        { error: e.public ? e.message : "讀寫失敗，請稍後再試。" },
        e.public ? 400 : 503,
      );
    }
  }
  if (path === "/health") return json({ ok: true });
  if (
    path === "/.well-known/oauth-protected-resource/mcp" ||
    path === "/.well-known/oauth-protected-resource"
  )
    return json({
      resource: u.origin + "/mcp",
      authorization_servers: [u.origin],
      scopes_supported: ["tasks"],
      bearer_methods_supported: ["header"],
    });
  if (
    path === "/.well-known/oauth-authorization-server" ||
    path === "/.well-known/openid-configuration"
  )
    return json(metadata(u.origin));
  if (
    env.LIMITER &&
    !(
      await env.LIMITER.limit({
        key:
          (req.headers.get("cf-connecting-ip") || "local") +
          (path === "/mcp" ? ":mcp" : ":oauth"),
      })
    ).success
  )
    return json({ error: "too_many_requests" }, 429);
  if (path.startsWith("/transfer/")) {
    try {
      return await transfer(env, req, path.slice(10));
    } catch {
      return deny();
    }
  }
  if (path === "/mcp") return mcp(env, req);
  if (path === "/register" && verb === "POST")
    return json(await register(env, await parse(req)), 201);
  if (path === "/authorize" && verb === "GET")
    return begin(env, Object.fromEntries(u.searchParams), req);
  if (path === "/confirm" && verb === "GET") return confirmPair(env, req);
  if (path === "/token" && verb === "POST") {
    try {
      return json(
        await token(
          env,
          await parse(req, true),
          req.headers.get("authorization"),
        ),
      );
    } catch {
      return json({ error: "invalid_grant" }, 400);
    }
  }
  return json({}, 404);
}
export default {
  async fetch(req, env, ctx) {
    let r;
    try {
      r = await route(req, env, ctx);
    } catch {
      r = json({ error: "invalid_request" }, 400);
    }
    r.headers.set("Cache-Control", "private, no-store");
    r.headers.set("Referrer-Policy", "no-referrer");
    r.headers.set("X-Content-Type-Options", "nosniff");
    r.headers.set(
      "Content-Security-Policy",
      "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" +
        (r.headers.get("Content-Type")?.startsWith("text/html")
          ? `; style-src 'sha256-${pairStyleHash}'`
          : ""),
    );
    return r;
  },
  async scheduled(_, env) {
    if (configured(env))
      await Promise.all([
        tickSchedules(env).finally(() => retries(env)),
        collectFiles(env),
      ]);
  },
};
