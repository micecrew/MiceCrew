import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { browserCopy } from "../src/browser-copy.mjs";

const html = readFileSync("public/index.html", "utf8");
const scripts = [...html.matchAll(/<script defer src="\/([\w-]+\.js)"/g)].map(
  (m) => m[1],
);
const source = scripts
  .slice(0, scripts.indexOf("schedules.js") + 1)
  .map((name) => readFileSync("public/" + name, "utf8"))
  .join("\n");
const ui = (tag, saved, native, platform = "Win32") => {
  const stub = {};
  const context = {
    navigator: {
      language: Array.isArray(tag) ? tag[0] : tag,
      languages: Array.isArray(tag) ? tag : undefined,
      platform,
    },
    document: {
      title: "MiceCrew",
      documentElement: {},
      querySelectorAll: () => [],
      getElementById: () => stub,
      querySelector: () => stub,
    },
    window: { miceCrewLanguage: native },
    localStorage: { getItem: () => saved },
  };
  return runInNewContext(
    source +
      "\n;({catalogs, messages, errorMessages, language, locale, tr, localizeError, deploymentPrompt, assistantText, reportingInstructions, scheduleReportExample, suggestedCadence, lang: document.documentElement.lang})",
    context,
  );
};
const inputs = [
  ["zh", "zh-Hant"],
  ["zh-MY", "zh-Hans"],
  ["zh_MY", "zh-Hans"],
  ["zh_Hant_SG", "zh-Hant"],
  ["zh-CN", "zh-Hans"],
  ["zh-SG", "zh-Hans"],
  ["zh-Hans-HK", "zh-Hans"],
  ["zh-TW", "zh-Hant"],
  ["zh-Hant-CN", "zh-Hant"],
  ["zh-HK", "zh-Hant"],
  ["zh-MO", "zh-Hant"],
  ["es", "es"],
  ["es-ES", "es"],
  ["es-MX", "es"],
  ["es-419", "es"],
  ["en-GB", "en"],
  ["de", "en"],
];

test("browser and Worker agree on locale variants and respect saved or native UI preferences", () => {
  for (const [tag, id] of inputs) {
    const u = ui(tag);
    assert.equal(u.language, id, tag);
    assert.equal(u.lang, id);
    assert.equal(
      browserCopy(
        new Request("https://example.org/", {
          headers: { "Accept-Language": tag },
        }),
      ).lang,
      id,
    );
    assert(html.includes('value="' + id + '"'));
  }
  for (const [tags, expected] of [
    [["ja-JP", "es-MX", "en"], "es"],
    [["de", "zh-Hans-HK", "es"], "zh-Hans"],
    [["de", "zh", "es"], "zh-Hant"],
    [["fr", "en", "es"], "en"],
    [["fr", "ja-JP"], "en"],
  ]) {
    assert.equal(ui(tags, "invalid").language, expected);
    const headers = { "Accept-Language": tags.join(", ") };
    assert.equal(browserCopy(new Request("https://example.org/", { headers })).lang, expected);
  }
  assert.equal(ui(["fr", "zh-Hant"], "es").language, "es");
  assert.equal(ui("es-MX", "zh-Hans").language, "zh-Hans");
  assert.equal(ui("zh-CN", "es", "zh-Hant").language, "zh-Hant");
  assert.equal(ui("zh-CN", "unknown").language, "zh-Hans");
  assert.equal(ui("es-MX").locale(), "es");
  assert.equal(ui("zh-CN").locale(), "zh-CN");
  assert.equal(
    browserCopy(
      new Request("https://example.org/", {
        headers: { "Accept-Language": "fr, en;q=0.1, es;q=0.9, zh;q=0" },
      }),
    ).lang,
    "es",
  );
});

