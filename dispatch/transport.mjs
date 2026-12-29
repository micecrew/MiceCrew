import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  accessCommand,
  windowsPathIssue,
  syncPublishedFile,
  validDeviceName,
} from "../desktop/platform.mjs";
import { createHash } from "node:crypto";
import { constants, createReadStream } from "node:fs";
import {
  lstat,
  realpath,
  mkdir,
  mkdtemp,
  open,
  readdir,
  rename,
  unlink,
  rmdir,
} from "node:fs/promises";
import { join } from "node:path";
import { Buffer } from "node:buffer";

export class DeskError extends Error {}
export function ensure(test, message) {
  if (!test) throw new DeskError(message);
}
export function describeError(error) {
  return error instanceof DeskError
    ? error.message
    : "Connection or file operation failed. Check task status first and reuse the same request_id for a retry.";
}
const login =
  "Owner credentials expired or unavailable. Sign in to MiceCrew on this computer and retry.";
const exec = promisify(execFile);
export async function ownerToken(target) {
  let output;
  try {
    const { file, env } = accessCommand();
    ({ stdout: output } = await exec(
      file,
      ["access", "token", "--app=" + target],
      {
        env,
        windowsHide: true,
        maxBuffer: 65536,
        timeout: 9500,
      },
    ));
  } catch {
    throw new DeskError(login);
  }
  const jwt = output
    .split(/\s+/)
    .find((x) => /^[\w-]+\.[\w-]+\.[\w-]+$/.test(x));
  ensure(jwt, login);
  return jwt;
}

export function cloud(origin, token = ownerToken, request = fetch) {
  ensure(
    /^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(origin),
    "Invalid workspace URL.",
  );
  const target = origin + "/admin";
  async function send({
    body,
    headers = {},
    query = "",
    binary = false,
    timeout = 16000,
  } = {}) {
    const access = await token(target);
    const r = await request(target + query, {
      method: body === undefined ? "GET" : "POST",
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(timeout),
      headers: { ...headers, "cf-access-token": access, "X-Hub": "owner" },
    });
    if (!r.ok) {
      await r.body?.cancel().catch(() => {});
      if ([301, 302, 303, 307, 308, 401, 403].includes(r.status))
        throw new DeskError(login);
      if (r.status === 400)
        throw new DeskError(
          "The workspace rejected this change. Check the task version, computer, attachments, quota and request_id.",
        );
      throw new DeskError(
        "Workspace returned HTTP " +
          r.status +
          ". Check task status before retrying.",
      );
    }
    if (binary) return r;
    ensure(
      r.headers.get("content-type")?.includes("application/json"),
      "The workspace returned an unexpected response.",
    );
    const data = await r.json();
    if (body !== undefined)
      ensure(data.ok === true, "The workspace did not confirm this operation.");
    return data;
  }
  const json = (body, opts) =>
    send({
      body: JSON.stringify(body),
      headers: { "content-type": "application/json" },
      ...opts,
    });
  return {
    async snapshot(rev) {
      const data = await send({
        query: Number.isSafeInteger(rev) ? "?rev=" + rev : "",
      });
      ensure(
        (Number.isSafeInteger(rev) && data.unchanged === true) ||
          (data.origin === origin &&
            Array.isArray(data.machines) &&
            Array.isArray(data.tasks) &&
            Array.isArray(data.files) &&
            Array.isArray(data.history)),
        "Cannot verify the source or version of the workspace data.",
      );
      return data;
    },
    createSchedule: (b) => json({ ...b, op: "create_schedule" }),
    updateSchedule: (b) => json({ ...b, op: "update_schedule" }),
    setScheduleState: (id, version, enabled) =>
      json({ op: "set_schedule_state", id, version, enabled }),
    scheduleRuns: (id, before, limit) =>
      json({ op: "schedule_runs", id, before, limit }),
    assign: ({ agent, title, detail, draft, input_ids }) =>
      json({ op: "assign", agent, title, detail, draft, input_ids }),
    reply: (id, version, answer) => json({ op: "reply", id, version, answer }),
    cancel: (id, version) => json({ op: "cancel", id, version }),
    stage: (name, body, sha) =>
      send({
        query: "?upload=input",
        body,
        timeout: 240000,
        headers: {
          "content-type": "application/octet-stream",
          "content-length": String(body.byteLength),
          "X-File-Name": encodeURIComponent(name),
          "X-File-SHA256": sha,
        },
      }),
    discard: (id) => json({ op: "discard_input", id }),
    download: (id) =>
      json({ op: "download_result", id }, { binary: true, timeout: 240000 }),
    acknowledge: (id, receipt, bytes, sha256) =>
      json({ op: "confirm_download", id, receipt, bytes, sha256 }),
  };
}
export const maxSize = 100000000;
const okName = (name) =>
  typeof name === "string" &&
  name.length > 0 &&
  name.length <= 175 &&
  !name.startsWith(".") &&
  validDeviceName(name) &&
  name === name.trim() &&
  Buffer.byteLength(name) <= 200 &&
  !/[\\/\x00-\x1f\x7f:\u202a-\u202e\u2066-\u2069]/u.test(name);
export const sha256 = (b) => createHash("sha256").update(b).digest("hex");

async function checkWindowsPaths(paths) {
  const issue = await windowsPathIssue(paths);
  if (issue !== null) throw new DeskError(issue);
}

