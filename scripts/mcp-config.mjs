// Print a local client configuration only. Never edit a user's MCP settings.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const entry = fileURLToPath(new URL("../dispatch/stdio.mjs", import.meta.url));
try {
  const { origin } = JSON.parse(
    readFileSync(new URL("../local.json", import.meta.url), "utf8"),
  );
  if (!/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(origin))
    throw Error();
  const args = [entry, origin];
  if (process.argv.includes("--codex")) {
    // Windows output targets PowerShell. Its single-quote escaping differs from POSIX.
    const quote = (s) =>
      "'" +
      s.replaceAll("'", process.platform === "win32" ? "''" : "'\\''") +
      "'";
    console.log(
      "codex mcp add micecrew_local -- " +
        [process.execPath, ...args].map(quote).join(" "),
    );
  } else {
    console.log(
      JSON.stringify(
        { mcpServers: { micecrew_local: { command: process.execPath, args } } },
        null,
        2,
      ),
    );
  }
} catch {
  console.error(
    "No valid workspace configuration. Check the deployment using docs/SELF_HOST.md in the original project folder.",
  );
  process.exitCode = 1;
}
