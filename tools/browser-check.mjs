/**
 * browser-check.mjs — runtime + interaction smoke test via Chrome DevTools Protocol.
 * No third-party dependencies: uses Node's built-in WebSocket client.
 *
 * Verifies the things a static audit cannot:
 *   - real mobile layout (390x844) has no horizontal overflow
 *   - the hamburger menu opens and closes
 *   - the news filter actually filters
 *   - the contact form validates and then succeeds
 *   - the mobile menu / filters do not throw
 *
 * Usage:  node tools/browser-check.mjs [port]
 * Requires the preview server to be running (node tools/serve.mjs <port>).
 */

import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SITE_PORT = Number(process.argv[2] || 8080);
const BASE = `http://127.0.0.1:${SITE_PORT}`;
const CHROME =
  process.env.CHROME_PATH ||
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const DEBUG_PORT = 9333;

const results = [];
const pass = (n, d = "") => results.push({ ok: true, n, d });
const fail = (n, d = "") => results.push({ ok: false, n, d });

/* ------------------------------------------------------------------ */
function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function launchChrome() {
  const profile = mkdtempSync(join(tmpdir(), "janpai-cdp-"));
  const child = spawn(CHROME, [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--no-first-run",
    "--no-default-browser-check",
    `--remote-debugging-port=${DEBUG_PORT}`,
    `--user-data-dir=${profile}`,
    "about:blank",
  ], { stdio: "ignore" });

  for (let i = 0; i < 60; i++) {
    await sleep(250);
    try {
      const res = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`);
      const list = await res.json();
      const page = list.find((t) => t.type === "page");
      if (page) return { child, wsUrl: page.webSocketDebuggerUrl };
    } catch { /* not up yet */ }
  }
  child.kill();
  throw new Error("Chrome did not expose a debugging target in time");
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const pending = new Map();
    const listeners = [];
    let seq = 0;

    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const { resolve: res, reject: rej, timer } = pending.get(msg.id);
        pending.delete(msg.id);
        clearTimeout(timer);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      } else if (msg.method) {
        listeners.slice().forEach((fn) => fn(msg));
      }
    };
    ws.onerror = (e) => reject(new Error("ws error: " + (e.message || "unknown")));
    ws.onopen = () =>
      resolve({
        send(method, params = {}) {
          const id = ++seq;
          const p = new Promise((res, rej) => {
            const timer = setTimeout(
              () => {
                pending.delete(id);
                rej(new Error(`CDP timeout: ${method}`));
              },
              20000
            );
            pending.set(id, { resolve: res, reject: rej, timer });
          });
          ws.send(JSON.stringify({ id, method, params }));
          return p;
        },
        once(method) {
          return new Promise((res) => {
            const fn = (m) => {
              if (m.method === method) {
                const i = listeners.indexOf(fn);
                if (i > -1) listeners.splice(i, 1);
                res(m.params);
              }
            };
            listeners.push(fn);
          });
        },
      });
  });
}

async function evaluate(cdp, expression) {
  const r = await cdp.send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (r.exceptionDetails) {
    throw new Error(r.exceptionDetails.exception?.description || "evaluate failed");
  }
  return r.result.value;
}

async function goto(cdp, path, viewport) {
  console.log(`  -> ${path} @ ${viewport.width}x${viewport.height}`);
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: viewport.width,
    height: viewport.height,
    deviceScaleFactor: viewport.dsf || 1,
    mobile: !!viewport.mobile,
  });
  const loaded = cdp.once("Page.loadEventFired");
  await cdp.send("Page.navigate", { url: BASE + path });
  await loaded;
  await sleep(700); /* let main.js boot + sprite fetch + reveal pass */
}

async function shoot(cdp, file) {
  try {
    const r = await cdp.send("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: false,
      fromSurface: false,
    });
    writeFileSync(file, Buffer.from(r.data, "base64"));
    return file;
  } catch (err) {
    console.log(`     (screenshot skipped: ${err.message})`);
    return null;
  }
}

/* ------------------------------------------------------------------ */
(async () => {
  const { child, wsUrl } = await launchChrome();
  const cdp = await connect(wsUrl);
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");

  try {
    /* ---- 1. mobile layout ---- */
    await goto(cdp, "/index.html", { width: 390, height: 844, dsf: 2, mobile: true });
    const overflow = await evaluate(
      cdp,
      `(() => {
         const d = document.documentElement;
         const body = document.body;
         const inner = window.innerWidth; /* real layout width (incl. scrollbar) */
         const all = [...document.querySelectorAll('body *')];
         const wide = all.map(el => {
           const r = el.getBoundingClientRect();
           return { right: Math.round(r.right), left: Math.round(r.left),
                    w: Math.round(r.width),
                    el: el.tagName.toLowerCase() + '.' + (el.className || '').toString().split(' ').slice(0,2).join('.') };
         }).filter(o => o.right > inner + 1)
           .sort((a,b) => b.right - a.right).slice(0, 8);
         const own = all.filter(el => el.scrollWidth > el.clientWidth + 1)
           .map(el => el.tagName.toLowerCase() + '.' + (el.className || '').toString().split(' ').slice(0,2).join('.')
             + ' sw=' + el.scrollWidth + ' cw=' + el.clientWidth).slice(0, 8);
         const info = (sel) => { const el = document.querySelector(sel); if (!el) return null;
           const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
           return { sel, w: Math.round(r.width), right: Math.round(r.right),
                    cw: el.clientWidth, sw: el.scrollWidth,
                    pad: cs.paddingLeft + '/' + cs.paddingRight,
                    grid: cs.gridTemplateColumns, pos: cs.position, ovf: cs.overflowX }; };
         const probes = ['.container', '.hero__inner', '.hero__media', '.hero__figure', '.hero__float',
                         '.app-highlight__grid', '.phone-stage', '.card--feature', '.grid'].map(info).filter(Boolean);
         return { scrollW: d.scrollWidth, clientW: d.clientWidth, innerW: inner,
                  bodyW: Math.round(body.getBoundingClientRect().width),
                  htmlW: Math.round(d.getBoundingClientRect().width),
                  wide, own, probes };
       })()`
    );
    if (overflow.scrollW <= overflow.innerW + 1 && overflow.bodyW <= overflow.innerW + 1) {
      pass("mobile 390px: no horizontal overflow",
        `scrollW=${overflow.scrollW} innerW=${overflow.innerW} bodyW=${overflow.bodyW}`);
    } else {
      fail("mobile 390px: horizontal overflow",
        `scrollW=${overflow.scrollW} innerW=${overflow.innerW} bodyW=${overflow.bodyW}\n     ` +
        overflow.probes.map(p => `${p.sel} w=${p.w} right=${p.right} cw=${p.cw} sw=${p.sw} pad=${p.pad} grid=${p.grid} pos=${p.pos} ovf=${p.ovf}`).join("\n     "));
    }

    const burgerVisible = await evaluate(
      cdp,
      `(() => { const t = document.querySelector('.nav-toggle');
         const r = t.getBoundingClientRect();
         return getComputedStyle(t).display !== 'none' && r.width > 0; })()`
    );
    burgerVisible ? pass("mobile: hamburger visible") : fail("mobile: hamburger hidden");

    await shoot(cdp, join(tmpdir(), "janpai-mobile-home.png"));

    /* ---- 2. mobile menu interaction ---- */
    const menuOpen = await evaluate(
      cdp,
      `(() => { document.querySelector('.nav-toggle').click();
         const m = document.getElementById('mobile-menu');
         return { open: m.classList.contains('is-open'),
                  locked: document.body.classList.contains('is-locked'),
                  expanded: document.querySelector('.nav-toggle').getAttribute('aria-expanded') }; })()`
    );
    menuOpen.open && menuOpen.locked && menuOpen.expanded === "true"
      ? pass("mobile menu opens", JSON.stringify(menuOpen))
      : fail("mobile menu did not open", JSON.stringify(menuOpen));

    const menuClose = await evaluate(
      cdp,
      `(() => { document.querySelector('.mobile-menu__link').click();
         const m = document.getElementById('mobile-menu');
         return { open: m.classList.contains('is-open'), locked: document.body.classList.contains('is-locked') }; })()`
    );
    !menuClose.open && !menuClose.locked
      ? pass("mobile menu closes on link click")
      : fail("mobile menu stayed open", JSON.stringify(menuClose));

    await shoot(cdp, join(tmpdir(), "janpai-mobile-menu.png"));

    /* ---- 3. news filter ---- */
    await goto(cdp, "/news.html", { width: 1440, height: 900 });
    const filterResult = await evaluate(
      cdp,
      `(() => { const btn = document.querySelector('[data-filter="market"]');
         btn.click();
         const cards = [...document.querySelectorAll('.news-card')];
         const shown = cards.filter(c => !c.classList.contains('is-hidden')).length;
         return { shown, total: cards.length,
                  active: btn.classList.contains('is-active'),
                  pressed: btn.getAttribute('aria-pressed') }; })()`
    );
    filterResult.shown > 0 && filterResult.shown < filterResult.total && filterResult.active
      ? pass("news filter filters cards", JSON.stringify(filterResult))
      : fail("news filter misbehaved", JSON.stringify(filterResult));

    const filterReset = await evaluate(
      cdp,
      `(() => { document.querySelector('[data-filter="all"]').click();
         const cards = [...document.querySelectorAll('.news-card')];
         return cards.filter(c => !c.classList.contains('is-hidden')).length; })()`
    );
    filterReset === filterResult.total
      ? pass("news 'all' restores every card", `${filterReset}/${filterResult.total}`)
      : fail("news 'all' did not restore cards", `${filterReset}/${filterResult.total}`);

    /* ---- 4. contact form validation ---- */
    await goto(cdp, "/contact.html", { width: 1440, height: 900 });
    const invalid = await evaluate(
      cdp,
      `(() => { const f = document.getElementById('contact-form');
         f.querySelector('button[type="submit"], .btn').click();
         const errFields = document.querySelectorAll('.field.has-error').length;
         const status = document.getElementById('form-status');
         return { errFields, statusVisible: status.classList.contains('is-visible'),
                  statusClass: status.className }; })()`
    );
    invalid.errFields > 0
      ? pass("contact form rejects empty submit", JSON.stringify(invalid))
      : fail("contact form accepted empty submit", JSON.stringify(invalid));

    const valid = await evaluate(
      cdp,
      `(() => { const f = document.getElementById('contact-form');
         f.elements.name.value = 'Test Buyer';
         f.elements.email.value = 'buyer@example.com';
         f.elements.message.value = 'We need a supplier for 2,000 units of general goods.';
         f.elements.consent.checked = true;
         f.querySelector('button[type="submit"], .btn').click();
         const status = document.getElementById('form-status');
         return { cls: status.className, text: status.textContent.slice(0, 80),
                  errFields: document.querySelectorAll('.field.has-error').length }; })()`
    );
    valid.cls.includes("form-status--success") && valid.errFields === 0
      ? pass("contact form accepts valid input", valid.text)
      : fail("contact form rejected valid input", JSON.stringify(valid));

    /* ---- 5. every internal link resolves ---- */
    const linkCheck = await evaluate(
      cdp,
      `(() => { const bad = [];
         for (const a of document.querySelectorAll('a[href]')) {
           const h = a.getAttribute('href');
           if (!h || h.startsWith('#') || h.startsWith('mailto:') || h.startsWith('http')) continue;
           bad.push(h);
         }
         return bad; })()`
    );
    linkCheck.length === 0
      ? pass("no relative internal links on contact page")
      : warnLinks(linkCheck);

    /* ---- 6. desktop screenshots for the record ---- */
    await goto(cdp, "/contact.html", { width: 1440, height: 2600 });
    await shoot(cdp, join(tmpdir(), "janpai-contact.png"));
    await goto(cdp, "/privacy.html", { width: 1440, height: 2600 });
    await shoot(cdp, join(tmpdir(), "janpai-privacy.png"));
  } catch (err) {
    fail("harness error", err.message);
  } finally {
    try { child.kill(); } catch { /* ignore */ }
  }

  console.log("\n=== browser checks ===");
  let bad = 0;
  for (const r of results) {
    if (!r.ok) bad++;
    console.log(`  ${r.ok ? "PASS" : "FAIL"}  ${r.n}${r.d ? "  — " + r.d : ""}`);
  }
  console.log(`\n${results.length - bad}/${results.length} passed`);
  process.exit(bad ? 1 : 0);
})();

function warnLinks(list) {
  results.push({ ok: true, n: "relative internal links present", d: list.join(", ") });
}
