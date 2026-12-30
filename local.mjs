import http from "node:http";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { randomBytes, createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import {
  mkdir,
  readFile,
  writeFile,
  mkdtemp,
  open,
  rename,
  unlink,
  rmdir,
  lstat,
} from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { str, check } from "./src/tools.mjs";
import { machineStore } from "./desktop/machines.mjs";
import {
  accessCommand,
  openBrowser,
  syncPublishedFile,
  validDeviceName,
} from "./desktop/platform.mjs";
const folder = fileURLToPath(new URL(".", import.meta.url));
const exec = promisify(execFile),
  random = () => randomBytes(32).toString("base64url");
const json = (v, status = 200) => Response.json(v, { status });
const failure = () => json({ error: "請在這台電腦上重新啟動工作台。" }, 403);
const unavailable = (timedOut) =>
  json(
    { error: timedOut ? "雲端連線逾時。" : "暫時無法連線到雲端。" },
    timedOut ? 504 : 503,
  );
function drafts(path) {
  const db = new DatabaseSync(path);
  db.exec(
    "CREATE TABLE IF NOT EXISTS drafts(id TEXT PRIMARY KEY,agent TEXT,title TEXT,detail TEXT,updated INTEGER)",
  );

  const existing = db.prepare("PRAGMA table_info(drafts)").all();
  for (const [name, type] of Object.entries({
    stage: "TEXT NOT NULL DEFAULT 'draft'",
    version: "INTEGER NOT NULL DEFAULT 1",
    note: "TEXT NOT NULL DEFAULT ''",
  })) {
    if (!existing.some((c) => c.name === name))
      db.exec("ALTER TABLE drafts ADD COLUMN " + name + " " + type);
  }
  db.exec(
    "CREATE TABLE IF NOT EXISTS roles(agent TEXT PRIMARY KEY, job TEXT NOT NULL)",
  );
  // Keep each change atomic with its draft. Old databases only have the
  // most recent state, so record it once without inventing earlier events.
  db.exec(`
    CREATE TABLE IF NOT EXISTS draft_history(
      seq INTEGER PRIMARY KEY, task TEXT NOT NULL, agent TEXT NOT NULL,
      title TEXT NOT NULL, stamp INTEGER NOT NULL, status TEXT NOT NULL,
      note TEXT NOT NULL, kind TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS draft_events ON draft_history(task, seq);
    INSERT INTO draft_history(task,agent,title,stamp,status,note,kind)
      SELECT id,agent,title,updated,stage,note,'snapshot' FROM drafts
      WHERE NOT EXISTS (SELECT 1 FROM draft_history WHERE task=drafts.id);
    CREATE TRIGGER IF NOT EXISTS draft_created AFTER INSERT ON drafts BEGIN
      INSERT INTO draft_history(task,agent,title,stamp,status,note,kind)
        VALUES(NEW.id,NEW.agent,NEW.title,NEW.updated,NEW.stage,NEW.note,'create');
    END;
    CREATE TRIGGER IF NOT EXISTS draft_edited AFTER UPDATE OF version ON drafts BEGIN
      INSERT INTO draft_history(task,agent,title,stamp,status,note,kind) VALUES(
        NEW.id,NEW.agent,NEW.title,NEW.updated,NEW.stage,
        CASE WHEN NEW.note<>OLD.note THEN NEW.note ELSE '' END,
        CASE WHEN NEW.agent<>OLD.agent THEN 'reassign'
             WHEN OLD.stage='done' AND NEW.stage<>'done' THEN 'reopen'
             WHEN OLD.stage<>NEW.stage THEN 'stage'
             WHEN NEW.note<>OLD.note THEN 'note' ELSE 'edit' END
      );
    END;
    CREATE TRIGGER IF NOT EXISTS draft_removed AFTER DELETE ON drafts BEGIN
      DELETE FROM draft_history WHERE task=OLD.id;
    END;
  `);
  const catalog = machineStore(db);
  const read = (id) =>
    db.prepare("SELECT * FROM drafts WHERE id=?").get(str(id));
  const checkDraft = (b) => {
    const row = read(b.id);
    check(
      row && (b.version === undefined || row.version === b.version),
      "任務已變更，請重新開啟。",
    );
    return row;
  };
  return {
    catalog,
    close: () => db.close(),
    read: checkDraft,
    run(b) {
      if (!b)
        return json({
          ...catalog.snapshot(),
          local: true,
          connections: [],
          seen: [],
          hooks: [],
          requests: [],
          armed: [],
          tracking: [],
          expired: [],
          history: db
            .prepare(
              "SELECT *,1 AS personal,'owner' AS who FROM draft_history ORDER BY seq DESC LIMIT 500",
            )
            .all(),
          roles: Object.fromEntries(
            db
              .prepare("SELECT * FROM roles")
              .all()
              .map((r) => [r.agent, r.job]),
          ),
          tasks: db
            .prepare(
              "SELECT *,stage AS status,1 AS personal FROM drafts ORDER BY updated DESC",
            )
            .all(),
        });
      if (["role", "saveMachine", "setArchive"].includes(b.op)) {
        return json(catalog.update(b));
      } else if (b.op === "assign" || b.op === "edit") {
        const stage = b.stage || "draft";
        check(
          ["draft", "working", "waiting", "blocked", "done"].includes(stage),
        );
        const values = [
          b.agent,
          str(b.title, 140),
          b.detail?.trim() ? str(b.detail, 4000) : "",
          stage,
          b.note?.trim() ? str(b.note, 2000) : "",
          Date.now(),
        ];
        if (b.op === "edit") {
          const t = checkDraft(b);
          catalog.ensureLocal(b.agent);
          check(
            db
              .prepare(
                "UPDATE drafts SET agent=?,title=?,detail=?,stage=?,note=?,updated=?,version=version+1 WHERE id=? AND version=?",
              )
              .run(...values, t.id, t.version).changes === 1,
            "請重新整理後再試。",
          );
        } else {
          catalog.ensureLocal(b.agent);
          db.prepare(
            "INSERT INTO drafts(agent,title,detail,stage,note,updated,id) VALUES(?,?,?,?,?,?,?)",
          ).run(...values, crypto.randomUUID());
        }
      } else if (b.op === "cancel" || b.op === "removeDraft") {
        const t = checkDraft(b);
        check(
          db
            .prepare("DELETE FROM drafts WHERE id=? AND version=?")
            .run(t.id, t.version).changes === 1,
          "請重新整理後再試。",
        );
      } else return json({ error: "這項功能需要連接雲端。" }, 400);
      return json({ ok: true });
    },
  };
}
// Only a deliberate POST /files/download reaches this function. No snapshot,
// timer, notification or MCP request triggers a download to this computer.
async function saveResult(root, resp) {
  const header = (name) => resp.headers.get("x-file-" + name);
  const bytes = Number(header("bytes")),
    digest = header("sha256"),
    receipt = header("receipt");
  const name = decodeURIComponent(header("name") || "");
  check(
    resp.status === 200 &&
      resp.body &&
      Number.isSafeInteger(bytes) &&
      bytes > 0 &&
      bytes <= 100000000 &&
      /^[a-f0-9]{64}$/.test(digest) &&
      /^[\w-]{43}$/.test(receipt) &&
      name &&
      validDeviceName(name) &&
      !name.startsWith(".") &&
      !/[\\/\u0000-\u001f\u007f:\u202a-\u202e\u2066-\u2069]/u.test(name) &&
      Buffer.byteLength(name) <= 200,
    "成果資訊無效，未要求刪除雲端檔案。",
  );
  const results = join(root, "results");
  await mkdir(results, { recursive: true, mode: 0o700 });
  check((await lstat(results)).isDirectory(), "成果目錄不可使用符號連結。");
  const dir = await mkdtemp(join(results, "download-"));
  const tmp = join(dir, ".partial"),
    dest = join(dir, name);
  let handle;
  try {
    handle = await open(tmp, "wx", 0o600);
    let size = 0;
    for await (const chunk of resp.body) {
      size += chunk.byteLength;
      check(size <= bytes);
      await handle.writeFile(chunk);
    }
    check(size === bytes);
    await handle.sync();
    await handle.close();
    handle = null;
    const disk = createHash("sha256");
    for await (const chunk of createReadStream(tmp)) disk.update(chunk);
    check(disk.digest("hex") === digest);
    await rename(tmp, dest);
    await syncPublishedFile(dir, dest);
    return { path: dest, bytes, sha256: digest, receipt };
  } catch {
    if (handle) await handle.close().catch(() => {});
    await unlink(tmp).catch(() => {});
    await rmdir(dir).catch(() => {});
    check(false, "寫入或驗證失敗，未要求刪除雲端檔案。");
  }
}

async function cloudflared(action, target) {
  const params =
    action === "login"
      ? ["access", "login", target]
      : ["access", "token", "--app=" + target];
  const { file, env } = accessCommand();
  const { stdout } = await exec(file, params, {
    env,
    windowsHide: true,
    timeout: action === "login" ? 150000 : 9000,
    maxBuffer: 65536,
  });
  if (action !== "login") {
    const jwt = stdout
      .trim()
      .split(/\s+/)
      .find((v) => /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(v));
    if (!jwt) throw Error("access");
    return jwt;
  }
}
// Muse can ask for a public client ID. All Muse accounts on this workspace
// can share it. Never send owner headers to /register.
async function museClientId(origin, directory, request) {
  const redirectUri = "https://agent.meta.ai/api/hatch/oauth/callback";
  const file = join(directory, "muse-client.json");
  const valid = (id) => typeof id === "string" && /^[\w.-]{1,6000}$/.test(id);
  try {
    const saved = JSON.parse(await readFile(file, "utf8"));
    if (saved?.origin === origin && saved.redirectUri === redirectUri && valid(saved.clientId))
      return saved.clientId;
  } catch (error) {
    if (error.code !== "ENOENT" && !(error instanceof SyntaxError)) throw error;
  }
  const response = await request(origin + "/register", {
    method: "POST",
    redirect: "error",
    credentials: "omit",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      redirect_uris: [redirectUri],
      token_endpoint_auth_method: "none",
    }),
  });
  check(response.status === 201);
  const registration = await response.json();
  const clientId = registration.client_id;
  check(
    valid(clientId) &&
      registration.token_endpoint_auth_method === "none" &&
      registration.client_secret === undefined &&
      Array.isArray(registration.redirect_uris) &&
      registration.redirect_uris.length === 1 &&
      registration.redirect_uris[0] === redirectUri,
  );
  const temp = file + "." + random();
  try {
    await writeFile(temp, JSON.stringify({ origin, redirectUri, clientId }), {
      flag: "wx", mode: 0o600,
    });
    await rename(temp, file);
  } finally {
    await unlink(temp).catch(() => {});
  }
  return clientId;
}
export async function launch({
  directory = folder,
  origin = "",
  getToken = cloudflared,
  request = fetch,
} = {}) {
  check(
    !origin || /^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(origin),
    "無效的 Worker 網址",
  );
  const target = origin + "/admin";
  const path = join(directory, "local-data");
  mkdirSync(path, { recursive: true, mode: 0o700 });
  check((await lstat(path)).isDirectory(), "The data folder cannot be a link.");
  const dbPath = join(path, "drafts.sqlite");
  if (existsSync(dbPath))
    check((await lstat(dbPath)).isFile(), "Invalid local database.");
  const draftsDB = drafts(dbPath);
  const catalog = draftsDB.catalog;
  const session = random(),
    boot = random(),
    expires = Date.now() + 60000;
  let first = true,
    access = "",
    base = "",
    needsLogin = false,
    reauth = null,
    museClient = null;
  async function serve(r, url) {
    if (
      r.headers.host !== new URL(base).host ||
      r.headers.forwarded ||
      r.headers["x-forwarded-for"] ||
      r.headers["cf-ray"] ||
      (r.headers.origin && r.headers.origin !== base)
    )
      return failure();
    const name = url.pathname;
    const file = new Map([
      ["/", ["index.html", "text/html"]],
      ["/icon.png", ["icon.png", "image/png"]],
      ["/micecrew.svg", ["micecrew.svg", "image/svg+xml"]],
      ["/search.js", ["search.js", "text/javascript"]],
      ["/search.css", ["search.css", "text/css"]],
      ["/opening.js", ["opening.js", "text/javascript"]],
      ["/schedules.js", ["schedules.js", "text/javascript"]],
      ["/schedules.css", ["schedules.css", "text/css"]],
      ["/board.css", ["board.css", "text/css"]],
      ["/board.js", ["board.js", "text/javascript"]],
      ["/locale.js", ["locale.js", "text/javascript"]],
      ["/es.js", ["es.js", "text/javascript"]],
      ["/zh-Hans.js", ["zh-Hans.js", "text/javascript"]],
      ["/dialogs.js", ["dialogs.js", "text/javascript"]],
      ["/machines.js", ["machines.js", "text/javascript"]],
    ]).get(name);
    if (r.method === "GET" && file)
      return new Response(readFileSync(join(folder, "public", file[0])), {
        headers: {
          "content-type":
            file[1] + (file[1].startsWith("text/") ? "; charset=utf-8" : ""),
        },
      });
    if (
      !["GET", "POST"].includes(r.method) ||
      (r.method === "POST" && r.headers.origin !== base) ||
      (r.headers["sec-fetch-site"] &&
        r.headers["sec-fetch-site"] !== "same-origin")
    )
      return failure();
    if (
      name === "/start" &&
      r.method === "POST" &&
      first &&
      Date.now() < expires &&
      r.headers["x-boot"] === boot
    ) {
      first = false;
      return json({ session });
    }
    if (r.headers["x-hub"] !== session) return failure();
    if (name === "/muse-client") {
      if (r.method !== "POST" || !origin || !access || needsLogin) return failure();
      try {
        museClient ??= museClientId(origin, path, request);
        return json({ origin, clientId: await museClient });
      } catch {
        museClient = null;
        return json({ error: "無法取得 Muse 用戶端編號。" }, 503);
      }
    }
    if (name === "/login" && origin && r.method === "POST") {
      try {
        if (!reauth) reauth = getToken("login", target);
        await reauth;
        access = await getToken("token", target);
        needsLogin = false;
        return json({ ok: true });
      } catch (e) {
        return json(
          {
            error:
              e.code === "ENOENT"
                ? "這台電腦缺少 cloudflared，請先安裝。"
                : "Cloudflare Access 尚未完成驗證。",
          },
          401,
        );
      } finally {
        reauth = null;
      }
    }
    const upload = name === "/files/input",
      download = name === "/files/download";
    if ((upload || download) && (!origin || r.method !== "POST"))
      return failure();
    if (name !== "/api" && name !== "/local" && !upload && !download)
      return failure();
    let b = null;
    if (!upload && r.method === "POST") {
      let data = "";
      r.setEncoding("utf8");
      for await (const part of r) {
        data += part;
        check(data.length < 48000);
      }
      b = JSON.parse(data);
    }
    if (b && ["confirm_download", "download_result"].includes(b.op))
      return failure();
    if (name === "/local" || !origin) {
      check(!b?.input_ids?.length, "附有雲端檔案的任務無法儲存為本機草稿。");
      if (!b && needsLogin) catalog.disconnect();
      return draftsDB.run(b);
    }
    if (b && ["role", "edit", "saveMachine", "setArchive"].includes(b.op))
      return draftsDB.run(b);
    let publish = null;
    if (b?.op === "publishDraft") {
      publish = draftsDB.read(b);
      check(publish.stage !== "done", "已完成的任務不會派出。");
      b = {
        op: "assign",
        agent: publish.agent,
        title: publish.title,
        detail: publish.detail,
        draft: publish.id,
        input_ids: b.input_ids,
      };
    }
    if (b?.op === "removeDraft")
      return draftsDB.run({ op: "cancel", id: b.id, version: b.version });
    // A manual read can pick up a renewed Access token. Only /login may
    // start interactive sign-in. Never replay a write or file transfer.
    if (!access && (!needsLogin || (!b && !upload))) {
      try {
        access = await getToken("token", target);
        needsLogin = false;
      } catch (e) {
        if (e.killed || e.code === "ETIMEDOUT") return unavailable(true);
        needsLogin = true;
      }
    }
    if (!access)
      return json({ error: "請用你的 Cloudflare Access 登入方式驗證。" }, 401);
    if (upload || download) {
      const headers = { "cf-access-token": access, "X-Hub": "owner" };
      const post = (body) =>
        request(target, {
          method: "POST",
          redirect: "manual",
          signal: AbortSignal.timeout(
            body.op === "download_result" ? 300000 : 20000,
          ),
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      let response;
      if (upload) {
        const size = Number(r.headers["content-length"]);
        const name = r.headers["x-file-name"],
          sha = r.headers["x-file-sha256"];
        check(
          Number.isSafeInteger(size) &&
            size > 0 &&
            size <= 100000000 &&
            typeof name === "string" &&
            /^[a-f0-9]{64}$/i.test(sha) &&
            !r.headers["content-encoding"],
          "請選擇 100 MB 以內的檔案並提供 SHA-256。",
        );
        response = await request(target + "?upload=input", {
          method: "POST",
          redirect: "manual",
          headers: {
            ...headers,
            "Content-Type": "application/octet-stream",
            "content-length": String(size),
            "X-File-Name": name,
            "X-File-SHA256": sha,
          },
          duplex: "half",
          signal: AbortSignal.timeout(300000),
          body: r,
        });
      } else {
        check(b && typeof b.id === "string" && /^[a-f0-9-]{36}$/.test(b.id));
        response = await post({ op: "download_result", id: b.id });
      }
      if ([401, 403, 301, 302, 303, 307, 308].includes(response.status)) {
        access = "";
        needsLogin = true;
        catalog.disconnect();
        return json({ error: "請重新登入雲端。" }, 401);
      }
      if (!response.ok || upload) {
        check(
          response.headers.get("content-type")?.includes("application/json"),
          "附件傳輸失敗。",
        );
        const result = await response.json();
        if (response.ok)
          check(result.ok && result.file?.id, "雲端尚未啟用附件。");
        return json(result, response.status);
      }
      const {
        path: dest,
        receipt,
        bytes,
        sha256,
      } = await saveResult(path, response);
      let cloud = "unconfirmed";
      try {
        const ack = await post({
          op: "confirm_download",
          id: b.id,
          receipt,
          bytes,
          sha256,
        });
        if (ack.ok) {
          const answer = await ack.json();
          if (answer.ok) cloud = answer.cleanup_pending ? "pending" : "deleted";
        }
      } catch {
        /* The local file is safe. The remote copy will still expire. */
      }
      return json({ ok: true, path: dest, bytes, sha256, cloud });
    }
    if (b) {
      const inputIds = b.op === "assign" ? b.input_ids : undefined;
      b = catalog.outgoing(b);
      if (inputIds !== undefined) b.input_ids = inputIds;
      catalog.startChange(b);
    }
    let committed = false;
    try {
      let rev = url.searchParams.get("rev");
      const resp = await request(
        target + (!b && /^\d+$/.test(rev) ? "?rev=" + rev : ""),
        {
          method: r.method,
          redirect: "manual",
          headers: {
            "cf-access-token": access,
            "X-Hub": "owner",
            "Content-Type": "application/json",
          },
          signal: AbortSignal.timeout(15000),
          body: b ? JSON.stringify(b) : undefined,
        },
      );
      if ([401, 403, 301, 302, 303, 307, 308].includes(resp.status)) {
        access = "";
        needsLogin = true;
        catalog.disconnect();
        return json({ error: "登入已過期或權限不足，請重新驗證。" }, 401);
      }
      if (!resp.headers.get("content-type")?.includes("application/json")) {
        if (!b) catalog.disconnect();
        return json(
          { error: "無法驗證雲端工作台。" },
          [408, 429, 504].includes(resp.status) ? resp.status : 503,
        );
      }
      const result = await resp.json();
      committed = resp.ok && result.ok === true;
      if (publish && resp.ok && result.ok) {
        const latest = draftsDB.read({ id: publish.id });
        if (latest.version === publish.version)
          draftsDB.run({
            op: "cancel",
            id: publish.id,
            version: publish.version,
          });
        else result.keptLocal = true;
      }
      if (!b && resp.ok && !result.unchanged) {
        catalog.receive(result);
        Object.assign(result, catalog.snapshot(true));
        const local = await draftsDB.run(null).json();
        result.tasks = [...local.tasks, ...result.tasks];
        result.roles = local.roles;
        result.history = [...local.history, ...(result.history || [])].sort(
          (a, b) => b.stamp - a.stamp,
        );
      }
      if (!b && !resp.ok) catalog.disconnect();
      return json(result, resp.status);
    } catch (e) {
      if (!b) {
        catalog.disconnect();
        // A failed snapshot is not evidence that the login expired.
        if (!e.public)
          return unavailable(
            e.name === "TimeoutError" || e.code === "ETIMEDOUT",
          );
      }
      throw e;
    } finally {
      if (b) catalog.finishChange(b, committed);
    }
  }
  const server = http.createServer(async (r, res) => {
    let reply;
    try {
      reply = await serve(r, new URL(r.url, base));
    } catch (e) {
      reply = json(
        { error: e.public ? e.message : "連線失敗，請確認網路與雲端設定。" },
        400,
      );
    }
    res.writeHead(reply.status, {
      "Content-Type": reply.headers.get("content-type"),
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy":
        "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'",
    });
    res.end(Buffer.from(await reply.arrayBuffer()));
  });
  await new Promise((ok, bad) => {
    server.once("error", bad);
    server.listen(0, "127.0.0.1", ok);
  });
  base = "http://127.0.0.1:" + server.address().port;
  return {
    address: base + "/#" + boot,
    close: () => {
      server.close();
      draftsDB.close();
    },
  };
}
export async function main() {
  process.umask(0o077);
  const verify = process.argv.includes("--verify-ui");
  const home = process.argv.includes("--desktop") ? process.cwd() : folder;
  const config = join(home, "local.json");
  const { origin } =
    !verify && existsSync(config)
      ? JSON.parse(readFileSync(config, "utf8"))
      : { origin: "" };
  const desktop = await launch({
    origin,
    directory: verify ? process.argv.at(-1) : home,
  });
  if (process.argv.includes("--desktop")) {
    process.stdin.once("end", () => {
      desktop.close();
      process.exit(0);
    });
    process.stdin.resume();
    process.stdout.write(desktop.address + "\n");
  } else {
    console.log(
      origin ? "MiceCrew is starting." : "MiceCrew is running in local mode.",
    );
    console.log("Press Ctrl+C in this terminal to stop.");
    if (process.argv.includes("--print-url")) {
      console.log(
        "Private, single-use link. Open it within 60 seconds and keep it out of chat and logs.",
      );
      console.log(desktop.address);
      return;
    }
    try {
      await openBrowser(desktop.address);
    } catch {
      // Do not include the failed child command or its private URL in diagnostics.
      desktop.close();
      console.error(
        "Could not open a browser. Run node local.mjs --print-url in a private terminal.",
      );
      process.exitCode = 1;
    }
  }
}
if (import.meta.main ?? process.argv[1] === fileURLToPath(import.meta.url))
  await main();
