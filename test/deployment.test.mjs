import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
  rmSync,
  statSync,
} from "node:fs";
import { metadata } from "../src/auth.mjs";
import {
  chooseAccount,
  deploymentLock,
  getOrigin,
  install,
  loadState,
  options,
  verify,
} from "../scripts/deployment.mjs";
import { ensureAccess } from "../scripts/access.mjs";
import { verifyOwner } from "../scripts/owner-check.mjs";

const account = "a".repeat(32),
  issuer = "https://sample.cloudflareaccess.com";
const env = {
  MICECREW_OWNER_EMAIL: "owner@example.org",
  MICECREW_ACCESS_ISSUER: issuer,
  MICECREW_ACCESS_AUD: "A".repeat(32),
};
const settings = { mode: "finish", yes: true };
const prepare = { mode: "prepare", yes: true };
const fixture = (t) => {
  const root = mkdtempSync(join(tmpdir(), "micecrew-install-"));
  const path = (name) => join(root, name);
  writeFileSync(path("wrangler.jsonc"), readFileSync("wrangler.jsonc"));
  const unlock = deploymentLock(root);
  t.after(() => {
    unlock();
    rmSync(root, { recursive: true, force: true });
  });
  const db = [],
    calls = [],
    log = [],
    secrets = {},
    writes = [];
  const read = (name) => JSON.parse(readFileSync(path(name), "utf8"));
  let bucket = false;
  const run = (args, extra = {}) => {
    const op = args.join(" ");
    calls.push(op);
    if (op === "d1 list --json") return JSON.stringify(db);
    if (op.startsWith("d1 create ")) {
      db.push({ name: args[2], uuid: randomUUID() });
      return "";
    }
    assert.equal(args.at(-1), "wrangler.live.json");
    const config = read("wrangler.live.json");
    assert.equal(config.account_id, account);
    assert.equal(config.d1_databases[0].database_id, db[0].uuid);
    if (op.startsWith("r2 bucket info ")) return bucket ? "ok" : null;
    if (op.startsWith("r2 bucket create ")) {
      bucket = true;
      return "";
    }
    if (op.startsWith("d1 migrations apply DB --remote --force")) return "";
    if (op.startsWith("deploy --strict"))
      return (
        "Uploaded\n  https://" +
        config.name +
        ".example.workers.dev\n  schedule: */2 * * * *"
      );
    if (op.startsWith("secret list "))
      return JSON.stringify(Object.keys(secrets).map((name) => ({ name })));
    if (op.startsWith("secret bulk ")) {
      const input = JSON.parse(extra.input);
      writes.push(Object.keys(input));
      Object.assign(secrets, input);
      return "";
    }
    throw Error("Unexpected command " + op);
  };
  const request = async (url, init) => {
    assert.equal(init.redirect, "manual");
    assert.equal(init.headers, undefined);
    const { pathname, origin } = new URL(url);
    if (pathname === "/admin") return Response.redirect(issuer + "/login");
    assert.equal(secrets.ORIGIN, origin);
    const meta = "/.well-known/oauth-protected-resource/mcp";
    if (pathname === "/mcp")
      return new Response(null, {
        status: 401,
        headers: {
          "WWW-Authenticate":
            'Bearer resource_metadata="' + origin + meta + '"',
        },
      });
    if (pathname === meta)
      return Response.json({
        resource: origin + "/mcp",
        authorization_servers: [origin],
      });
    if (pathname === "/.well-known/oauth-authorization-server")
      return Response.json(metadata(origin));
    throw Error("Unexpected route");
  };
  const io = {
    root,
    account,
    request,
    env,
    run,
    log: (line) => log.push(line),
    wait: async () => {},
  };
  return { root, io, calls, log, secrets, writes, read, path };
};

