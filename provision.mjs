import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  chooseAccount,
  deploymentLock,
  install,
  loadState,
  options,
  parseJSON,
  verify,
} from "./scripts/deployment.mjs";
import { accessCommand } from "./desktop/platform.mjs";
import { verifyOwner } from "./scripts/owner-check.mjs";

const root = fileURLToPath(new URL(".", import.meta.url));
process.chdir(root);
process.umask(0o077);
const { env } = process;
const wrangler = join(root, "node_modules/wrangler/bin/wrangler.js");
function hasCloudflared() {
  try {
    const { file, env } = accessCommand();
    return (
      spawnSync(file, ["--version"], {
        env,
        stdio: "ignore",
        timeout: 5000,
        windowsHide: true,
      }).status === 0
    );
  } catch {
    return false;
  }
}
const tty = process.stdin.isTTY && process.stdout.isTTY;
const help = [
  "MiceCrew deployment stages. Running without a stage prints this help only.",
  "Follow docs/SELF_HOST.md yourself or ask an AI assistant to read it and AGENTS.md.",
  "node provision.mjs --plan          Local preview without logging in",
  "node provision.mjs --prepare       Create resources and stop before Access",
  "node provision.mjs --finish        Configure the prepared workspace",
  "node provision.mjs --verify        Check public routes without credentials",
  "node provision.mjs --verify-owner  Verify the owner session and D1 schema",
  "node provision.mjs --upgrade       Update this deployment in place",
  "node provision.mjs --repair-access Correct the owner or Access metadata",
  "See docs/SELF_HOST.md for file storage, Access and authorization details.",
].join("\n");

