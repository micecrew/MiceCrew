import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { launch } from "../local.mjs";

function sandbox(t) {
  const directory = mkdtempSync(join(tmpdir(), "micecrew-test-"));
  const apps = new Set();
  t.after(() => {
    // Windows cannot remove drafts.sqlite while a test board still has it open.
    for (const app of apps) app.close();
    rmSync(directory, { recursive: true, force: true });
  });
  return { directory, apps };
}

async function connect({ directory, apps }, opts) {
  const app = await launch({ directory, ...opts });
  apps.add(app);
  const [base, nonce] = app.address.split("#");
  const origin = new URL(base).origin;
  const { session } = await (
    await fetch(base + "start", {
      method: "POST",
      headers: { origin, "x-boot": nonce },
    })
  ).json();
  const call = async (body, route = "local") => {
    const res = await fetch(base + route, {
      method: body ? "POST" : "GET",
      headers: { origin, "x-hub": session },
      body: body && JSON.stringify(body),
    });
    return { status: res.status, ...(await res.json()) };
  };
  return {
    call,
    close() {
      if (apps.delete(app)) app.close();
    },
  };
}

test("Muse 的公開 Client ID 僅依工作台註冊一次，不外送本人憑證，重新啟動可沿用", async (t) => {
  const workspace = sandbox(t);
  const origin = "https://test.hub.workers.dev";
  const callback = "https://agent.meta.ai/api/hatch/oauth/callback";
  const events = [];
  const start = (host) => connect(workspace, {
    origin: host,
    getToken: async () => "owner-session",
    request: async (url, init) => {
      if (url === host + "/admin") return Response.json({ tasks: [], rev: 1 });
      events.push({ url, init });
      return Response.json({
        client_id: "muse-" + events.length,
        token_endpoint_auth_method: "none",
        redirect_uris: [callback],
      }, { status: 201 });
    },
  });
  const first = await start(origin);
  const get = (app) => app.call({}, "muse-client");
  assert.equal((await get(first)).status, 403);
  await first.call(null, "api");
  assert.equal((await first.call(null, "muse-client")).status, 403);
  assert.equal(events.length, 0);
  const expected = { status: 200, origin, clientId: "muse-1" };
  assert.deepEqual(await Promise.all([get(first), get(first)]), [expected, expected]);
  first.close();
  assert.equal(events.length, 1);
  const [{ url, init }] = events;
  assert.equal(url, origin + "/register");
  assert.equal(init.method, "POST");
  assert.equal(init.redirect, "error");
  assert.equal(init.credentials, "omit");
  assert.deepEqual(init.headers, { "Content-Type": "application/json" });
  assert.deepEqual(JSON.parse(init.body), {
    redirect_uris: [callback],
    token_endpoint_auth_method: "none",
  });
  const cache = JSON.parse(readFileSync(join(workspace.directory, "local-data", "muse-client.json")));
  assert.deepEqual(cache, { origin, redirectUri: callback, clientId: expected.clientId });
  const reopened = await start(origin);
  await reopened.call(null, "api");
  assert.deepEqual(await get(reopened), expected);
  reopened.close();
  const other = await start("https://other.demo.workers.dev");
  await other.call(null, "api");
  assert.equal((await get(other)).clientId, "muse-2");
  assert.equal(events.length, 2);
});

test("Muse 註冊遇到密鑰、錯誤回呼或無效回應時不顯示、不儲存，可重試", async (t) => {
  const origin = "https://test.hub.workers.dev";
  const valid = {
    client_id: "public-client",
    token_endpoint_auth_method: "none",
    redirect_uris: ["https://agent.meta.ai/api/hatch/oauth/callback"],
  };
  const responses = [
    { ...valid, client_secret: "unexpected" },
    { ...valid, redirect_uris: ["https://other.invalid"] },
    { ...valid, client_id: "" },
    valid,
  ];
  const app = await connect(sandbox(t), {
    origin, getToken: async () => "owner-session",
    request: async (url) => url === origin + "/admin"
      ? Response.json({ tasks: [], rev: 1 })
      : Response.json(responses.shift(), { status: 201 }),
  });
  await app.call(null, "api");
  for (let n = 0; n < 3; n++) {
    const result = await app.call({}, "muse-client");
    assert.equal(result.status, 503);
    assert(!result.clientId && !result.client_secret);
  }
  assert.equal((await app.call({}, "muse-client")).clientId, valid.client_id);
});

