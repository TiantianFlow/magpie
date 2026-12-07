// Run with Node's test runner and Playwright on the module path; see README.md.
// On the ChatGPT provider editor (?view=providers&edit=codex), the
// check-mark on each account and the plus/upload disc on Add / import /
// export sat over the first character of the label in the owner's
// screenshot of the web UI in macOS Safari (the owner, 12-06).
// The disc is a 16px flex item, and Add rows put icon and label in a
// span.acc-line so flex and gap are not asked of the <button>. Chromium
// and WebKit, English and Chinese, a wide two-column window and a
// narrower one; no backend, the API is faked here. Addresses are
// synthetic @example.invalid accounts.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { test } = require("node:test");
const { chromium, webkit } = require("playwright");

const assets = path.resolve(__dirname, "../assets");
const users = ["alpha@example.invalid", "beta@example.invalid"];
const models = [
  { id: "gpt-6.2-sol", name: "GPT-6.2 Sol", on: true, family: "gpt-6.2", best: true },
  { id: "gpt-6", name: "GPT-6", on: true, family: "gpt-6" },
];
const codex = {
  id: "codex", name: "ChatGPT", icon: "openai", chat: "", responses: "", anthropic: "", catalog: "",
  models, agents: [], fallback: [], headers: {}, keyList: [],
  account: {
    agent: "codex", agentName: "Codex", user: users[0], plan: "plus",
    logins: [
      { user: users[0], plan: "plus", active: true, on: true },
      { user: users[1], plan: "pro", on: true },
    ],
  },
};
const keys = Array.from({ length: 9 }, (_, i) => ({
  id: "k" + i, name: "key-" + i, masked: "sk-…" + String(i).padStart(4, "0"), on: true, active: i === 0,
}));
const openai = {
  id: "openai", name: "OpenAI", icon: "openai", chat: "https://api.openai.com/v1", responses: "", anthropic: "", catalog: "",
  models, agents: [], fallback: [], headers: {}, key: { set: true, masked: "sk-…0000" }, keyList: keys,
};

function serve(lang, providers) {
  const payload = { providers, presets: [], excluded: [], gateway: { running: true, window: true } };
  return async (route) => {
    const url = new URL(route.request().url());
    const json = (data) => route.fulfill({ json: data });
    if (url.pathname === "/boot.js") return route.fulfill({ contentType: "text/javascript", body: `window.bootPrefs = {lang:"${lang}",theme:"light",web:true};` });
    if (url.pathname === "/wails/runtime.js") return route.fulfill({ contentType: "text/javascript", body: "export const Window = {};" });
    if (url.pathname === "/api/state") return json({ agents: [], profiles: [], settings: { lang, theme: "light" } });
    if (url.pathname === "/api/providers") return json(payload);
    if (url.pathname === "/api/lanes") return json({ ["codex@" + users[0]]: { busy: 1, waiting: 0, limit: 0 } });
    if (url.pathname === "/api/groups") return json({ groups: [] });
    if (url.pathname === "/api/plugins") return json({ plugins: [] });
    if (url.pathname === "/api/login/usage") return json({});
    if (url.pathname === "/api/usage/quotas") return json([]);
    if (url.pathname.startsWith("/api/")) return json({});
    const file = path.join(assets, url.pathname === "/" ? "index.html" : url.pathname);
    const contentType = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png" }[path.extname(file)];
    try { await route.fulfill({ body: await fs.readFile(file), contentType }); } catch { await route.fulfill({ status: 404, body: "" }); }
  };
}

const measure = (page) => page.evaluate(() => [...document.querySelectorAll(".editor .accts .acc")].map((row) => {
  const dot = row.querySelector(".dot");
  const name = row.querySelector(".acct-who, .n");
  if (!dot || !name) return { cls: row.className, missing: true };
  const dr = dot.getBoundingClientRect(), nr = name.getBoundingClientRect();
  const dcs = getComputedStyle(dot);
  const x = Math.max(0, Math.min(dr.right, nr.right) - Math.max(dr.left, nr.left));
  const y = Math.max(0, Math.min(dr.bottom, nr.bottom) - Math.max(dr.top, nr.top));
  return {
    cls: row.className,
    text: (name.textContent || "").trim(),
    gap: nr.left - dr.right,
    overlap: x > 0.5 && y > 0.5,
    wrapped: !!row.querySelector(":scope > .acc-line > .dot"),
    tickInLine: !!row.querySelector(".acc-line > button.dot.tick"),
    minW: dcs.minWidth,
    flex: dcs.flex,
    display: dcs.display,
    boxW: dr.width,
    appearance: dcs.appearance,
  };
}));