function runWrangler(account) {
  const childEnv = {
    ...env,
    WRANGLER_SEND_METRICS: "false",
    WRANGLER_HIDE_BANNER: "true",
    WRANGLER_LOG_PATH: join(root, ".wrangler/logs"),
    NO_COLOR: "1",
  };
  if (account) childEnv.CLOUDFLARE_ACCOUNT_ID = account;
  for (const key of Object.keys(childEnv)) {
    if (key.startsWith("MICECREW_") || key.startsWith("WRANGLER_OUTPUT_FILE_"))
      delete childEnv[key];
  }
  return (args, { input, optional, login } = {}) => {
    const r = spawnSync(process.execPath, [wrangler, ...args], {
      encoding: "utf8",
      env: childEnv,
      maxBuffer: 8 << 20,
      input,
      stdio: login
        ? "inherit"
        : [input === undefined ? "ignore" : "pipe", "pipe", "pipe"],
    });
    if (!r.error && r.status === 0) return r.stdout || "";
    if (optional && !r.error) return null;
    const op = args.slice(0, args[0] === "deploy" ? 1 : 2).join(" ");
    const code = r.stderr?.match(/\[code: (\d+)\]/)?.[1] || r.status || "local";
    throw Error(
      "Wrangler " +
        op +
        " failed (" +
        code +
        "). See docs/SELF_HOST.md. Keep local logs private.",
    );
  };
}
let rl;
async function ask(text) {
  if (!tty)
    throw Error(
      "Interactive terminal required. See docs/SELF_HOST.md for automated setup.",
    );
  rl ??= createInterface({ input: process.stdin, output: process.stdout });
  return (await rl.question(text + " ")).trim();
}
async function main() {
  const opts = options(process.argv.slice(2));
  if (opts.mode === "help") return console.log(help);
  const state = loadState(root);
  const files = opts.enableFiles || (state?.files ?? !opts.textOnly);
  if (opts.mode === "plan") {
    console.log("MiceCrew · PREVIEW · Local only. No login or deployment.");
    console.log("Node " + process.versions.node + " (>=22.19.0)");
    const ready =
      existsSync(wrangler) &&
      existsSync("dispatch/node_modules/@modelcontextprotocol/sdk");
    console.log(
      "Dependencies: " + (ready ? "installed" : "run npm run bootstrap"),
    );
    console.log(
      "cloudflared: " +
        (hasCloudflared() ? "available" : "install before login"),
    );
    console.log(
      "State: " +
        (state?.addingFiles
          ? "resume --upgrade --enable-files"
          : state?.ready
            ? "configured"
            : state
              ? "resume"
              : "new"),
    );
    console.log(
      "Worker + D1 + cron (2 min)" +
        (files ? " + private R2" : " · text only / no R2"),
    );
    console.log(
      "Access: " +
        (opts.auto ? "API, owner only" : "manual, owner only") +
        " · /admin",
    );
    console.log("No production identity, settings or secret values printed.");
    return;
  }
  if (state?.addingFiles && !opts.enableFiles)
    throw Error("Resume with --upgrade --enable-files.");
  if (["verify", "verify-owner"].includes(opts.mode)) {
    await verify(state);
    console.log("Access redirect and MCP discovery OK.");
    if (opts.mode === "verify-owner") {
      const { ownerToken } = await import("./dispatch/transport.mjs");
      await verifyOwner(state, ownerToken);
      console.log(
        "Owner session, D1 schema and file binding OK. No tasks fetched.",
      );
    } else
      console.log(
        "Owner login is separate. Use --verify-owner after signing in.",
      );
    return;
  }
  if (!existsSync(wrangler)) throw Error("Run npm run bootstrap first.");
  if (!opts.yes && !tty)
    throw Error("Missing interactive confirmation. Start with --plan.");
  const cli = runWrangler();
  let profile = cli(["whoami", "--json"], { optional: true });
  if (!profile && tty && !opts.yes) {
    if ((await ask("Open Cloudflare login? [y/N]")).toLowerCase() !== "y")
      return;
    rl.close();
    rl = null;
    cli(["login"], { login: true });
    profile = cli(["whoami", "--json"]);
  }
  const info = profile ? parseJSON(profile) : null;
  let requested =
    env.MICECREW_ACCOUNT_ID || env.CLOUDFLARE_ACCOUNT_ID || state?.account;
  if (env.CLOUDFLARE_ACCOUNT_ID && requested !== env.CLOUDFLARE_ACCOUNT_ID)
    throw Error("Conflicting account selections. No changes made.");
  if (!requested && info?.accounts?.length > 1 && tty && !opts.yes) {
    for (const [n, item] of info.accounts.entries())
      console.log(
        String(n + 1) +
          ". " +
          item.name.replace(/[\x00-\x1f]/g, "") +
          " · …" +
          item.id.slice(-6),
      );
    const i = Number(await ask("Cloudflare account number"));
    requested = info.accounts[i - 1]?.id;
  }
  const account = chooseAccount(info, requested);
  if (state && state.account !== account)
    throw Error("Account mismatch. No changes made.");
  console.log("Cloudflare · …" + account.slice(-6) + " · " + opts.mode);
  if (!state && !opts.yes && !opts.textOnly) {
    opts.textOnly =
      (
        await ask(
          "Enable attachments? R2 must already be enabled. Charges may apply. [y/N]",
        )
      ).toLowerCase() !== "y";
  }
  console.log(
    "Worker + D1 + cron" +
      (opts.enableFiles || (state?.files ?? !opts.textOnly)
        ? " + R2"
        : " · no R2"),
  );
  if (opts.auto)
    console.log("Access API · create an owner-only application at /admin.");
  if (opts.mode === "repair-access")
    console.log("Updates owner email, issuer and AUD. Preserves HUB_KEY.");
  if (!opts.yes) {
    console.log(
      "Cloudflare usage may incur charges. No plans will be purchased.",
    );
    if ((await ask("Type DEPLOY to proceed")) !== "DEPLOY") return;
  }
  const unlock = deploymentLock(root);
  const cleanup = () => {
    try {
      unlock();
    } catch {}
  };
  process.once("exit", cleanup);
  try {
    const result = await install(
      { ...opts, yes: true },
      {
        root,
        account,
        env,
        run: runWrangler(account),
        promptAccess: async () => {
          if (opts.auto || opts.yes) return {};
          return {
            MICECREW_OWNER_EMAIL: await ask("Only allowed email"),
            MICECREW_ACCESS_ISSUER: await ask(
              "Team URL (https://your-team.cloudflareaccess.com)",
            ),
            MICECREW_ACCESS_AUD: await ask("Application Audience (AUD) Tag"),
          };
        },
      },
    );
    if (result === "needs-access") {
      console.log(
        "NEEDS_ACCESS · Setup is incomplete. Configure Access before --finish.",
      );
    } else {
      console.log(
        "MiceCrew configured. Open start.command or MiceCrew.app, sign in, then run node provision.mjs --verify-owner.",
      );
    }
  } finally {
    process.removeListener("exit", cleanup);
    cleanup();
  }
}
try {
  await main();
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  rl?.close();
}