test("plan on a fresh copy is offline and contains no private inputs", (t) => {
  const f = fixture(t);
  for (const name of [
    "provision.mjs",
    "scripts",
    "src",
    "desktop/platform.mjs",
  ])
    cpSync(name, f.path(name), { recursive: true });
  const text = execFileSync(
    process.execPath,
    ["provision.mjs", "--plan", "--text-only"],
    {
      cwd: f.root,
      encoding: "utf8",
      env: { ...process.env, ...env, MICECREW_ACCESS_TOKEN: "hiddenInOutput" },
    },
  );
  assert.match(text, /PREVIEW/);
  assert.match(text, /no R2/);
  assert.doesNotMatch(
    text,
    /hiddenInOutput|owner@example|sample.cloudflareaccess/,
  );
});
test("a bare deployment helper only shows help and flags cannot trigger an implicit deployment", (t) => {
  const f = fixture(t);
  for (const name of [
    "provision.mjs",
    "scripts",
    "src",
    "desktop/platform.mjs",
  ])
    cpSync(name, f.path(name), { recursive: true });
  const text = execFileSync(process.execPath, ["provision.mjs"], {
    cwd: f.root,
    encoding: "utf8",
  });
  assert.match(text, /prints this help only/);
  assert.match(text, /docs\/SELF_HOST\.md/);
  assert.doesNotMatch(text, /codex/i);
  assert.equal(options([]).mode, "help");
  for (const flags of [
    ["--yes"],
    ["--auto-access", "--yes"],
    ["--text-only"],
    ["--prepare", "--auto-access"],
  ])
    assert.throws(() => options(flags));
  assert(!existsSync(f.path(".micecrew/install.json")));
});
test("no ambiguous stages, accounts or mixed Worker destinations", () => {
  assert.throws(() => options(["--finish", "--upgrade"]));
  assert.throws(() => options(["--unknown"]));
  assert.throws(() => options(["--repair-access", "--auto-access"]));
  const info = {
    loggedIn: true,
    accounts: [{ id: account }, { id: "b".repeat(32) }],
  };
  assert.throws(() => chooseAccount(info));
  assert.throws(() => chooseAccount(info, "c".repeat(32)));
  assert.equal(chooseAccount(info, account), account);
  const name = "micecrew-000000000000";
  assert.throws(() => getOrigin("https://other.demo.workers.dev", name));
  assert.throws(() =>
    getOrigin(name + ".a.workers.dev " + name + ".b.workers.dev", name),
  );
});
test("prepare → finish → verify → upgrade uses one deployment and never rotates HUB_KEY", async (t) => {
  const f = fixture(t);
  assert.throws(() => deploymentLock(f.root), /locked/);
  assert.equal(
    await install({ ...settings, mode: "prepare" }, f.io),
    "needs-access",
  );
  assert(!existsSync(f.path("local.json")));
  assert.equal(f.writes.length, 0);
  assert.equal(await install({ ...settings, mode: "finish" }, f.io), "ready");
  const state = loadState(f.root);
  assert.deepEqual(f.read("local.json"), { origin: state.origin });
  assert.equal(
    f.read("wrangler.live.json").r2_buckets[0].bucket_name,
    state.name + "-files",
  );
  assert.match(f.secrets.HUB_KEY, /^[0-9a-f]{64}$/);
  const firstKey = f.secrets.HUB_KEY;
  for (const file of [
    ".micecrew/install.json",
    "local.json",
    "wrangler.live.json",
  ]) {
    if (process.platform !== "win32")
      assert.equal(statSync(f.path(file)).mode & 0o777, 0o600);
    assert(!JSON.stringify(f.read(file)).includes(firstKey));
  }
  assert(![...f.calls, ...f.log].join("\n").includes(firstKey));
  await verify(state, f.io.request);
  await install(settings, f.io);
  await install({ ...settings, mode: "upgrade" }, f.io);
  await install({ ...settings, mode: "repair-access" }, f.io);
  assert.equal(f.secrets.HUB_KEY, firstKey);
  assert.equal(f.writes.length, 2);
  assert(!f.writes[1].includes("HUB_KEY"));
  for (const op of ["d1 create", "r2 bucket create"])
    assert.equal(f.calls.filter((s) => s.startsWith(op)).length, 1);
  assert.equal(f.calls.filter((s) => s.startsWith("deploy ")).length, 2);
  delete f.secrets.HUB_KEY;
  await assert.rejects(
    install({ ...settings, mode: "repair-access" }, f.io),
    /HUB_KEY/,
  );
  await assert.rejects(
    install({ ...settings, mode: "upgrade" }, f.io),
    /Missing/,
  );
  assert.equal(f.writes.length, 2);
});
test("no confirmation, unknown config, account change or text downgrade can mutate resources", async (t) => {
  const f = fixture(t);
  await assert.rejects(install({ mode: "prepare" }, f.io), /confirmation/);
  await assert.rejects(
    install({ ...settings, mode: "finish" }, f.io),
    /prepare/,
  );
  await assert.rejects(install({ ...settings, auto: true }, f.io), /TOKEN/);
  assert.equal(f.calls.length, 0);
  await install(prepare, f.io);
  await install(settings, f.io);
  const n = f.calls.length;
  await assert.rejects(
    install(settings, { ...f.io, account: "c".repeat(32) }),
    /Account mismatch/,
  );
  await assert.rejects(
    install({ ...settings, textOnly: true }, f.io),
    /Cannot remove/,
  );
  writeFileSync(f.path("wrangler.live.json"), "{}");
  await assert.rejects(install(settings, f.io), /mismatch/);
  assert.equal(f.calls.length, n);
});
test("preserves an unrelated workspace", async (t) => {
  const f = fixture(t);
  writeFileSync(f.path("local.json"), "{}");
  await assert.rejects(install(settings, f.io), /unmanaged/);
  assert.deepEqual(f.read("local.json"), {});
  assert.equal(f.calls.length, 0);
});
test("text-only omits R2, a failed Access check never sends secrets, a retry reuses resources", async (t) => {
  const f = fixture(t);
  await install({ ...prepare, textOnly: true }, f.io);
  await assert.rejects(
    install(settings, {
      ...f.io,
      request: async () => Response.json({}),
    }),
    /admin/,
  );
  assert(!existsSync(f.path("local.json")));
  assert.equal(f.writes.length, 0);
  assert.equal(await install(settings, f.io), "ready");
  assert(!f.calls.some((c) => c.startsWith("r2 ")));
  assert(!f.read("wrangler.live.json").r2_buckets);
  assert.equal(f.calls.filter((c) => c.startsWith("deploy ")).length, 1);
});
test("interrupted migrations resume in place and interrupted discovery preserves secrets", async (t) => {
  const f = fixture(t);
  const run = (args, extra) => {
    if (args[1] === "migrations") throw Error("interrupted");
    return f.io.run(args, extra);
  };
  await assert.rejects(install(prepare, { ...f.io, run }), /interrupted/);
  const db = loadState(f.root).db;
  await install(prepare, f.io);
  await assert.rejects(
    install(settings, {
      ...f.io,
      request: (url, init) =>
        url.endsWith("/admin") ? f.io.request(url, init) : Response.json({}),
    }),
    /mcp/,
  );
  assert(!existsSync(f.path("local.json")));
  assert.equal(f.writes.length, 1);
  await install(settings, { ...f.io, env: {} });
  assert.equal(f.writes.length, 1);
  assert.equal(loadState(f.root).db, db);
  assert.equal(
    f.calls.filter((s) => s.startsWith("r2 bucket create")).length,
    1,
  );
});
test("automatic Access creates one exact /admin application and verifies single-email policy", async (t) => {
  const f = fixture(t);
  const idp = randomUUID(),
    token = "test-only-api-token",
    id = randomUUID();
  const api =
    "https://api.cloudflare.com/client/v4/accounts/" + account + "/access/apps";
  let created,
    count = 0,
    other = false;
  const request = async (url, init) => {
    if (!url.startsWith(api)) return f.io.request(url, init);
    assert.equal(init.redirect, "error");
    assert.equal(init.headers.Authorization, "Bearer " + token);
    const ok = (result) => Response.json({ success: true, result });
    if (init.method === "POST") {
      assert.equal(url, api);
      created = { ...JSON.parse(init.body), id, aud: env.MICECREW_ACCESS_AUD };
      count++;
      return ok(created);
    }
    if (url.endsWith("/policies"))
      return ok(other ? [{ decision: "bypass" }] : created.policies);
    return ok(created ? [created] : []);
  };
  await install(prepare, f.io);
  await install(
    { ...settings, auto: true },
    {
      ...f.io,
      request,
      env: { ...env, MICECREW_ACCESS_TOKEN: token, MICECREW_IDP_ID: idp },
    },
  );
  const state = loadState(f.root);
  assert.equal(created.domain, new URL(state.origin).host + "/admin");
  assert.deepEqual(created.allowed_idps, [idp]);
  assert.deepEqual(created.policies[0].include, [
    { email: { email: env.MICECREW_OWNER_EMAIL } },
  ]);
  const config = { ...state, idp, token, email: env.MICECREW_OWNER_EMAIL };
  await ensureAccess(config, request);
  other = true;
  await assert.rejects(ensureAccess(config, request), /Allow policy/);
  created.name = "unrelated";
  await assert.rejects(ensureAccess(config, request), /mismatch/);
  assert.equal(count, 1);
  assert(!JSON.stringify([state, f.log, f.calls, f.secrets]).includes(token));
});
test("owner probe never follows a redirect and requires a successful schema check", async () => {
  const state = { origin: "https://sample.example.workers.dev", files: false };
  const token = async () => "only-for-the-fake";
  await verifyOwner(state, token, async (url, init) => {
    assert.equal(url, state.origin + "/admin");
    assert.equal(init.redirect, "manual");
    assert.equal(init.headers["x-hub"], "probe");
    return Response.json({ ok: true, database: true, files: false });
  });
  await assert.rejects(
    verifyOwner(state, token, async () => Response.redirect(issuer)),
    /Owner/,
  );
  await assert.rejects(
    verifyOwner(state, token, async () => Response.json({})),
    /Unexpected/,
  );
});

