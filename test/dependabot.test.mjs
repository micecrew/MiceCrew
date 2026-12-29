import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { allowedPatch, considerPatch } from "../.github/scripts/dependabot-patch.mjs";

const read = (file) => readFileSync(new URL("../.github/" + file, import.meta.url), "utf8");
const ruleset = JSON.parse(read("rulesets/main.json"));
const main = "a".repeat(40);
const head = "b".repeat(40);
const blob = "c".repeat(40);
const tree = "d".repeat(40);
const repo = { full_name: "micecrew/MiceCrew", private: false, default_branch: "main" };
const bot = { login: "dependabot[bot]", type: "Bot" };
const branch = "dependabot/npm_and_yarn/undici-types-8.9.1";
const success = { status: "completed", conclusion: "success" };
const contexts = ["test (ubuntu-latest)", "test (windows-latest)"];
const steps = [
  "Check release contents",
  "Run local tests",
  "Install locked dependencies",
  "Run full test suite",
];

function entry(name, version, byte) {
  return {
    version,
    resolved:
      "https://registry.npmjs.org/" +
      name +
      "/-/" +
      name.split("/").at(-1) +
      "-" +
      version +
      ".tgz",
    integrity: "sha512-" + Buffer.alloc(64, byte).toString("base64"),
    dev: true,
    license: "MIT",
  };
}
const lock = (packages) => JSON.stringify({ lockfileVersion: 3, packages }, null, 2) + "\n";
const key = "node_modules/undici-types";
const prev = entry("undici-types", "8.9.0", 1);
const patch = entry("undici-types", "8.9.1", 2);
const before = lock({ [key]: prev });
const after = lock({ [key]: patch });

test("only the two development type packages qualify for a stable patch", () => {
  assert.equal(allowedPatch(before, after), "undici-types");
  for (const name of [
    "@types/yargs-parser",
    "@types/node",
    "wrangler",
    "miniflare",
    "jose",
    "standardwebhooks",
  ]) {
    const update = (v, byte) => lock({ ["node_modules/" + name]: entry(name, v, byte) });
    assert.equal(
      allowedPatch(update("1.2.3", 1), update("1.2.4", 2)),
      name === "@types/yargs-parser" ? name : undefined,
    );
  }
  for (const v of ["8.9.0", "8.10.0", "9.0.0", "8.9.1-beta", "8.9.01", "8.9.1+build"]) {
    assert.equal(allowedPatch(before, lock({ [key]: entry("undici-types", v, 2) })), undefined, v);
  }
  assert.equal(allowedPatch(after, before), undefined);
});

test("reject extra changes, scripts, mixed updates and unexpected package sources", () => {
  for (const change of [
    { dev: false },
    { hasInstallScript: true },
    { license: "ISC" },
    { dependencies: {} },
    { resolved: "https://example.org/undici-types-8.9.1.tgz" },
    { integrity: prev.integrity },
    { integrity: "sha512-invalid" },
  ]) {
    assert.equal(allowedPatch(before, lock({ [key]: { ...patch, ...change } })), undefined);
  }
  const other = "node_modules/@types/yargs-parser";
  assert.equal(
    allowedPatch(
      lock({ [key]: prev, [other]: entry("@types/yargs-parser", "1.2.3", 1) }),
      lock({ [key]: patch, [other]: entry("@types/yargs-parser", "1.2.4", 2) }),
    ),
    undefined,
  );
  assert.equal(
    allowedPatch(before, after.replace('"dev": true', '"dev": false, "dev": true')),
    undefined,
  );
  assert.equal(allowedPatch(before, lock({ [key]: patch, other: prev })), undefined);
  assert.equal(allowedPatch(lock({ [key]: { ...prev, dev: false } }), after), undefined);
});

function fixture() {
  const run = {
    id: 42,
    run_attempt: 2,
    event: "pull_request",
    path: ".github/workflows/check.yml",
    ...success,
    actor: bot,
    head_repository: repo,
    head_branch: branch,
    head_sha: head,
    pull_requests: [{ number: 7, head: { sha: head }, base: { ref: "main", sha: main } }],
  };
  const data = {
    enabled: "enabled",
    before,
    main,
    event: { repository: repo, workflow_run: run },
    pr: {
      user: bot,
      state: "open",
      draft: false,
      merged: false,
      commits: 1,
      changed_files: 1,
      base: { ref: "main", repo, sha: main },
      head: { ref: branch, repo, sha: head },
    },
    commit: {
      parents: [{ sha: main }],
      commit: { tree: { sha: tree } },
      files: [{ filename: "package-lock.json", status: "modified", sha: blob }],
    },
    tree: { tree: [{ path: "package-lock.json", mode: "100644", type: "blob", sha: blob }] },
    rules: ruleset.rules,
    latest: { ...run },
    jobs: {
      total_count: 2,
      jobs: contexts.map((name, i) => ({
        name,
        ...success,
        head_sha: head,
        run_id: 42,
        run_attempt: 2,
        labels: [i === 0 ? "ubuntu-latest" : "windows-latest"],
        steps: steps.map((name) => ({ name, ...success })),
      })),
    },
  };
  return structuredClone(data);
}