test("背景更新逾時與斷線可重試，拒絕授權則鎖定，不自動登入或重送", async (t) => {
  const actions = [],
    reads = [];
  let failToken = true;
  const { call } = await connect(sandbox(t), {
    origin: "https://test.hub.workers.dev",
    getToken: async (action) => {
      actions.push(action);
      if (failToken) {
        failToken = false;
        throw Object.assign(new Error("timeout"), { killed: true });
      }
      return "test-session";
    },
    request: async (url, init) => {
      reads.push(init.method);
      switch (reads.length) {
        case 1:
          throw new TypeError("network");
        case 2:
          throw new DOMException("timeout", "TimeoutError");
        case 3:
          return new Response("busy", { status: 429 });
        case 4:
          return new Response("bad gateway", { status: 502 });
        case 6:
          return new Response("forbidden", { status: 403 });
        default:
          return Response.json({
            tasks: [],
            rev: 7,
            sessionUntil: Date.now() + 60000,
          });
      }
    },
  });
  const read = () => call(null, "api");
  for (const status of [504, 503, 504, 429, 503, 200, 401])
    assert.equal((await read()).status, status);
  assert.equal((await call()).local, true);
  assert.deepEqual(actions, ["token", "token"]);
  assert.equal((await read()).status, 200);
  assert.deepEqual(actions, ["token", "token", "token"]);
  assert.deepEqual(reads, Array(7).fill("GET"));
});

test("升級舊資料、變更分工與進度、避免重複歷程及刪除", async (t) => {
  const root = sandbox(t);
  const data = join(root.directory, "local-data");
  mkdirSync(data);
  const db = new DatabaseSync(join(data, "drafts.sqlite"));
  db.exec(`CREATE TABLE drafts(id TEXT PRIMARY KEY, agent TEXT, title TEXT, detail TEXT, updated INTEGER);
           INSERT INTO drafts VALUES ('old','grok','競品','',1234);`);
  db.close();
  const app = await connect(root);
  try {
    const {
      tasks: [task],
      history,
    } = await app.call();
    assert.equal(history.length, 1);
    assert.equal(history[0].stamp, 1234);
    assert.equal(history[0].kind, "snapshot");
    const edit = { ...task, op: "edit", stage: "waiting", note: "確認規格" };
    assert((await app.call(edit)).ok);
    assert.equal((await app.call(edit)).status, 400);
    assert(
      (await app.call({ ...edit, version: 2, agent: "muse", note: "換人處理" }))
        .ok,
    );
    assert(
      (
        await app.call({
          ...edit,
          version: 3,
          agent: "muse",
          stage: "done",
          note: "完成",
        })
      ).ok,
    );
    assert(
      (
        await app.call({
          ...edit,
          version: 4,
          agent: "muse",
          stage: "working",
          note: "重啟",
        })
      ).ok,
    );
  } finally {
    app.close();
  }
  const reopened = await connect(root);
  try {
    const { history } = await reopened.call();
    assert.deepEqual(
      history.map((x) => x.kind),
      ["reopen", "stage", "reassign", "stage", "snapshot"],
    );
    assert.equal(history[3].note, "確認規格");
    assert.equal(history[3].agent, "grok");
    assert(
      (await reopened.call({ op: "removeDraft", id: "old", version: 5 })).ok,
    );
    assert.equal((await reopened.call()).history.length, 0);
  } finally {
    reopened.close();
  }
});

