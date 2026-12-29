import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  readFileSync,
  realpathSync,
  writeFileSync,
  symlinkSync,
  linkSync,
  rmSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { makeServer, names } from "./server.mjs";
import { cloud, sha256 } from "./transport.mjs";
import { windowsPathIssue } from "../desktop/platform.mjs";

const origin = "https://test.account.workers.dev",
  second = randomUUID();
const makeState = () => ({
  origin,
  rev: 1,
  machines: ["dot", second, "muse"].map((agent) => ({
    agent,
    provider: agent === "muse" ? "muse" : "dot",
    name: agent,
    archived: false,
  })),
  connections: ["dot", second],
  expired: [],
  hooks: [{ agent: "dot", expires: Date.now() + 100000 }],
  seen: [],
  files: [],
  tasks: [],
  history: [],
  requests: [{ id: "test-pair-private" }],
});
// A runner's TEMP can allow other accounts to write. Create a new private
// directory for attachment tests without changing the parent or the MCP checks.
function privateWindowsDirectory(temp) {
  const path = join(temp, "private");
  const script = [
    "$ErrorActionPreference = 'Stop'",
    "$user = [Security.Principal.WindowsIdentity]::GetCurrent().User",
    "$acl = [Security.AccessControl.DirectorySecurity]::new()",
    "$acl.SetOwner($user)",
    "$acl.SetAccessRuleProtection($true, $false)",
    "$acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($user, 'FullControl', 'ContainerInherit, ObjectInherit', 'None', 'Allow'))",
    "[void][IO.Directory]::CreateDirectory($env:MICECREW_TEST_DIR, $acl)",
  ].join("\n");
  execFileSync(
    join(
      process.env.SystemRoot,
      "System32",
      "WindowsPowerShell",
      "v1.0",
      "powershell.exe",
    ),
    ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command", script],
    {
      env: { ...process.env, MICECREW_TEST_DIR: path },
      windowsHide: true,
      timeout: 12000,
    },
  );
  return path;
}

