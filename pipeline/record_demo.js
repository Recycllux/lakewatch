// Records the 3-minute backup video of the A-17 demo (plan step 27), following docs/DEMO_SCRIPT.md.
// Opens the site from disk (file://), so it shows exactly what the offline package shows. Captions and a
// pointer are drawn on the page, because a recorded browser has no visible mouse.
//
// Run:  node pipeline/record_demo.js [out_dir] [--lang en|ro]
// Needs: Playwright with Chromium (npm i playwright; npx playwright install chromium) and, for the MP4, ffmpeg.
// Writes out_dir/lakewatch-demo-A17-<lang>.webm (and .mp4 when ffmpeg is installed).
const path = require("path");
const fs = require("fs");
const { execFileSync } = require("child_process");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const args = process.argv.slice(2);
const OUT = path.resolve(args.find(a => !a.startsWith("--")) || path.join(ROOT, "build", "video"));
const LANG = (args.includes("--lang") ? args[args.indexOf("--lang") + 1] : "en").toLowerCase();
const W = 1600, H = 900;
const url = (page, q = "") => "file://" + path.join(ROOT, page) + `?lang=${LANG}` + (q ? "&" + q : "");

// what the narrator says, shown as captions (English and Romanian)
const C = {
  en: {
    open: "LakeWatch, Lake Brateș, Galați. 22 August 2026, 13:00. Real Sentinel-2 and weather; the buoys are simulated and marked.",
    case: "Case A-17 opened itself: chlorophyll in the north-east bay far above its August normal. Confidence 0.87.",
    next: "One clear next step: a water sample at S1 within 48 hours, and the order to sample in.",
    map: "Twelve months of real satellite passes, zone by zone. Red where algae grow faster than usual.",
    buoy: "Buoy PN-02 saw the bloom 29 hours before the satellite: oxygen low at night, chlorophyll rising.",
    risk: "Bloom risk for the next 5 days: an open rule on satellite trend, heat and rain. Replay from 19 Aug: Z1 high.",
    decide: "The manager sends the team. The sample is taken at S1.",
    lab: "The lab finds 41.2 µg/L, above the usual 18.2: the alert is confirmed and confidence rises to 0.99.",
    close: "The case closes as a confirmed bloom. Every step is stored in the case file.",
    public: "Citizens see if each of the six lakes is safe today, zone by zone, on any phone. Alerts and reports stay in the browser.",
    impact: "Over 12 months: 7 bloom episodes found, against 2 by monthly visits, with 7 lab samples instead of 36.",
    cost: "Per lake per year: classic €6,240, LakeWatch by satellite €3,364. The prices are on the page, with sources.",
    add: "Any lake in 5 minutes: draw its shore, the browser reads a year of free Sentinel-2. Recorded run: Lake Snagov.",
    ask: "Ask the lake, in any of six languages. No AI service and no internet: the answer comes from the data.",
    end: "PelaNode LakeWatch: problems caught in days, not months, and the next step is clear. Thank you.",
  },
  ro: {
    open: "LakeWatch, Lacul Brateș, Galați. 22 august 2026, 13:00. Sentinel-2 și vremea sunt reale; geamandurile sunt simulate și marcate.",
    case: "Cazul A-17 s-a deschis singur: clorofila din golful de nord-est e mult peste normalul lunii august. Încredere 0,87.",
    next: "Un singur pas următor clar: o probă de apă la S1 în 48 de ore, și ordinea punctelor de prelevare.",
    map: "Douăsprezece luni de treceri reale ale satelitului, zonă cu zonă. Roșu unde algele cresc mai repede decât de obicei.",
    buoy: "Geamandura PN-02 a văzut înflorirea cu 29 de ore înaintea satelitului: oxigen scăzut noaptea, clorofilă în creștere.",
    risk: "Riscul de înflorire pe 5 zile: o regulă deschisă din trendul satelitului, căldură și ploaie. Reluare din 19 aug.: Z1 ridicat.",
    decide: "Managerul trimite echipa. Proba se ia la S1.",
    lab: "Laboratorul găsește 41,2 µg/L, peste valoarea obișnuită de 18,2: alerta e confirmată, încrederea crește la 0,99.",
    close: "Cazul se închide ca înflorire confirmată. Fiecare pas rămâne în dosarul cazului.",
    public: "Cetățenii văd dacă fiecare din cele șase lacuri e sigur azi, zonă cu zonă, pe orice telefon. Alertele și rapoartele rămân în browser.",
    impact: "În 12 luni: 7 episoade de înflorire găsite, față de 2 cu vizitele lunare, cu 7 probe de laborator în loc de 36.",
    cost: "Pe lac pe an: clasic 6.240 €, LakeWatch din satelit 3.364 €. Prețurile sunt pe pagină, cu surse.",
    add: "Orice lac în 5 minute: desenezi malul, iar browserul citește un an de Sentinel-2 gratuit. Rularea înregistrată: Snagov.",
    ask: "Întreabă lacul, în oricare din cele șase limbi. Fără serviciu AI și fără internet: răspunsul vine din date.",
    end: "PelaNode LakeWatch: problemele prinse în zile, nu în luni, cu pasul următor clar. Mulțumim.",
  },
}[LANG] || {};