async function evaluate(change = () => {}) {
  const data = fixture();
  change(data);
  const responses = {
    "/pulls/7": data.pr,
    ["/commits/" + head]: data.commit,
    ["/git/trees/" + tree]: data.tree,
    ["/git/blobs/" + blob]: { encoding: "base64", content: Buffer.from(after).toString("base64") },
    "/rules/branches/main": data.rules,
    "/actions/runs/42/attempts/2/jobs?per_page=100": data.jobs,
    "/actions/runs/42": data.latest,
  };
  const writes = [];
  const request = async (path, body) => {
    if (body) {
      writes.push({ path, body });
      return { merged: true };
    }
    assert.ok(Object.hasOwn(responses, path), "Unexpected request " + path);
    return responses[path];
  };
  await considerPatch({ ...data, request });
  return writes;
}

test("merge only the exact PR head tested on both runners", async () => {
  assert.deepEqual(await evaluate(), [
    { path: "/pulls/7/merge", body: { sha: head, merge_method: "squash" } },
  ]);
});

test("private, disabled, untrusted, stale or wider changes never issue a merge", async () => {
  for (const change of [
    (d) => (d.enabled = ""),
    (d) => (d.event.repository.private = true),
    (d) => (d.event.repository.full_name = "fork/MiceCrew"),
    (d) => (d.event.workflow_run.actor = { login: "somebody", type: "User" }),
    (d) => (d.event.workflow_run.event = "push"),
    (d) => (d.event.workflow_run.path = ".github/workflows/other.yml"),
    (d) => (d.event.workflow_run.pull_requests = []),
    (d) => (d.pr.user = { login: "dependabot[bot]", type: "User" }),
    (d) => (d.pr.head.repo = { full_name: "fork/MiceCrew" }),
    (d) => (d.pr.head.sha = main),
    (d) => (d.pr.base.ref = "release"),
    (d) => (d.pr.draft = true),
    (d) => (d.pr.changed_files = 2),
    (d) => (d.pr.commits = 2),
    (d) => (d.commit.parents[0].sha = head),
    (d) => (d.commit.files[0].filename = "dispatch/package-lock.json"),
    (d) => (d.tree.tree[0].mode = "120000"),
    (d) => (d.before = after),
    (d) => (d.rules = []),
    (d) => (d.rules[0].parameters.strict_required_status_checks_policy = false),
    (d) => d.rules[0].parameters.required_status_checks.pop(),
    (d) => (d.rules[0].parameters.required_status_checks[0].integration_id = 1),
    (d) => d.latest.run_attempt++,
    (d) => (d.latest.conclusion = "failure"),
  ])
    assert.deepEqual(await evaluate(change), [], String(change));
});

for (const [index, name] of contexts.entries()) {
  test(name + " must complete every test step in the same attempt", async () => {
    for (const change of [
      (job) => (job.status = "in_progress"),
      (job) => (job.conclusion = "failure"),
      (job) => (job.conclusion = "cancelled"),
      (job) => (job.conclusion = "skipped"),
      (job) => (job.head_sha = main),
      (job) => job.run_id++,
      (job) => job.run_attempt--,
      (job) => (job.labels = [index === 0 ? "windows-latest" : "ubuntu-latest"]),
      (job) => (job.steps[1].conclusion = "skipped"),
      (job) => job.steps.pop(),
    ])
      assert.deepEqual(await evaluate((d) => change(d.jobs.jobs[index])), [], String(change));
    assert.deepEqual(
      await evaluate((d) => {
        d.jobs.jobs.splice(index, 1);
        d.jobs.total_count--;
      }),
      [],
    );
  });
}

test("the ruleset and CI use the same two named checks and step names", () => {
  assert.deepEqual(ruleset.conditions.ref_name, { include: ["refs/heads/main"], exclude: [] });
  assert.equal(ruleset.enforcement, "active");
  assert.deepEqual(ruleset.bypass_actors, []);
  assert.deepEqual(
    ruleset.rules[0].parameters.required_status_checks.map((c) => c.context),
    contexts,
  );
  const ci = read("workflows/check.yml");
  assert.ok(ci.includes("name: test ($" + "{{ matrix.os }})"));
  assert.ok(ci.includes("os: [ubuntu-latest, windows-latest]"));
  for (const step of steps) assert.ok(ci.includes("name: " + step));
  const merge = read("workflows/dependabot-patches.yml");
  assert.ok(merge.includes('workflows: ["Local checks"]'));
  assert.ok(merge.includes("ref: $" + "{{ github.sha }}"));
  assert.doesNotMatch(merge, /pull_request_target|download-artifact|actions\/cache/);
});
