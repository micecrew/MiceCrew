// Bundle only. No deployment, real bindings or CLI login are needed.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
const root = fileURLToPath(new URL("../", import.meta.url));
const env = {
  ...process.env,
  WRANGLER_SEND_METRICS: "false",
  WRANGLER_HIDE_BANNER: "true",
  WRANGLER_LOG_PATH: join(root, ".wrangler/logs"),
};
for (const key of Object.keys(env)) {
  if (/^(MICECREW_|CLOUDFLARE_|CF_)/.test(key)) delete env[key];
}
const run = spawnSync(
  process.execPath,
  [
    join(root, "node_modules/wrangler/bin/wrangler.js"),
    "deploy",
    "--dry-run",
    "--config",
    "wrangler.jsonc",
    "--outdir",
    "dist",
    "--strict",
  ],
  {
    cwd: root,
    stdio: "inherit",
    env,
  },
);
if (run.error) console.error("Run npm run bootstrap first.");
process.exitCode = run.status ?? 1;
