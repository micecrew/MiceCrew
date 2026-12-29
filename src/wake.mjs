import { timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";
import { seal, open } from "./auth.mjs";
import { Webhook } from "standardwebhooks";
import { check, key, hash, str } from "./tools.mjs";
export const eventDef = {
  name: "task.ready",
  description:
    "A new task or an answer from the owner is ready. Check inbox for the current state.",
  delivery: ["webhook"],
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  payloadSchema: {
    type: "object",
    properties: { task_id: { type: "string" }, version: { type: "integer" } },
    required: ["task_id", "version"],
    additionalProperties: false,
  },
};
export function destination(agent, url) {
  const u = new URL(str(url, 2500));
  const host =
    agent === "dot"
      ? /(^|\.)(openai\.com|chatgpt\.com)$/
      : /(^|\.)(grok\.com|cursor\.com|x\.ai|cursor\.sh)$/;
  check(
    u.protocol === "https:" &&
      !u.port &&
      !u.username &&
      !u.password &&
      !u.hash &&
      host.test(u.hostname),
    "請使用官方 HTTPS 回呼網址",
  );
  return u;
}
function signed(sub, id, body) {
  const now = new Date();
  return {
    "webhook-id": id,
    "webhook-timestamp": String(Math.floor(+now / 1000)),
    "webhook-signature": new Webhook(sub.secret).sign(id, now, body),
    "X-MCP-Subscription-Id": sub.id,
  };
}
async function deliver(agent, url, body, headers, challenge = false) {
  const u = destination(agent, url);
  const r = await fetch(u, {
    method: "POST",
    redirect: "manual",
    signal: AbortSignal.timeout(8500),
    body,
    headers: { "Content-Type": "application/json", ...headers },
  });
  check(r.ok);
  if (!challenge) {
    await r.body?.cancel();
    return;
  }
  const reader = r.body.getReader();
  let raw = "";
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      raw += new TextDecoder().decode(part.value);
      check(raw.length < 4096);
    }
  } finally {
    await reader.cancel();
  }
  return JSON.parse(raw);
}
export async function storeGrok(env, b, machine) {
  const url = destination("grok", b.url).href,
    secret = str(b.secret, 1000);
  check(/^[\x21-\x7e]{8,1000}$/.test(secret));
  const val = await seal(env, "grok", { url, secret });
  const r = await env.DB.prepare(
    "UPDATE roles SET hook=?,hook_id='grok',hook_until=? WHERE agent=? AND provider='grok' AND archived=0 AND refresh_until>?",
  )
    .bind(val, Number.MAX_SAFE_INTEGER, machine, Date.now())
    .run();
  check(r.meta.changes, "請先配對 Grok Bot");
}
export async function events(env, s, method, b) {
  check(s.provider === "dot");
  if (method === "events/list") return { events: [eventDef] };
  if (method === "events/unsubscribe") {
    await env.DB.prepare(
      "UPDATE roles SET hook=NULL,hook_until=0,hook_id=NULL WHERE agent=? AND provider='dot' AND grant_id=? AND hook_id=?",
    )
      .bind(s.agent, s.grant_id, str(b.id || b.subscriptionId, 100))
      .run();
    return {};
  }
  check(
    method === "events/subscribe" &&
      b.name === eventDef.name &&
      !Object.keys(b.arguments || {}).length &&
      b.delivery?.mode === "webhook",
  );
  const { url, secret } = b.delivery;
  destination("dot", url);
  check(
    typeof secret === "string" &&
      /^whsec_[a-zA-Z0-9+/]{32,86}={0,2}$/.test(secret) &&
      Buffer.from(secret.slice(6), "base64").length <= 64,
  );
  const id =
    "sub_" + hash(JSON.stringify(["dot", s.grant_id, url, b.name, {}]));
  const old = await env.DB.prepare(
    "SELECT hook FROM roles WHERE agent=? AND provider='dot' AND grant_id=? AND hook_id=? AND hook_until>?",
  )
    .bind(s.agent, s.grant_id, id, Date.now())
    .first("hook");
  if (!old || (await open(env, "dot", old)).secret !== secret) {
    const challenge = key(),
      body = JSON.stringify({ type: "verification", challenge });
    const res = await deliver(
      "dot",
      url,
      body,
      signed({ id, secret }, key(), body),
      true,
    );
    check(
      typeof res.challenge === "string" &&
        Buffer.byteLength(res.challenge) === challenge.length &&
        timingSafeEqual(Buffer.from(challenge), Buffer.from(res.challenge)),
    );
  }
  const expires = Date.now() + 86400000;
  const r = await env.DB.prepare(
    "UPDATE roles SET hook_id=?,hook=?,hook_until=? WHERE agent=? AND provider='dot' AND grant_id=?",
  )
    .bind(
      id,
      await seal(env, "dot", { url, secret }),
      expires,
      s.agent,
      s.grant_id,
    )
    .run();
  check(r.meta.changes);
  return {
    id,
    refreshBefore: new Date(expires).toISOString(),
    cursor: null,
    truncated: false,
  };
}
// A short, conditional lease prevents simultaneous sends. Retries keep the same event ID.
export async function dispatch(env, id) {
  const now = Date.now(),
    db = env.DB;
  const t = await db
    .prepare(
      "UPDATE tasks SET retry_at=?,tries=tries+1 WHERE id=? AND delivery='pending' AND retry_at<=? AND EXISTS(SELECT 1 FROM roles r WHERE r.agent=tasks.agent AND r.hook_until>? AND r.refresh_until>?) RETURNING id,version,agent,updated,tries",
    )
    .bind(now + 60000, id, now, now, now)
    .first();
  if (!t) return;
  const h = await db
    .prepare(
      "SELECT provider,hook_id,hook FROM roles WHERE agent=? AND hook_until>? AND archived=0 AND refresh_until>?",
    )
    .bind(t.agent, now, now)
    .first();
  if (!h) return;
  const data = { task_id: t.id, version: t.version },
    dot = h.provider === "dot",
    eventId = t.id + "_" + t.version;
  const payload = JSON.stringify(
    dot
      ? {
          eventId,
          name: eventDef.name,
          timestamp: new Date(t.updated).toISOString(),
          data,
          cursor: null,
        }
      : { event: eventDef.name, ...data },
  );
  let state = "sent";
  try {
    const { url, secret } = await open(env, h.provider, h.hook);
    await deliver(
      h.provider,
      url,
      payload,
      dot
        ? signed({ id: h.hook_id, secret }, eventId, payload)
        : { Authorization: "Bearer " + secret },
    );
  } catch {
    state = t.tries >= 4 ? "failed" : "pending";
  }
  await db
    .prepare(
      "UPDATE tasks SET delivery=?,retry_at=? WHERE id=? AND version=? AND tries=?",
    )
    .bind(
      state,
      Date.now() + [30000, 120000, 300000, 0][t.tries - 1],
      id,
      t.version,
      t.tries,
    )
    .run();
}
export async function retries(env) {
  const n = Date.now();
  const { results } = await env.DB.prepare(
    "SELECT t.id FROM tasks t JOIN roles r ON r.agent=t.agent WHERE delivery='pending' AND retry_at<=? AND r.hook_until>? AND r.refresh_until>? ORDER BY retry_at LIMIT 4",
  )
    .bind(n, n, n)
    .all();
  await Promise.all(results.map((t) => dispatch(env, t.id)));
}
