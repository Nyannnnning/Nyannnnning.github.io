import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const read = (name) => readFile(new URL(name, root), "utf8");
const scripts = ["main.js", "flow.js", "play.js"];
const [index, styles, readme, ...js] = await Promise.all(["index.html", "styles.css", "README.md", ...scripts].map(read));
const all = [index, styles, readme, ...js].join("\n");
const failures = [];
const need = (ok, message) => { if (!ok) failures.push(message); };

// Structure and links
const ids = [...index.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
for (const id of ["main", "top", "about", "research", "platform", "ai", "experience", "contact"]) need(ids.includes(id), `Missing section: ${id}`);
need(new Set(ids).size === ids.length, "Duplicate id");
const local = [...index.matchAll(/(?:href|src)="([^"]+)"/g), ...styles.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1]);
for (const target of [...local, "share.jpg"]) {
  if (/^https:/.test(target)) continue;
  if (target.startsWith("#")) need(ids.includes(target.slice(1)), `Broken internal link: ${target}`);
  else need(existsSync(new URL(target.split(/[?#]/, 1)[0], root)), `Missing local file: ${target}`);
}
for (const name of scripts) {
  try { execFileSync(process.execPath, ["--check", fileURLToPath(new URL(name, root))], { stdio: "pipe" }); }
  catch { failures.push(`Syntax error in ${name}`); }
}

// Release metadata
need(!/noindex/i.test(index), "Page is marked noindex");
for (const tag of ['rel="canonical"', 'property="og:title"', 'property="og:image"', 'name="description"']) need(index.includes(tag), `Missing metadata: ${tag}`);

// Phones, reduced motion, fallbacks
need(index.includes("width=device-width") && index.includes("viewport-fit=cover"), "Missing phone viewport");
for (const rule of ["(max-width: 1000px)", "(max-width: 900px)", "(max-width: 720px)", "(pointer: coarse)", "prefers-reduced-motion", "safe-area-inset-top", "hero-still.webp"]) need(styles.includes(rule), `Missing style rule: ${rule}`);
need(js[1].includes("prefers-reduced-motion") && js[1].includes("webglcontextlost"), "Hero animation is missing a fallback");

// Both languages
for (const m of index.matchAll(/data-zh(?:-aria)?="([^"]*)"/g)) need(/[\u4e00-\u9fff]/.test(m[1]), `Empty Chinese text: ${m[0]}`);

// Privacy
for (const p of [/\b(?:10|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d+\.\d+/, /(?:token|password|api[_-]?key)\s*=\s*["']/i, /[\w.+-]+@[\w-]+\.[a-z]{2,}/i]) need(!p.test(all), `Potential private value found: ${p}`);
const privateTerms = new URL("scripts/.private-terms.txt", root);
if (existsSync(privateTerms)) {
  const text = all.toLowerCase();
  for (const term of (await readFile(privateTerms, "utf8")).split(/\r?\n/).map((x) => x.trim().toLowerCase()).filter(Boolean)) {
    if (text.includes(term)) failures.push("Private term found (see local scripts/.private-terms.txt)");
  }
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("Site validation passed: links, metadata, phone rules, both languages and privacy.");