test("add R2 later without changing the Worker, D1, pairing keys or losing the ability to retry", async (t) => {
  const f = fixture(t);
  await install({ ...prepare, textOnly: true }, f.io);
  await install(settings, f.io);
  const before = loadState(f.root);
  const key = f.secrets.HUB_KEY;
  assert.throws(() => options(["--enable-files"]));
  const opts = options(["--upgrade", "--enable-files", "--yes"]);
  await assert.rejects(
    install(opts, {
      ...f.io,
      run: (args, extra) => {
        if (args[0] === "deploy") throw Error("offline");
        return f.io.run(args, extra);
      },
    }),
    /offline/,
  );
  assert(loadState(f.root).addingFiles);
  await assert.rejects(
    install({ ...settings, mode: "upgrade" }, f.io),
    /Resume/,
  );
  await install(opts, f.io);
  const after = loadState(f.root);
  assert.equal(after.db, before.db);
  assert.equal(after.origin, before.origin);
  assert.equal(after.files, true);
  assert(!after.addingFiles);
  assert.equal(f.secrets.HUB_KEY, key);
  assert.equal(
    f.read("wrangler.live.json").r2_buckets[0].bucket_name,
    before.name + "-files",
  );
  assert.equal(
    f.calls.filter((c) => c.startsWith("r2 bucket create")).length,
    1,
  );
});
