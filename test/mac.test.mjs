import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { launch } from "../local.mjs";
test("本機初次啟動、草稿隔離、本人授權過期及明確送出", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "micecrew-board-"));
  async function use(app) {
    const [base, nonce] = app.address.split("#");
    const open = () =>
      fetch(base + "start", {
        method: "POST",
        headers: { origin: base.slice(0, -1), "x-boot": nonce },
      });
    const { session } = await (await open()).json();
    assert(session);
    assert.equal((await open()).status, 403);
    assert.equal((await fetch(base + "api")).status, 403);
    const call = (b, route = "api", origin = base.slice(0, -1)) =>
      fetch(base + route, {
        method: b ? "POST" : "GET",
        body: b ? JSON.stringify(b) : undefined,
        headers: { origin, "x-hub": session },
      });
    assert.equal(
      (await call(null, "api", "https://wrong.invalid")).status,
      403,
    );
    return call;
  }
  const app = await launch({ directory });
  const local = await use(app);
  assert.equal(
    (await local({ op: "assign", agent: "dot", title: "draft" })).status,
    200,
  );
  const draft = (await (await local()).json()).tasks[0];
  assert.equal(draft.status, "draft");
  app.close();
  let network = [],
    login = false,
    expired = false;
  const cloud = await launch({
    directory,
    origin: "https://test.hub.workers.dev",
    getToken: async (action) => {
      if (action === "login") login = true;
      if (!login) throw Error("login first");
      return "session-token";
    },
    request: async (url, req) => {
      assert.equal(req.headers["cf-access-token"], "session-token");
      network.push(req.body);
      if (expired) return new Response(null, { status: 302 });
      return Response.json(req.body ? { ok: true } : { tasks: [], rev: 3 });
    },
  });
  t.after(() => cloud.close());
  const remote = await use(cloud);
  assert.equal((await remote()).status, 401);
  assert.equal((await remote({}, "login")).status, 200);
  assert.equal((await (await remote()).json()).tasks.length, 1);
  assert(!network.some(Boolean));
  assert.equal(
    (await remote({ op: "publishDraft", id: draft.id })).status,
    200,
  );
  assert.equal(JSON.parse(network.at(-1)).draft, draft.id);
  assert.equal((await (await remote()).json()).tasks.length, 0);
  expired = true;
  assert.equal((await remote()).status, 401);
});

test("本機分工、進度更新、版本與重啟持久性", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "desk-local-"));
  const connect = async (app) => {
    const [base, nonce] = app.address.split("#");
    const origin = base.slice(0, -1);
    const { session } = await (
      await fetch(base + "start", {
        method: "POST",
        headers: { origin, "x-boot": nonce },
      })
    ).json();
    assert(session);
    return (b) =>
      fetch(base + "local", {
        method: b ? "POST" : "GET",
        headers: { origin, "x-hub": session },
        body: b ? JSON.stringify(b) : undefined,
      });
  };
  const app = await launch({ directory });
  const local = await connect(app);
  assert((await local({ op: "role", agent: "muse", job: "市場趨勢" })).ok);
  const job = {
    agent: "muse",
    title: "整理本週資料",
    detail: "整理一頁",
    stage: "waiting",
    note: "待我確認",
  };
  assert((await local({ op: "assign", ...job })).ok);
  const first = (await (await local()).json()).tasks[0];
  assert.equal(first.status, "waiting");
  assert(
    (
      await local({
        op: "edit",
        ...job,
        id: first.id,
        version: 1,
        stage: "working",
      })
    ).ok,
  );
  assert.equal(
    (await local({ op: "edit", ...job, id: first.id, version: 1 })).status,
    400,
  );
  app.close();
  const reopened = await launch({
    directory,
    origin: "https://a.b.workers.dev",
    getToken: async () => {
      throw Error("Not signed in");
    },
  });
  t.after(() => reopened.close());
  const again = await connect(reopened);
  const data = await (await again()).json();
  assert.equal(data.roles.muse, "市場趨勢");
  assert.equal(data.tasks[0].version, 2);
  assert.equal(data.tasks[0].status, "working");
  assert.equal(data.tasks[0].note, "待我確認");
  assert.equal((await again({ op: "publishDraft", id: first.id })).status, 400);
  assert((await again({ op: "removeDraft", id: first.id, version: 2 })).ok);
  assert.equal((await (await again()).json()).tasks.length, 0);
});
