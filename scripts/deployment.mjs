import { randomBytes } from "node:crypto";
import {
  existsSync,
  lstatSync,
  readFileSync,
  writeFileSync,
  renameSync,
  mkdirSync,
  unlinkSync,
} from "node:fs";
import { join } from "node:path";
import { checkAdmin, checkAssistantRoutes } from "../src/readiness.mjs";
import { autoAccessSettings, ensureAccess } from "./access.mjs";

const accountId = /^[a-f0-9]{32}$/i;
const dbId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const workerName = /^micecrew-[0-9a-f]{12}$/;
const issuerPattern = /^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/;
const address = /^https:\/\/(micecrew-[0-9a-f]{12})\.[a-z0-9-]+\.workers\.dev$/;
const required = [
  "OWNER_EMAIL",
  "ORIGIN",
  "ACCESS_ISSUER",
  "ACCESS_AUD",
  "HUB_KEY",
];
const live = "wrangler.live.json";
const manifest = ".micecrew/install.json";
const local = "local.json";
function need(ok, message) {
  if (!ok) throw Error(message);
}

export function options(argv) {
  const modes = [
    "plan",
    "prepare",
    "finish",
    "verify",
    "verify-owner",
    "upgrade",
    "repair-access",
    "help",
  ];
  const flags = new Set(argv);
  for (const arg of flags)
    need(
      [...modes, "auto-access", "text-only", "enable-files", "yes"].some(
        (x) => "--" + x === arg,
      ),
      "Unknown flag. See --help.",
    );
  const selected = modes.filter((m) => flags.has("--" + m));
  need(selected.length <= 1, "Select one deployment stage at a time.");
  need(
    !argv.length || selected.length === 1,
    "Choose a stage. Start with --plan.",
  );
  const mode = selected[0] || "help";
  const auto = flags.has("--auto-access");
  need(
    !auto || ["plan", "finish"].includes(mode),
    "Use --auto-access only with --finish after preparing the workspace, or with --plan.",
  );
  const enableFiles = flags.has("--enable-files");
  need(
    !enableFiles || (mode === "upgrade" && !flags.has("--text-only")),
    "Use --upgrade --enable-files to add R2.",
  );
  return {
    mode,
    auto,
    enableFiles,
    textOnly: flags.has("--text-only"),
    yes: flags.has("--yes"),
  };
}
export function readJSON(path) {
  try {
    need(lstatSync(path).isFile(), "regular file required");
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    throw Error(
      "Cannot read " + path.split("/").at(-1) + ". Check file type and JSON.",
    );
  }
}
function save(path, value) {
  const tmp = path + "." + randomBytes(6).toString("hex") + ".tmp";
  writeFileSync(tmp, JSON.stringify(value, null, 2) + "\n", {
    mode: 0o600,
    flag: "wx",
  });
  renameSync(tmp, path);
}
export function deploymentLock(root) {
  const directory = join(root, ".micecrew");
  mkdirSync(directory, { mode: 0o700, recursive: true });
  need(lstatSync(directory).isDirectory(), "Invalid .micecrew directory.");
  const lock = join(directory, "setup.lock");
  try {
    writeFileSync(lock, String(process.pid), { flag: "wx", mode: 0o600 });
  } catch {
    throw Error("Setup locked. See docs/SELF_HOST.md before retrying.");
  }
  return () => unlinkSync(lock);
}
export function loadState(root) {
  const has = (file) => existsSync(join(root, file));
  if (!has(manifest)) {
    need(
      !has(live) && !has(local),
      "Existing unmanaged installation. Use a new folder. No settings were overwritten.",
    );
    return null;
  }
  need(
    lstatSync(join(root, ".micecrew")).isDirectory(),
    "Invalid install directory.",
  );
  const state = readJSON(join(root, manifest));
  need(
    state.schema === 1 &&
      accountId.test(state.account) &&
      workerName.test(state.name) &&
      typeof state.files === "boolean" &&
      (!state.db || dbId.test(state.db)) &&
      (!state.origin ||
        (state.db && address.exec(state.origin)?.[1] === state.name)) &&
      (!state.issuer || issuerPattern.test(state.issuer)) &&
      (!state.ready || (state.origin && state.issuer)),
    "Invalid or incompatible installation state.",
  );
  if (has(local)) {
    need(
      state.origin && readJSON(join(root, local)).origin === state.origin,
      "Local origin mismatch. Check your backup.",
    );
  }
  if (has(live)) {
    const cfg = readJSON(join(root, live));
    need(
      cfg.account_id === state.account &&
        cfg.name === state.name &&
        cfg.d1_databases?.[0]?.database_id === state.db &&
        ((cfg.r2_buckets?.[0]?.bucket_name || null) ===
          (state.files ? state.name + "-files" : null) ||
          (state.addingFiles === true &&
            cfg.r2_buckets?.[0]?.bucket_name === state.name + "-files")),
      "Resource mismatch. Restore the original installation files.",
    );
  }
  return state;
}
export function config(template, state) {
  const cfg = structuredClone(template);
  cfg.account_id = state.account;
  cfg.name = state.name;
  cfg.d1_databases[0].database_name = state.name + "-db";
  cfg.d1_databases[0].database_id = state.db;
  if (state.files) cfg.r2_buckets[0].bucket_name = state.name + "-files";
  else delete cfg.r2_buckets;
  cfg.ratelimits[0].namespace_id = String(
    1 + parseInt(state.name.slice(-7), 16),
  );
  return cfg;
}
export function chooseAccount(info, requested) {
  const available = info?.accounts || [];
  need(
    info?.loggedIn && available.length,
    "Run node node_modules/wrangler/bin/wrangler.js login and check your account permissions.",
  );
  if (requested) {
    need(
      accountId.test(requested) && available.some((a) => a.id === requested),
      "Requested account unavailable. No changes made.",
    );
    return requested;
  }
  need(
    available.length === 1 && accountId.test(available[0].id),
    "Multiple Cloudflare accounts. Set MICECREW_ACCOUNT_ID to the intended account.",
  );
  return available[0].id;
}
export function getOrigin(output, name) {
  const found = new Set(
    [
      ...output.matchAll(
        /\b(micecrew-[a-f0-9]{12})\.([a-z0-9-]+)\.workers\.dev\b/g,
      ),
    ]
      .filter((match) => match[1] === name)
      .map((match) => "https://" + match[0]),
  );
  need(
    found.size === 1,
    "No unique workers.dev URL in Wrangler output. Check workers.dev and retry in this folder.",
  );
  return [...found][0];
}
export function parseJSON(output) {
  try {
    return JSON.parse(output);
  } catch {
    throw Error(
      "Unexpected Wrangler output. Check the locked CLI version and retry.",
    );
  }
}
async function retry(fn, wait) {
  for (let n = 1; ; n++) {
    try {
      return await fn();
    } catch (e) {
      if (n >= 4) throw e;
      await wait(n * 1800);
    }
  }
}
export function showAccess(state, log) {
  log("Set up Cloudflare Access in Zero Trust → Access → Applications");
  log("Self-hosted · " + state.origin.slice(8) + "/admin");
  log(
    "Allow → Emails → only your exact email. Protect only /admin, never the entire Worker.",
  );
  log(
    "Leave /mcp, OAuth, /transfer and discovery routes outside this Access policy.",
  );
}
function fields(env) {
  const email = (env.MICECREW_OWNER_EMAIL || "").trim().toLowerCase();
  const issuer = (env.MICECREW_ACCESS_ISSUER || "").trim().replace(/\/$/, "");
  need(
    /^[^@\s*,;<>]+@[^@\s*,;<>]+\.[^@\s*,;<>]+$/.test(email) &&
      issuerPattern.test(issuer),
    "Set MICECREW_OWNER_EMAIL and MICECREW_ACCESS_ISSUER. See docs/SELF_HOST.md.",
  );
  return { email, issuer };
}
export async function verify(state, request = fetch) {
  need(state?.issuer && state?.origin, "Finish setup first.");
  await checkAdmin(state.origin, state.issuer, request);
  await checkAssistantRoutes(state.origin, request);
}

