import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import { key, hash, str, check, INLINE_BYTES } from "./tools.mjs";

export const LIMIT = 8_000_000_000,
  SINGLE = 100_000_000;
const HOUR = 3600_000,
  LEASE = 15 * 60_000;
const fields = "id,task_id,direction,name,bytes,created,expires";
const uuid = (x) => {
  check(typeof x === "string" && /^[a-f0-9-]{36}$/.test(x), "Invalid file ID.");
  return x;
};
const digest = (x) => {
  check(
    typeof x === "string" && /^[0-9a-f]{64}$/i.test(x),
    "Missing SHA-256 checksum.",
  );
  return x.toLowerCase();
};
const fileName = (x) => {
  const n = str(x, 175).normalize("NFC");
  check(
    !/[\\/\u0000-\u001f\u007f:\u202a-\u202e\u2066-\u2069]/u.test(n) &&
      !n.startsWith(".") &&
      new TextEncoder().encode(n).length <= 200,
    "Use a shorter file name without special characters.",
  );
  return n;
};
const objectKey = (f) => f.direction + "/" + f.id;
const run = (env, q, ...args) => env.DB.prepare(q).bind(...args);
const liveRole =
  "EXISTS(SELECT 1 FROM roles r JOIN tasks t ON t.agent=r.agent WHERE t.id=files.task_id AND r.grant_id=files.grant_id AND r.refresh_until>? AND t.status='working' AND (t.ext IS NULL OR (t.schedule_id IS NOT NULL AND r.tracking=1)))";
export async function fileSummary(env) {
  const [quota, rows] = await env.DB.batch([
    env.DB.prepare("SELECT used FROM file_capacity WHERE id=1"),
    run(
      env,
      "SELECT " +
        fields +
        " FROM files WHERE state='ready' AND expires>? ORDER BY created DESC",
      Date.now(),
    ),
  ]);
  return {
    storage: { used: quota.results[0].used, limit: LIMIT, maxFile: SINGLE },
    files: rows.results,
  };
}

