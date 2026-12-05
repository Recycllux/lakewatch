// Pre-renders the English text of the JavaScript-built pages into their HTML, so search engines and
// answer engines that do not run JavaScript still read the content and follow the links.
// In the browser the page script replaces this copy on load (bar.replaceChildren / main.replaceChildren),
// in the visitor's language, so nothing is shown twice.
//
//   NODE_PATH=$(npm root -g) node pipeline/prerender_pages.js
//
// Run it after changing the texts (ui_text.py -> data/bundle.js). Offline: the network is refused.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PAGES = ['roadmap.html', 'wfd.html', 'authority.html', 'cost.html', 'new-lake.html'];
const TARGETS = [['bar', '<div class="bar" id="bar">', '</div>'], ['main', '<main id="main">', '</main>']];

(async () => {
  const b = await chromium.launch();
  for (const f of PAGES) {
    const file = path.join(ROOT, f);
    // render from a copy with the targets emptied, so a previous pre-render never leaks into the new one
    const html = fs.readFileSync(file, 'utf8');
    const clean = TARGETS.reduce((h, [id, open, close]) => h.replace(new RegExp(`(${esc(open)})<!--pre-->[\\s\\S]*?<!--/pre-->(${esc(close)})`), '$1$2'), html);
    const tmp = path.join(ROOT, `.prerender-${f}`);
    fs.writeFileSync(tmp, clean);
    const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } });
    await ctx.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
    await ctx.route(/^(?!file:|data:|blob:).*/, r => r.abort());
    const p = await ctx.newPage();
    await p.goto('file://' + tmp + '?lang=en'); await p.waitForTimeout(800);
    const parts = await p.evaluate(ids => Object.fromEntries(ids.map(id => {
      const e = document.getElementById(id).cloneNode(true);
      e.querySelectorAll('[id]').forEach(x => x.removeAttribute('id'));   // the live render owns the ids
      e.querySelectorAll('select,input,button,textarea').forEach(x => x.remove()); // controls only work with JS
      e.querySelectorAll('a[href]').forEach(a => a.setAttribute('href', a.getAttribute('href').replace(/^\.prerender-/, '').replace(/[?]lang=en$/, '')));
      return [id, e.innerHTML];
    })), TARGETS.map(t => t[0]));
    await ctx.close();
    fs.unlinkSync(tmp);
    let out = clean;
    for (const [id, open, close] of TARGETS) {
      if (!out.includes(open + close)) throw new Error(`${f}: no empty ${id} target`);
      out = out.replace(open + close, () => open + `<!--pre-->${parts[id]}<!--/pre-->` + close);
    }
    fs.writeFileSync(file, out);
    console.log(f, Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, v.length])));
  }
  await b.close();
})();

function esc(s) { return s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'); }
