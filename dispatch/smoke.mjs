import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { names } from "./server.mjs";
import assert from "node:assert/strict";

const origin = JSON.parse(
  readFileSync(new URL("../local.json", import.meta.url), "utf8"),
).origin;
const client = new Client({
  name: "micecrew-readonly-check",
  version: "1.0.0",
});
const transport = new StdioClientTransport({
  command: process.execPath,
  args: [
    "--disable-warning=ExperimentalWarning",
    fileURLToPath(new URL("./stdio.mjs", import.meta.url)),
    origin,
  ],
  cwd: fileURLToPath(new URL(".", import.meta.url)),
  stderr: "pipe",
});
try {
  await client.connect(transport);
  const tools = (await client.listTools()).tools;
  assert.deepEqual(tools.map((t) => t.name).sort(), [...names].sort());
  const call = async (name, args = {}) => {
    const r = await client.callTool({ name, arguments: args });
    if (r.isError) throw new Error(name + ": " + r.content[0].text);
    return r.structuredContent;
  };
  const schedules = await call("list_schedules");
  const alerts = await call("list_schedules", { attention_only: true });
  assert.ok(
    Array.isArray(schedules.schedules) && Array.isArray(alerts.schedules),
  );
  const state = await call("list_machines");
  const targets = state.machines.filter((m) => m.can_assign);
  const dot = targets.find((m) => m.agent === "dot");
  const list = () => call("list_tasks", { status: "all", limit: 1 });
  const before = await list();
  const target = dot || targets[0];
  let check;
  if (target) {
    check = await call("assign_task", {
      agent: target.agent,
      title: "Local connection preview",
      request_id: randomUUID(),
      preview: true,
    });
    assert.equal(check.sent, false);
    assert.equal(check.agent, target.agent);
  }
  const after = await list();
  console.log(
    JSON.stringify({
      tools: tools.length,
      available: targets.length,
      schedules: schedules.matching,
      alerts: alerts.matching,
      dot: dot?.notifications ?? "unavailable",
      preview: check?.preview ?? "skipped",
      sent: check?.sent ?? false,
      task_count_unchanged:
        before.matching_in_snapshot === after.matching_in_snapshot,
    }),
  );
} finally {
  await client.close();
}
