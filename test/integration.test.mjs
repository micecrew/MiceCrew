import { scheduleFlow } from "./schedule-flow.mjs";
import { fileFlow } from "./file-flow.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomBytes, createHash } from "node:crypto";
import { generateKeyPair, exportJWK, SignJWT } from "jose";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { Webhook } from "standardwebhooks";
import { checkAssistantRoutes } from "../src/readiness.mjs";
const rand = () => randomBytes(32).toString("base64url");
const origin = "https://hub.example.org",
  issuer = "https://demo.cloudflareaccess.com",
  aud = rand(),
  email = "only@example.org";
const credentials = {
  ORIGIN: origin,
  ACCESS_ISSUER: issuer,
  ACCESS_AUD: aud,
  OWNER_EMAIL: email,
  HUB_KEY: randomBytes(32).toString("hex"),
};
const callbacks = {
  grok: "https://www.cursor.com/agents/mcp/oauth/callback",
  duet: "https://claude.ai/api/mcp/auth_callback",
  dot: "https://chatgpt.com/connector_platform_oauth_redirect",
  muse: "https://agent.meta.ai/api/hatch/oauth/callback",
};
test(
  "Workers runtime and D1, signed single-owner sessions, four roles and isolated task flow",
  { timeout: 45000 },
  async (t) => {
    const { publicKey, privateKey } = await generateKeyPair("RS256");
    const token = (user = email, audience = aud, expires = "5m") =>
      new SignJWT({ type: "app", email: user })
        .setProtectedHeader({ alg: "RS256", kid: "one" })
        .setIssuer(issuer)
        .setAudience(audience)
        .setSubject("user-id")
        .setIssuedAt()
        .setExpirationTime(expires)
        .sign(privateKey);
    const payload = await token(),
      secret = "whsec_" + randomBytes(32).toString("base64");
    const deliveries = [];
    const runtime = (files) =>
      convertV4MiniflareOptions({
        modules: true,
        script: readFileSync("dist/worker.js", "utf8"),
        compatibilityDate: "2026-06-01",
        compatibilityFlags: ["nodejs_compat"],
        bindings: credentials,
        d1Databases: ["DB"],
        r2Buckets: files ? ["FILES"] : [],
        outboundService: async (req) => {
          if (req.url === issuer + "/cdn-cgi/access/certs")
            return Response.json({
              keys: [
                { ...(await exportJWK(publicKey)), alg: "RS256", kid: "one" },
              ],
            });
          if (
            [
              "https://chatgpt.com/test-event",
              "https://chatgpt.com/test-event2",
            ].includes(req.url)
          ) {
            const msg = new Webhook(secret).verify(
              await req.text(),
              Object.fromEntries(req.headers),
            );
            if (msg.type === "verification")
              return Response.json({ challenge: msg.challenge });
            deliveries.push({ ...msg, destination: req.url });
            return Response.json({ ok: true });
          }
          if (
            req.url === "https://api.cursor.com/test-hook" &&
            req.headers.get("authorization") === "Bearer example1234"
          ) {
            deliveries.push(await req.json());
            return Response.json({ ok: true });
          }
          return new Response("blocked", { status: 403 });
        },
      });
    const mf = new Miniflare(runtime(true));
    t.after(() => mf.dispose());
    const db = await mf.getD1Database("DB");
    const sql = readFileSync("migrations/0001_initial.sql", "utf8");
    const statements = sql
      .split(/;\s*(?=CREATE |INSERT INTO (roles|meta)\(|$)/)
      .filter((x, i) => i % 2 === 0 && x.trim());
    for (const q of statements) await db.prepare(q.trim()).run();
    const fileSql = readFileSync("migrations/0002_files.sql", "utf8").replace(
      /^--.*$/gm,
      "",
    );
    for (const q of fileSql
      .split(/;\s*(?=CREATE |INSERT INTO file_capacity|ALTER TABLE|$)/)
      .filter((s) => s.trim()))
      await db.prepare(q.trim()).run();
    const machineSql = readFileSync(
      "migrations/0003_machines.sql",
      "utf8",
    ).replace(/^--.*$/gm, "");
    // Simulate upgrading a real account with task, attachment and OAuth state.
    await t.test(
      "migrates populated roles without breaking file or task references",
      async () => {
        await db.batch([
          db.prepare(
            "UPDATE roles SET seen=42, grant_id='existing' WHERE agent='dot'",
          ),
          db.prepare(
            "INSERT INTO tasks(id,agent,title,status,updated,who,entry) VALUES ('old','dot','test','queued',123,'owner','test')",
          ),
          db.prepare(
            "INSERT INTO files(id,task_id,direction,name,bytes,sha256,state,created,expires) VALUES ('file','old','input','f.txt',10,'hash','ready',120,180)",
          ),
        ]);
        await db.batch(
          machineSql
            .split(
              /;\s*(?=CREATE |DROP |INSERT INTO roles|ALTER TABLE|UPDATE meta SET rev=rev\+1 WHERE id=1;\s*$|$)/,
            )
            .filter((x) => x.trim())
            .map((q) => db.prepare(q.trim())),
        );
        assert.deepEqual(
          (await db.prepare("PRAGMA foreign_key_check").all()).results,
          [],
        );
        assert.deepEqual(
          await db
            .prepare(
              "SELECT r.agent,r.provider,r.seen,r.grant_id FROM files f JOIN tasks t ON f.task_id=t.id JOIN roles r ON t.agent=r.agent WHERE f.id='file'",
            )
            .first(),
          { agent: "dot", provider: "dot", seen: 42, grant_id: "existing" },
        );
        await db.batch([
          db.prepare("DELETE FROM files WHERE id='file'"),
          db.prepare("DELETE FROM tasks WHERE id='old'"),
          db.prepare("DELETE FROM history WHERE task='old'"),
          db.prepare("UPDATE roles SET seen=0,grant_id=NULL WHERE agent='dot'"),
        ]);
      },
    );
    await db.batch(
      readFileSync("migrations/0004_schedules.sql", "utf8")
        .replace(/^--.*$/gm, "")
        .split(
          /;\s*(?=CREATE |ALTER TABLE|UPDATE meta SET rev=rev\+1 WHERE id=1;\s*$|$)/,
        )
        .filter((x) => x.trim())
        .map((q) => db.prepare(q.trim())),
    );
    const request = (path, body, headers = {}) =>
      mf.dispatchFetch(origin + path, {
        method: body ? "POST" : "GET",
        headers: { "content-type": "application/json", ...headers },
        body: body ? JSON.stringify(body) : undefined,
        redirect: "manual",
      });
    for (const path of [
      "/.well-known/oauth-authorization-server",
      "/.well-known/openid-configuration",
    ]) {
      const meta = await (await request(path)).json();
      assert(meta.scopes_supported.includes("offline_access"));
      assert(meta.grant_types_supported.includes("refresh_token"));
    }
    const admin = (b, jwt = payload, path = "/admin") =>
      request(path, b, { "X-Hub": "owner", "Cf-Access-Jwt-Assertion": jwt });
    const operate = async (b) => {
      const resp = await admin(b);
      assert.equal(resp.status, 200, await resp.text());
    };
    const snap = async () => {
      const r = await admin();
      assert.equal(r.status, 200);
      return r.json();
    };
    assert.equal((await request("/admin")).status, 403);
    await t.test(
      "owner deployment probe exposes no task or file data",
      async () => {
        const probe = (jwt) =>
          request("/admin", null, {
            "X-Hub": "probe",
            "Cf-Access-Jwt-Assertion": jwt,
          });
        assert.equal((await probe("")).status, 403);
        assert.equal(
          (await probe(await token("other@example.org"))).status,
          403,
        );
        assert.deepEqual(await (await probe(payload)).json(), {
          ok: true,
          database: true,
          files: true,
        });
      },
    );
    assert.equal(
      (
        await admin(
          { op: "assign", agent: "muse", title: "x" },
          await token("other@example.org"),
        )
      ).status,
      403,
    );
    assert.equal((await admin(null, await token(email, rand()))).status, 403);
    assert.equal(
      (await admin(null, await token(email, aud, "-2h"))).status,
      403,
    );
    assert.equal(
      (await admin(null, payload.slice(0, -6) + "wrong!")).status,
      403,
    );
    assert.equal((await request("/mcp")).status, 401);
    await checkAssistantRoutes(origin, (url, options) =>
      mf.dispatchFetch(url, options),
    );
    assert.equal((await request("/")).status, 404);
    assert.equal(
      (
        await request("/admin", null, {
          "cf-access-authenticated-user-email": email,
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await request("/register", {
          redirect_uris: ["https://not.example/callback"],
        })
      ).status,
      400,
    );
    const clients = {};
    async function connectMachine(a, provider) {
      const uri = callbacks[provider];
      const { client_id } = await (
        await request("/register", {
          redirect_uris: [uri],
          token_endpoint_auth_method: "none",
        })
      ).json();
      assert(client_id);
      const verifier = rand();
      const start =
        "/authorize?" +
        new URLSearchParams({
          client_id,
          redirect_uri: uri,
          code_challenge_method: "S256",
          code_challenge: createHash("sha256")
            .update(verifier)
            .digest("base64url"),
          response_type: "code",
          state: "own",
          scope: provider === "dot" ? "tasks offline_access" : "tasks",
        });
      const early = await request(start, null, { "accept-language": "zh-TW" });
      assert.equal(early.status, 403);
      const guide = await early.text();
      assert.match(guide, /新增並配對/);
      assert.match(guide, /繼續配對.*開放配對 10 分鐘/);
      assert.match(guide, /href="">已開放，重試連線/);
      assert(!guide.includes(client_id) && !guide.includes("http-equiv"));
      assert(!early.headers.has("set-cookie"));
      const digest = createHash("sha256")
        .update(guide.match(/<style>([\s\S]*?)<\/style>/)[1])
        .digest("base64");
      assert(
        early.headers
          .get("content-security-policy")
          .includes("style-src 'sha256-" + digest + "'"),
      );
      if (provider === "grok") {
        await t.test(
          "Closing a window or declining a single request never authorizes or revokes a different account",
          async () => {
            await operate({ op: "arm", agent: a });
            const { armed } = (await snap()).armed.find((x) => x.agent === a);
            const close = { op: "closePairing", agent: a, armed };
            assert.equal(
              (await admin({ ...close, armed: armed - 1 })).status,
              400,
            );
            await operate(close);
            assert.equal((await request(start)).status, 403);
            await operate({ op: "arm", agent: a });
            const refused = await request(start);
            const prior = (await snap()).requests.find((x) => x.agent === a);
            const decline = { op: "closePairing", agent: a, id: prior.id };
            assert.equal((await admin(close)).status, 400);
            assert.equal(
              (await admin({ ...decline, agent: "dot" })).status,
              400,
            );
            await operate(decline);
            const stopped = await request("/confirm", null, {
              cookie: refused.headers.get("set-cookie").split(";")[0],
              "accept-language": "zh-TW",
            });
            assert.equal(stopped.status, 400);
            assert.match(await stopped.text(), /配對已結束/);
            assert.equal(
              (await admin({ op: "approve", id: prior.id })).status,
              400,
            );
            assert(!(await snap()).connections.includes(a));
          },
        );
      }
      await operate({ op: "arm", agent: a });
      const login = await request(start, null, {
        "accept-language": "es-MX, en;q=0.8",
      });
      assert.equal(login.status, 200);
      const ticket = login.headers.get("set-cookie").split(";")[0];
      const row = (await snap()).requests[0];
      assert.equal(a, row.agent);
      const page = await login.text();
      assert(
        page.includes(row.label) && page.includes("Código de vinculación"),
      );
      const waiting = await request("/confirm", null, {
        cookie: ticket,
        "accept-language": "zh-CN",
      });
      assert.equal(waiting.status, 200);
      const pendingPage = await waiting.text();
      assert(pendingPage.includes(row.label) && pendingPage.includes("配对码"));
      await operate({ op: "approve", id: row.id });
      const approving = await snap();
      assert(!approving.connections.includes(a));
      assert.deepEqual(
        approving.authorizing.find((x) => x.agent === a),
        { agent: a, until: row.until },
      );
      const tooLate = { op: "closePairing", agent: a, id: row.id };
      assert.equal((await admin(tooLate)).status, 400);
      const beforeRedirect = Date.now();
      const confirm = await request("/confirm", null, { cookie: ticket });
      const afterRedirect = Date.now();
      assert.equal(confirm.status, 302);
      const pending = (await snap()).authorizing.find((x) => x.agent === a);
      assert(pending);
      assert(
        pending.until >= beforeRedirect + 180_000 &&
          pending.until <= afterRedirect + 180_000,
        "Allow three minutes from the redirect for the app to finish signing in",
      );
      const location = new URL(confirm.headers.get("location"));
      assert.equal(location.searchParams.get("state"), "own");
      const params = {
        grant_type: "authorization_code",
        code: location.searchParams.get("code"),
        code_verifier: verifier,
        redirect_uri: uri,
        client_id,
      };
      assert.equal(
        (await request("/token", { ...params, code_verifier: rand() })).status,
        400,
      );
      const issued = await (await request("/token", params)).json();
      assert(issued.access_token);
      assert.equal((await admin(tooLate)).status, 400);
      assert(!(await snap()).authorizing.some((x) => x.agent === a));
      assert((await snap()).connections.includes(a));
      assert.equal((await request("/token", params)).status, 400);
      const renew = {
        grant_type: "refresh_token",
        client_id,
        refresh_token: issued.refresh_token,
      };
      const live = await (await request("/token", renew)).json();
      assert(live.access_token);
      assert.equal((await request("/token", renew)).status, 400);
      const headers = { authorization: "Bearer " + live.access_token };
      const rpc = async (method, params = {}) => {
        const r = await request(
          "/mcp",
          { jsonrpc: "2.0", id: 1, method, params },
          headers,
        );
        if (r.status === 401) return "revoked";
        const msg = await r.json();
        if (msg.error) return msg.error;
        return msg.result;
      };
      const call = async (name, args) => {
        const result = await rpc("tools/call", { name, arguments: args });
        if (result.isError)
          assert.doesNotMatch(result.content[0].text, /\p{Script=Han}/u);
        return result === "revoked"
          ? result
          : result.isError
            ? "denied"
            : JSON.parse(result.content[0].text);
      };
      clients[a] = { call, rpc };
      assert.equal((await rpc("tools/list")).tools.length, 7);
      assert.doesNotMatch(
        (await rpc("initialize")).instructions,
        /register_schedule/,
      );
      assert.equal(await call("my_schedules", {}), "denied");
      assert.equal((await request("/admin", null, headers)).status, 403);
      if (provider === "dot") {
        let r = await rpc("events/subscribe", {
          name: "task.ready",
          delivery: {
            mode: "webhook",
            url:
              a === "dot"
                ? "https://chatgpt.com/test-event"
                : "https://chatgpt.com/test-event2",
            secret,
          },
        });
        assert(r.id, JSON.stringify(r));
      }
      if (a === "grok") {
        // The Mac form submits op, url and secret. No agent selector.
        const form = {
          op: "grok",
          url: "https://api.cursor.com/test-hook",
          secret: "example1234",
        };
        await operate(form);
        assert.equal((await admin({ ...form, agent: "dot" })).status, 400);
        await operate({ ...form, agent: "grok" });
      }
      await operate({ op: "assign", agent: a, title: "only " + a });
    }
    for (const a of Object.keys(callbacks)) await connectMachine(a, a);
    assert.equal((await snap()).connections.length, 4);
    for (const [agent, { call }] of Object.entries(clients)) {
      const { items } = await call("inbox");
      assert.equal(items.length, 1);
      assert.equal(items[0].title, "only " + agent);
      const { task_id } = items[0],
        ref = { task_id, version: 1 };
      assert.equal(
        await clients[agent === "dot" ? "duet" : "dot"].call("claim", ref),
        "denied",
      );
      const race = await Promise.all([call("claim", ref), call("claim", ref)]);
      assert.equal(race.filter((x) => x === "denied").length, 1);
      assert.equal(
        (
          await call("report", {
            task_id,
            version: 2,
            status: "waiting",
            note: "pick?",
          })
        ).version,
        3,
      );
      await operate({ op: "reply", id: task_id, version: 3, answer: "B" });
      assert.equal((await call("inbox")).items[0].last_owner_reply, "B");
      assert.equal(
        (
          await call("report", {
            task_id,
            version: 4,
            status: "done",
            note: "ready",
          })
        ).status,
        "done",
      );
    }
    const p = {
      external_id: "x",
      title: "weekly",
      note: "Monday",
      status: "working",
    };
    const call = clients.muse.call;
    assert.equal(await call("track_existing", p), "denied");
    await operate({ op: "track", agent: "muse", enabled: true });
    await t.test(
      "已授權的助理可在初始化和唯讀清單取得相同排程說明",
      async () => {
        const init = await clients.muse.rpc("initialize");
        const menu = (await clients.muse.rpc("tools/list")).tools;
        const { schedules, sync_guide } = await call("my_schedules", {});
        assert.deepEqual(schedules, []);
        assert.equal(init.serverInfo.version, "0.20.5");
        assert.ok(init.instructions.startsWith(sync_guide + "\n"));
        assert.match(init.instructions, /Never bypass permissions/);
        assert.doesNotMatch(
          JSON.stringify([init.instructions, menu, sync_guide]),
          /\p{Script=Han}/u,
        );
        for (const name of [
          "my_schedules",
          "register_schedule",
          "begin_schedule_run",
          "report",
        ]) {
          assert.ok(menu.some((tool) => tool.name === name));
          assert.ok(sync_guide.includes(name));
        }
        for (const field of [
          "external_id",
          "task.ready",
          "current_slot",
          "scheduled_for",
          "task_id",
          "version",
        ])
          assert.ok(sync_guide.includes(field));
        assert(
          !menu.some((tool) =>
            [
              "create_schedule",
              "update_schedule",
              "set_schedule_state",
              "cancel_schedule",
            ].includes(tool.name),
          ),
        );
        assert.equal(await clients.grok.call("my_schedules", {}), "denied");
      },
    );
    const ext = await call("track_existing", p);
    assert.equal(ext.version, 1);
    assert.equal((await call("track_existing", p)).version, 1);
    assert.equal((await call("inbox")).items.length, 0);
    const data = await snap();
    assert.equal(data.tasks.length, 5);
    assert(data.sessionUntil > Date.now());
    assert(!JSON.stringify(data).includes("example1234"));
    assert.equal(
      (await (await admin(null, payload, "/admin?rev=" + data.rev)).json())
        .unchanged,
      true,
    );
    assert(deliveries.length >= 2);
    const grokMessages = deliveries.filter((m) => m.event === "task.ready");
    assert(grokMessages.length > 0);
    for (const event of grokMessages) {
      assert.deepEqual(Object.keys(event).sort(), [
        "event",
        "task_id",
        "version",
      ]);
      assert.equal(typeof event.task_id, "string");
      assert(Number.isInteger(event.version));
    }
    assert(deliveries.some((m) => m.name === "task.ready"));
    assert(!JSON.stringify(deliveries).includes("only "));
    await t.test(
      "owner continues a finished or running assignment in place",
      async () => {
        const dot = clients.dot.call;
        const original = data.tasks.find(
          (x) => x.agent === "dot" && x.title === "only dot",
        );
        const task_id = original.id;
        assert.equal(data.supportsFollowUp, true);
        assert.equal(original.status, "done");
        const update = {
          op: "reply",
          follow_up: true,
          id: task_id,
          agent: "dot",
          version: original.version,
          answer: "Explain the second point",
        };
        for (const invalid of [
          { follow_up: false },
          { agent: "muse" },
          { answer: " " },
          { answer: "a".repeat(2001) },
          { version: original.version - 1 },
          { id: ext.task_id, agent: "muse", version: ext.version },
        ])
          assert.equal((await admin({ ...update, ...invalid })).status, 400);
        const responses = await Promise.all([admin(update), admin(update)]);
        assert.deepEqual(responses.map((x) => x.status).sort(), [200, 400]);
        const { items } = await dot("inbox");
        assert.equal(items.length, 1);
        const item = items[0];
        assert.equal(item.task_id, task_id);
        assert.equal(item.version, original.version + 1);
        assert.equal(item.status, "working");
        assert.equal(item.title, original.title);
        assert.equal(item.note, "ready");
        assert.equal(item.last_owner_reply, update.answer);
        assert.equal(item.owner_reply_pending, true);
        assert.deepEqual(item.pending_owner_replies, [update.answer]);
        assert.equal((await clients.muse.call("inbox")).items.length, 0);
        const detail = "Prefer primary sources";
        await operate({ ...update, answer: detail, version: item.version });
        const latest = (await dot("inbox")).items[0];
        assert.equal(latest.last_owner_reply, detail);
        assert.deepEqual(latest.pending_owner_replies, [update.answer, detail]);
        assert.equal(
          (await admin({ ...update, version: item.version })).status,
          400,
        );
        assert.equal(
          await dot("claim", { task_id, version: item.version }),
          "denied",
        );
        const report = (version, status, note) =>
          dot("report", { task_id, version, status, note });
        assert.equal(
          await report(item.version, "done", "missed the second message"),
          "denied",
        );
        const progress = await report(
          latest.version,
          "working",
          "checking sources",
        );
        assert.equal((await dot("inbox")).items[0].owner_reply_pending, false);
        assert.deepEqual(
          (await dot("inbox")).items[0].pending_owner_replies,
          [],
        );
        await operate({
          ...update,
          answer: "Include links",
          version: progress.version,
        });
        assert.equal(
          await report(progress.version, "done", "old result"),
          "denied",
        );
        const next = (await dot("inbox")).items[0];
        assert.equal(next.note, "checking sources");
        assert.equal(next.last_owner_reply, "Include links");
        assert.equal(next.owner_reply_pending, true);
        assert.deepEqual(next.pending_owner_replies, ["Include links"]);
        assert.equal(
          (await report(next.version, "done", "updated result")).status,
          "done",
        );
        const after = await snap();
        assert.equal(after.tasks.length, data.tasks.length);
        assert.equal(
          after.tasks.find((x) => x.id === task_id).note,
          "updated result",
        );
        assert.deepEqual(
          after.history
            .filter((h) => h.task === task_id)
            .slice(0, 6)
            .map((h) => h.note),
          [
            "updated result",
            "Include links",
            "checking sources",
            detail,
            update.answer,
            "ready",
          ],
        );
        assert.equal((await dot("inbox")).items.length, 0);
        assert(
          deliveries.some(
            (m) =>
              m.name === "task.ready" &&
              m.data.task_id === task_id &&
              m.data.version === item.version,
          ),
        );
        assert(!JSON.stringify(deliveries).includes(update.answer));
      },
    );
    // Retrying an identical saved draft is safe. An edited copy with the same
    // local id must stay on the Mac until the owner resolves the difference.
    const draft = {
      op: "assign",
      draft: crypto.randomUUID(),
      agent: "duet",
      title: "報告",
      detail: "第一版",
    };
    await operate(draft);
    await operate(draft);
    assert.equal((await admin({ ...draft, detail: "第二版" })).status, 400);
    assert.equal((await admin({ ...draft, agent: "muse" })).status, 400);
    const final = await snap();
    const copied = final.tasks.filter((t) => t.id === "local-" + draft.draft);
    assert.equal(copied.length, 1);
    assert.equal(copied[0].detail, "第一版");
    assert.equal(
      final.history.filter((h) => h.task === copied[0].id).length,
      1,
    );
    await t.test(
      "multiple owner messages before claim stay ordered through claim and until a versioned report",
      async () => {
        const task_id = copied[0].id;
        const duet = clients.duet.call;
        const inbox = async () =>
          (await duet("inbox")).items.find((t) => t.task_id === task_id);
        const send = (version, answer) =>
          operate({
            op: "reply",
            follow_up: true,
            agent: "duet",
            id: task_id,
            version,
            answer,
          });
        const messages = ["加上表格", "附上連結\n第二行", "附上連結\n第二行"];
        let version = 1;
        for (const text of messages) await send(version++, text);
        const q = await inbox();
        assert.equal(q.status, "queued");
        assert.equal(q.version, version);
        assert.deepEqual(q.pending_owner_replies, messages);
        assert.equal(q.last_owner_reply, messages.at(-1));
        assert.equal(q.detail, draft.detail);
        const events = (await snap()).history
          .filter((h) => h.task === task_id)
          .reverse();
        assert.deepEqual(
          events.map((h) => h.queued_reply),
          [0, 1, 1, 1],
        );
        assert.equal(await duet("claim", { task_id, version: 1 }), "denied");
        const claim = await duet("claim", { task_id, version });
        assert.equal(claim.status, "working");
        assert.deepEqual((await inbox()).pending_owner_replies, messages);
        await send(claim.version, "再加日期");
        const after = await inbox();
        assert.deepEqual(after.pending_owner_replies, [
          ...messages,
          "再加日期",
        ]);
        assert.equal(
          (
            await duet("report", {
              task_id,
              version: after.version,
              status: "waiting",
              note: "哪一天？",
            })
          ).status,
          "waiting",
        );
        assert.deepEqual((await inbox()).pending_owner_replies, []);
        await operate({
          op: "reply",
          id: task_id,
          version: after.version + 1,
          answer: "明天",
        });
        await send(after.version + 2, "台灣時間");
        const last = await inbox();
        assert.deepEqual(last.pending_owner_replies, ["明天", "台灣時間"]);
        assert.equal(
          (
            await duet("report", {
              task_id,
              version: last.version,
              status: "done",
              note: "finished",
            })
          ).status,
          "done",
        );
        assert.equal(await inbox(), undefined);
      },
    );
    await fileFlow(t, {
      mf,
      db,
      payload,
      clients,
      origin,
      snap,
      admin,
      operate,
    });

    await t.test(
      "兩個 Dot 的 OAuth、任務、通知、撤銷、封存與名稱各自獨立",
      async () => {
        const second = crypto.randomUUID(),
          third = crypto.randomUUID();
        const register = {
          op: "createMachine",
          agent: second,
          name: "Dot alternate",
          provider: "dot",
        };
        await operate(register);
        assert.equal((await admin(register)).status, 400);
        assert.equal(
          (await admin({ ...register, agent: "other" })).status,
          400,
        );
        await operate({ ...register, agent: third, name: "Dot third" });
        await operate({ op: "arm", agent: third });
        assert.equal((await admin({ op: "arm", agent: second })).status, 400);
        await operate({ op: "revoke", agent: third });
        await connectMachine(second, "dot");
        const row = (await snap()).machines.find((m) => m.agent === second);
        assert.deepEqual(row, {
          agent: second,
          provider: "dot",
          name: "Dot alternate",
          archived: false,
          version: 1,
        });
        const rename = {
          op: "renameMachine",
          agent: second,
          version: 1,
          name: "Other Dot",
        };
        await operate(rename);
        assert.equal((await admin(rename)).status, 400);
        const archive = {
          op: "archiveMachine",
          agent: second,
          version: 2,
          archived: true,
        };
        assert.equal((await admin(archive)).status, 400);
        const inbox = await clients[second].call("inbox");
        assert.equal(inbox.agent, second);
        assert.equal(inbox.items.length, 1);
        assert.equal(inbox.items[0].title, "only " + second);
        const ref = { task_id: inbox.items[0].task_id, version: 1 };
        assert(
          !(await clients.dot.call("inbox")).items.some(
            (x) => x.task_id === ref.task_id,
          ),
        );
        assert.equal(await clients.dot.call("claim", ref), "denied");
        assert.equal((await clients[second].call("claim", ref)).version, 2);
        assert.equal(
          await clients.dot.call("request_upload", {
            task_id: ref.task_id,
            name: "no.pdf",
            bytes: 1,
            sha256: "a".repeat(64),
          }),
          "denied",
        );
        assert.equal(
          (
            await clients[second].call("report", {
              ...ref,
              version: 2,
              status: "waiting",
              note: "which?",
            })
          ).version,
          3,
        );
        await operate({
          op: "reply",
          id: ref.task_id,
          answer: "yes",
          version: 3,
        });
        await snap();
        const alerts = deliveries.filter(
          (x) => x.data?.task_id === ref.task_id,
        );
        assert(
          alerts.length > 0 &&
            alerts.every((x) => x.destination.endsWith("test-event2")),
        );
        await operate({ op: "revoke", agent: second });
        assert.equal(await clients[second].call("inbox"), "revoked");
        assert.equal((await clients.dot.call("inbox")).agent, "dot");
        assert.equal((await admin(archive)).status, 400);
        await operate({ op: "cancel", id: ref.task_id, version: 4 });
        await operate(archive);
        assert.equal(
          (await admin({ op: "assign", agent: second, title: "denied" }))
            .status,
          400,
        );
        assert.equal((await admin({ op: "arm", agent: second })).status, 400);
        await operate({ ...archive, version: 3, archived: false });
        assert.equal(
          (await snap()).machines.find((x) => x.agent === second).version,
          4,
        );
      },
    );
    await scheduleFlow(t, { admin, operate, mf, db, clients, snap });
    await t.test(
      "without R2, the local MCP can assign and the bot can finish text work",
      async () => {
        await mf.setOptions(runtime(false));
        const { board } = await import("../dispatch/board.mjs");
        const { cloud } = await import("../dispatch/transport.mjs");
        const base = "https://test.account.workers.dev";
        const service = board(
          cloud(
            base,
            async () => "stub",
            async (_, opts) =>
              opts.method === "GET"
                ? Response.json({ ...(await snap()), origin: base })
                : admin(JSON.parse(opts.body)),
          ),
        );
        const { storage, files } = await snap();
        assert.equal(storage, null);
        assert.deepEqual(files, []);
        const { rpc, call } = clients.duet;
        const tools = (await rpc("tools/list")).tools.map((t) => t.name);
        assert(!tools.includes("request_upload"));
        assert.doesNotMatch(
          (await rpc("initialize")).instructions,
          /request_upload|list_files/,
        );
        const task = {
          request_id: "text-test",
          agent: "duet",
          title: "text only",
        };
        await assert.rejects(
          service.assign_task({ ...task, attachments: [{ name: "x" }] }),
          /text-only/,
        );
        const { task_id } = await service.assign_task(task);
        assert(task_id);
        await call("claim", { task_id, version: 1 });
        const done = await call("report", {
          task_id,
          version: 2,
          status: "done",
          note: "OK",
        });
        assert.equal(done.status, "done");
        assert.equal(
          (await service.get_task({ task_id, history_offset: 0 })).status,
          "done",
        );
      },
    );
    for (const [agent, { call }] of Object.entries(clients)) {
      await operate({ op: "revoke", agent });
      assert.equal(await call("inbox"), "revoked");
    }
    assert.equal((await snap()).connections.length, 0);
  },
);
