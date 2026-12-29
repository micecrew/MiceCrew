import { scheduleOps, nativeCall, scheduleSummary } from "./schedules.mjs";
import { arm, changeMachine, currentMachine } from "./machines.mjs";
import { fileSummary, fileOps, fileCall } from "./files.mjs";
import { check, str, key } from "./tools.mjs";
import { storeGrok } from "./wake.mjs";
const active = "status NOT IN ('cancelled','done')";
const wake = (a) => (["grok", "dot"].includes(a) ? "pending" : null);
export async function snapshot(env, rev) {
  const db = env.DB,
    now = Date.now();
  const stamp = await db
    .prepare("SELECT rev FROM meta WHERE id=1")
    .first("rev");
  if (rev === String(stamp)) return { unchanged: true };
  const [people, tasks, history] = await db.batch([
    db.prepare(
      "SELECT agent,provider,name,archived,version,armed,pair_id,oauth,approval,expires,code_until,grant_id IS NOT NULL AS linked,refresh_until,hook_until,seen,tracking FROM roles",
    ),
    db
      .prepare(
        `SELECT id,title,detail,agent,ext,version,updated,note,answer,who,status,delivery,schedule_id,scheduled_for,run_started,skip_reason,skipped_count FROM tasks WHERE id IN (SELECT id FROM tasks WHERE ${active}) OR id IN (SELECT task_id FROM files WHERE direction='output' AND state='ready' AND expires>?) OR id IN (SELECT id FROM tasks WHERE status IN ('done','cancelled') ORDER BY updated DESC LIMIT 100) ORDER BY updated DESC`,
      )
      .bind(now),
    db.prepare(`SELECT h.*,
      CASE WHEN h.who='owner' AND h.status='queued' THEN EXISTS(
        SELECT 1 FROM history first WHERE first.task=h.task AND first.seq<h.seq
      ) ELSE 0 END AS queued_reply
      FROM history h ORDER BY h.seq DESC LIMIT 500`),
  ]);
  const roles = people.results;
  return {
    ...(env.FILES ? await fileSummary(env) : { files: [], storage: null }),
    schedules: await scheduleSummary(db, roles, now),
    origin: env.ORIGIN,
    supportsFollowUp: true,
    supportsConsecutiveReplies: true,
    rev: stamp,
    agents: Object.fromEntries(roles.map((r) => [r.agent, r.name])),
    machines: roles.map(({ agent, provider, name, archived, version }) => ({
      agent,
      provider,
      name,
      archived: !!archived,
      version,
    })),
    tasks: tasks.results,
    history: history.results,
    connections: roles.filter((p) => p.linked).map((p) => p.agent),
    expired: roles
      .filter((p) => p.linked && p.refresh_until <= now)
      .map((p) => p.agent),
    seen: roles
      .filter((p) => p.seen)
      .map(({ agent, seen }) => ({ agent, seen })),
    armed: roles
      .filter((p) => p.armed > now)
      .map(({ agent, armed }) => ({ agent, armed })),
    // Approval and the OAuth code exchange are two distinct transitions.
    // Report only the deadline. A grant exists only after /token succeeds.
    authorizing: roles
      .filter(
        (p) =>
          !p.linked &&
          ((p.pair_id && p.approval && p.expires > now) || p.code_until > now),
      )
      .map((p) => ({
        agent: p.agent,
        until: p.pair_id ? p.expires : p.code_until,
      })),
    tracking: roles.filter((p) => p.tracking).map((p) => p.agent),
    hooks: roles
      .filter((p) => p.hook_until > now)
      .map((p) => ({ agent: p.agent, expires: p.hook_until })),
    requests: roles
      .filter((p) => p.pair_id && !p.approval && p.expires > now)
      .map((p) => ({
        agent: p.agent,
        label: p.pair_id.slice(0, 8),
        id: p.pair_id,
        callback: JSON.parse(p.oauth).redirect_uri,
        until: p.expires,
      })),
  };
}
export async function manage(env, b) {
  const db = env.DB,
    a = b.agent === undefined && b.op === "grok" ? "grok" : b.agent,
    now = Date.now();
  const run = async (q, ...params) => {
    const r = await db
      .prepare(q)
      .bind(...params)
      .run();
    check(r.meta.changes > 0, "任務或授權狀態已變，請重新整理。");
  };
  if (b.op === "approve") {
    await run(
      "UPDATE roles SET approval=? WHERE pair_id=? AND expires>? AND approval IS NULL AND grant_id IS NULL",
      key(),
      str(b.id, 100),
      now,
    );
    return;
  }
  if (b.op === "reply" || b.op === "cancel") {
    const reply = b.op === "reply",
      followUp = reply && b.follow_up === true,
      msg = reply ? str(b.answer) : "Canceled or stopped tracking";
    // Only an explicit owner follow-up can resume a completed assignment.
    // Keep unclaimed tasks queued. The version trigger appends each message
    // to history, while answer remains the latest reply for older clients.
    const eligible = followUp
      ? `ext IS NULL AND schedule_id IS NULL AND agent=?
         AND ((status IN ('queued','working') AND who='owner')
           OR (status IN ('working','done') AND who=agent)) AND EXISTS(
           SELECT 1 FROM roles r WHERE r.agent=tasks.agent AND r.archived=0
           AND r.grant_id IS NOT NULL AND r.refresh_until>?)`
      : reply
        ? "ext IS NULL AND status IN ('waiting','blocked')"
        : active;
    const t = await db
      .prepare(
        "UPDATE tasks SET version=version+1,updated=?,entry=?,who='owner',status=CASE WHEN ?=1 AND status='queued' THEN 'queued' ELSE ? END,answer=CASE WHEN ?=1 THEN ? ELSE answer END,tries=0,retry_at=?,delivery=CASE WHEN ?=1 AND EXISTS(SELECT 1 FROM roles WHERE roles.agent=tasks.agent AND provider IN ('grok','dot')) THEN 'pending' ELSE NULL END WHERE id=? AND version=? AND " +
          eligible +
          " RETURNING id,delivery",
      )
      .bind(
        now,
        msg,
        +followUp,
        reply ? "working" : "cancelled",
        +reply,
        msg,
        now,
        +reply,
        str(b.id, 80),
        b.version,
        ...(followUp ? [str(b.agent, 80), now] : []),
      )
      .first();
    check(t, "任務狀態已變，請重新整理。");
    return t.delivery && t.id;
  }
  if (["createMachine", "renameMachine", "archiveMachine"].includes(b.op))
    return changeMachine(db, b, now);
  const machine = await currentMachine(db, a);
  if (b.op === "grok") {
    check(machine.provider === "grok", "通知設定只能用於 Grok Bot。");
    await storeGrok(env, b, a);
    return;
  }

  switch (b.op) {
    case "arm":
      return arm(db, a, machine.provider, now);
    case "closePairing": {
      // A late click must not revoke a grant, reject a newer request, or
      // affect a second account on the same platform.
      const pending = b.id !== undefined;
      check(pending ? b.armed === undefined : Number.isSafeInteger(b.armed));
      return run(
        `UPDATE roles SET armed=0,pair_id=NULL,ticket=NULL,oauth=NULL,expires=0
         WHERE agent=? AND grant_id IS NULL AND approval IS NULL AND code_until<=?
         AND ${pending ? "pair_id=? AND expires>?" : "pair_id IS NULL AND armed=? AND armed>?"}`,
        a,
        now,
        pending ? str(b.id, 100) : b.armed,
        now,
      );
    }
    case "revoke":
      return run(
        "UPDATE roles SET armed=0,pair_id=NULL,ticket=NULL,oauth=NULL,expires=0,approval=NULL,client=NULL,grant_id=NULL,code_hash=NULL,code_until=0,access_hash=NULL,access_until=0,refresh_hash=NULL,refresh_until=0,seen=0,tracking=0,hook=NULL,hook_id=NULL,hook_until=0 WHERE agent=?",
        a,
      );
    case "unhook":
      return run(
        "UPDATE roles SET hook=NULL,hook_id=NULL,hook_until=0 WHERE agent=?",
        a,
      );
    case "track":
      return run(
        "UPDATE roles SET tracking=? WHERE agent=? AND grant_id IS NOT NULL",
        b.enabled === true ? 1 : 0,
        a,
      );
    case "assign": {
      if (b.draft) check(/^[a-f0-9-]{36}$/.test(b.draft));
      const id = b.draft ? "local-" + b.draft : crypto.randomUUID(),
        title = str(b.title, 140),
        detail = b.detail ? str(b.detail, 4000) : "";
      const input = b.input_ids ?? [];
      check(
        Array.isArray(input) &&
          input.length <= 32 &&
          (!input.length || env.FILES) &&
          input.every(
            (x) => typeof x === "string" && /^[a-f0-9-]{36}$/.test(x),
          ) &&
          new Set(input).size === input.length,
        "每次最多可附加 32 個不同檔案。",
      );
      const attached = JSON.stringify(input);
      const inserted = await db
        .prepare(
          "INSERT INTO tasks(id,agent,title,detail,status,updated,who,entry,delivery,retry_at,input_ids) SELECT ?,?,?,?,'queued',?,'owner',?,?,?,? WHERE EXISTS(SELECT 1 FROM roles WHERE agent=? AND archived=0) ON CONFLICT(id) DO NOTHING",
        )
        .bind(
          id,
          a,
          title,
          detail,
          now,
          detail || title,
          wake(machine.provider),
          now,
          attached,
          a,
        )
        .run()
        .catch((e) => {
          if (String(e).includes("input_not_available"))
            check(false, "附件已過期、已指派或不存在，未派工。");
          throw e;
        });
      if (!inserted.meta.changes) {
        const saved = await db
          .prepare("SELECT agent,title,detail,input_ids FROM tasks WHERE id=?")
          .bind(id)
          .first();
        check(
          b.draft &&
            saved &&
            saved.agent === a &&
            saved.title === title &&
            saved.detail === detail &&
            saved.input_ids === attached,
          "這筆任務已派出，雲端版本的內容或助理不同。已保留本機修改，請先確認原任務，若需另派請新增任務。",
        );
        return;
      }
      return wake(machine.provider) && id;
    }
    default:
      check(false);
  }
}
export async function call(env, s, name, b) {
  const db = env.DB,
    a = s.agent,
    now = Date.now();
  const proof = "EXISTS(SELECT 1 FROM roles WHERE agent=? AND grant_id=?)";
  if (now - s.seen > 45000)
    await db
      .prepare(
        "UPDATE roles SET seen=? WHERE agent=? AND grant_id=? AND seen<?",
      )
      .bind(now, a, s.grant_id, now - 45000)
      .run();
  if (scheduleOps.includes(name)) return nativeCall(env, s, name, b);
  if (fileOps.includes(name)) return fileCall(env, s, name, b);
  if (name === "inbox") {
    // Read the message batch and its version in a single snapshot. A direct
    // task starts with the assignment and the agent's first event is claim.
    // Neither counts as a reply or a report. Only a later report advances
    // the boundary. seq orders even consecutive messages in the same ms.
    const { results } = await db
      .prepare(
        `SELECT id AS task_id,version,title,detail,status,note,json_array_length(input_ids) AS original_input_count,answer AS last_owner_reply,updated,
         CASE WHEN answer<>'' AND (who='owner' OR note='') THEN (
           SELECT json_group_array(note) FROM (
             SELECT h.note FROM history h
             WHERE h.task=tasks.id AND h.who='owner' AND h.seq > COALESCE(
               (SELECT r.seq FROM history r WHERE r.task=tasks.id AND r.who<>'owner'
                AND r.seq > (SELECT min(c.seq) FROM history c WHERE c.task=tasks.id AND c.who<>'owner')
                ORDER BY r.seq DESC LIMIT 1),
               (SELECT min(a.seq) FROM history a WHERE a.task=tasks.id)
             ) ORDER BY h.seq
           )
         ) ELSE '[]' END AS pending_owner_replies
         FROM tasks WHERE agent=? AND ext IS NULL AND ${active} AND ${proof} ORDER BY updated ASC`,
      )
      .bind(a, a, s.grant_id)
      .all();
    for (const item of results) {
      item.pending_owner_replies = JSON.parse(item.pending_owner_replies);
      item.owner_reply_pending = item.pending_owner_replies.length > 0;
    }
    return { agent: a, items: results };
  }
  check(
    ["claim", "report", "track_existing"].includes(name),
    "Tool unavailable.",
  );
  const claim = name === "claim",
    status = claim ? "working" : b.status,
    note = claim ? "Task picked up" : str(b.note, 6000);
  check(["working", "waiting", "blocked", "done"].includes(status));
  let t;
  if (name === "track_existing") {
    check(
      s.tracking,
      "Ask the owner to enable tracking for existing work first.",
    );
    const ext = str(b.external_id, 200);
    check(!ext.startsWith("@ad/"), "Reserved identifier.");
    t = await db
      .prepare(
        `INSERT INTO tasks(id,agent,ext,title,status,updated,note,who,entry) SELECT ?,?,?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM roles WHERE agent=? AND grant_id=? AND tracking=1)
ON CONFLICT(agent,ext) DO UPDATE SET title=excluded.title,status=excluded.status,updated=excluded.updated,note=excluded.note,entry=excluded.entry,version=tasks.version+1 WHERE tasks.status!='cancelled' AND (tasks.note!=excluded.note OR tasks.title!=excluded.title OR tasks.status!=excluded.status) RETURNING id AS task_id,status,version`,
      )
      .bind(
        crypto.randomUUID(),
        a,
        ext,
        str(b.title, 140),
        status,
        now,
        note,
        a,
        note,
        a,
        s.grant_id,
      )
      .first();
    if (!t)
      t = await db
        .prepare(
          "SELECT id AS task_id,status,version FROM tasks WHERE agent=? AND ext=? AND " +
            proof,
        )
        .bind(a, ext, a, s.grant_id)
        .first();
  } else {
    check(Number.isSafeInteger(b.version));
    t = await db
      .prepare(
        `UPDATE tasks SET run_started=CASE WHEN schedule_id IS NOT NULL AND status='queued' THEN ? ELSE run_started END,updated=?,version=version+1,status=?,note=?,entry=?,who=?,delivery=NULL,retry_at=NULL WHERE id=? AND agent=? AND version=? AND (status=? OR (schedule_id IS NOT NULL AND ext IS NOT NULL AND status IN ('blocked','waiting') AND ?=0)) AND (ext IS NULL OR (schedule_id IS NOT NULL AND EXISTS (SELECT 1 FROM roles r WHERE r.agent=tasks.agent AND r.tracking=1))) AND ${proof} RETURNING id AS task_id,status,version`,
      )
      .bind(
        now,
        now,
        status,
        claim ? "" : note,
        note,
        a,
        str(b.task_id, 80),
        a,
        b.version,
        claim ? "queued" : "working",
        +claim,
        a,
        s.grant_id,
      )
      .first();
  }
  check(
    t,
    "Permissions or task status changed. Read inbox again and avoid repeating work.",
  );
  return t;
}
