// Step 22: save the monthly report as ready PDFs, one per language.
// Uses report.html with headless Chromium (Playwright). Then rebuild the bundle so the
// report page offers the files:  node pipeline/print_reports.js 2026-08 [en,ro,...] [brates,zaghen] && python pipeline/build_bundle.py
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const months = (process.argv[2] || "2026-08").split(",");
const langs = (process.argv[3] || "en,ro,el,hr,no,cs").split(",");
const lakes = (process.argv[4] || "brates,zaghen").split(",");

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const out = path.join(ROOT, "data", "reports");
  fs.mkdirSync(out, { recursive: true });
  for (const lake of lakes) for (const month of months) {
    for (const lang of langs) {
      await page.goto(`file://${path.join(ROOT, "report.html")}?lake=${lake}&month=${month}&lang=${lang}`);
      await page.waitForSelector("#page header");
      const file = path.join(out, `lakenexus-${lake}-${month}-${lang}.pdf`);
      await page.pdf({ path: file, format: "A4", printBackground: true, preferCSSPageSize: true });
      console.log(path.relative(ROOT, file), Math.round(fs.statSync(file).size / 1024) + " KB");
    }
  }
  await browser.close();
})();
