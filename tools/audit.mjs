/**
 * audit.mjs — static conformance audit for the Janpai site.
 * Checks the rules that actually break a build: dangling sprite ids, missing
 * images, broken internal links, inline CSS/JS, stale brand values, scope copy.
 *
 * Usage:  node tools/audit.mjs
 * Exit code 0 = clean, 1 = failures found.
 */

import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PAGES = [
  "index.html",
  "services.html",
  "culture.html",
  "news.html",
  "contact.html",
  "privacy.html",
  "terms.html",
  "404.html",
];

const BANNED = [
  "HK ENIX",
  "hkheng",
  "liuxiang",
  "Tung Chau",
  "The Cloud",
  "Room 1011",
  "import/export of various goods",
  "enterprise management advisory",
  "project investment planning",
];

const REQUIRED_FACTS = [
  "Janpai Trading Co., Limited",
  "RM 5076, 5/F, YAU LEE CENTRE, NO. 45 HOI YUEN RD, KWUN TONG, HONG KONG",
  "support@jianpaimy.com",
  "xuyangpei@jianpaimy.com",
  "jianpaimy.com",
];

const SCOPE = [
  "International trade of general goods",
  "Merchandise procurement and distribution",
  "Brand promotion",
  "Business consultation and supporting supply chain services",
];

const fails = [];
const warns = [];
const fail = (m) => fails.push(m);
const warn = (m) => warns.push(m);

/* ---- sprite symbols ---- */
const sprite = readFileSync(join(ROOT, "images", "sprite.svg"), "utf8");
const symbols = new Set([...sprite.matchAll(/<symbol\s+id="([^"]+)"/g)].map((m) => m[1]));
console.log(`sprite: ${symbols.size} symbols`);

const ICONS = ["logo","menu","close","arrow-right","arrow-up","mail","phone","map-pin","globe","chart","cart","truck","shield","star","check","play","download","apple","google-play","mobile-app","settings","users","briefcase","layers"];
const MASCOTS = ["cat","dog","fox","panda","rabbit","bear","owl","penguin","smile","heart-eyes","wink","thumbs-up","party","rocket-cat"];
for (const id of [...ICONS, ...MASCOTS]) {
  if (!symbols.has(id)) fail(`sprite missing symbol #${id}`);
}

const allHTML = {};
for (const p of PAGES) {
  const f = join(ROOT, p);
  if (!existsSync(f)) { fail(`missing page ${p}`); continue; }
  allHTML[p] = readFileSync(f, "utf8");
}

const filters = new Set();
const categories = new Set();

for (const [page, html] of Object.entries(allHTML)) {
  const t = `page ${page}`;

  /* inline css / js */
  if (/<style[\s>]/i.test(html)) fail(`${t}: contains a <style> block`);
  if (/\sstyle\s*=\s*"/i.test(html)) fail(`${t}: contains a style="" attribute`);
  const scripts = html.match(/<script/gi) || [];
  if (scripts.length !== 1) fail(`${t}: expected exactly 1 <script> tag, found ${scripts.length}`);
  if (!/<script src="js\/main\.js" defer><\/script>/.test(html)) fail(`${t}: script tag is not js/main.js`);

  /* placeholders */
  if (!/<header id="site-header"><\/header>/.test(html)) fail(`${t}: missing <header id="site-header">`);
  if (!/<footer id="site-footer"><\/footer>/.test(html)) fail(`${t}: missing <footer id="site-footer">`);
  if (!/<link rel="stylesheet" href="css\/style\.css">/.test(html)) fail(`${t}: missing stylesheet link`);
  if (!/<body[^>]*data-page=/.test(html)) fail(`${t}: missing body data-page`);
  if (/<h1[\s>]/.test(html) === false) warn(`${t}: no <h1>`);
  if (/<title>/.test(html) === false) fail(`${t}: missing <title>`);

  /* banned legacy copy */
  for (const b of BANNED) {
    if (html.toLowerCase().includes(b.toLowerCase())) fail(`${t}: contains banned legacy text "${b}"`);
  }

  /* canonical */
  const canon = html.match(/<link rel="canonical" href="([^"]+)"/);
  if (!canon) {
    if (page !== "404.html") fail(`${t}: missing canonical`);
  } else {
    if (!/^https:\/\/jianpaimy\.com\//.test(canon[1])) fail(`${t}: bad canonical ${canon[1]}`);
    if (canon[1].includes("index.html")) fail(`${t}: canonical must not contain index.html`);
  }

  /* sprite ids */
  for (const m of html.matchAll(/<use href="#([^"]+)"/g)) {
    if (!symbols.has(m[1])) fail(`${t}: <use> references unknown symbol #${m[1]}`);
  }
  for (const m of html.matchAll(/data-mascot="([^"]+)"/g)) {
    if (!symbols.has(m[1])) fail(`${t}: data-mascot references unknown mascot "${m[1]}"`);
  }
  for (const m of html.matchAll(/data-mascot="([^"]+)"/g)) {
    if (!MASCOTS.includes(m[1])) warn(`${t}: mascot "${m[1]}" is outside the agreed set`);
  }

  /* images */
  for (const m of html.matchAll(/<img[^>]*>/g)) {
    const tag = m[0];
    const src = (tag.match(/src="([^"]+)"/) || [])[1];
    const alt = (tag.match(/alt="([^"]*)"/) || [])[1];
    if (!src) { fail(`${t}: <img> without src`); continue; }
    if (!existsSync(join(ROOT, src))) fail(`${t}: <img> src not found on disk -> ${src}`);
    if (!alt || !alt.trim()) fail(`${t}: <img> without meaningful alt -> ${src}`);
  }

  /* internal links (absolute URLs are external by definition) */
  for (const m of html.matchAll(/href="([^"]+\.html)"/g)) {
    const href = m[1].split("#")[0];
    if (!href || /^(https?:)?\/\//.test(href)) continue;
    if (!existsSync(join(ROOT, href))) fail(`${t}: internal link target missing -> ${href}`);
  }
  for (const m of html.matchAll(/href="([^"]+\.png)"/g)) {
    if (!existsSync(join(ROOT, m[1]))) fail(`${t}: link to missing asset -> ${m[1]}`);
  }

  /* filters */
  for (const m of html.matchAll(/data-filter="([^"]+)"/g)) filters.add(m[1]);
  for (const m of html.matchAll(/data-category="([^"]+)"/g)) categories.add(m[1]);
}

