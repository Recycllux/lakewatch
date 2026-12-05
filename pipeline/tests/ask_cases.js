// Questions for "Ask the lake" (assets/ask.js), run by test_dashboard.py with Node.
// Prints one JSON line per case: {q, lang, kind, text}. The Python test checks the kinds and the numbers.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const root = path.resolve(__dirname, "..", "..");
const ctx = { window: {}, console };
ctx.globalThis = ctx.window;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, "data", "bundle.js"), "utf8"), ctx);
vm.runInContext(fs.readFileSync(path.join(root, "assets", "ask.js"), "utf8").replace(/\(typeof window !== "undefined" \? window : globalThis\)\s*;?\s*$/, "(window);"), ctx);
const ask = ctx.window.LakeWatchAsk;
const D = ctx.window.LAKEWATCH_DATA;
const cases = JSON.parse(process.argv[2]);
cases.forEach(([lang, q]) => {
  const a = ask.answer(q, lang, D);
  const text = [].concat(a.paras || [], a.bullets || [], a.tail || [], a.sources || []).join(" | ");
  console.log(JSON.stringify({ q, lang, kind: a.kind, text }));
});