const frames = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

async function open(t, engine, lang, width, edit, providers) {
  const browser = await (engine === "webkit" ? webkit.launch() : chromium.launch({ channel: "chromium" }));
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  page.setDefaultTimeout(5000);
  page.setDefaultNavigationTimeout(60000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", serve(lang, providers));
  await page.goto("http://magpie.test/?view=providers&edit=" + edit);
  await page.waitForFunction(() => document.querySelectorAll(".editor .accts .acc").length > 0);
  await frames(page);
  return { page, errors };
}

function checkRows(rows, when, { expectTick, expectAdd, expectMore }) {
  assert.ok(rows.length, "expected account rows " + when);
  for (const r of rows) {
    assert.equal(r.missing, undefined, r.cls + " has a disc and a label " + when);
    assert.equal(r.overlap, false, r.cls + " " + JSON.stringify(r.text) + " does not overlap " + when + " (gap " + r.gap + ")");
    assert.ok(r.gap > 4, r.cls + " " + JSON.stringify(r.text) + " keeps space after the disc " + when + " (gap " + r.gap + ")");
    assert.ok(r.boxW >= 15.5, r.cls + " disc is 16px " + when + " (box " + r.boxW + ")");
    assert.equal(r.minW, "16px", r.cls + " disc has min-width 16px " + when);
    assert.match(r.flex, /^0 0 16px$/, r.cls + " disc is flex 0 0 16px " + when + " (" + r.flex + ")");
    assert.match(r.display, /flex$/, r.cls + " disc is flex " + when + " (" + r.display + ")");
  }
  if (expectTick) {
    const ticks = rows.filter((r) => r.tickInLine);
    assert.ok(ticks.length >= 2, "ticked accounts put the check in .acc-line " + when);
  }
  if (expectAdd) {
    const adds = rows.filter((r) => /\badd\b/.test(r.cls) || /\bkeys-copy-all\b/.test(r.cls));
    assert.ok(adds.length >= 1, "expected Add / export rows " + when);
    for (const r of adds) assert.equal(r.wrapped, true, r.cls + " wraps icon and label in .acc-line " + when);
  }
  if (expectMore) {
    const more = rows.filter((r) => /\bkeys-more\b/.test(r.cls));
    assert.equal(more.length, 1, "expected one All N keys row " + when);
    assert.equal(more[0].wrapped, true, "keys-more wraps icon and label in .acc-line " + when);
  }
}

const engines = process.env.BROWSER ? [process.env.BROWSER] : ["chromium", "webkit"];
for (const engine of engines) {
  for (const lang of ["en", "zh"]) {
    for (const width of [1280, 900]) {
      test(`${engine} ${lang} ${width}px: account and Add icons stay clear of their labels`, async (t) => {
        const { page, errors } = await open(t, engine, lang, width, "codex", [codex]);
        const rows = await measure(page);
        checkRows(rows, "on open", { expectTick: true, expectAdd: true });
        if (width >= 1280) {
          const cols = await page.evaluate(() => getComputedStyle(document.querySelector(".modal .editor.framed > .ebody") || document.querySelector(".ebody")).gridTemplateColumns);
          assert.match(cols, / / , "wide web editor stays two columns (" + cols + ")");
        }
        assert.deepEqual(errors, []);
      });
    }
  }
  test(`${engine} en 900px: All N keys wraps its disc in .acc-line`, async (t) => {
    const { page, errors } = await open(t, engine, "en", 900, "openai", [openai]);
    const rows = await measure(page);
    checkRows(rows, "on a folded key list", { expectMore: true });
    assert.deepEqual(errors, []);
  });
}
