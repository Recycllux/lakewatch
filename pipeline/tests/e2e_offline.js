// Final end-to-end check (plan step 25): every page, every language, with the network switched off.
// Runs each page twice: opened from disk (file://, as on the demo laptop without Python) and through
// pipeline/serve.py (http://, as with start.bat). Then plays the whole A-17 story once.
//
// Run:  node pipeline/tests/e2e_offline.js [root]      (ONLY=report node ... re-checks only the pages whose file name matches)
//       node pipeline/tests/e2e_offline.js [root]      (root defaults to this repository; give the unzipped
//                                                       offline package to check that instead)
// Needs: Playwright with Chromium. Exit code 1 when anything fails.
const path = require("path");
const { spawn } = require("child_process");
const { chromium } = require("playwright");

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const LANGS = ["en", "ro", "el", "hr", "no", "cs"];
const PORT = 8765;
const ONLY = process.env.ONLY || "";   // e.g. ONLY=report to re-check one page
const PAGES = [  // [file, query, what must be on the page]
  ["index.html", "", "#lwLife"],
  ["index.html", "", ".lw-ask-btn", "#public"],
  ["index.html", "", ".lw-view", "#research"],
  ["report.html", "lake=brates&month=2026-08", "svg"],
  ["report.html", "lake=zaghen&month=2026-08", "svg"],
  ["new-lake.html", "", "h1"],
  ["add-lake.html", "demo=1", "h1"],
  ["cost.html", "", "table"],
  ["present.html", "", ".slide, section, main"],
  ["roadmap.html", "", "ol.src"],
  ["wfd.html", "", "table"],
  ["authority.html", "", "#auCases"],
];
// text that must never reach the screen: raw text keys, broken numbers
const BAD = /\b(?:rm|wf|co|al|au|lc|pr|fc|ask|res|imp)_[a-z0-9_]{2,}\b|\bundefined\b|\bNaN\b|\[object Object\]/;

const fails = [];
const fail = (where, what) => { fails.push(`${where}: ${what}`); console.log("FAIL", where, "-", what); };