test("本機與雲端歷程合併，派工不傳送私人筆記，成功後清除本機副本", async (t) => {
  const root = sandbox(t);
  const remote = {
    task: "r",
    status: "working",
    who: "muse",
    note: "已接單",
    stamp: 1234,
  };
  const sent = [];
  const app = await connect(root, {
    origin: "https://test.hub.workers.dev",
    getToken: async () => "test",
    request: async (url, req) => {
      if (req.body) sent.push(JSON.parse(req.body));
      return Response.json(
        req.body ? { ok: true } : { tasks: [], history: [remote], rev: 8 },
      );
    },
  });
  try {
    await app.call({
      op: "assign",
      agent: "dot",
      title: "新任務",
      detail: "說明",
      note: "私人筆記",
    });
    const {
      history,
      tasks: [task],
    } = await app.call(null, "api");
    assert.equal(history[0].note, "私人筆記");
    assert.equal(history[0].kind, "create");
    assert.deepEqual(history[1], remote);
    assert.equal((await app.call()).history.length, 1);
    assert.equal(sent.length, 0);
    assert(
      (await app.call({ op: "publishDraft", id: task.id, version: 1 }, "api"))
        .ok,
    );
    assert.deepEqual(sent, [
      {
        op: "assign",
        agent: "dot",
        title: "新任務",
        detail: "說明",
        draft: task.id,
      },
    ]);
    assert.deepEqual((await app.call(null, "api")).history, [remote]);
    assert.deepEqual((await app.call()).history, []);
  } finally {
    app.close();
  }
});

