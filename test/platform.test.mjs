import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn, spawnSync } from "node:child_process";
import {
  mkdtempSync,
  readFileSync,
  existsSync,
  rmSync,
  copyFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { runInNewContext } from "node:vm";
import {
  browserCommand,
  windowsCloudflared,
  validDeviceName,
} from "../desktop/platform.mjs";

test("the launcher opens a one-time loopback URL as data and never builds a shell command from it", () => {
  const address = "http://127.0.0.1:41023/#" + "x".repeat(43);
  const win = browserCommand(address, "win32", { SystemRoot: "C:\\Windows" });
  assert.equal(
    win.file,
    "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
  );
  assert.equal(win.env.MICECREW_LAUNCH_URL, address);
  assert(!win.args.join(" ").includes(address));
  assert.match(
    win.args.at(-1),
    /Start-Process -FilePath \$env:MICECREW_LAUNCH_URL/,
  );
  assert(win.args.includes("-NoProfile"));
  assert.deepEqual(browserCommand(address, "darwin"), {
    file: "/usr/bin/open",
    args: [address],
  });
  for (const url of [
    address + "&extra",
    "https://example.org/",
    address.replace("127.0.0.1", "0.0.0.0"),
    address.replace("41023", "65536"),
  ])
    assert.throws(() => browserCommand(url, "win32"));
});

test("Windows uses cloudflared.exe from a full path, including paths with spaces", () => {
  const dir = "C:\\Program Files\\cloudflared";
  const file = dir + "\\cloudflared.exe";
  const checked = [];
  const path = [
    ".",
    "C:\\test\\node_modules\\.bin",
    "relative",
    '"' + dir + '"',
  ].join(";");
  assert.equal(
    windowsCloudflared({ Path: path }, (x) => {
      checked.push(x);
      return true;
    }),
    file,
  );
  assert.deepEqual(checked, [file]);
  assert.throws(() => windowsCloudflared({ PATH: dir }, () => false), {
    code: "ENOENT",
  });
});

test("Windows file names reject device aliases, alternate streams and invalid endings", () => {
  for (const name of [
    "aux",
    "cOn.txt",
    "NUL.zip",
    "prn .data",
    "com1.txt",
    "LPT².csv",
    "name.",
    "name ",
    "name:more",
    "a<b",
    "a?b",
    "a|b",
    "a/b",
    "a\\b",
    "a*",
  ]) {
    assert.equal(validDeviceName(name, "win32"), false, name);
  }
  for (const name of [
    "My result.md",
    "2027 圖片.png",
    "report (2).txt",
    "COM10.txt",
    "Console.pdf",
  ])
    assert.equal(validDeviceName(name, "win32"), true, name);
  assert.equal(validDeviceName("aux.txt", "darwin"), true);
});

test("Windows labels and shortcuts follow the browser locale without rewriting user text", () => {
  const code =
    ["zh-Hans", "es", "locale"]
      .map((name) => readFileSync("public/" + name + ".js", "utf8"))
      .join("\n") + "\n;({language, tr, shortcut, platformCopy})";
  const stub = {};
  const simulate = (platform, language) =>
    runInNewContext(code, {
      document: {
        title: "MiceCrew",
        documentElement: {},
        querySelectorAll: () => [],
        getElementById: () => stub,
        querySelector: () => stub,
      },
      navigator: { platform, language },
      window: {},
      localStorage: { getItem: () => null },
    });
  const win = simulate("Win32", "en-US");
  assert.equal(win.language, "en");
  assert.equal(win.shortcut("K"), "Alt+K");
  assert.equal(win.tr("downloadMac"), "Download to this PC");
  assert.equal(win.tr("manualCopy"), "Press Ctrl+C to copy");
  assert.equal(win.tr("saveLocal"), "Save locally");
  const zh = simulate("Win32", "zh-TW");
  assert.equal(zh.language, "zh-Hant");
  assert.equal(zh.tr("downloadMac"), "下載到電腦");
  const mac = simulate("MacIntel", "en-GB");
  assert.equal(mac.shortcut("K"), "⌘K");
  assert.equal(mac.tr("downloadMac"), "Download to Mac");
  assert.equal(win.tr("newTask"), mac.tr("newTask"));
  assert(
    win.tr("readFailed", { code: "Mac studio ⌘N" }).includes("Mac studio ⌘N"),
  );
});

test(
  "local CLI works without npm dependencies, persists Unicode drafts and never creates cloud configuration",
  { timeout: 20000 },
  async (t) => {
    const root = mkdtempSync(join(tmpdir(), "MiceCrew test 測試 "));
    const children = new Set();
    t.after(async () => {
      for (const p of children)
        if (p.exitCode === null) {
          const done = once(p, "exit");
          p.kill();
          await done;
        }
      rmSync(root, { recursive: true, force: true, maxRetries: 3 });
    });
    for (const entry of ["local.mjs", "mac.mjs"]) {
      const proc = spawn(
        process.execPath,
        [entry, "--desktop", "--verify-ui", root],
        { stdio: ["pipe", "pipe", "pipe"], windowsHide: true },
      );
      children.add(proc);
      const lines = createInterface({ input: proc.stdout });
      const line = await lines[Symbol.asyncIterator]().next();
      assert(!line.done);
      const u = new URL(line.value);
      assert.equal(u.hostname, "127.0.0.1");
      const r = await fetch(u.origin + "/start", {
        method: "POST",
        headers: { origin: u.origin, "x-boot": u.hash.slice(1) },
      });
      assert.equal(r.status, 200);
      const { session } = await r.json();
      const headers = {
        origin: u.origin,
        "x-hub": session,
        "content-type": "application/json",
      };
      const api = u.origin + "/api";
      if (entry === "local.mjs") {
        // The browser needs the same search and opening assets without a Mac build.
        for (const [file, type] of [
          ["micecrew.svg", "image/svg+xml"],
          ["search.css", "text/css"],
          ["search.js", "text/javascript"],
          ["opening.js", "text/javascript"],
          ["es.js", "text/javascript"],
          ["zh-Hans.js", "text/javascript"],
        ]) {
          const asset = await fetch(u.origin + "/" + file);
          assert.equal(asset.status, 200, file);
          assert.equal(asset.headers.get("content-type").split(";")[0], type);
          assert.equal(
            await asset.text(),
            readFileSync("public/" + file, "utf8"),
          );
        }
        const save = await fetch(api, {
          method: "POST",
          headers,
          body: JSON.stringify({
            op: "assign",
            agent: "dot",
            title: "Windows 本機草稿",
          }),
        });
        assert.equal(save.status, 200);
      }
      const data = await (await fetch(api, { headers })).json();
      assert(data.local);
      assert.equal(data.tasks[0].title, "Windows 本機草稿");
      const end = once(proc, "exit");
      proc.stdin.end();
      assert.equal((await end)[0], 0);
      children.delete(proc);
    }
    assert(existsSync(join(root, "local-data", "drafts.sqlite")));
    for (const name of ["local.json", "wrangler.live.json", ".micecrew"])
      assert(!existsSync(join(root, name)));
  },
);

test("local launchers run the board from their own folder even with spaces in the path", (t) => {
  const cmd = readFileSync("start.cmd", "utf8");
  assert(cmd.includes("\r\n"));
  assert.doesNotMatch(cmd, /(?<!\r)\n|\r(?!\n)/);
  for (const name of ["start.cmd", "start.command"]) {
    const source = readFileSync(name, "utf8");
    assert.match(source, /local\.mjs/);
    assert.doesNotMatch(source, /provision|wrangler|npm install|npm ci/);
  }
  if (process.platform !== "win32" && process.platform !== "darwin") return;
  const root = mkdtempSync(join(tmpdir(), "MiceCrew launch 測試 "));
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 3 }));
  const windows = process.platform === "win32";
  const entry = join(root, windows ? "start.cmd" : "start.command");
  copyFileSync(windows ? "start.cmd" : "start.command", entry);
  // Exercise the actual launcher with a harmless stand-in. No browser or cloud account.
  writeFileSync(
    join(root, "local.mjs"),
    'import {writeFileSync} from "node:fs"; writeFileSync("started", "ready");\n',
  );
  const result = spawnSync(
    windows ? process.env.ComSpec : "/bin/zsh",
    windows ? ["/d", "/s", "/c", '""' + entry + '""'] : [entry],
    {
      windowsHide: true,
      windowsVerbatimArguments: windows,
      timeout: 12000,
      stdio: "ignore",
    },
  );
  assert.equal(result.status, 0);
  assert.equal(readFileSync(join(root, "started"), "utf8"), "ready");
});