async function checkPage(ctx, base, [file, query, must, hash], lang) {
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", e => errs.push(e.message));
  p.on("console", m => { if (m.type() === "error" && !/ERR_FAILED|net::|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  const u = `${base}/${file}?lang=${lang}${query ? "&" + query : ""}${hash || ""}`;
  const where = `${file}${hash || ""}${query ? "?" + query : ""} [${lang}] ${base.split(":")[0]}`;
  try {
    await p.addInitScript(l => { try { localStorage.setItem("lakewatch-lang", l.toUpperCase()); } catch (e) {} }, lang);
    await p.goto(u, { waitUntil: "load" });
    await p.waitForTimeout(file === "add-lake.html" ? 2500 : 900);
    if (!(await p.locator(must).first().count())) fail(where, `missing ${must}`);
    const txt = await p.evaluate(() => document.body.innerText);
    const m = txt.match(BAD);
    if (m) fail(where, `bad text "${m[0]}"`);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth);
    if (sw > 1920 + 2) fail(where, `wider than the screen (${sw}px)`);
    if (file === "present.html") {  // every slide
      for (let s = 2; s <= 12; s++) {
        await p.keyboard.press("ArrowRight"); await p.waitForTimeout(120);
        const t = await p.evaluate(() => document.body.innerText);
        const mm = t.match(BAD); if (mm) fail(`${where} slide ${s}`, `bad text "${mm[0]}"`);
      }
    }
    errs.forEach(e => fail(where, "JS error: " + e));
  } catch (e) { fail(where, e.message.split("\n")[0]); }
  await p.close();
}

async function story(ctx, base) {
  // the A-17 story from the demo script, in English: decision, sample, lab, closed, visible on the authority page
  const where = `A-17 story ${base.split(":")[0]}`;
  const p = await ctx.newPage();
  const errs = []; p.on("pageerror", e => errs.push(e.message));
  try {
    await p.goto(`${base}/index.html?lang=en`); await p.waitForTimeout(800);
    await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
    const conf = async () => (await p.locator('[data-lw="caseConfidence"]').innerText()).match(/[\d.]+/)[0];
    if ((await conf()) !== "0.87") fail(where, "confidence before the lab is not 0.87");
    await p.click(".lw-btn.send_team");
    await p.click('[data-lc="sample"]');
    await p.fill("#lwLabChl", "41.2");
    await p.click('#lwLife button[type="submit"]');
    await p.click('[data-lc="close-bloom"]');
    const life = await p.locator("#lwLife").innerText();
    if (!/0\.99/.test(life)) fail(where, "lab result did not raise confidence to 0.99");
    if (!/confirmed bloom/i.test(life)) fail(where, "case not closed as a confirmed bloom");
    await p.reload(); await p.waitForTimeout(800);
    if (!/confirmed bloom/i.test(await p.locator("#lwLife").innerText())) fail(where, "closing not kept after reload");
    await p.goto(`${base}/authority.html?lang=en`); await p.waitForTimeout(600);
    const row = await p.locator('tr[data-case="A-17"]').innerText();
    if (!/bloom confirmed/.test(row)) fail(where, "authority page does not show A-17 closed");
    // ask the lake answers offline
    await p.goto(`${base}/index.html?lang=en`); await p.waitForTimeout(800);
    await p.click(".lw-ask-btn");
    await p.fill("#lwAskInput", "How was the lake in August?");
    await p.keyboard.press("Enter"); await p.waitForTimeout(500);
    const ans = await p.evaluate(() => document.body.innerText);
    if (!/43\.8/.test(ans)) fail(where, "Ask the lake did not answer the August question");
    // the public forms keep everything in the browser
    await p.goto(`${base}/index.html?lang=en#public`); await p.waitForTimeout(800);
    errs.forEach(e => fail(where, "JS error: " + e));
  } catch (e) { fail(where, e.message.split("\n")[0]); }
  await p.close();
}

async function app(ctx, base) {
  // app/ reads data/tables/*.json with fetch(), so it only works over http (start.bat / serve.py)
  const where = "app/ http";
  const p = await ctx.newPage();
  const errs = []; p.on("pageerror", e => errs.push(e.message));
  try {
    await p.goto(`${base}/app/index.html`); await p.waitForTimeout(1500);
    const txt = await p.evaluate(() => document.body.innerText);
    if (!/A-17/.test(txt)) fail(where, "open case A-17 not shown");
    errs.forEach(e => fail(where, "JS error: " + e));
  } catch (e) { fail(where, e.message.split("\n")[0]); }
  await p.close();
}

(async () => {
  const server = spawn(process.env.PYTHON || "python3", [path.join(ROOT, "pipeline", "serve.py"), "--port", String(PORT), "--no-browser"], { stdio: "ignore" });
  await new Promise(r => setTimeout(r, 1500));
  const browser = await chromium.launch();
  const outside = new Set();
  try {
    for (const base of ["file://" + ROOT, `http://127.0.0.1:${PORT}`]) {
      const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
      // no internet: only the page's own origin is allowed
      await ctx.route("**/*", r => {
        const u = r.request().url();
        if (u.startsWith("file:") || u.startsWith("data:") || u.startsWith("blob:") || u.startsWith(`http://127.0.0.1:${PORT}`)) return r.continue();
        outside.add(new URL(u).host); return r.abort();
      });
      for (const pg of PAGES.filter(x => !ONLY || x[0].includes(ONLY))) for (const l of LANGS) await checkPage(ctx, base, pg, l);
      if (!ONLY) { await story(ctx, base); if (base.startsWith("http")) await app(ctx, base); }
      await ctx.close();
    }
  } finally { await browser.close(); server.kill(); }
  console.log(ONLY ? `\nOnly pages matching "${ONLY}", x ${LANGS.length} languages x 2 ways of opening.` : `\n${PAGES.length} pages x ${LANGS.length} languages x 2 ways of opening, A-17 story twice, app/ once.`);
  console.log("Asked for outside the site (refused, offline):", [...outside].sort().join(", ") || "nothing");
  console.log(fails.length ? `${fails.length} problem(s)` : "All passed.");
  process.exitCode = fails.length ? 1 : 0;
})();