test("Spanish and Simplified Chinese cover all UI labels, errors and placeholders", () => {
  const protocol = new Set([
    "schedReqLine",
    "schedPrompt",
    "schedInstruction",
    "schedConfirm",
  ]);
  const tokens = (s) => (s.match(/\{\w+\}/g) ?? []).sort();
  for (const lang of ["es", "zh-Hans"]) {
    const u = ui(lang);
    const { labels, errors } = u.catalogs[lang];
    assert.deepEqual(
      Object.keys(labels).sort(),
      Object.keys(u.messages)
        .filter((k) => !protocol.has(k))
        .sort(),
    );
    assert.deepEqual(
      Object.keys(errors).sort(),
      Object.keys(u.errorMessages).sort(),
    );
    for (const [key, s] of Object.entries(labels)) {
      const en = u.messages[key][1];
      assert(s.trim().length, key);
      assert.deepEqual(tokens(s), tokens(en), key);
      assert.equal(s.startsWith(" "), en.startsWith(" "), key);
      assert.equal(s.endsWith(" "), en.endsWith(" "), key);
      assert.doesNotMatch(u.tr(key), /⌘|\bMac\b/, key);
      if (lang === "es") assert.doesNotMatch(s, /\p{Script=Han}/u, key);
    }
    for (const [text, target] of Object.entries(errors)) {
      assert(target.trim().length);
      assert.equal(u.localizeError(text), target);
      assert.equal(u.localizeError(u.errorMessages[text]), target);
    }
    assert(
      u.tr("newTask").includes(lang === "es" ? "Nueva tarea" : "新建任务"),
    );
    assert(u.tr("manualCopy").includes("Ctrl+C"));
    assert(u.tr("downloadMac").includes(lang === "es" ? "Descargar" : "下载"));
    assert(u.tr("planNew").includes(lang === "es" ? "rutina" : "定时任务"));
  }
});

test("user text remains verbatim and generated prompts stay English in each language", () => {
  const en = ui("en");
  const unchanged = "Mi Mac ⌘C 中文 {name} | Trabajo";
  for (const lang of ["zh-Hant", "zh-Hans", "es", "en"]) {
    const u = ui(lang);
    assert(u.tr("followUp", { name: unchanged }).includes(unchanged));
    assert.equal(u.localizeError(unchanged), unchanged);
    for (const text of [
      u.tr("firstDeploy"),
      u.tr("resumeCloud"),
      u.deploymentPrompt,
    ]) {
      assert.match(text, /docs\/SELF_HOST\.md/);
      assert.doesNotMatch(text, /Codex|setup\.command|Touch ID/i);
    }
    assert.match(u.deploymentPrompt, /AGENTS\.md/);
    assert.doesNotMatch(u.tr("accessHelp"), /setup\.command|Touch ID/);
    for (const name of ["deploymentPrompt", "scheduleReportExample"])
      assert.equal(u[name], en[name]);
    for (const text of [
      u.assistantText.setup("https://example.org/mcp"),
      u.assistantText.common,
      u.assistantText.routine,
    ])
      assert.doesNotMatch(text, /\p{Script=Han}/u);
    assert.equal(u.assistantText.common, en.assistantText.common);
    assert.match(u.assistantText.common, /pending_owner_replies/);
    assert.doesNotMatch(
      u.reportingInstructions("test", false),
      /request_upload/,
    );
    assert.match(u.reportingInstructions("test", true), /request_upload/);
    for (const files of [true, false])
      assert.equal(
        u.reportingInstructions("test", files),
        en.reportingInstructions("test", files),
      );
  }
});

test("schedule suggestions recognize all four languages without changing the owner's words", () => {
  const { suggestedCadence } = ui("en-US");
  for (const [text, minutes] of [
    ["請每週整理", 10080],
    ["请每小时查看", 60],
    ["每隔 30 分钟检查", 30],
    ["请每隔 30 分钟整理新闻", 30],
    ["每周更新", 10080],
    ["Every 2 hours", 120],
    ["Por favor, cada semana revisa", 10080],
    ["Cada día a las 10", 1440],
    ["Cada 20 minutos", 20],
  ])
    assert.equal(suggestedCadence(text)?.minutes, minutes, text);
  for (const text of ["Cada 5 minutos", "Check every hour", "复述每周计划"]) {
    assert.equal(suggestedCadence(text), null, text);
  }
});

test("the browser opening respects reduced motion, reloads and native ownership", async () => {
  const js = readFileSync("public/opening.js", "utf8");
  for (const { hash, native, reduce, hidden } of [
    { hash: "#launch", reduce: true },
    { hash: "" },
    { hash: "#launch", native: "es" },
    { hash: "#launch", hidden: true },
  ]) {
    const requests = [];
    const context = {
      document: { currentScript: null, hidden },
      location: { hash },
      window: { miceCrewLanguage: native },
      matchMedia: () => ({ matches: reduce }),
      fetch: (...args) => requests.push(args),
    };
    await runInNewContext(js + "\nstartBrowserOpening()", context);
    assert.equal(requests.length, 0);
  }
});
