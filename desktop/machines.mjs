// The four historical IDs are also provider names. New machines always have
// their own UUID. No task, credential or local role is keyed by display name.
import { randomUUID } from "node:crypto";
import { check, str } from "../src/tools.mjs";

const platforms = {
  muse: "Meta Muse",
  grok: "Grok Bot",
  duet: "Claude Duet",
  dot: "ChatGPT Dot",
};
const builtIn = (a) => typeof a === "string" && Object.hasOwn(platforms, a);
const uuid =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const conflict = "電腦資料已變更，請重新整理。";
const inactive = "請先還原這台電腦。";
const noTarget = "這台電腦尚未加入目前的雲端工作台。";
const compare = (s) => s.normalize("NFKC").trim().toLowerCase();
const nameOf = (s) => {
  const name = str(s, 40);
  check(!/[\u0000-\u001f\u007f]/.test(name), "請輸入單行電腦名稱。");
  return name;
};
const open = (t) => !["done", "cancelled"].includes(t.status);

export function machineStore(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS machine_profiles(
      agent TEXT PRIMARY KEY, provider TEXT NOT NULL, name TEXT NOT NULL,
      project TEXT NOT NULL DEFAULT '', archived INTEGER NOT NULL DEFAULT 0,
      version INTEGER NOT NULL DEFAULT 1, custom INTEGER NOT NULL DEFAULT 0
    );`);
  const seed = db.prepare(
    "INSERT OR IGNORE INTO machine_profiles(agent,provider,name) VALUES(?,?,?)",
  );
  for (const [id, name] of Object.entries(platforms)) seed.run(id, id, name);
  const profiles = () =>
    db.prepare("SELECT * FROM machine_profiles ORDER BY rowid").all();
  const lookup = (a) =>
    db.prepare("SELECT * FROM machine_profiles WHERE agent=?").get(a);
  const pending = (a) =>
    db
      .prepare("SELECT 1 FROM drafts WHERE agent=? AND stage <> 'done' LIMIT 1")
      .get(a);
  const jobs = db.prepare(
    "INSERT OR REPLACE INTO roles(agent,job) VALUES (?,?)",
  );
  const syncing = new Set();
  // Remote-only profiles live in memory. Reading the cloud never copies
  // a cloud name, task, pairing or secret to the private local database.
  let cloud = new Map(),
    multi = false,
    occupied = new Set(),
    paired = new Set();
  function disconnect() {
    cloud.clear();
    multi = false;
    occupied.clear();
    paired.clear();
  }
  function receive(data) {
    const next = new Map();
    const modern = Array.isArray(data.machines);
    const machines = modern
      ? data.machines
      : Object.entries(platforms).map(([agent, name]) => ({
          agent,
          provider: agent,
          name: data.agents?.[agent] || name,
          archived: false,
          version: 0,
        }));
    for (const m of machines) {
      const { agent: a, provider: p } = m;
      check(
        builtIn(p) &&
          typeof a === "string" &&
          (builtIn(a) ? p === a : uuid.test(a)) &&
          !next.has(a),
        conflict,
      );
      const local = lookup(a);
      check(!local || local.provider === p, conflict);
      if (modern)
        check(
          typeof m.archived === "boolean" &&
            Number.isSafeInteger(m.version) &&
            m.version > 0,
          conflict,
        );
      next.set(a, {
        agent: a,
        provider: p,
        name: nameOf(m.name),
        archived: m.archived,
        version: m.version,
      });
    }
    check(
      (data.tasks || []).every((t) => next.has(t.agent)),
      conflict,
    );
    cloud = next;
    multi = modern;
    occupied = new Set((data.tasks || []).filter(open).map((t) => t.agent));
    paired = new Set([
      ...(data.connections || []),
      ...(data.armed || []).map((x) => x.agent),
      ...(data.requests || []).map((x) => x.agent),
    ]);
  }
  function rows(online) {
    const local = new Map(profiles().map((x) => [x.agent, x]));
    if (online)
      for (const id of cloud.keys()) if (!local.has(id)) local.set(id, null);
    return Array.from(local, ([agent, p]) => {
      const remote = online && cloud.get(agent);
      // A local alias is private until the owner explicitly publishes it.
      const name = remote && !p?.custom ? remote.name : p.name;
      const archived =
        remote && multi
          ? remote.archived
          : !!p?.archived &&
            !(remote && (occupied.has(agent) || paired.has(agent)));
      return {
        agent,
        provider: p?.provider || remote.provider,
        name,
        project: p?.project || "",
        version: p?.version || 0,
        archived,
        remote: !!remote,
        cloudVersion: remote && multi ? remote.version : 0,
        cloudName: remote ? remote.name : "",
      };
    });
  }
  function snapshot(online = false) {
    const machines = rows(online);
    // A second Mac may have created a machine with the same private alias.
    // Disambiguate only for display, never mutate either name or routing ID.
    const counts = new Map();
    for (const m of machines)
      counts.set(compare(m.name), (counts.get(compare(m.name)) || 0) + 1);
    const agents = Object.fromEntries(
      machines.map((m) => [
        m.agent,
        counts.get(compare(m.name)) > 1
          ? m.name + " · " + m.agent.slice(0, 8)
          : m.name,
      ]),
    );
    return { agents, machines, multiMachine: online && multi };
  }
  function machine(id) {
    const m = rows(true).find((m) => m.agent === id);
    check(m && !syncing.has(id), conflict);
    return m;
  }
  function active(id) {
    const m = machine(id);
    check(!m.archived, inactive);
    return m;
  }
  function ensureLocal(id) {
    const m = active(id);
    // When a user first writes a local task for a remote-only machine, keep
    // a stable local reference without caching its server-side display name.
    if (!lookup(id))
      seed.run(id, m.provider, platforms[m.provider] + " · " + id.slice(0, 8));
  }
  function canArchive(id) {
    check(
      !pending(id) && !occupied.has(id),
      "請先完成或轉派這台電腦的未結案任務。",
    );
    check(!paired.has(id), "請先結束配對或解除授權。");
  }
  function atomic(write) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = write();
      db.exec("COMMIT");
      return result;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  function update(b) {
    return atomic(() => {
      if (b.op === "setArchive") {
        const m = machine(b.agent);
        check(
          !m.cloudVersion &&
            m.version === b.version &&
            typeof b.archived === "boolean",
          conflict,
        );
        if (b.archived) canArchive(m.agent);
        db.prepare(
          "UPDATE machine_profiles SET archived=?,version=version+1 WHERE agent=?",
        ).run(+b.archived, m.agent);
        return { ok: true, agent: m.agent };
      }
      if (b.op === "role") {
        const job = b.job?.trim() ? str(b.job, 70) : "";
        ensureLocal(b.agent);
        jobs.run(b.agent, job);
        db.prepare(
          "UPDATE machine_profiles SET version=version+1 WHERE agent=?",
        ).run(b.agent);
        return { ok: true };
      }
      check(b.op === "saveMachine");
      const edit = b.agent !== undefined;
      const prev = edit ? active(b.agent) : null;
      if (edit)
        check(
          prev.version === b.version && prev.provider === b.provider,
          conflict,
        );
      const agent = edit ? b.agent : randomUUID(),
        provider = b.provider;
      check(builtIn(provider));
      const name = nameOf(b.name),
        project = b.project?.trim() ? str(b.project, 40) : "",
        job = b.job?.trim() ? str(b.job, 70) : "";
      check(
        !rows(true).some(
          (x) => x.agent !== agent && compare(x.name) === compare(name),
        ),
        "電腦名稱已使用，請換一個名稱。",
      );
      const custom = prev?.remote
        ? prev.cloudName !== name
        : platforms[provider] !== name || !builtIn(agent);
      db.prepare(
        `INSERT INTO machine_profiles(agent,provider,name,project,custom) VALUES(?,?,?,?,?)
        ON CONFLICT(agent) DO UPDATE SET name=excluded.name,project=excluded.project,custom=excluded.custom,archived=0,version=version+1`,
      ).run(agent, provider, name, project, +custom);
      jobs.run(agent, job);
      return { ok: true, agent };
    });
  }
  // The bridge whitelists fields for registration so local metadata is never
  // included. The ID must refer to this exact machine, even on legacy servers.
  function outgoing(b) {
    if (["createMachine", "renameMachine", "archiveMachine"].includes(b.op)) {
      check(multi, "雲端尚未支援多機管理。");
      const m = machine(b.agent);
      const { agent, provider, name } = m;
      if (b.op === "createMachine") {
        check(
          !m.remote &&
            !m.archived &&
            uuid.test(agent) &&
            b.name === name &&
            b.provider === provider,
          conflict,
        );
        return { op: b.op, agent, provider, name };
      }
      check(m.remote && m.cloudVersion === b.version, conflict);
      if (b.op === "renameMachine") {
        check(!m.archived && name === b.name, conflict);
        return { op: b.op, agent, name, version: b.version };
      }
      check(typeof b.archived === "boolean", conflict);
      if (b.archived) canArchive(agent);
      return { op: b.op, agent, version: b.version, archived: b.archived };
    }
    if (["assign", "arm", "revoke", "track", "unhook", "grok"].includes(b.op)) {
      const a = b.agent ?? (b.op === "grok" ? "grok" : undefined);
      const m = active(a);
      check(m.remote, noTarget);
      if (b.op === "grok") check(m.provider === "grok");
      if (b.op === "assign")
        return {
          op: "assign",
          agent: a,
          title: b.title,
          detail: b.detail || "",
          ...(b.draft ? { draft: b.draft } : {}),
        };
    }
    return b;
  }
  function startChange(b) {
    if (!["createMachine", "renameMachine", "archiveMachine"].includes(b.op))
      return;
    syncing.add(b.agent);
  }
  function finishChange(b, ok) {
    if (!["createMachine", "renameMachine", "archiveMachine"].includes(b.op))
      return;
    syncing.delete(b.agent);
    if (ok && (b.op === "createMachine" || b.op === "renameMachine")) {
      // Names explicitly published by this Mac can now follow future cloud
      // renames. Keep the saved name as the offline display value.
      db.prepare(
        "UPDATE machine_profiles SET custom=0 WHERE agent=? AND name=?",
      ).run(b.agent, b.name);
    }
    if (ok && b.op === "archiveMachine") {
      const previous = cloud.get(b.agent);
      if (previous) previous.archived = b.archived;
      db.prepare(
        "UPDATE machine_profiles SET archived=?,version=version+1 WHERE agent=?",
      ).run(+b.archived, b.agent);
    }
  }
  return {
    snapshot,
    receive,
    disconnect,
    ensureLocal,
    update,
    outgoing,
    startChange,
    finishChange,
  };
}