// IO is injected so every remote write path can be exercised offline.
export async function install(
  opts,
  {
    root,
    env,
    run,
    account,
    request = fetch,
    log = console.log,
    wait = (n) => new Promise((resolve) => setTimeout(resolve, n)),
    promptAccess = async () => ({}),
  },
) {
  const file = (name) => join(root, name);
  let state = loadState(root);
  const persist = () => save(file(manifest), state);
  const { mode, auto, textOnly } = opts;
  need(
    opts.yes &&
      ["prepare", "finish", "upgrade", "repair-access"].includes(mode),
    "Cloud changes require confirmation.",
  );
  need(
    accountId.test(account) && (!state || state.account === account),
    "Account mismatch. This installation belongs to another Cloudflare account.",
  );
  need(
    !textOnly || !state?.files,
    "Cannot remove file storage from an existing installation.",
  );
  need(
    !state?.addingFiles || (mode === "upgrade" && opts.enableFiles),
    "Resume with --upgrade --enable-files.",
  );
  const repair = mode === "repair-access";
  const upgrade = mode === "upgrade";
  if (auto) {
    need(mode === "finish", "Automatic Access requires the finish stage.");
    fields(env);
    autoAccessSettings(env);
  }
  if (repair || upgrade) need(state?.ready, "Complete initial setup first.");
  if (mode === "finish") need(state?.origin, "Run --prepare first.");
  if (!state) {
    state = {
      schema: 1,
      account,
      name: "micecrew-" + randomBytes(6).toString("hex"),
      files: !textOnly,
    };
    persist();
  }
  const wr = (args, extra) => run([...args, "--config", live], extra);
  const secrets = () => {
    const data = parseJSON(wr(["secret", "list", "--format", "json"]));
    need(Array.isArray(data), "Unexpected secrets response.");
    return new Set(data.map((x) => x.name));
  };
  const migrate = () => {
    log("Applying D1 migrations");
    wr(["d1", "migrations", "apply", "DB", "--remote", "--force"]);
  };
  const deploy = () => {
    log("Deploying " + state.name);
    return getOrigin(wr(["deploy", "--strict"]), state.name);
  };
  const writeConfig = () =>
    save(
      file(live),
      config(
        readJSON(file("wrangler.jsonc")),
        state.addingFiles ? { ...state, files: true } : state,
      ),
    );
  const ensureBucket = () => {
    const bucket = state.name + "-files";
    log("Preparing private R2 bucket " + bucket);
    if (wr(["r2", "bucket", "info", bucket], { optional: true }) === null) {
      wr(["r2", "bucket", "create", bucket, "--update-config=false"]);
    }
    state.bucketReady = true;
    persist();
  };
  if (!state.origin) {
    const dbName = state.name + "-db";
    if (!state.db) {
      const lookup = () =>
        parseJSON(run(["d1", "list", "--json"])).find((x) => x.name === dbName);
      log("Preparing D1 database " + dbName);
      if (!lookup()) run(["d1", "create", dbName, "--update-config=false"]);
      state.db = lookup()?.uuid;
      need(
        dbId.test(state.db || ""),
        "D1 ID not yet available. Retry from the same folder.",
      );
      persist();
    }
    writeConfig();
    if (state.files && !state.bucketReady) ensureBucket();
    migrate();
    state.origin = deploy();
    persist();
  } else if (!existsSync(file(live))) writeConfig();

  if (upgrade) {
    await verify(state, request);
    const names = secrets();
    need(
      required.every((key) => names.has(key)),
      "Missing deployment secrets. Upgrade cancelled.",
    );
    if (opts.enableFiles && !state.files) {
      ensureBucket();
      state.addingFiles = true;
      persist();
    }
    writeConfig();
    migrate();
    need(
      deploy() === state.origin,
      "Worker address changed. Review the installation.",
    );
    if (state.addingFiles) {
      state.files = true;
      delete state.addingFiles;
      persist();
    }
  }
  if (mode === "prepare") {
    if (!state.ready) showAccess(state, log);
    return state.ready ? "ready" : "needs-access";
  }

  if (!state.ready || repair) {
    const names = secrets();
    const hasKey = names.has("HUB_KEY");
    const complete = required.every((k) => names.has(k));
    need(
      hasKey || (!state.initialized && !repair && !names.size),
      "Missing HUB_KEY on an existing Worker. Stop and restore the original secrets.",
    );
    if (!complete || !state.issuer || repair) {
      if (!auto) showAccess(state, log);
      const settings = { ...env, ...(await promptAccess()) };
      const { email, issuer } = fields(settings);
      const aud = auto
        ? await ensureAccess(
            { ...state, email, ...autoAccessSettings(env) },
            request,
          )
        : (settings.MICECREW_ACCESS_AUD || "").trim();
      need(/^[a-zA-Z0-9_-]{20,150}$/.test(aud), "Invalid MICECREW_ACCESS_AUD.");
      await retry(() => checkAdmin(state.origin, issuer, request), wait);
      const values = {
        OWNER_EMAIL: email,
        ORIGIN: state.origin,
        ACCESS_ISSUER: issuer,
        ACCESS_AUD: aud,
      };
      if (!hasKey) values.HUB_KEY = randomBytes(32).toString("hex");
      // No secrets in process arguments, installation manifest or stdout.
      wr(["secret", "bulk"], { input: JSON.stringify(values) });
      state.issuer = issuer;
      state.initialized = true;
      persist();
      need(
        required.every((k) => secrets().has(k)),
        "Incomplete secrets. Rerun setup without resetting HUB_KEY.",
      );
    }
  }
  await retry(() => verify(state, request), wait);
  if (!existsSync(file(local))) save(file(local), { origin: state.origin });
  state.ready = true;
  persist();
  return "ready";
}
