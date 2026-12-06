// Run with Node's test runner and Playwright on the module path; see README.md.
// On Usage › Overview's table, a long account name widened the Account
// column past its 220px cap (the cap was only a max-width in an
// auto-layout table) and was cut. The cap now holds and the name wraps in
// the cell, while the three window columns stay in one place in every
// row. Three synthetic Codex Plus/Team accounts at 1060x1018, both
// engines, every language; no backend, the API is faked. MAGPIE_ASSETS
// selects older assets to see it fail.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { test } = require("node:test");
const { chromium, webkit } = require("playwright");

const assets = path.resolve(process.env.MAGPIE_ASSETS || path.join(__dirname, "../assets"));
const at = (h) => new Date(Date.now() + h * 36e5).toISOString();
const w = (name, used, h) => ({ name, used, resetsAt: at(h) });
const CX = { provider: "codex", name: "Codex", kind: "subscription", icon: "codex-color" };
const names = [
  "synthetic-plus-account-with-a-very-long-name@example.invalid",
  "synthetic-team-account-with-an-even-longer-name@example.invalid",
  "synthetic-team-account-three-with-a-long-name@example.invalid",
];
const quotas = [
  { ...CX, plan: "Plus", user: names[0], windows: [w("5 hours", 37, 1.8), w("7 days", 72, 98), w("30 days", 18, 500)] },
  { ...CX, plan: "Team", user: names[1], windows: [w("5 hours", 5, 3.2), w("7 days", 100, 44), w("30 days", 64, 420)] },
  { ...CX, plan: "Team", user: names[2], windows: [w("5 hours", 91, 0.7), w("7 days", 12, 150), w("30 days", 3, 700)] },
];

function serve(lang) {
  const settings = { theme: "light", lang, tray: "panel", quotaLeft: false, currency: "usd" };
  return async (route) => {
    const url = new URL(route.request().url());
    const json = (data) => route.fulfill({ json: data });
    if (url.pathname === "/boot.js") return route.fulfill({ contentType: "text/javascript", body: `window.bootPrefs = {lang:"${lang}",theme:"light",web:true};` });
    if (url.pathname === "/wails/runtime.js") return route.fulfill({ contentType: "text/javascript", body: "export const Window = {};" });
    if (url.pathname === "/api/state") return json({ agents: [], profiles: [], settings });
    if (url.pathname === "/api/settings") return json(settings);
    if (url.pathname === "/api/providers") return json({ providers: [], presets: [], excluded: [], gateway: { running: true, window: true } });
    if (url.pathname === "/api/usage/quotas") return json(quotas);
    if (url.pathname === "/api/groups") return json({ groups: [], models: [] });
    if (url.pathname === "/api/plugins") return json({ plugins: [] });
    if (url.pathname.startsWith("/api/")) return json({});
    const file = path.join(assets, url.pathname === "/" ? "index.html" : url.pathname);
    const contentType = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png" }[path.extname(file)];
    try { await route.fulfill({ body: await fs.readFile(file), contentType }); } catch { await route.fulfill({ status: 404, body: "" }); }
  };
}

for (const engine of (process.env.BROWSER ? [process.env.BROWSER] : ["chromium", "webkit"])) {
  for (const lang of ["en", "zh", "zh-TW", "ja", "de"]) {
    test(`${engine} ${lang} 1060x1018: a table's account column keeps its cap and wraps its names`, async (t) => {
      const browser = await (engine === "webkit" ? webkit.launch() : chromium.launch({ channel: "chromium" }));
      t.after(() => browser.close());
      const page = await (await browser.newContext({ viewport: { width: 1060, height: 1018 }, reducedMotion: "reduce" })).newPage();
      page.setDefaultTimeout(5000);
      page.setDefaultNavigationTimeout(60000);
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.addInitScript(() => {
        localStorage.setItem("magpie.quotaView", '"table"');
        localStorage.setItem("magpie.quotaTableOpen", '["codex"]');
      });
      await page.route("**/*", serve(lang));
      await page.goto("http://magpie.test/?view=usage");
      await page.waitForSelector("#subscriptionUsage .qt tbody tr.qt-kid");
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

      const m = await page.evaluate(() => {
        const rect = (e) => { const r = e.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width }; };
        const rows = [...document.querySelectorAll(".qt tbody tr.qt-kid")];
        const accounts = rows.map((tr) => {
          const cell = tr.querySelector("td.qt-acct");
          const label = cell && cell.querySelector(".subscription-account > .user");
          if (!cell || !label) return null;
          const c = rect(cell), l = rect(label);
          return {
            text: label.textContent.trim(), width: c.width,
            clientWidth: label.clientWidth, scrollWidth: label.scrollWidth,
            inside: l.left >= c.left - 1 && l.right <= c.right + 1 && l.top >= c.top - 1 && l.bottom <= c.bottom + 1,
          };
        });
        const windows = rows.map((tr) => [...tr.querySelectorAll("td.qt-w")].map((td) => ({ x: td.getBoundingClientRect().left, clip: td.scrollWidth - td.clientWidth })));
        const wrap = document.querySelector(".qt-wrap"), table = document.querySelector(".qt");
        return {
          accounts, windows,
          pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          wrapOverflow: wrap.scrollWidth - wrap.clientWidth,
          tableOverflow: table.scrollWidth - table.clientWidth,
        };
      });

      assert.equal(m.accounts.length, 3, "three account rows");
      m.accounts.forEach((a, i) => {
        assert.ok(a, `row ${i + 1} has an account cell and its name`);
        assert.ok(a.width <= 221, `row ${i + 1}: the account column is ${a.width}px, over its 220px cap`);
        assert.equal(a.text, names[i], `row ${i + 1}: the whole account name is shown`);
        assert.ok(a.scrollWidth <= a.clientWidth + 1, `row ${i + 1}: the name is cut by ${a.scrollWidth - a.clientWidth}px`);
        assert.ok(a.inside, `row ${i + 1}: the name stays inside its cell`);
      });
      assert.deepEqual(m.windows.map((row) => row.length), [3, 3, 3], "three window columns in every row");
      for (let col = 0; col < 3; col++) {
        const xs = m.windows.map((row) => row[col].x);
        assert.ok(Math.max(...xs) - Math.min(...xs) <= 1, `window column ${col + 1} moves between rows: ${xs.join(", ")}`);
        assert.ok(m.windows.every((row) => row[col].clip <= 1), `window column ${col + 1} overflows its cell`);
      }
      assert.ok(m.pageOverflow <= 0, `the page scrolls sideways by ${m.pageOverflow}px`);
      assert.ok(m.wrapOverflow <= 0, `the table's box scrolls sideways by ${m.wrapOverflow}px`);
      assert.ok(m.tableOverflow <= 0, `the table scrolls sideways by ${m.tableOverflow}px`);
      assert.deepEqual(errors, []);
    });
  }
}
