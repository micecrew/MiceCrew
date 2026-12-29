import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { launch } from "../local.mjs";
import { collectFiles } from "../src/files.mjs";
const sha = (b) => createHash("sha256").update(b).digest("hex");
const mime = "application/octet-stream";
const limit = 8000000000;
const access = { "X-Hub": "owner" };
export async function fileFlow(
  t,
  { mf, db, payload, clients, origin, snap, admin, operate },
) {
  const bucket = await mf.getR2Bucket("FILES");
  const directory = mkdtempSync(join(tmpdir(), "micecrew-"));
  const calls = [];
  let fault = "";
  const mac = await launch({
    directory,
    origin: "https://local.test.workers.dev",
    getToken: async () => "owner",
    request: async (url, opts) => {
      assert.equal(opts.headers["cf-access-token"], "owner");
      let requestBody = opts.body;
      if (requestBody && typeof requestBody !== "string") {
        const chunks = [];
        for await (const chunk of requestBody) chunks.push(chunk);
        requestBody = Buffer.concat(chunks);
      }
      const op =
        typeof requestBody === "string" ? JSON.parse(requestBody).op : "query";
      calls.push(op);
      if (fault === "noack" && op === "confirm_download")
        throw Error("network");
      const u = new URL(url),
        headers = {
          ...opts.headers,
          ...access,
          "Cf-Access-Jwt-Assertion": payload,
        };
      delete headers["cf-access-token"];
      const res = await mf.dispatchFetch(origin + u.pathname + u.search, {
        method: opts.method,
        headers,
        body: requestBody,
        redirect: "manual",
      });
      if (op === "download_result" && fault && fault !== "noack" && res.ok) {
        const bin = Buffer.from(await res.arrayBuffer());
        bin[1] ^= 1;
        return new Response(fault === "corrupt" ? bin : bin.subarray(1), {
          headers: res.headers,
        });
      }
      return res;
    },
  });
  t.after(() => {
    mac.close();
    rmSync(directory, { recursive: true, force: true });
  });
  const [base, nonce] = mac.address.split("#"),
    headers = { origin: new URL(base).origin };
  const { session } = await (
    await fetch(base + "start", {
      method: "POST",
      headers: { ...headers, "x-boot": nonce },
    })
  ).json();
  headers["x-hub"] = session;
  const post = (path, body) =>
    fetch(base + path, { method: "POST", headers, body: JSON.stringify(body) });
  const upload = (data, filename = "範例.pdf", d = sha(data)) =>
    fetch(base + "files/input", {
      method: "POST",
      headers: {
        ...headers,
        "content-type": mime,
        "x-file-name": encodeURIComponent(filename),
        "x-file-sha256": d,
      },
      body: data,
    });
  const send = (ticket, body) =>
    mf.dispatchFetch(ticket.url, {
      method: ticket.method,
      headers: ticket.headers,
      body,
    });
  const sample = Buffer.from("真實測試位元組");
  const stage = async () => {
    const r = await upload(sample),
      info = await r.json();
    assert.equal(r.status, 200, JSON.stringify(info));
    return info.file;
  };
  assert.equal((await fetch(base + "api", { headers })).status, 200);
  const dot = clients.dot.call;
  const step = async (name, fn) => t.test(name, fn);
  const job = { op: "assign", agent: "dot", title: "有附件的任務" };
  let task_id, input, spare, deliver;
  await step("上傳大小及 SHA-256 核對，錯誤不佔空間", async () => {
    assert.equal((await upload(sample, "../demo")).status, 400);
    assert.equal((await upload(sample, "test", sha("wrong"))).status, 400);
    assert.equal((await snap()).storage.used, 0);
    const removed = await stage();
    await operate({ op: "discard_input", id: removed.id });
    assert.equal((await snap()).storage.used, 0);
  });
  await step(
    "派工與綁定 2 天附件為單一操作，未接單、跨角色不可讀取",
    async () => {
      input = await stage();
      spare = await stage();
      assert.equal(input.expires - input.created, 48 * 3600000);
      const count = (await snap()).tasks.length;
      const bad = await admin({
        ...job,
        input_ids: [input.id, crypto.randomUUID()],
      });
      assert.equal(bad.status, 400, await bad.text());
      assert.equal((await snap()).tasks.length, count);
      const assigned = await post("api", {
        ...job,
        input_ids: [input.id, spare.id],
      });
      assert.equal(assigned.status, 200, await assigned.text());
      const latest = await snap();
      task_id = latest.tasks.find((r) => r.title === job.title).id;
      assert.equal(latest.files.filter((f) => f.task_id === task_id).length, 2);
      assert.equal((await dot("list_files", { task_id })).files.length, 0);
      const claim = await dot("claim", { task_id, version: 1 });
      assert.equal(claim.version, 2);
      assert.equal((await dot("list_files", { task_id })).files.length, 2);
      assert.equal(
        (await clients.muse.call("list_files", { task_id })).files.length,
        0,
      );
      assert.equal(
        await clients.muse.call("get_file", { task_id, file_id: input.id }),
        "denied",
      );
      assert.equal(
        (await admin({ ...job, input_ids: [input.id] })).status,
        400,
      );
    },
  );
  await step(
    "接單不誤刪，限同一助理持單次授權下載，收到正確摘要才提早刪除",
    async () => {
      const ref = { task_id, file_id: input.id },
        confirm = { ...ref, sha256: sha(sample) };
      assert.equal(await dot("confirm_input", confirm), "denied");
      const ticket = await dot("get_file", ref);
      assert.equal(ticket.method, "GET");
      assert.equal(ticket.headers["User-Agent"], "MiceCrew/1.0");
      assert.equal((await mf.dispatchFetch(ticket.url)).status, 403);
      const response = await send(ticket);
      assert.equal(response.status, 200);
      assert.equal(response.headers.has("x-file-sha256"), false);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), sample);
      assert.equal((await send(ticket)).status, 403);
      assert.equal(
        await dot("confirm_input", { ...confirm, sha256: sha("other") }),
        "denied",
      );
      assert.equal(await clients.muse.call("confirm_input", confirm), "denied");
      assert(await bucket.head("input/" + input.id));
      assert.equal((await dot("confirm_input", confirm)).ok, true);
      assert.equal(await bucket.head("input/" + input.id), null);
      assert.equal((await snap()).storage.used, sample.length);
    },
  );
  const data = Buffer.from("成果 123 Ω");
  const params = () => ({
    task_id,
    bytes: data.length,
    name: "成果.zip",
    sha256: sha(data),
  });
  const inline = (body = data) => ({
    ...params(),
    bytes: body.length,
    sha256: sha(body),
    content_base64: body.toString("base64"),
  });
  async function publish() {
    const ticket = await dot("request_upload", params());
    assert.equal(ticket.method, "PUT");
    assert.equal(ticket.headers["User-Agent"], "MiceCrew/1.0");
    assert.equal(
      (await mf.dispatchFetch(ticket.url, {
        method: "PUT",
        headers: { "User-Agent": ticket.headers["User-Agent"] },
        body: data,
      })).status,
      403,
    );
    const res = await send(ticket, data);
    assert.equal(res.status, 200);
    assert.equal((await send(ticket, data)).status, 403);
    return (await res.json()).file;
  }
  await step("8 GB 邊界含並行預留、失敗上傳不漏算、單檔 100 MB", async () => {
    assert.equal(
      await dot("request_upload", { ...params(), bytes: 100000001 }),
      "denied",
    );
    assert.equal(await clients.grok.call("request_upload", params()), "denied");
    const before = (await snap()).storage.used;
    await db
      .prepare("UPDATE file_capacity SET used=? WHERE id=1")
      .bind(limit - data.length)
      .run();
    const results = await Promise.all([
      dot("request_upload", params()),
      dot("request_upload", params()),
    ]);
    assert.equal(results.filter((x) => x === "denied").length, 1);
    assert.equal((await snap()).storage.used, limit);
    assert.equal(await dot("request_upload", inline()), "denied");
    const ticket = results.find((x) => x !== "denied");
    assert.equal((await send(ticket, Buffer.from("x"))).status, 403);
    assert.equal((await send(ticket, Buffer.alloc(data.length))).status, 403);
    assert.equal((await snap()).storage.used, limit - data.length);
    await db
      .prepare("UPDATE file_capacity SET used=? WHERE id=1")
      .bind(before)
      .run();
  });
  await step(
    "成果保存 72 小時，輪詢不會下載，受損或截短均不發刪除確認",
    async () => {
      deliver = await publish();
      assert.equal(deliver.expires - deliver.created, 72 * 3600000);
      assert.equal((await fetch(base + "api", { headers })).status, 200);
      assert.equal(calls.includes("download_result"), false);
      assert.equal(existsSync(join(directory, "local-data", "results")), false);
      assert.equal(
        (await post("api", { op: "confirm_download", id: deliver.id })).status,
        403,
      );
      for (fault of ["corrupt", "short"]) {
        assert.equal(
          (await post("files/download", { id: deliver.id })).status,
          400,
        );
        assert.equal(calls.includes("confirm_download"), false);
        assert(await bucket.head("output/" + deliver.id));
      }
      fault = "";
    },
  );
  await step(
    "手動下載到磁碟，重新讀檔核對成功才刪 R2。確認斷線保留副本",
    async () => {
      const id = deliver.id;
      fault = "noack";
      const retained = await (await post("files/download", { id })).json();
      assert.equal(retained.cloud, "unconfirmed", JSON.stringify(retained));
      assert.deepEqual(readFileSync(retained.path), data);
      assert(await bucket.head("output/" + id));
      fault = "";
      const res = await post("files/download", { id }),
        out = await res.json();
      assert.equal(res.status, 200, JSON.stringify(out));
      assert.equal(out.cloud, "deleted");
      assert.notEqual(out.path, retained.path);
      assert.deepEqual(readFileSync(out.path), data);
      assert.equal(await bucket.head("output/" + id), null);
      assert.equal((await post("files/download", { id })).status, 400);
    },
  );
  await step("過期立即拒絕取用，R2 清理失敗保留用量直到下次成功", async () => {
    const file = await publish(),
      unused = await dot("request_upload", params());
    const early = await dot("get_file", { task_id, file_id: spare.id });
    await db
      .prepare("UPDATE files SET expires=?")
      .bind(Date.now() - 1)
      .run();
    assert.equal((await post("files/download", { id: file.id })).status, 400);
    assert.equal((await send(early)).status, 403);
    assert.equal((await send(unused, data)).status, 403);
    await assert.rejects(
      collectFiles({
        DB: db,
        FILES: {
          delete: async () => {
            throw Error("simulate outage");
          },
        },
      }),
    );
    assert((await snap()).storage.used > 0);
    await (await mf.getWorker()).scheduled({ cron: "*/2 * * * *" });
    assert.equal((await snap()).storage.used, 0);
    assert.equal((await bucket.list()).objects.length, 0);
  });
  await step("單一上限與較大附件在本機逐段寫檔、核對並釋放額度", async () => {
    const large = Buffer.alloc(
      process.env.MICECREW_FULL_SIZE_TEST === "1" ? 100_000_000 : 2_500_000,
      75,
    );
    const sha256 = sha(large);
    const file = await upload(large, "large.dat", sha256);
    assert.equal(file.status, 200);
    const id = (await file.json()).file.id;
    await operate({ op: "discard_input", id });
    const ticket = await dot("request_upload", {
      ...params(),
      bytes: large.length,
      sha256,
    });
    assert.equal(ticket.headers["User-Agent"], "MiceCrew/1.0");
    const r = await send(ticket, large);
    assert.equal(r.status, 200);
    const result = await (
      await post("files/download", { id: ticket.file_id })
    ).json();
    assert.equal(result.cloud, "deleted", JSON.stringify(result));
    assert.equal(sha(readFileSync(result.path)), sha256);
    assert.equal((await snap()).storage.used, 0);
  });
  await step(
    "MCP 小檔直接回傳核對身分、編碼、長度和摘要，不會發出 PUT 憑證",
    async () => {
      const spec = (await clients.dot.rpc("tools/list")).tools.find(
        (tool) => tool.name === "request_upload",
      ).inputSchema;
      assert.deepEqual(spec.required, ["task_id", "name", "bytes", "sha256"]);
      assert(spec.properties.content_base64);
      assert.equal(
        await clients.grok.call("request_upload", inline()),
        "denied",
      );
      for (const invalid of [
        { content_base64: "" },
        { content_base64: "!" + inline().content_base64.slice(1) },
        { sha256: sha("incorrect") },
        { bytes: data.length + 1 },
        { name: "../bad" },
        inline(Buffer.alloc(32769)),
      ]) {
        assert.equal(
          await dot("request_upload", { ...inline(), ...invalid }),
          "denied",
        );
      }
      assert.equal((await snap()).storage.used, 0);
      for (const body of [data, Buffer.from([0]), Buffer.alloc(32768, 255)]) {
        const ack = await dot("request_upload", inline(body));
        assert.equal(ack.ok, true);
        assert.deepEqual(Object.keys(ack).sort(), ["file", "ok"]);
        const f = ack.file;
        assert.equal(f.task_id, task_id);
        assert.equal(f.direction, "output");
        assert.equal(f.expires - f.created, 72 * 3600000);
        assert.equal((await snap()).storage.used, body.length);
        const listed = await dot("list_files", { task_id });
        assert(
          listed.files.some((x) => x.id === f.id && x.bytes === body.length),
        );
        const row = await db
          .prepare("SELECT ticket,ticket_until FROM files WHERE id=?")
          .bind(f.id)
          .first();
        assert.equal(row.ticket, null);
        assert.equal(row.ticket_until, null);
        const result = await (
          await post("files/download", { id: f.id })
        ).json();
        assert.equal(result.cloud, "deleted");
        assert.deepEqual(readFileSync(result.path), body);
        assert.equal((await snap()).storage.used, 0);
      }
    },
  );
  await step("撤回後先前簽發的檔案授權失效", async () => {
    const ticket = await dot("request_upload", params());
    await operate({ op: "cancel", id: task_id, version: 2 });
    assert.equal((await send(ticket, data)).status, 403);
    assert.equal(await dot("request_upload", params()), "denied");
    assert.equal(await dot("request_upload", inline()), "denied");
  });
}