// Do not free quota until R2 confirms the object is gone. Both operations are retryable.
async function purge(env, rows) {
  if (!rows.length) return true;
  try {
    await env.FILES.delete(rows.map(objectKey));
    const ids = JSON.stringify(rows.map((f) => f.id));
    await run(
      env,
      "DELETE FROM files WHERE state='deleting' AND id IN (SELECT value FROM json_each(?))",
      ids,
    ).run();
    return true;
  } catch {
    return false;
  }
}
export async function collectFiles(env) {
  if (!env.FILES) return;
  // Limit each pass. Already marked rows are never downloadable, even after a failed R2 delete.
  const now = Date.now();
  const rows = await run(
    env,
    `UPDATE files SET state='deleting',ticket=NULL,receipt=NULL
    WHERE id IN (SELECT id FROM files WHERE expires<=? OR state='deleting' ORDER BY expires LIMIT 200)
    RETURNING id,direction`,
    now,
  ).all();
  if (!(await purge(env, rows.results))) throw Error("R2 cleanup pending");
}
async function retire(env, sql, ...args) {
  const f = await run(
    env,
    "UPDATE files SET state='deleting',ticket=NULL,receipt=NULL WHERE " +
      sql +
      " RETURNING id,direction",
    ...args,
  ).first();
  check(f, "This file expired or the receipt did not match.");
  return { ok: true, cleanup_pending: !(await purge(env, [f])) };
}
async function reserve(
  env,
  { name, bytes, sha256 },
  s = null,
  task = null,
  inline = false,
) {
  check(
    Number.isSafeInteger(bytes) && bytes >= 1 && bytes <= SINGLE,
    "Each file must be between 1 byte and 100 MB.",
  );
  const id = crypto.randomUUID(),
    now = Date.now(),
    token = s && !inline ? key() : null;
  const f = {
    id,
    task_id: task,
    direction: s ? "output" : "input",
    name: fileName(name),
    bytes,
    sha256: digest(sha256),
    created: now,
    expires: now + (s ? LEASE : HOUR),
  };
  const condition = s
    ? " AND EXISTS(SELECT 1 FROM tasks t JOIN roles r ON t.agent=r.agent WHERE t.id=? AND t.agent=? AND r.grant_id=? AND (t.ext IS NULL OR (t.schedule_id IS NOT NULL AND r.tracking=1)) AND t.status='working')"
    : "";
  const r = await run(
    env,
    `INSERT INTO files(id,task_id,direction,name,bytes,sha256,created,expires,state,grant_id,ticket,ticket_until)
     SELECT ?,?,?,?,?,?,?,?,?,?,?,? FROM file_capacity WHERE id=1 AND used+?<=?${condition}`,
    id,
    task,
    f.direction,
    f.name,
    bytes,
    f.sha256,
    now,
    f.expires,
    token ? "reserved" : "writing",
    s?.grant_id || null,
    token ? hash(token) : null,
    token ? f.expires : null,
    bytes,
    LIMIT,
    ...(s ? [task, s.agent, s.grant_id] : []),
  ).run();
  check(
    r.meta.changes,
    "Not enough space in the 8 GB pool or the task isn’t running.",
  );
  return { f, token };
}
function contentSize(req) {
  const size = Number(req.headers.get("content-length"));
  check(
    req.body &&
      Number.isSafeInteger(size) &&
      size > 0 &&
      size <= SINGLE &&
      !req.headers.has("content-encoding"),
    "Send a raw file up to 100 MB with a known size.",
  );
  return size;
}
async function write(env, f, body) {
  let saved;
  try {
    const obj = await env.FILES.put(objectKey(f), body, {
      sha256: f.sha256,
    });
    check(obj && obj.size === f.bytes);
    const now = Date.now(),
      out = f.direction === "output";
    saved = await run(
      env,
      `UPDATE files SET state=?,created=?,expires=?,ticket=NULL,ticket_until=NULL
      WHERE id=? AND state='writing' AND expires>?${out ? " AND " + liveRole : ""} RETURNING ${fields}`,
      out ? "ready" : "staged",
      now,
      now + (out ? 72 : 48) * HOUR,
      f.id,
      now,
      ...(out ? [now] : []),
    ).first();
    check(saved);
  } catch {
    // A database response can be lost after commit. Never erase an already published object.
    const row = await run(
      env,
      "UPDATE files SET state='deleting' WHERE state='writing' AND id=? RETURNING id,direction",
      f.id,
    ).first();
    if (row) await purge(env, [row]);
    else {
      const current = await run(
        env,
        "SELECT state FROM files WHERE id=?",
        f.id,
      ).first();
      if (!current) await env.FILES.delete(objectKey(f));
    }
    check(
      false,
      "Upload not confirmed. Check the size, checksum and task status.",
    );
  }
  return Response.json({ ok: true, file: saved });
}
async function stream(env, f, receipt) {
  const object = await env.FILES.get(objectKey(f));
  check(object && object.size === f.bytes, "Incomplete cloud file. Try again.");
  return new Response(object.body, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": "attachment",
      "Content-Length": String(f.bytes),
      "X-File-Bytes": String(f.bytes),
      "X-File-Name": encodeURIComponent(f.name),
      // Agent confirmation must be computed from the downloaded bytes.
      ...(receipt
        ? { "X-File-Receipt": receipt, "X-File-SHA256": f.sha256 }
        : {}),
    },
  });
}
export async function stageInput(env, req) {
  const { f } = await reserve(env, {
    name: decodeURIComponent(req.headers.get("x-file-name") || ""),
    bytes: contentSize(req),
    sha256: req.headers.get("x-file-sha256"),
  });
  return write(env, f, req.body);
}
export async function ownerFile(env, b) {
  const id = uuid(b.id);
  if (b.op === "discard_input")
    return Response.json(
      await retire(
        env,
        "id=? AND state='staged' AND direction='input' AND task_id IS NULL",
        id,
      ),
    );
  if (b.op === "download_result") {
    const receipt = key();
    const f = await run(
      env,
      "UPDATE files SET receipt=? WHERE id=? AND state='ready' AND direction='output' AND expires>? RETURNING *",
      hash(receipt),
      id,
      Date.now(),
    ).first();
    check(f, "Result expired or unavailable.");
    return stream(env, f, receipt);
  }
  if (b.op === "confirm_download") {
    return Response.json(
      await retire(
        env,
        "id=? AND direction='output' AND state='ready' AND receipt=? AND bytes=? AND sha256=?",
        id,
        hash(str(b.receipt, 100)),
        b.bytes,
        digest(b.sha256),
      ),
    );
  }
  check(false);
}
const ticket = (env, f, token, method, expires) => ({
  file_id: f.id,
  method,
  url: env.ORIGIN + "/transfer/" + f.id,
  // Identify our transfer client explicitly. workers.dev can reject the default
  // Python urllib identifier (1010) before the request reaches this Worker.
  headers: { Authorization: "Bearer " + token, "User-Agent": "MiceCrew/1.0" },
  bytes: f.bytes,
  expires,
});
export const fileOps = [
  "list_files",
  "get_file",
  "confirm_input",
  "request_upload",
];
export async function fileCall(env, s, name, b) {
  check(env.FILES, "File transfers aren’t enabled.");
  const task = str(b.task_id, 80),
    now = Date.now();
  const fproof = `task_id=? AND EXISTS(SELECT 1 FROM tasks t JOIN roles r ON t.agent=r.agent WHERE t.id=files.task_id AND t.agent=? AND (t.ext IS NULL OR (t.schedule_id IS NOT NULL AND r.tracking=1)) AND t.status='working' AND r.grant_id=?)`;
  const scope = [task, s.agent, s.grant_id];
  if (name === "list_files") {
    const rows = await run(
      env,
      `SELECT ${fields} FROM files WHERE ${fproof} AND state='ready' AND expires>? ORDER BY created`,
      ...scope,
      now,
    ).all();
    return { files: rows.results };
  }
  if (name === "request_upload") {
    if (b.content_base64 != null) {
      // Reject non-canonical or inconsistent input before charging any quota.
      // The authenticated grant, task state and R2 checksum are checked again
      // on publication. Inline writes never issue a separate transfer token.
      const encoded = b.content_base64;
      check(
        typeof encoded === "string" &&
          Number.isSafeInteger(b.bytes) &&
          b.bytes > 0 &&
          b.bytes <= INLINE_BYTES &&
          encoded.length === 4 * Math.ceil(b.bytes / 3),
        "Inline MCP uploads require 1 to 32768 bytes. Check the byte count and Base64 encoding.",
      );
      const body = Buffer.from(encoded, "base64");
      check(
        body.byteLength === b.bytes &&
          body.toString("base64") === encoded &&
          createHash("sha256").update(body).digest("hex") === digest(b.sha256),
        "Check the file contents, standard Base64 encoding, size and SHA-256.",
      );
      const { f } = await reserve(env, b, s, task, true);
      return (await write(env, f, body)).json();
    }
    const { f, token } = await reserve(env, b, s, task);
    return ticket(env, f, token, "PUT", f.expires);
  }
  const id = uuid(b.file_id);
  if (name === "get_file") {
    const token = key(),
      until = now + LEASE;
    const f = await run(
      env,
      `UPDATE files SET grant_id=?,ticket=?,ticket_until=min(?,expires),fetched=0
      WHERE ${fproof} AND id=? AND direction='input' AND state='ready' AND expires>? RETURNING id,bytes,ticket_until`,
      s.grant_id,
      hash(token),
      until,
      ...scope,
      id,
      now,
    ).first();
    check(f, "No files are available.");
    return ticket(env, f, token, "GET", f.ticket_until);
  }
  if (name === "confirm_input") {
    return retire(
      env,
      `${fproof} AND id=? AND direction='input' AND state='ready' AND grant_id=? AND fetched=1 AND sha256=? AND expires>?`,
      ...scope,
      id,
      s.grant_id,
      digest(b.sha256),
      now,
    );
  }
  check(false);
}
// A one-use, file-specific grant. The URL alone cannot fetch or upload anything.
export async function transfer(env, req, id) {
  const token = req.headers
    .get("authorization")
    ?.match(/^Bearer ([\w-]{43})$/i)?.[1];
  check(token && env.FILES);
  const now = Date.now(),
    params = [uuid(id), hash(token), now, now, now];
  const match =
    "id=? AND ticket=? AND ticket_until>? AND expires>? AND " + liveRole;
  if (req.method === "GET") {
    const f = await run(
      env,
      "UPDATE files SET ticket=NULL,fetched=1 WHERE direction='input' AND state='ready' AND " +
        match +
        " RETURNING *",
      ...params,
    ).first();
    check(f);
    return stream(env, f);
  }
  check(req.method === "PUT");
  const bytes = contentSize(req);
  const f = await run(
    env,
    "UPDATE files SET ticket=NULL,state='writing',expires=? WHERE direction='output' AND state='reserved' AND bytes=? AND " +
      match +
      " RETURNING *",
    now + HOUR,
    bytes,
    ...params,
  ).first();
  check(f);
  return write(env, f, req.body);
}