async function folder(root, kind) {
  const path = join(root, kind);
  ensure(
    (await lstat(root)).isDirectory() && (await realpath(root)) === root,
    "The data directory must be a real directory.",
  );
  await mkdir(path, { mode: 0o700 }).catch((e) => {
    if (e.code !== "EEXIST") throw e;
  });
  const s = await lstat(path);
  ensure(
    s.isDirectory() && (await realpath(path)) === path,
    "The attachment directory must be a real directory, not a link.",
  );
  if (process.platform === "win32") await checkWindowsPaths([root, path]);
  else
    ensure(
      s.uid === process.getuid() && !(s.mode & 0o022),
      "Use a private directory owned by the current user.",
    );
  return path;
}
export async function outbox(root) {
  const path = await folder(root, "outbox");
  const names = (await readdir(path, { withFileTypes: true }))
    .filter((d) => d.isFile() && okName(d.name))
    .map((d) => d.name)
    .sort();
  const files = [];
  for (const name of names.slice(0, 200)) {
    const s = await lstat(join(path, name));
    if (s.isFile() && s.nlink === 1 && s.size > 0 && s.size <= maxSize)
      files.push({ name, bytes: s.size });
  }
  return { path, files, truncated: names.length > 200 };
}
export async function prepareInput(root, item) {
  ensure(
    okName(item.name),
    "Specify an attachment filename without a path, leading dot or special characters.",
  );
  let body;
  if (item.text !== undefined) body = Buffer.from(item.text, "utf8");
  else {
    const path = join(await folder(root, "outbox"), item.name);
    const before = await lstat(path, { bigint: true });
    ensure(
      before.isFile() &&
        before.nlink === 1n &&
        (process.platform !== "win32" || (await realpath(path)) === path),
      "Use a private, regular outbox file without other links.",
    );
    if (process.platform === "win32") await checkWindowsPaths([path]);
    const f = await open(
      path,
      constants.O_RDONLY |
        (constants.O_NOFOLLOW ?? 0) |
        (constants.O_NONBLOCK ?? 0),
    ).catch(() => {
      throw new DeskError(
        "No safe outgoing file found. Place the file in the directory shown by list_outbox.",
      );
    });
    try {
      const opened = await f.stat({ bigint: true });
      const stat = await f.stat();
      ensure(
        opened.dev === before.dev &&
          opened.ino === before.ino &&
          stat.isFile() &&
          stat.nlink === 1 &&
          (process.platform === "win32" || stat.uid === process.getuid()) &&
          stat.size > 0 &&
          stat.size <= maxSize,
        "Use a regular file owned by the current user, without extra hard links and no larger than 100 MB.",
      );
      body = Buffer.alloc(stat.size);
      let offset = 0;
      while (offset < body.length) {
        const { bytesRead } = await f.read(
          body,
          offset,
          body.length - offset,
          offset,
        );
        ensure(bytesRead, "The file changed during reading.");
        offset += bytesRead;
      }
      const after = await f.stat();
      ensure(
        after.size === stat.size && after.mtimeMs === stat.mtimeMs,
        "The file changed during reading.",
      );
    } finally {
      await f.close();
    }
  }
  ensure(
    body.length > 0 && body.length <= maxSize,
    "Attachment size is outside the allowed range.",
  );
  return { name: item.name.normalize("NFC"), body, digest: sha256(body) };
}

// Saving is opt-in. Only a valid, re-read file can cause an acknowledgement.
export async function saveOutput(api, root, file) {
  const resp = await api.download(file.id);
  const header = (k) => resp.headers.get("x-file-" + k);
  const bytes = Number(header("bytes")),
    digest = header("sha256"),
    receipt = header("receipt");
  let name;
  try {
    name = decodeURIComponent(header("name") || "");
  } catch {}
  ensure(
    resp.status === 200 &&
      resp.body &&
      okName(name) &&
      name === file.name &&
      bytes === file.bytes &&
      bytes > 0 &&
      bytes <= maxSize &&
      /^[a-f0-9]{64}$/.test(digest || "") &&
      /^[\w-]{43}$/.test(receipt || ""),
    "The result differs from the listing. The cloud copy was retained.",
  );
  const parent = await folder(root, "results"),
    dir = await mkdtemp(join(parent, "download-"));
  const tmp = join(dir, ".partial"),
    path = join(dir, name);
  let h;
  try {
    h = await open(tmp, "wx", 0o600);
    let size = 0;
    for await (const chunk of resp.body) {
      size += chunk.byteLength;
      ensure(size <= bytes, "The file is too large.");
      await h.writeFile(chunk);
    }
    ensure(size === bytes, "The file is incomplete.");
    await h.sync();
    await h.close();
    h = null;
    const hash = createHash("sha256");
    for await (const chunk of createReadStream(tmp)) hash.update(chunk);
    ensure(hash.digest("hex") === digest, "File verification failed.");
    await rename(tmp, path);
    await syncPublishedFile(dir, path);
  } catch {
    await h?.close().catch(() => {});
    await unlink(tmp).catch(() => {});
    await rmdir(dir).catch(() => {});
    throw new DeskError(
      "Saving or hash verification failed. Cloud deletion was not requested.",
    );
  }
  let cloud = "unconfirmed";
  try {
    const a = await api.acknowledge(file.id, receipt, bytes, digest);
    if (a.ok) cloud = a.cleanup_pending ? "pending" : "deleted";
  } catch {}
  return { path, bytes, sha256: digest, cloud };
}
