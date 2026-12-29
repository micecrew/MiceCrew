// Check the publishable tree. Report locations and categories only, never matched values.
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync, readdirSync } from "node:fs";
import { posix } from "node:path";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const files = new Map(),
  issues = [];
const fail = (path, issue) => issues.push(path + " — " + issue);
const git = (...args) =>
  execFileSync("git", args, { encoding: "utf8", maxBuffer: 12 << 20 });
const read = (name) => readFileSync(name, "utf8");
const gitTree = existsSync(".git");
function visit(dir = "") {
  for (const item of readdirSync(dir || ".", { withFileTypes: true })) {
    const path = posix.join(dir, item.name);
    if (item.isDirectory()) {
      if (
        [
          "node_modules",
          "dispatch/node_modules",
          "dist",
          ".wrangler",
          "MiceCrew.app",
        ].includes(path)
      )
        continue;
      visit(path);
    } else
      files.set(
        path,
        item.isFile()
          ? lstatSync(path).mode & 0o111
            ? "100755"
            : "100644"
          : "invalid",
      );
  }
}
if (gitTree) {
  for (const line of git("ls-files", "--stage", "-z")
    .split("\0")
    .filter(Boolean)) {
    const [meta, name] = line.split("\t");
    if (!meta.endsWith(" 0")) fail(name, "unmerged");
    files.set(name, meta.split(" ")[0]);
  }
  for (const name of git("ls-files", "-ci", "--exclude-standard", "-z")
    .split("\0")
    .filter(Boolean))
    fail(name, "ignored file in index");
  if (git("diff", "--name-only", "-z").length)
    fail("index", "review and stage changes before checking a release");
  if (git("ls-files", "--others", "--exclude-standard", "-z").length)
    fail("tree", "untracked files need review");
} else visit();
const forbidden =
  /(^|\/)(node_modules|\.git|\.wrangler[^/]*|\.micecrew[^/]*|local-data[^/]*|local\.json[^/]*|wrangler\.live[^/]*|\.env[^/]*|\.dev\.vars[^/]*|\.cloudflared|\.npmrc|\.secrets|\.DS_Store|dist|.*\.app|.*\.(sqlite\d*|db|dump|pem|log|key|p8|p12|cer|crt|bak|tgz|zip|dmg|pkg|har|token))($|\/)/i;
