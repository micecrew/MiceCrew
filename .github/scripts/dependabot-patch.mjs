import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const repository = "micecrew/MiceCrew";
const packages = ["@types/yargs-parser", "undici-types"];
const runners = ["ubuntu-latest", "windows-latest"];
const checkName = (os) => "test (" + os + ")";
const steps = [
  "Check release contents",
  "Run local tests",
  "Install locked dependencies",
  "Run full test suite",
];
const sha = (value) => typeof value === "string" && /^[a-f0-9]{40}$/.test(value);
const positive = (id) => Number.isSafeInteger(id) && id > 0;
const bot = (user) => user?.login === "dependabot[bot]" && user.type === "Bot";
const passed = (item) => item.status === "completed" && item.conclusion === "success";

function versionOf(entry, name) {
  if (
    entry?.dev !== true ||
    entry.license !== "MIT" ||
    Object.keys(entry).length !== 5 ||
    typeof entry.version !== "string" ||
    !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(entry.version) ||
    typeof entry.integrity !== "string" ||
    !/^sha512-[A-Za-z0-9+/]{85}[AQgw]==$/.test(entry.integrity)
  )
    return;
  const file = name.split("/").at(-1) + "-" + entry.version + ".tgz";
  if (entry.resolved !== "https://registry.npmjs.org/" + name + "/-/" + file) return;
  const parts = entry.version.split(".").map(Number);
  if (parts.every(Number.isSafeInteger)) return parts;
}

// Reproduce the entire proposed file from main with just three scalar edits.
// Extra entries, duplicate keys, scripts, source changes and mixed updates fail closed.
export function allowedPatch(before, after) {
  const base = JSON.parse(before);
  const next = JSON.parse(after);
  if (base.lockfileVersion !== 3 || JSON.stringify(base, null, 2) + "\n" !== before) return;
  for (const name of packages) {
    const key = "node_modules/" + name;
    const prev = base.packages[key];
    const entry = next.packages?.[key];
    const oldVersion = versionOf(prev, name);
    const newVersion = versionOf(entry, name);
    if (
      !oldVersion ||
      !newVersion ||
      oldVersion[0] !== newVersion[0] ||
      oldVersion[1] !== newVersion[1] ||
      oldVersion[2] >= newVersion[2] ||
      prev.integrity === entry.integrity
    )
      continue;
    const { version, resolved, integrity } = entry;
    base.packages[key] = { ...prev, version, resolved, integrity };
    if (JSON.stringify(base, null, 2) + "\n" === after) return name;
    base.packages[key] = prev;
  }
}

function protectedMain(rules) {
  return rules.some(
    ({ type, parameters }) =>
      type === "required_status_checks" &&
      parameters.strict_required_status_checks_policy === true &&
      runners.every((os) =>
        parameters.required_status_checks.some(
          (check) => check.context === checkName(os) && check.integration_id === 15368,
        ),
      ),
  );
}

function bothPassed({ jobs, total_count }, run) {
  return (
    jobs.length === total_count &&
    runners.every((os) => {
      const matches = jobs.filter((job) => job.name === checkName(os));
      const job = matches[0];
      return (
        matches.length === 1 &&
        job.run_id === run.id &&
        job.run_attempt === run.run_attempt &&
        job.labels?.includes(os) &&
        job.head_sha === run.head_sha &&
        passed(job) &&
        steps.every((step) => job.steps.some((s) => s.name === step && passed(s)))
      );
    })
  );
}

// The only write is a one-shot, head-SHA-conditional merge. Never queue a future merge.
export async function considerPatch({ event, enabled, main, before, request }) {
  const { repository: repo, workflow_run: run } = event;
  if (
    enabled !== "enabled" ||
    repo.full_name !== repository ||
    repo.private !== false ||
    repo.default_branch !== "main" ||
    !sha(main)
  )
    return "Automation disabled";
  if (
    run.event !== "pull_request" ||
    run.path !== ".github/workflows/check.yml" ||
    !passed(run) ||
    !bot(run.actor) ||
    run.head_repository?.full_name !== repository ||
    !run.head_branch?.startsWith("dependabot/npm_and_yarn/") ||
    !positive(run.id) ||
    !positive(run.run_attempt) ||
    !sha(run.head_sha) ||
    run.pull_requests?.length !== 1
  )
    return "Unrecognized check run";
  const link = run.pull_requests[0];
  if (
    !positive(link.number) ||
    link.head.sha !== run.head_sha ||
    link.base.ref !== "main" ||
    link.base.sha !== main
  )
    return "Stale or unrelated run";

  const path = "/pulls/" + link.number;
  const pr = await request(path);
  if (
    !bot(pr.user) ||
    pr.state !== "open" ||
    pr.draft !== false ||
    pr.merged !== false ||
    pr.base.repo.full_name !== repository ||
    pr.base.repo.private !== false ||
    pr.base.ref !== "main" ||
    pr.base.sha !== main ||
    pr.head.repo?.full_name !== repository ||
    pr.head.ref !== run.head_branch ||
    pr.head.sha !== run.head_sha ||
    pr.commits !== 1 ||
    pr.changed_files !== 1
  )
    return "Manual review required";

  const commit = await request("/commits/" + run.head_sha);
  const file = commit.files[0];
  if (
    !sha(commit.commit.tree.sha) ||
    commit.parents.length !== 1 ||
    commit.parents[0].sha !== main ||
    commit.files.length !== 1 ||
    file.filename !== "package-lock.json" ||
    file.status !== "modified" ||
    !sha(file.sha)
  )
    return "Unexpected commit or file";
  const tree = await request("/git/trees/" + commit.commit.tree.sha);
  if (
    tree.truncated ||
    !tree.tree.some(
      (item) =>
        item.path === file.filename &&
        item.mode === "100644" &&
        item.type === "blob" &&
        item.sha === file.sha,
    )
  )
    return "Unexpected lockfile type";
  const blob = await request("/git/blobs/" + file.sha);
  if (blob.encoding !== "base64") return "Unreadable lockfile";
  const name = allowedPatch(before, Buffer.from(blob.content, "base64").toString("utf8"));
  if (!name) return "Patch outside the allowlist";

  if (!protectedMain(await request("/rules/branches/main")))
    return "Missing required GitHub Actions checks on main";
  const runPath = "/actions/runs/" + run.id;
  const jobs = await request(runPath + "/attempts/" + run.run_attempt + "/jobs?per_page=100");
  const latest = await request(runPath);
  if (
    latest.run_attempt !== run.run_attempt ||
    latest.head_sha !== run.head_sha ||
    !passed(latest) ||
    !bothPassed(jobs, run)
  )
    return "Incomplete, stale or failed tests";

  const result = await request(path + "/merge", { sha: run.head_sha, merge_method: "squash" });
  if (result.merged !== true) throw new Error("GitHub did not confirm the merge");
  return "Merged " + name + " patch in #" + link.number;
}

async function github(path, body) {
  const response = await fetch("https://api.github.com/repos/" + repository + path, {
    method: body ? "PUT" : "GET",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: "Bearer " + process.env.GH_TOKEN,
      "Content-Type": "application/json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    redirect: "error",
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error("GitHub API returned HTTP " + response.status);
  return response.json();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.env.GITHUB_EVENT_NAME !== "workflow_run" || !process.env.GH_TOKEN)
    throw new Error("Expected an authorized workflow_run");
  console.log(
    await considerPatch({
      event: JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8")),
      enabled: process.env.MICECREW_PATCH_AUTOMERGE,
      main: process.env.GITHUB_SHA,
      before: readFileSync("package-lock.json", "utf8"),
      request: github,
    }),
  );
}
