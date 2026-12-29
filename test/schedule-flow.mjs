import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { tickSchedules } from "../src/schedules.mjs";

export async function scheduleFlow(
  t,
  { admin, operate, mf, db, clients, snap },
) {
  const minute = 60000,
    now = Math.floor(Date.now() / minute) * minute;
  const dot = clients.dot.call,
    muse = clients.muse.call,
    grok = clients.grok.call;
  const monitor = {
    title: "趨勢",
    external_id: "threads",
    instruction: "整理三項發現",
    interval_minutes: 180,
    anchor: new Date(now).toISOString(),
  };
  const summary = async (id) =>
    (await snap()).schedules.find((x) => x.id === id);
  const step = async (b) => {
    const r = await admin(b);
    const x = await r.json();
    assert.equal(r.status, 200, x.error);
    return x;
  };
  const set = async (id, version, enabled) =>
    step({ op: "set_schedule_state", id, version, enabled });
  const cron = async () => {
    await (await mf.getWorker()).scheduled({ cron: "*/2 * * * *" });
  };
  const reset = async (id, due) =>
    db
      .prepare("UPDATE schedules SET next_due=?,anchor=? WHERE id=?")
      .bind(due, due, id)
      .run();
  await t.test(
    "Local dispatcher → owner API → D1, disabled schedule remains unsent",
    async () => {
      const { board } = await import("../dispatch/board.mjs");
      const { cloud } = await import("../dispatch/transport.mjs");
      const base = "https://demo.test.workers.dev";
      const service = board(
        cloud(
          base,
          async () => "stub",
          async (_, options) => {
            if (options.method === "GET")
              return Response.json({ ...(await snap()), origin: base });
            return admin(JSON.parse(options.body));
          },
        ),
      );
      const job = {
        agent: "dot",
        request_id: randomUUID(),
        mode: "dispatch",
        enabled: false,
        title: "A",
        instruction: "B",
        anchor: new Date(now + minute).toISOString(),
        interval_minutes: 180,
      };
      const { schedule_id } = await service.create_schedule(job);
      assert.equal(
        (await service.create_schedule(job)).schedule_id,
        schedule_id,
      );
      assert.equal(
        (await service.list_schedules({ schedule_id, offset: 0, limit: 1 }))
          .schedules[0].instruction,
        "B",
      );
      const update = await service.update_schedule({
        schedule_id,
        version: 1,
        changes: { title: "updated" },
      });
      assert.equal(update.title, "updated");
      await assert.rejects(
        service.set_schedule_state({ schedule_id, version: 1, enabled: true }),
      );
      await cron();
      assert.equal(
        (await service.schedule_runs({ schedule_id })).runs.length,
        0,
      );
    },
  );
  await t.test(
    "原平台登記與回報須先授權，不能跨機器接收、建立派工或覆寫管理設定",
    async () => {
      assert.equal(await grok("register_schedule", monitor), "denied");
      await operate({ op: "track", agent: "muse", enabled: true });
      const m = await muse("register_schedule", {
        ...monitor,
        mode: "dispatch",
        agent: "dot",
      });
      assert(m.schedule_id, JSON.stringify(m));
      const id = m.schedule_id;
      const saved = await summary(id);
      assert.equal(saved.mode, "monitor");
      assert.equal(saved.agent, "muse");
      const second = await muse("register_schedule", {
        ...monitor,
        title: "override",
        interval_minutes: monitor.interval_minutes + 1,
      });
      assert.equal(second.title, monitor.title);
      assert.equal(second.interval_minutes, monitor.interval_minutes);
      assert.equal(second.schedule_id, id);
      const list = await muse("my_schedules");
      assert.equal(
        list.schedules.filter((s) => s.schedule_id === id).length,
        1,
      );
      assert.match(list.sync_guide, /Never create a replacement under a new ID/);
      for (const op of [
        "update_schedule",
        "set_schedule_state",
        "cancel_schedule",
      ]) {
        assert.equal(
          await muse(op, { schedule_id: id, enabled: false }),
          "denied",
        );
      }
      assert.equal((await summary(id)).enabled, true);
      const b = { schedule_id: id, scheduled_for: m.current_slot };
      assert.equal(await grok("begin_schedule_run", b), "denied");
      assert.equal(
        await muse("begin_schedule_run", { ...b, scheduled_for: now - minute }),
        "denied",
      );
      const jobs = await Promise.all([
        muse("begin_schedule_run", b),
        muse("begin_schedule_run", b),
      ]);
      assert(jobs[0].task_id);
      assert.equal(jobs[0].task_id, jobs[1].task_id);
      assert.equal(jobs.filter((j) => j.created).length, 1);
      const task_id = jobs[0].task_id;
      assert.equal(
        (await muse("inbox")).items.some((x) => x.task_id === task_id),
        false,
      );
      assert.equal(
        await muse("track_existing", {
          ...monitor,
          external_id: "@ad/" + id + "/" + now,
          status: "done",
          note: "bad",
        }),
        "denied",
      );
      const bytes = Buffer.from("研究成果");
      const params = {
        task_id,
        bytes: bytes.length,
        sha256: createHash("sha256").update(bytes).digest("hex"),
        name: "趨勢.csv",
      };
      assert.equal(await grok("request_upload", params), "denied");
      const send = (ticket) =>
        mf.dispatchFetch(ticket.url, {
          body: bytes,
          headers: ticket.headers,
          method: "PUT",
        });
      const first = await muse("request_upload", params);
      assert.equal(first.method, "PUT");
      await operate({ op: "track", agent: "muse", enabled: false });
      assert.equal((await send(first)).status, 403);
      assert.equal(
        await muse("report", {
          task_id,
          version: 1,
          status: "done",
          note: "bad",
        }),
        "denied",
      );
      await operate({ op: "track", agent: "muse", enabled: true });
      const ticket = await muse("request_upload", params);
      assert.equal((await send(ticket)).status, 200);
      assert.equal((await muse("list_files", { task_id })).files.length, 1);
      assert.equal(
        (
          await muse("report", {
            task_id,
            version: 1,
            status: "done",
            note: "附檔已上傳",
          })
        ).status,
        "done",
      );
      assert.equal((await muse("begin_schedule_run", b)).status, "done");
      assert.equal(await muse("request_upload", params), "denied");
      assert((await summary(id)).last_success);
      const runs = await step({ op: "schedule_runs", id });
      assert.equal(runs.runs[0].files[0].id, ticket.file_id);
      const download = await admin({
        op: "download_result",
        id: ticket.file_id,
      });
      assert.equal(download.status, 200);
      assert.deepEqual(Buffer.from(await download.arrayBuffer()), bytes);
      await operate({
        op: "confirm_download",
        id: ticket.file_id,
        bytes: bytes.length,
        sha256: params.sha256,
        receipt: download.headers.get("x-file-receipt"),
      });
      assert.equal(
        (await step({ op: "schedule_runs", id })).runs[0].files.length,
        0,
      );
      await set(id, 1, false);
      assert.equal(await muse("begin_schedule_run", b), "denied");
    },
  );
  await t.test("漏跑、延遲補報、暫停與恢復，錯誤版本無法覆寫", async () => {
    const id = randomUUID();
    const input = {
      op: "create_schedule",
      id,
      ...monitor,
      mode: "monitor",
      agent: "muse",
      external_id: "native-2",
      grace_minutes: 3,
    };
    await step(input);
    await step(input);
    await reset(id, now - 10 * minute);
    await cron();
    let row = await summary(id);
    assert.equal(row.last_run.skip_reason, "missed");
    assert(row.alerts.includes("missed"));
    const data = (await muse("my_schedules")).schedules.find(
      (x) => x.schedule_id === id,
    );
    const started = await muse("begin_schedule_run", {
      schedule_id: id,
      scheduled_for: data.current_slot,
    });
    assert.equal(started.task_id, row.last_run.id);
    assert.equal(started.status, "working");
    assert.equal(
      (
        await muse("report", {
          task_id: started.task_id,
          version: started.version,
          note: "ok",
          status: "done",
        })
      ).status,
      "done",
    );
    assert.deepEqual((await summary(id)).alerts, []);
    await set(id, 1, false);
    assert.equal(
      (await admin({ op: "update_schedule", id, title: "oops", version: 1 }))
        .status,
      400,
    );
    const updated = await step({
      op: "update_schedule",
      id,
      version: 2,
      interval_minutes: 60,
      title: "hourly",
    });
    assert.equal(updated.schedule.title, "hourly");
    await set(id, 3, true);
    assert((await summary(id)).next_due > Date.now());
    await set(id, 4, false);
  });
  await t.test(
    "定時派工只送一筆，偵測未領取、停滯和重疊，按時段分頁",
    async () => {
      const id = randomUUID();
      const input = {
        op: "create_schedule",
        id,
        agent: "dot",
        mode: "dispatch",
        title: "研究",
        instruction: "Read reports",
        anchor: now + minute,
        interval_minutes: 60,
        grace_minutes: 5,
        timeout_minutes: 15,
      };
      await step(input);
      assert.equal(
        (await admin({ ...input, id: randomUUID(), interval_minutes: 1 }))
          .status,
        400,
      );
      assert.equal((await admin({ ...input, title: "conflict" })).status, 400);
      await reset(id, now - minute);
      await Promise.all([cron(), cron()]);
      let row = await summary(id);
      assert.equal(row.last_run.status, "queued");
      const task_id = row.last_run.id;
      const inbox = (await dot("inbox")).items.filter(
        (x) => x.task_id === task_id,
      );
      assert.equal(inbox.length, 1);
      assert.equal(inbox[0].detail, input.instruction);
      const page = async (before) =>
        step({ op: "schedule_runs", id, limit: 1, before });
      assert.equal((await page()).next_before, null);
      await db
        .prepare("UPDATE tasks SET scheduled_for=? WHERE id=?")
        .bind(now - 6 * minute, task_id)
        .run();
      assert((await summary(id)).alerts.includes("unclaimed"));
      assert.equal((await dot("claim", { task_id, version: 1 })).version, 2);
      await db
        .prepare("UPDATE tasks SET updated=? WHERE id=?")
        .bind(now - 20 * minute, task_id)
        .run();
      assert((await summary(id)).alerts.includes("stalled"));
      await reset(id, now - 3 * minute);
      await cron();
      assert.equal((await summary(id)).last_run.skip_reason, "overlap");
      const older = await page((await page()).next_before);
      assert.equal(older.runs[0].id, task_id);
      assert.equal(
        (
          await dot("report", {
            task_id,
            version: 2,
            status: "done",
            note: "done",
          })
        ).status,
        "done",
      );
      assert.equal(
        (
          await admin({
            op: "reply",
            follow_up: true,
            id: task_id,
            agent: "dot",
            version: 3,
            answer: "Do not reopen a finished schedule slot",
          })
        ).status,
        400,
      );
      await set(id, 1, false);
      const before = (await summary(id)).last_run.id;
      await tickSchedules({ DB: db }, now + 10 * 3600000);
      assert.equal((await summary(id)).last_run.id, before);
      await set(id, 2, true);
      await reset(id, now - 301 * minute);
      await cron();
      row = await summary(id);
      assert.equal(row.last_run.skipped_count, 5);
      assert(row.alerts.includes("skipped"));
      assert.equal(row.last_run.status, "queued");
      await operate({ op: "revoke", agent: "dot" });
      assert.equal((await summary(id)).enabled, false);
      assert.equal((await summary(id)).last_run.status, "cancelled");
    },
  );
}