const RISK_TAB = { en: "Bloom risk, next 5 days", ro: "Risc de înflorire, următoarele 5 zile" };

const OVERLAY = () => {
  const add = () => {
    if (document.getElementById("__cap")) return;
    const css = document.createElement("style");
    css.textContent = `#__cap{position:fixed;left:50%;bottom:54px;transform:translateX(-50%);max-width:1240px;z-index:2147483647;
      background:rgba(2,6,23,.92);color:#fff;font:600 25px/1.35 Inter,Arial,sans-serif;padding:14px 26px;border-radius:14px;
      border:2px solid #facc15;text-align:center;pointer-events:none;transition:opacity .3s}
      #__cap:empty{opacity:0}
      #__ptr{position:fixed;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;background:rgba(250,204,21,.55);
      border:3px solid #fff;z-index:2147483647;pointer-events:none;transition:left .6s ease,top .6s ease,transform .15s;left:-50px;top:-50px}
      #__ptr.down{transform:scale(.7)}`;
    document.head.append(css);
    const cap = document.createElement("div"); cap.id = "__cap"; document.body.append(cap);
    const ptr = document.createElement("div"); ptr.id = "__ptr"; document.body.append(ptr);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", add); else add();
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: OUT, size: { width: W, height: H } } });
  await ctx.addInitScript(OVERLAY);
  // the backup video must not depend on the network: everything except file:// is refused
  await ctx.route(/^(?!file:|data:|blob:).*/, r => r.abort());
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", e => errors.push(e.message));
  const wait = ms => p.waitForTimeout(ms);
  // an open <dialog> sits in the top layer, above any fixed element: move the caption and pointer into it
  const lift = () => p.evaluate(() => {
    const host = document.querySelector("dialog[open]") || document.body;
    ["__cap", "__ptr"].forEach(id => { const n = document.getElementById(id); if (n && n.parentNode !== host) host.append(n); });
  });
  const say = async (text, ms) => { await lift(); await p.evaluate(t => { const c = document.getElementById("__cap"); if (c) c.textContent = t || ""; }, text || ""); if (ms) await wait(ms); };
  const point = async sel => {
    const loc = p.locator(sel).first();
    await loc.scrollIntoViewIfNeeded();
    const b = await loc.boundingBox();
    if (!b) throw new Error("not visible: " + sel);
    await p.evaluate(([x, y]) => { const q = document.getElementById("__ptr"); q.style.left = x + "px"; q.style.top = y + "px"; }, [b.x + b.width / 2, b.y + b.height / 2]);
    await wait(700);
    return loc;
  };
  const click = async (sel, after = 900) => {
    const loc = await point(sel);
    await p.evaluate(() => document.getElementById("__ptr").classList.add("down"));
    await loc.click();
    await p.evaluate(() => document.getElementById("__ptr").classList.remove("down"));
    await wait(after);
  };
  const go = async (u, settle = 1800) => { await p.goto(u); await p.waitForLoadState("load"); await wait(settle); };
  const t0 = Date.now();
  const mark = [];
  const scene = name => mark.push([name, ((Date.now() - t0) / 1000).toFixed(1)]);

  // Each scene sets its caption first, then acts, so the words match what is on screen.
  // 1. the moment (0:00)
  scene("open");
  await go(url("index.html"));
  await p.evaluate(l => { localStorage.clear(); localStorage.setItem("lakewatch-lang", l.toUpperCase()); }, LANG);
  await go(url("index.html"));
  await say(C.open, 9000);
  // 2. the case (0:09)
  scene("case");
  await say(C.case);
  await point('[data-lw="caseConfidence"]'); await wait(7500);
  await say(C.next);
  await point('[data-lw="caseAction"]'); await wait(7000);
  // 3. map and time (0:26)
  scene("map");
  await say(C.map);
  await click('[data-tab="tab-map"]', 1500);
  await click(".lw-play", 6500);
  await click(".lw-jump", 2500);
  // 4. buoy (0:41)
  scene("buoy");
  await say(C.buoy);
  await click('[data-tab="tab-buoy"]', 8500);
  // 5. bloom risk (0:51)
  scene("risk");
  await say(C.risk);
  await click('[data-tab="tab-forecast"]', 600);
  await click(`text=${RISK_TAB[LANG] || RISK_TAB.en}`, 9000);
  // 6. alert to closed case (1:03)
  scene("lifecycle");
  await say(C.decide);
  await click('[data-tab="tab-alert"]', 800);
  await click(".lw-btn.send_team", 1500);
  await p.locator("#lwLife").scrollIntoViewIfNeeded();
  await click('[data-lc="sample"]', 2000);
  await say(C.lab);
  const chl = await point("#lwLabChl");
  await chl.click(); await chl.pressSequentially("41.2", { delay: 140 });
  await click('#lwLife button[type="submit"]', 5500);
  await say(C.close);
  await click('[data-lc="close-bloom"]', 5500);
  // 7. public view (1:35)
  scene("public");
  await say(C.public);
  await p.evaluate(() => window.scrollTo(0, 0));
  await click(".role-chip >> nth=2", 5500);
  // the public view follows the lake picked at the top: show Zaghen, then back to Brateș
  await click('.lake-pill[data-lake="Zaghen"]', 3000);
  await click('.lake-pill[data-lake="Brateș"]', 500);
  await click(".role-chip >> nth=0", 600);
  // 8. impact (1:47)
  scene("impact");
  await say(C.impact);
  await click(".lw-imp", 400);
  await say(C.impact, 9000);
  await p.keyboard.press("Escape"); await wait(500);
  // 9. cost (1:59)
  scene("cost");
  await go(url("cost.html"), 300);
  await say(C.cost, 10000);
  // 10. any lake (2:10)
  scene("add-lake");
  await go(url("add-lake.html", "demo=1"), 300);
  await say(C.add, 15000);
  // 11. ask the lake (2:26)
  scene("ask");
  await go(url("index.html"), 300);
  await say(C.ask);
  await click(".lw-ask-btn", 800);
  const q = await point("#lwAskInput");
  await q.click(); await q.pressSequentially(LANG === "ro" ? "Cum a fost lacul în august?" : "How was the lake in August?", { delay: 70 });
  await p.keyboard.press("Enter");
  await wait(10000);
  // 12. close (2:45)
  scene("end");
  await go(url("present.html", "s=12"), 300);
  await say(C.end, 8000);
  await say("", 600);

  const video = p.video();
  await ctx.close();
  const webm = path.join(OUT, `lakewatch-demo-A17-${LANG}.webm`);
  await video.saveAs(webm);
  await video.delete();
  await browser.close();
  const total = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(JSON.stringify({ webm, seconds: Number(total), scenes: mark, errors }, null, 1));
  try {
    const mp4 = webm.replace(/\.webm$/, ".mp4");
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", webm, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "23", "-movflags", "+faststart", mp4]);
    console.log("mp4:", mp4);
  } catch (e) { console.log("no ffmpeg: kept the .webm only"); }
  if (errors.length) process.exitCode = 1;
})();
