// Copies the website into mac-app/app and swaps the two CDN scripts for local copies, so the app works offline.
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, ".."), out = path.join(__dirname, "app");
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, "lib"), { recursive: true });
for (const f of ["index.html", "style.css", "config.js", "manifest.json", "engine.js", "graph.js", "tns-constants.js", "tns.js", "calc-link.js", "calc-ui.js", "mathedit.js", "mathbox.js", "app.js"])
  fs.copyFileSync(path.join(root, f), path.join(out, f));
fs.cpSync(path.join(root, "vendor"), path.join(out, "vendor"), { recursive: true });
fs.cpSync(path.join(root, "docs"), path.join(out, "docs"), { recursive: true });
const find = (pkg, rel) => {
  for (const base of [path.join(root, "node_modules"), path.join(__dirname, "node_modules")]) {
    const f = path.join(base, pkg, rel);
    if (fs.existsSync(f)) return f;
  }
  throw new Error("Missing " + pkg + ". Run `npm ci` in the repo root first.");
};
fs.copyFileSync(find("mathjs", "lib/browser/math.js"), path.join(out, "lib/math.js"));
fs.copyFileSync(find("algebrite", "dist/algebrite.bundle-for-browser.js"), path.join(out, "lib/algebrite.js"));
let html = fs.readFileSync(path.join(out, "index.html"), "utf8");
const before = html;
html = html.replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/mathjs@[\d.]+\/lib\/browser\/math\.js/, "lib/math.js")
  .replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/algebrite@[\d.]+\/dist\/algebrite\.bundle-for-browser\.js/, "lib/algebrite.js");
if (html === before || html.includes("cdn.jsdelivr.net")) throw new Error("CDN script tags not replaced in index.html");
fs.writeFileSync(path.join(out, "index.html"), html);
console.log("App files ready in", out);
