import { setTimeout as sleep } from "node:timers/promises";
import {
  DeskError,
  ensure,
  describeError,
  outbox,
  prepareInput,
  saveOutput,
  sha256,
} from "./transport.mjs";

const closed = (t) => ["done", "cancelled"].includes(t.status);
const recent = (a, b) => b.updated - a.updated;
const draftId = (key) => {
  const hex = sha256("micecrew-local/v1/" + key).slice(0, 32);
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
};
function machines(s, names = {}) {
  return s.machines.map((m) => {
    const id = m.agent,
      paired = s.connections.includes(id);
    const hook = s.hooks.find((x) => x.agent === id);
    const can = paired && !m.archived && !s.expired.includes(id);
    return {
      agent: id,
      provider: m.provider,
      name: m.name,
      local_name: names[id] || undefined,
      archived: m.archived,
      paired,
      tracking_enabled: s.tracking?.includes(id) ?? false,
      can_assign: can,
      notifications: !can
        ? "inactive"
        : hook && hook.expires > Date.now()
          ? "subscribed"
          : "not_subscribed",
      notify_until:
        hook && hook.expires < 8640000000000000
          ? new Date(hook.expires).toISOString()
          : undefined,
      last_contact: s.seen.find((x) => x.agent === id)?.seen ?? null,
      active_tasks: s.tasks.filter((t) => t.agent === id && !closed(t)).length,
    };
  });
}
function brief(t) {
  return {
    task_id: t.id,
    schedule_id: t.schedule_id || undefined,
    scheduled_for: t.scheduled_for || undefined,
    run_started: t.run_started || undefined,
    skip_reason: t.skip_reason || undefined,
    skipped_count: t.skipped_count || undefined,
    agent: t.agent,
    title: t.title,
    status: t.status,
    version: t.version,
    updated: t.updated,
    notification: t.delivery,
    tracked: t.ext != null,
  };
}
function lookup(s, id) {
  const t = s.tasks.find((t) => t.id === id);
  ensure(
    t,
    "Task missing from the current list. Only recent closed tasks are synced. Refresh the list.",
  );
  return t;
}
function detail(s, t, offset = 0) {
  const events = s.history.filter((e) => e.task === t.id);
  return {
    ...brief(t),
    detail: t.detail,
    latest_report: t.note,
    owner_reply: t.answer,
    files: s.files
      .filter((f) => f.task_id === t.id)
      .map(({ id, name, direction, bytes, expires }) => ({
        file_id: id,
        name,
        direction,
        bytes,
        expires,
      })),
    history_newest_first: events
      .slice(offset, offset + 5)
      .map(({ stamp, who, status, note }) => ({ stamp, who, status, note })),
    next_history_offset: events.length > offset + 5 ? offset + 5 : null,
  };
}
export function board(api, root, aliases = () => ({})) {
  // Prepare only by a stable machine ID. Never route by a platform or a display name.
  async function assign(s, b) {
    const draft = draftId(b.request_id),
      id = "local-" + draft;
    const current = s.tasks.find((t) => t.id === id);
    if (current) {
      ensure(
        current.agent === b.agent &&
          current.title === b.title &&
          current.detail === (b.detail || ""),
        "This request_id belongs to another assignment. Check the existing task and use a new ID for a new task.",
      );
      return {
        ...brief(current),
        request_id: b.request_id,
        already_exists: true,
        attachments_unchanged: true,
      };
    }
    const m = machines(s).find((x) => x.agent === b.agent);
    ensure(
      m?.can_assign,
      "The target is missing, archived, unpaired or expired. Check list_machines. Do not reroute this task.",
    );
    const items = b.attachments || [];
    ensure(
      !items.length || s.storage !== null,
      "This workspace supports text-only tasks.",
    );
    ensure(
      new Set(items.map((x) => x.name.normalize("NFC"))).size === items.length,
      "Use distinct attachment names for each task.",
    );
    const summary = {
      task_id: id,
      request_id: b.request_id,
      agent: m.agent,
      name: m.name,
      notifications: m.notifications,
      attachments: items.length,
    };
    if (b.preview) return { ...summary, preview: true, sent: false };
    const input_ids = [];
    try {
      for (const item of items) {
        const { name, body, digest } = await prepareInput(root, item);
        const { file } = await api.stage(name, body, digest);
        ensure(
          file?.id && file.direction === "input" && file.bytes === body.length,
          "The workspace did not confirm the attachment.",
        );
        input_ids.push(file.id);
      }
      await api.assign({
        agent: m.agent,
        title: b.title,
        detail: b.detail || "",
        draft,
        input_ids,
      });
      return { ...summary, accepted: true };
    } catch (err) {
      // Server discards only unbound staged objects. Never remove inputs of a committed task.
      await Promise.allSettled(input_ids.map((f) => api.discard(f)));
      if (!(err instanceof DeskError) || input_ids.length) {
        try {
          const t = (await api.snapshot()).tasks.find((t) => t.id === id);
          if (
            t &&
            t.agent === b.agent &&
            t.title === b.title &&
            t.detail === (b.detail || "")
          )
            return {
              ...summary,
              ...brief(t),
              already_exists: true,
              attachments_unchanged: true,
            };
        } catch {}
      }
      throw err;
    }
  }
  async function mutate(b, op) {
    const t = lookup(await api.snapshot(), b.task_id);
    ensure(
      t.version === b.version,
      "This task has changed. Read its latest state before deciding what to do. Do not replay the old action.",
    );
    if (op === "reply") {
      ensure(
        t.ext == null && ["waiting", "blocked"].includes(t.status),
        "Only waiting or blocked assignments can receive replies.",
      );
      await api.reply(t.id, t.version, b.answer);
    } else {
      ensure(!closed(t), "This task is already closed.");
      await api.cancel(t.id, t.version);
    }
    return {
      task_id: t.id,
      agent: t.agent,
      accepted: true,
      version: t.version + 1,
      status_at_update: op === "reply" ? "working" : "cancelled",
    };
  }
  return {
    async list_machines() {
      const s = await api.snapshot();
      return {
        machines: machines(s, await aliases()),
        storage: s.storage,
        login_until: s.sessionUntil,
      };
    },
    async list_schedules(b) {
      const s = await api.snapshot();
      ensure(
        Array.isArray(s.schedules),
        "Schedules are unavailable in this workspace.",
      );
      const all = s.schedules.filter(
        (x) =>
          (!b.agent || x.agent === b.agent) &&
          (!b.schedule_id || b.schedule_id === x.id) &&
          (!b.attention_only || x.alerts.length),
      );
      return {
        matching: all.length,
        next_offset:
          all.length > b.offset + b.limit ? b.offset + b.limit : null,
        schedules: all.slice(b.offset, b.offset + b.limit).map((x) => {
          const { id, active_run, last_run, instruction, ...info } = x;
          return {
            schedule_id: id,
            ...info,
            instruction: b.schedule_id ? instruction : undefined,
            active_run: active_run && brief(active_run),
            last_run: last_run && brief(last_run),
            last_report: b.schedule_id ? last_run?.note : undefined,
          };
        }),
      };
    },
    async schedule_runs(b) {
      const r = await api.scheduleRuns(b.schedule_id, b.before, b.limit);
      return {
        schedule_id: b.schedule_id,
        next_before: r.next_before,
        runs: r.runs.map((t) => ({
          ...brief(t),
          latest_report: t.note,
          files: t.files.map(({ id, name, bytes, expires }) => ({
            file_id: id,
            name,
            bytes,
            expires,
          })),
        })),
      };
    },
    async create_schedule(b) {
      const s = await api.snapshot();
      const m = machines(s).find((x) => x.agent === b.agent);
      ensure(
        m && !m.archived && (!b.enabled || m.can_assign),
        "This computer is unavailable or unpaired.",
      );
      ensure(
        b.mode !== "monitor" || !b.enabled || m.tracking_enabled,
        "The owner must enable sync for existing work in Connections before monitoring a routine from another app.",
      );
      const { request_id, ...fields } = b;
      const id = draftId("schedule/" + request_id);
      const result = await api.createSchedule({ id, ...fields });
      return scheduleResult(result.schedule);
    },
    async update_schedule(b) {
      const { schedule_id, version, changes } = b;
      ensure(Object.keys(changes).length > 0, "Specify at least one setting.");
      const result = await api.updateSchedule({
        id: schedule_id,
        version,
        ...changes,
      });
      return scheduleResult(result.schedule);
    },
    async set_schedule_state(b) {
      const result = await api.setScheduleState(
        b.schedule_id,
        b.version,
        b.enabled,
      );
      return scheduleResult(result.schedule);
    },
    async list_tasks(b) {
      const s = await api.snapshot();
      const matches = s.tasks
        .filter(
          (t) =>
            (!b.agent || b.agent === t.agent) &&
            (b.status === "all" ||
              (b.status === "active"
                ? !closed(t)
                : b.status === "needs_reply"
                  ? ["waiting", "blocked"].includes(t.status)
                  : b.status === t.status)) &&
            (!b.query || t.title.toLowerCase().includes(b.query.toLowerCase())),
        )
        .sort(recent);
      return {
        matching_in_snapshot: matches.length,
        tasks: matches.slice(b.offset, b.offset + b.limit).map(brief),
        next_offset:
          matches.length > b.offset + b.limit ? b.offset + b.limit : null,
        scope:
          "Open tasks, the latest 100 closed tasks and tasks with downloadable results",
      };
    },
    async get_task(b) {
      const s = await api.snapshot();
      return detail(s, lookup(s, b.task_id), b.history_offset);
    },
    async wait_task(b, signal) {
      const end = Date.now() + b.timeout_seconds * 1000;
      let s = await api.snapshot(),
        t = lookup(s, b.task_id);
      const baseline = b.version ?? t.version;
      while (
        t.version === baseline &&
        ["queued", "working"].includes(t.status) &&
        Date.now() < end
      ) {
        await sleep(Math.min(3500, end - Date.now()), null, { signal });
        const result = await api.snapshot(s.rev);
        if (!result.unchanged) {
          s = result;
          t = lookup(s, b.task_id);
        }
      }
      return {
        ...detail(s, t),
        changed: t.version !== baseline,
        timed_out:
          t.version === baseline && ["queued", "working"].includes(t.status),
      };
    },
    async assign_task(b) {
      return assign(await api.snapshot(), b);
    },
    async assign_batch(b, signal) {
      ensure(
        new Set(b.tasks.map((t) => t.request_id)).size === b.tasks.length,
        "Each task in a batch needs a distinct request_id.",
      );
      const s = await api.snapshot(),
        results = [];
      for (const task of b.tasks) {
        if (signal?.aborted) break;
        try {
          results.push({
            ok: true,
            ...(await assign(s, { ...task, preview: b.preview })),
          });
        } catch (e) {
          results.push({
            ok: false,
            agent: task.agent,
            request_id: task.request_id,
            error: describeError(e),
          });
        }
      }
      return {
        results,
        successful: results.filter((r) => r.ok).length,
        failed: results.filter((r) => !r.ok).length,
        not_attempted: b.tasks.length - results.length,
      };
    },
    reply_task: (b) => mutate(b, "reply"),
    cancel_task: (b) => mutate(b, "cancel"),
    list_outbox: () => outbox(root),
    async download_result(b) {
      const s = await api.snapshot(),
        t = lookup(s, b.task_id);
      const f = s.files.find(
        (f) =>
          f.id === b.file_id &&
          f.task_id === t.id &&
          f.direction === "output" &&
          f.expires > Date.now(),
      );
      ensure(f, "No downloadable result was found for this task.");
      return saveOutput(api, root, f);
    },
  };
}

function scheduleResult(s) {
  return {
    schedule_id: s.id,
    version: s.version,
    mode: s.mode,
    agent: s.agent,
    title: s.title,
    enabled: !!s.enabled,
    next_due: s.enabled ? s.next_due : null,
    external_id: s.external_id,
    note:
      s.mode === "monitor"
        ? "This tracks reports only. Configure the routine in its original app and use my_schedules and begin_schedule_run when it runs."
        : "MiceCrew dispatches on schedule. The assistant needs active notifications or regular inbox checks. Pausing leaves existing assignments intact.",
  };
}