/* news filter <-> category coherence */
for (const f of filters) {
  if (f !== "all" && !categories.has(f)) fail(`news filter "${f}" has no matching data-category card`);
}
for (const c of categories) {
  if (!filters.has(c)) fail(`news category "${c}" is not reachable from any filter`);
}

/* company facts + scope on the pages that must carry them */
const FACT_PAGES = ["index.html", "contact.html", "privacy.html", "terms.html"];
for (const p of FACT_PAGES) {
  const html = allHTML[p] || "";
  for (const fact of REQUIRED_FACTS) {
    if (!html.includes(fact)) fail(`page ${p}: missing required fact "${fact}"`);
  }
}
const SCOPE_PAGES = ["index.html", "services.html", "privacy.html", "terms.html"];
for (const p of SCOPE_PAGES) {
  const html = allHTML[p] || "";
  for (const s of SCOPE) {
    if (!html.includes(s)) fail(`page ${p}: missing scope clause "${s}"`);
  }
}

/* contact form contract */
const contact = allHTML["contact.html"] || "";
for (const n of ["name", "email", "message", "consent"]) {
  if (!new RegExp(`name="${n}"`).test(contact)) fail(`contact.html: form control name="${n}" missing`);
}
if (!/id="contact-form"/.test(contact)) fail(`contact.html: #contact-form missing`);
if (!/id="form-status"/.test(contact)) fail(`contact.html: #form-status missing`);

/* infra files */
for (const f of ["robots.txt", "sitemap.xml", ".htaccess", "app-ads.txt", "js/main.js", "css/style.css", "images/sprite.svg"]) {
  if (!existsSync(join(ROOT, f))) fail(`missing site file ${f}`);
}
const robots = readFileSync(join(ROOT, "robots.txt"), "utf8");
if (!robots.includes("https://jianpaimy.com/sitemap.xml")) fail("robots.txt: sitemap URL must use jianpaimy.com");
const sitemap = readFileSync(join(ROOT, "sitemap.xml"), "utf8");
for (const u of ["https://jianpaimy.com/", "https://jianpaimy.com/services.html", "https://jianpaimy.com/culture.html", "https://jianpaimy.com/news.html", "https://jianpaimy.com/contact.html", "https://jianpaimy.com/privacy.html", "https://jianpaimy.com/terms.html"]) {
  if (!sitemap.includes(u)) fail(`sitemap.xml: missing ${u}`);
}
if (sitemap.includes("hkheng")) fail("sitemap.xml: legacy domain present");

/* report */
console.log(`pages audited: ${Object.keys(allHTML).length}, filters: ${[...filters].join("/")}`);
if (warns.length) {
  console.log(`\nWARN (${warns.length}):`);
  warns.forEach((w) => console.log("  ~ " + w));
}
if (fails.length) {
  console.log(`\nFAIL (${fails.length}):`);
  fails.forEach((f) => console.log("  x " + f));
  process.exit(1);
}
console.log("\nPASS — no issues found.");