async function fixture(t, { backend, attachments = false } = {}) {
  // Windows TEMP can contain an 8.3 alias. Match fs.promises.realpath in transport.
  const temp = realpathSync.native(mkdtempSync(join(tmpdir(), "local-desk-")));
  const root =
    attachments && process.platform === "win32"
      ? privateWindowsDirectory(temp)
      : temp;
  const s = makeState(),
    assignments = [];
  const api = backend ?? {
    snapshot: async () => s,
    assign: async (data) => {
      assignments.push(data);
      s.tasks.push({
        ...data,
        id: "local-" + data.draft,
        version: 1,
        status: "queued",
        updated: 1,
      });
    },
  };
  const server = makeServer(api, root, () => ({ [second]: "工作帳號" }));
  const client = new Client({ name: "local-test", version: "1.0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await server.connect(b);
  await client.connect(a);
  t.after(async () => {
    await client.close();
    await server.close();
    rmSync(temp, { recursive: true, force: true });
  });
  const invoke = async (name, args = {}, fail = false) => {
    const x = await client.callTool({ name, arguments: args });
    assert.equal(
      Boolean(x.isError),
      fail,
      JSON.stringify(x.content).slice(0, 300),
    );
    return x.isError ? x.content[0].text : x.structuredContent;
  };
  return { root, s, api, client, invoke, assignments };
}
const job = () => ({
  agent: "dot",
  title: "查詢",
  detail: "只回報",
  request_id: randomUUID(),
});

test("工具清單、同平台機器、授權隔離和預覽", async (t) => {
  const { client, invoke, assignments, s } = await fixture(t);
  const { tools } = await client.listTools();
  assert.match(client.getInstructions(), /list_machines/);
  assert.doesNotMatch(
    JSON.stringify([tools, client.getInstructions()]),
    /\p{Script=Han}/u,
  );
  assert.deepEqual(
    tools.map((t) => t.name),
    names,
  );
  assert(!tools.some((x) => /approve|revoke|secret|claim|pair/.test(x.name)));
  const info = await invoke("list_machines");
  assert.equal(info.machines[1].local_name, "工作帳號");
  assert.equal(info.machines[0].notifications, "subscribed");
  assert(!JSON.stringify(info).includes("test-pair-private"));
  const j = { ...job(), agent: second, preview: true };
  assert.equal((await invoke("assign_task", j)).sent, false);
  await invoke("assign_task", { ...j, agent: "muse" }, true);
  await invoke("assign_task", { ...j, op: "approve" }, true);
  s.expired = [second];
  await invoke("assign_task", j, true);
  s.expired = [];
  s.machines[1].archived = true;
  await invoke("assign_task", j, true);
  assert.equal(assignments.length, 0);
});

test("批次部分成功、工作 ID 防重送、不同機器不混派", async (t) => {
  const { invoke, assignments } = await fixture(t);
  const j = job(),
    list = [j, { ...job(), agent: second }, { ...job(), agent: "muse" }];
  const r = await invoke("assign_batch", { tasks: list });
  assert.equal(r.successful, 2);
  assert.equal(r.failed, 1);
  assert.deepEqual(
    assignments.map((x) => x.agent),
    ["dot", second],
  );
  const retry = await invoke("assign_task", j);
  assert(retry.already_exists);
  assert.equal(retry.task_id, r.results[0].task_id);
  await invoke("assign_task", { ...j, agent: second }, true);
  await invoke("assign_batch", { tasks: [j, j] }, true);
  assert.equal(assignments.length, 2);
  assert.equal((await invoke("list_tasks", { agent: second })).tasks.length, 1);
  assert.equal(
    (await invoke("get_task", { task_id: retry.task_id })).detail,
    j.detail,
  );
});

test("回覆與撤回嚴格檢查版本，等候回傳新狀態", async (t) => {
  const { invoke, s, api } = await fixture(t);
  const { task_id } = await invoke("assign_task", job());
  const task = s.tasks[0];
  task.status = "waiting";
  task.version = 3;
  assert.equal(
    (await invoke("list_tasks", { status: "needs_reply" })).tasks.length,
    1,
  );
  assert((await invoke("wait_task", { task_id, version: 2 })).changed);
  const r = { task_id, version: 3, answer: "ok" };
  api.reply = async (id, v, msg) => {
    assert.deepEqual([id, v, msg], [task_id, 3, "ok"]);
    task.version++;
    task.status = "working";
  };
  api.cancel = async (id, v) => assert.deepEqual([id, v], [task_id, 4]);
  await invoke("reply_task", { ...r, version: 1 }, true);
  await invoke("reply_task", r);
  await invoke("reply_task", r, true);
  await invoke("cancel_task", { task_id, version: 3 }, true);
  assert.equal(
    (await invoke("cancel_task", { task_id, version: 4 })).status_at_update,
    "cancelled",
  );
});

test("傳送指定文字和一般檔案，拒絕跨目錄、符號連結與硬連結，失敗釋放暫存", async (t) => {
  const { api, invoke, root, assignments } = await fixture(t, {
    attachments: true,
  });
  const { path } = await invoke("list_outbox");
  const outside = join(root, "private.txt");
  writeFileSync(outside, "never");
  try {
    symlinkSync(outside, join(path, "link"));
  } catch (e) {
    if (process.platform !== "win32" || e.code !== "EPERM") throw e;
    // Without Developer Mode a junction still exercises reparse-point rejection.
    symlinkSync(root, join(path, "link"), "junction");
  }
  if (process.platform === "win32") {
    assert.match(await windowsPathIssue([root, join(path, "link")]), /reparse/);
    assert.match(await windowsPathIssue([join(path, "missing")]), /verify/);
  }
  linkSync(outside, join(path, "hard"));
  writeFileSync(join(path, "a.txt"), "abc");
  assert.deepEqual(
    (await invoke("list_outbox")).files.map((x) => x.name),
    ["a.txt"],
  );
  const freed = [];
  api.stage = async (name, body, hash) => {
    assert.notEqual(body.toString(), "never");
    assert.equal(sha256(body), hash);
    return {
      file: { name, id: randomUUID(), direction: "input", bytes: body.length },
    };
  };
  api.discard = async (id) => freed.push(id);
  for (const name of [
    "link",
    "hard",
    "../private.txt",
    "/etc/passwd",
    ".hidden",
  ]) {
    await invoke(
      "assign_task",
      { ...job(), attachments: [{ name: "a.txt" }, { name }] },
      true,
    );
  }
  assert.equal(freed.length, 5);
  assert.equal(assignments.length, 0);
  await invoke("assign_task", {
    ...job(),
    attachments: [{ name: "a.txt" }, { name: "b.txt", text: "內容" }],
  });
  assert.equal(assignments[0].input_ids.length, 2);
});

test("只下載指定成果、損毀不確認、磁碟複核後才回執", async (t) => {
  const { invoke, s, api } = await fixture(t, { attachments: true });
  const { task_id } = await invoke("assign_task", job());
  const file_id = randomUUID(),
    bytes = Buffer.from("OK");
  const file = {
    id: file_id,
    task_id,
    direction: "output",
    name: "sample.txt",
    bytes: 2,
    expires: Date.now() + 50000,
  };
  s.files.push(file);
  let ack = 0,
    reads = 0;
  api.download = async () =>
    new Response(++reads === 1 ? "XX" : bytes, {
      headers: {
        "x-file-name": file.name,
        "x-file-bytes": "2",
        "x-file-sha256": sha256(bytes),
        "x-file-receipt": "X".repeat(43),
      },
    });
  api.acknowledge = async (id, receipt, size, hash) => {
    assert.deepEqual(
      [id, receipt, size, hash],
      [file_id, "X".repeat(43), 2, sha256(bytes)],
    );
    ack++;
    return { ok: true };
  };
  await invoke("get_task", { task_id });
  assert.equal(reads, 0);
  await invoke("download_result", { task_id, file_id: randomUUID() }, true);
  await invoke("download_result", { task_id, file_id }, true);
  assert.equal(ack, 0);
  const out = await invoke("download_result", { task_id, file_id });
  assert.equal(ack, 1);
  assert.equal(readFileSync(out.path, "utf8"), "OK");
  assert.equal(out.cloud, "deleted");
});
test("Access 失效拒絕轉址、原始錯誤與機密不回傳", async (t) => {
  let n = 0;
  const api = cloud(
    origin,
    async () => "top-secret",
    async (url, opts) => {
      assert.equal(url, origin + "/admin");
      assert.equal(opts.redirect, "manual");
      assert.equal(opts.headers["cf-access-token"], "top-secret");
      if (++n === 1)
        return new Response(null, {
          status: 302,
          headers: { location: "https://example.invalid/login" },
        });
      throw Error("top-secret");
    },
  );
  const { invoke } = await fixture(t, { backend: api });
  assert.match(await invoke("list_machines", {}, true), /Sign in/);
  assert(!(await invoke("list_machines", {}, true)).includes("top-secret"));
  assert.throws(() => cloud("https://example.invalid"));
});

test("排程 MCP 的版本、時間、回報授權與歷程分頁", async (t) => {
  const s = makeState();
  s.schedules = [];
  s.tracking = [];
  let saved;
  const api = {
    snapshot: async () => s,
    createSchedule: async (b) => {
      saved = { ...b, version: 1, alerts: ["unclaimed"], next_due: Date.now() };
      s.schedules.push(saved);
      return { schedule: saved };
    },
    updateSchedule: async (b) => {
      assert.equal(b.version, 1);
      return { schedule: { ...saved, ...b, version: 2 } };
    },
    setScheduleState: async (id, version, enabled) => ({
      schedule: { ...saved, id, version: version + 1, enabled },
    }),
    scheduleRuns: async (id) => ({
      runs: [
        { id: "r", schedule_id: id, files: [{ id: "output", name: "file" }] },
      ],
      next_before: 1000,
    }),
  };
  const { invoke } = await fixture(t, { backend: api });
  const b = {
    agent: "dot",
    request_id: randomUUID(),
    title: "research",
    instruction: "test",
    interval_minutes: 180,
    anchor: "2027-01-10T08:00:00+08:00",
    mode: "dispatch",
  };
  await invoke("create_schedule", { ...b, mode: "monitor" }, true);
  await invoke("create_schedule", { ...b, anchor: "12:00" }, true);
  const { schedule_id } = await invoke("create_schedule", b);
  assert.equal(
    (await invoke("list_schedules", { attention_only: true })).matching,
    1,
  );
  assert.equal(
    (await invoke("list_schedules", { schedule_id })).schedules[0].instruction,
    "test",
  );
  assert.equal(
    (
      await invoke("update_schedule", {
        schedule_id,
        version: 1,
        changes: { title: "new" },
      })
    ).title,
    "new",
  );
  await invoke(
    "update_schedule",
    { schedule_id, version: 1, changes: { agent: "muse" } },
    true,
  );
  assert.equal(
    (
      await invoke("set_schedule_state", {
        schedule_id,
        version: 2,
        enabled: false,
      })
    ).next_due,
    null,
  );
  assert.equal(
    (await invoke("schedule_runs", { schedule_id })).runs[0].files[0].file_id,
    "output",
  );
});
