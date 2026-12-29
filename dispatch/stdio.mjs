import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { readFileSync, realpathSync, lstatSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { makeServer } from "./server.mjs";
import { cloud } from "./transport.mjs";

process.umask(0o077);
// Use the same native path spelling as the attachment checks, including on Windows.
const project = realpathSync.native(fileURLToPath(new URL("../", import.meta.url)));
const root = join(project, "local-data");
async function aliases() {
  let db;
  try {
    if (realpathSync.native(root) !== root) return {};
    const file = join(root, "drafts.sqlite");
    if (!lstatSync(file).isFile()) return {};
    const { DatabaseSync } = await import("node:sqlite");
    db = new DatabaseSync(file, { readOnly: true, allowExtension: false });
    db.exec("PRAGMA trusted_schema=OFF; PRAGMA query_only=ON");
    const rows = db
      .prepare("SELECT agent,name FROM machine_profiles WHERE custom=1")
      .all();
    return Object.fromEntries(rows.map((x) => [x.agent, x.name]));
  } catch {
    return {};
  } finally {
    db?.close();
  }
}
try {
  // Keep the destination pinned in the local MCP registration as well as the project.
  const { origin } = JSON.parse(
    readFileSync(join(project, "local.json"), "utf8"),
  );
  if (!origin || origin !== process.argv[2]) throw Error();
  const server = makeServer(cloud(origin), root, aliases);
  await server.connect(new StdioServerTransport());
} catch {
  console.error(
    "MiceCrew could not start. Check the project path, registered MCP URL and local.json.",
  );
  process.exitCode = 1;
}
