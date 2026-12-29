import { validAgent, check, str } from "./tools.mjs";
const isId = (x) =>
  typeof x === "string" &&
  /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(x);
const conflict = "電腦資料已變動、名稱重複或無法封存，請重新整理。";
function machineName(raw) {
  const name = str(raw, 40);
  check(
    !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(name),
    "請使用單行電腦名稱。",
  );
  return name;
}
export async function changeMachine(db, b, now) {
  const id = b.agent;
  let statement;
  if (b.op === "createMachine") {
    check(isId(id) && validAgent(b.provider), "無效的電腦代號或平台。");
    const name = machineName(b.name);
    statement = db
      .prepare(
        `INSERT INTO roles (agent,provider,name)
     SELECT ?,?,? WHERE NOT EXISTS(SELECT 1 FROM roles WHERE name=? COLLATE NOCASE AND archived=0)
     ON CONFLICT(agent) DO NOTHING`,
      )
      .bind(id, b.provider, name, name);
  } else {
    check(
      (validAgent(id) || isId(id)) &&
        Number.isSafeInteger(b.version) &&
        b.version >= 1,
    );
    if (b.op === "renameMachine") {
      const name = machineName(b.name);
      statement = db
        .prepare(
          `UPDATE roles SET name=?,version=version+1 WHERE agent=? AND version=? AND archived=0
        AND NOT EXISTS(SELECT 1 FROM roles r WHERE r.agent<>? AND r.archived=0 AND r.name=? COLLATE NOCASE)`,
        )
        .bind(name, id, b.version, id, name);
    } else {
      check(b.op === "archiveMachine" && typeof b.archived === "boolean");
      statement = db
        .prepare(
          `UPDATE roles SET archived=?,version=version+1
       WHERE agent=? AND version=? AND archived<>?
       AND grant_id IS NULL AND armed<=? AND code_until<=? AND (pair_id IS NULL OR expires<=?)
       AND NOT EXISTS(SELECT 1 FROM tasks WHERE tasks.agent=roles.agent AND tasks.status NOT IN ('done','cancelled'))
       AND (?=1 OR NOT EXISTS(SELECT 1 FROM roles r WHERE r.agent<>roles.agent AND r.archived=0 AND r.name=roles.name COLLATE NOCASE))`,
        )
        .bind(
          +b.archived,
          id,
          b.version,
          +b.archived,
          now,
          now,
          now,
          +b.archived,
        );
    }
  }
  const r = await statement.run();
  check(r.meta.changes > 0, conflict);
}
export async function currentMachine(db, id) {
  check(validAgent(id) || isId(id), "無效電腦代號");
  const row = await db
    .prepare("SELECT agent,provider FROM roles WHERE agent=? AND archived=0")
    .bind(id)
    .first();
  check(row, "電腦尚未登記或已封存。");
  return row;
}
export async function arm(db, id, provider, now) {
  const r = await db
    .prepare(
      `UPDATE roles SET armed=?,pair_id=NULL,oauth=NULL,ticket=NULL,approval=NULL,expires=0
 WHERE agent=? AND provider=? AND archived=0 AND grant_id IS NULL AND code_until<=?
 AND (pair_id IS NULL OR expires<=?)
 AND NOT EXISTS(SELECT 1 FROM roles r WHERE r.provider=? AND r.agent<>? AND r.archived=0
 AND (r.armed>? OR (r.pair_id IS NOT NULL AND r.expires>?) OR r.code_until>?))`,
    )
    .bind(now + 600000, id, provider, now, now, provider, id, now, now, now)
    .run();
  check(
    r.meta.changes > 0,
    "同一平台一次只能配對一台電腦，請先完成或關閉先前的配對。",
  );
}
