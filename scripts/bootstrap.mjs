import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 19)) {
  console.error("MiceCrew requires Node.js 22.19 or newer.");
  process.exit(1);
}
const npmCli = process.env.npm_execpath;
if (!npmCli) {
  console.error("Run npm run bootstrap from the project root.");
  process.exit(1);
}
const env = { ...process.env };
for (const key of Object.keys(env)) {
  if (/^(MICECREW_|CLOUDFLARE_|CF_)/.test(key)) delete env[key];
}
for (const dir of ["../", "../dispatch/"]) {
  const root = fileURLToPath(new URL(dir, import.meta.url));
  const run = spawnSync(
    process.execPath,
    [
      npmCli,
      "ci",
      "--ignore-scripts",
      "--include=dev",
      "--no-audit",
      "--no-fund",
    ],
    {
      cwd: root,
      env,
      stdio: "inherit",
    },
  );
  if (run.status !== 0) process.exit(run.status || 1);
}