const machine = (name, provider = "dot") => ({
  op: "saveMachine",
  provider,
  name,
  job: "私人分工",
  project: "研究計畫",
});
test("同平台多機可改名、轉派與封存，重開後任務和歷程仍依原 ID 歸屬", async (t) => {
  const root = sandbox(t);
  const app = await connect(root);
  const { call } = app;
  let dot;
  try {
    const init = await call();
    assert.deepEqual(
      init.machines.map((m) => m.agent),
      ["muse", "grok", "duet", "dot"],
    );
    assert.equal((await call(machine("不支援", "other"))).status, 400);
    dot = (await call(machine("Dot 02"))).agent;
    assert.match(dot, /^[0-9a-f-]{36}$/);
    const grok = (await call(machine("Grok 02", "grok"))).agent;
    const muse = (await call(machine("Muse 02", "muse"))).agent;
    assert.equal(new Set([dot, grok, muse]).size, 3);
    assert.equal((await call(machine(" dot 02 "))).status, 400);
    assert.equal(
      (await call({ ...machine("Dot 03", "grok"), agent: dot, version: 1 }))
        .status,
      400,
    );
    assert.equal(
      (await call({ op: "assign", agent: "dot02", title: "無效" })).status,
      400,
    );
    assert.ok(
      (
        await call({
          op: "assign",
          agent: dot,
          title: "多機測試",
          stage: "waiting",
          note: "等確認",
        })
      ).ok,
    );
    assert.ok(
      (await call({ ...machine("產品設計"), agent: dot, version: 1 })).ok,
    );
    assert.equal(
      (await call({ ...machine("失效編輯"), agent: dot, version: 1 })).status,
      400,
    );
    const archive = {
      op: "setArchive",
      agent: dot,
      version: 2,
      archived: true,
    };
    assert.equal((await call(archive)).status, 400);
    const {
      tasks: [task],
      agents,
      roles,
    } = await call();
    assert.equal(agents[dot], "產品設計");
    assert.equal(roles[dot], "私人分工");
    assert.equal(roles.dot, undefined);
    assert.equal(agents.dot, "ChatGPT Dot");
    assert.equal(task.agent, dot);
    assert.ok((await call({ ...task, op: "edit", agent: "dot" })).ok);
    assert.ok((await call(archive)).ok);
    assert.equal(
      (await call({ op: "assign", agent: dot, title: "封存不可派" })).status,
      400,
    );
    assert.equal((await call({ ...archive, archived: false })).status, 400);
  } finally {
    app.close();
  }
  const next = await connect(root);
  const data = await next.call();
  assert.equal(data.machines.length, 7);
  const m = data.machines.find((m) => m.agent === dot);
  assert.equal(m.archived, true);
  assert.equal(m.project, "研究計畫");
  assert.deepEqual(
    data.history.map((h) => h.agent),
    ["dot", dot],
  );
  assert.ok(
    (
      await next.call({
        op: "setArchive",
        agent: dot,
        version: m.version,
        archived: false,
      })
    ).ok,
  );
  assert.equal(
    (await next.call()).machines.find((m) => m.agent === dot).archived,
    false,
  );
  assert.ok((await next.call({ op: "assign", agent: dot, title: "還原" })).ok);
});
test("新增 Muse 沿用首台代號，第二個帳號獨立登記與配對，私有分工留在本機", async (t) => {
  const sent = [];
  const cloud = [{ agent: "muse", provider: "muse", name: "Meta Muse", version: 1, archived: false }];
  const { call } = await connect(sandbox(t), {
    origin: "https://test.hub.workers.dev",
    getToken: async () => "test",
    request: async (url, req) => {
      if (!req.body) return Response.json({ machines: cloud, tasks: [], rev: 1 });
      const b = JSON.parse(req.body);
      sent.push(b);
      if (b.op === "renameMachine") Object.assign(cloud[0], { name: b.name, version: 2 });
      if (b.op === "createMachine")
        cloud.push({ agent: b.agent, provider: b.provider, name: b.name, version: 1, archived: false });
      return Response.json({ ok: true });
    },
  });
  const snapshot = () => call(null, "api");
  const first = (await snapshot()).machines.find((m) => m.agent === "muse");
  const profile = { ...machine("Muse Work", "muse"), agent: first.agent, version: first.version };
  assert.equal((await call(profile)).agent, "muse");
  assert.equal((await snapshot()).machines.find((m) => m.agent === "muse").version, 2);
  const rename = { op: "renameMachine", agent: first.agent, version: first.cloudVersion, name: profile.name };
  await call({ ...profile, ...rename }, "api");
  await snapshot();
  await call({ op: "arm", agent: first.agent }, "api");
  const second = await call(machine("Muse Personal", "muse"));
  assert.match(second.agent, /^[0-9a-f-]{36}$/);
  await snapshot();
  const create = { op: "createMachine", agent: second.agent, provider: "muse", name: "Muse Personal" };
  await call({ ...machine(create.name, "muse"), ...create }, "api");
  const ready = await snapshot();
  assert.equal(ready.roles[second.agent], profile.job);
  assert.equal(ready.agents.muse, profile.name);
  await call({ op: "arm", agent: second.agent }, "api");
  assert.deepEqual(sent, [rename, { op: "arm", agent: "muse" }, create, { op: "arm", agent: second.agent }]);
});
test("舊雲端只能使用原有 ID，新機永不退回同平台預設收件人", async (t) => {
  const sent = [];
  const app = await connect(sandbox(t), {
    origin: "https://test.hub.workers.dev",
    getToken: async () => "test",
    request: async (url, req) => {
      if (req.body) sent.push(JSON.parse(req.body));
      return Response.json(
        req.body ? { ok: true } : { tasks: [], rev: 4, connections: ["grok"] },
      );
    },
  });
  const { agent } = await app.call(machine("Grok 2", "grok"));
  const data = await app.call(null, "api");
  assert.equal(data.multiMachine, false);
  assert.equal(data.machines.find((m) => m.agent === agent).remote, false);
  assert.equal(data.machines.find((m) => m.agent === "grok").remote, true);
  await app.call({ op: "assign", title: "只留本機", agent });
  const task = (await app.call()).tasks[0];
  for (const body of [
    { op: "assign", agent, title: "不送" },
    { op: "publishDraft", id: task.id },
    { op: "grok", agent },
    { op: "createMachine", agent },
    { op: "arm", agent },
  ])
    assert.equal((await app.call(body, "api")).status, 400);
  assert.equal(sent.length, 0);
  assert.equal((await app.call()).tasks.length, 1);
  assert.equal(
    (
      await app.call({
        op: "setArchive",
        agent: "grok",
        version: 1,
        archived: true,
      })
    ).status,
    400,
  );
  assert.ok(
    (
      await app.call(
        { op: "assign", agent: "grok", title: "原有", detail: "" },
        "api",
      )
    ).ok,
  );
  assert.equal(sent[0].agent, "grok");
});
test("v0.6 快照與逐台註冊、名稱同步、派工、通知、版本、封存及登出隔離", async (t) => {
  const sent = [];
  const remoteId = "43210000-1234-4234-8234-0123456789ab";
  const cloud = [
    {
      agent: remoteId,
      provider: "grok",
      name: "雲端名稱",
      version: 1,
      archived: false,
    },
  ];
  let expired = false;
  const { call } = await connect(sandbox(t), {
    origin: "https://test.hub.workers.dev",
    getToken: async () => "test",
    request: async (url, req) => {
      if (expired) return Response.json({ error: "expired" }, { status: 401 });
      if (!req.body)
        return Response.json({
          machines: cloud,
          rev: 7,
          tasks: [],
          history: [],
          connections: [remoteId],
        });
      const b = JSON.parse(req.body);
      sent.push(b);
      if (b.op === "createMachine")
        cloud.push({
          agent: b.agent,
          name: b.name,
          provider: b.provider,
          version: 1,
          archived: false,
        });
      if (b.op === "renameMachine" || b.op === "archiveMachine")
        Object.assign(
          cloud.find((m) => m.agent === b.agent),
          b.op === "renameMachine"
            ? { name: b.name }
            : { archived: b.archived },
          { version: b.version + 1 },
        );
      return Response.json({ ok: true });
    },
  });
  const { agent } = await call(machine("Grok 02", "grok"));
  const snap = () => call(null, "api");
  const first = await snap();
  assert.equal(first.multiMachine, true);
  assert.equal(first.agents[remoteId], "雲端名稱");
  assert.equal((await call()).agents[remoteId], undefined);
  assert.ok(
    (
      await call(
        {
          op: "createMachine",
          agent,
          provider: "grok",
          name: "Grok 02",
          job: "機密",
          note: "私人",
        },
        "api",
      )
    ).ok,
  );
  assert.deepEqual(sent.at(-1), {
    op: "createMachine",
    agent,
    provider: "grok",
    name: "Grok 02",
  });
  await snap();
  assert.equal(
    (
      await call(
        { op: "archiveMachine", agent, version: 2, archived: true },
        "api",
      )
    ).status,
    400,
  );
  assert.ok(
    (await call({ ...machine("Grok 03", "grok"), agent, version: 1 })).ok,
  );
  assert.ok(
    (
      await call(
        { op: "renameMachine", agent, name: "Grok 03", version: 1 },
        "api",
      )
    ).ok,
  );
  assert.equal(sent.at(-1).version, 1);
  await snap();
  assert.ok(
    (
      await call(
        { op: "assign", agent, title: "產品", note: "私人", stage: "working" },
        "api",
      )
    ).ok,
  );
  assert.deepEqual(sent.at(-1), {
    op: "assign",
    agent,
    title: "產品",
    detail: "",
  });
  assert.ok(
    (await call({ op: "grok", agent, url: "example", secret: "dummy" }, "api"))
      .ok,
  );
  assert.equal(sent.at(-1).agent, agent);
  assert.ok(
    (await call({ op: "assign", agent, title: "待發", note: "筆記" })).ok,
  );
  const draft = (await call()).tasks[0];
  assert.equal(
    (
      await call(
        { op: "archiveMachine", agent, version: 2, archived: true },
        "api",
      )
    ).status,
    400,
  );
  assert.ok(
    (await call({ op: "publishDraft", id: draft.id, version: 1 }, "api")).ok,
  );
  assert.deepEqual(sent.at(-1), {
    op: "assign",
    agent,
    title: "待發",
    detail: "",
    draft: draft.id,
  });
  assert.ok(
    (
      await call(
        { op: "archiveMachine", agent, version: 2, archived: true },
        "api",
      )
    ).ok,
  );
  assert.equal(
    (await snap()).machines.find((m) => m.agent === agent).archived,
    true,
  );
  assert.equal((await call({ op: "arm", agent }, "api")).status, 400);
  assert.ok(
    (
      await call(
        { op: "archiveMachine", agent, version: 3, archived: false },
        "api",
      )
    ).ok,
  );
  await snap();
  assert.ok(
    (await call({ op: "assign", agent: remoteId, title: "本機工作" })).ok,
  );
  expired = true;
  assert.equal((await snap()).status, 401);
  const local = await call();
  assert.ok(!JSON.stringify(local).includes("雲端名稱"));
  assert.equal(local.tasks[0].agent, remoteId);
  assert.equal(local.machines.find((m) => m.agent === agent).archived, false);
});