const patterns = [
  [
    "absolute home path",
    /(?:\/Users\/|\/home\/|[A-Za-z]:\\Users\\)[a-z0-9_.-]+/i,
  ],
  ["private key", /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/],
  [
    "credential",
    /\b(?:github_pat_|gh[pousr]_|sk-(?:proj-)?|npm_|xox[baprs]-)[A-Za-z0-9_-]{24,}/,
  ],
  ["JWT", /\beyJ[\w-]{16,}\.eyJ[\w-]{10,}\.[\w-]{16,}/],
  [
    "literal deployment value",
    /\b(?:HUB_KEY|CLOUDFLARE_API_TOKEN|MICECREW_ACCESS_TOKEN|ACCESS_AUD|account_id)["']?\s*[:=]\s*["'][A-Za-z0-9_-]{20,}["']/i,
  ],
  ["private account or ID", /\b[a-f0-9]{32}\b/i],
  ["former branding", new RegExp("agent" + "desk", "i")],
];
const executable = ["start.command", "desktop/build.sh"];
const pngs = new Set([
  "docs/board-en.png",
  "docs/board-zh.png",
  "docs/board-zh-Hans.png",
  "docs/board-es.png",
  "public/icon.png",
]);
const tests = new Set([
  "test.hub",
  "test.account",
  "a.b",
  "desk.demo",
  "demo.test",
  "local.test",
  "other.demo",
  "sample.example",
]);
for (const [name, mode] of files) {
  if (
    /\.(cmd|bat|command)$/i.test(name) &&
    !["start.command", "start.cmd"].includes(name)
  )
    fail(name, "only the local workspace launcher is allowed");
  if (forbidden.test(name)) fail(name, "private or generated path");
  if (
    !["100644", "100755"].includes(mode) ||
    !existsSync(name) ||
    !lstatSync(name).isFile()
  ) {
    fail(name, "regular source files only");
    continue;
  }
  if (
    executable.includes(name) &&
    (gitTree || process.platform !== "win32") &&
    mode !== "100755"
  )
    fail(name, "missing executable permission");
  const data = readFileSync(name);
  if (name === "start.cmd" && /(?<!\r)\n|\r(?!\n)/.test(data.toString("utf8")))
    fail(name, "the Windows launcher needs CRLF line endings");
  if (pngs.has(name)) {
    if (
      data.readUInt32BE() !== 0x89504e47 ||
      /(?:tEXt|iTXt|zTXt|eXIf)/.test(data.toString("latin1"))
    )
      fail(name, "review PNG metadata");
    continue;
  }
  if (data.includes(0)) {
    fail(name, "unexpected binary");
    continue;
  }
  const body = data.toString("utf8");
  if (
    [
      "AGENTS.md",
      "docs/SELF_HOST.md",
      "ATTACHMENTS.md",
      "provision.mjs",
      "src/tools.mjs",
      "dispatch/server.mjs",
    ].includes(name) &&
    /\p{Script=Han}/u.test(body)
  )
    fail(name, "agent instructions must be in English");
  for (const [category, pattern] of patterns)
    if (pattern.test(body)) fail(name, category);
  for (const match of body.matchAll(
    /\b([a-z0-9-]+\.[a-z0-9-]+)\.workers\.dev\b/gi,
  ))
    if (!tests.has(match[1]) || !/^(test\/|.*\.test\.mjs$)/.test(name))
      fail(name, "live Worker host");
  for (const match of body.matchAll(
    /\b([a-z0-9-]+)\.cloudflareaccess\.com\b/gi,
  ))
    if (!["your-team", "demo", "sample", "another"].includes(match[1]))
      fail(name, "live Access team");
  if (name.endsWith(".md"))
    for (const m of body.matchAll(/(?:\]\(|(?:href|src)=")([^() "\n]+)[)"]/g)) {
      const target = m[1].split("#")[0];
      if (
        target &&
        !target.startsWith("https://") &&
        !files.has(posix.join(posix.dirname(name), target))
      )
        fail(name, "missing local link");
    }
  if (name.endsWith("package-lock.json")) {
    for (const [pkg, p] of Object.entries(JSON.parse(body).packages)) {
      if (
        pkg &&
        (!p.resolved?.startsWith("https://registry.npmjs.org/") ||
          !p.integrity?.startsWith("sha512-"))
      )
        fail(name, "review dependency source and integrity");
    }
  }
}
for (const file of [
  "LICENSE",
  "THIRD_PARTY_NOTICES.md",
  "README.md",
  "README.zh-Hant.md",
  "README.zh-Hans.md",
  "README.es.md",
  "public/micecrew.svg",
  "public/opening.js",
  "public/search.js",
  "public/search.css",
  "desktop/brand/OpeningAssets.swift",
  "public/es.js",
  "public/zh-Hans.js",
  "src/browser-copy.mjs",
  "test/i18n.test.mjs",
  "AGENTS.md",
  "docs/SELF_HOST.md",
  "ATTACHMENTS.md",
  "provision.mjs",
  "wrangler.jsonc",
  "src/worker.mjs",
  "dispatch/stdio.mjs",
  "desktop/Main.swift",
  "docs/WINDOWS.md",
  "mac.mjs",
  "local.mjs",
  "start.cmd",
  "desktop/platform.mjs",
  "package-lock.json",
  "dispatch/package-lock.json",
  "migrations/0004_schedules.sql",
  ...executable,
  ...pngs,
])
  if (!files.has(file)) fail(file, "missing from source");
const template = JSON.parse(read("wrangler.jsonc"));
if (
  template.account_id ||
  template.vars ||
  template.routes ||
  template.name !== "micecrew-local" ||
  template.d1_databases?.[0]?.database_id !==
    "00000000-0000-0000-0000-000000000000" ||
  template.r2_buckets?.[0]?.bucket_name !== "micecrew-local-files"
)
  fail("wrangler.jsonc", "use the neutral template");
if (issues.length) {
  console.error([...new Set(issues)].join("\n"));
  process.exitCode = 1;
} else {
  console.log(
    "Checked " +
      files.size +
      " " +
      (gitTree ? "tracked" : "source") +
      " files. Review the archive and Git history separately before publishing.",
  );
}
