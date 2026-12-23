/**
 * make-placeholders.mjs
 * ---------------------------------------------------------------------
 * Generates the site's placeholder imagery (images/*.png) with a tiny
 * dependency-free PNG encoder + a small software renderer.
 *
 * The output is deliberately brand-consistent: ink base, brand-red
 * geometry, soft industrial light. Every file is a drop-in placeholder
 * that can be replaced by real photography without touching the markup.
 *
 * Usage:  node tools/make-placeholders.mjs
 */

import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "..", "images");

/* ------------------------------------------------------------------ */
/* PNG encoder                                                         */
/* ------------------------------------------------------------------ */
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function encodePNG(w, h, rgb) {
  const stride = w * 3;
  const raw = Buffer.alloc((stride + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (stride + 1)] = 0; // filter: none
    rgb.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: truecolour
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/* ------------------------------------------------------------------ */
/* Micro renderer                                                      */
/* ------------------------------------------------------------------ */
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createCanvas(w, h, bg) {
  const buf = Buffer.alloc(w * h * 3);
  for (let i = 0; i < w * h; i++) {
    buf[i * 3] = bg[0];
    buf[i * 3 + 1] = bg[1];
    buf[i * 3 + 2] = bg[2];
  }
  return { w, h, buf };
}

function blend(cv, x, y, color, alpha) {
  if (alpha <= 0) return;
  /* Typed-array writes need integer indices — fractional coords are dropped silently. */
  x = Math.round(x);
  y = Math.round(y);
  if (x < 0 || y < 0 || x >= cv.w || y >= cv.h) return;
  const a = alpha > 1 ? 1 : alpha;
  const i = (y * cv.w + x) * 3;
  cv.buf[i] = Math.round(mix(cv.buf[i], color[0], a));
  cv.buf[i + 1] = Math.round(mix(cv.buf[i + 1], color[1], a));
  cv.buf[i + 2] = Math.round(mix(cv.buf[i + 2], color[2], a));
}

/* Diagonal gradient wash across the whole canvas */
function gradient(cv, c0, c1, angle = 0.6) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const span = Math.abs(dx) * cv.w + Math.abs(dy) * cv.h;
  for (let y = 0; y < cv.h; y++) {
    for (let x = 0; x < cv.w; x++) {
      const t = clamp((x * dx + y * dy) / span, 0, 1);
      blend(cv, x, y, [mix(c0[0], c1[0], t), mix(c0[1], c1[1], t), mix(c0[2], c1[2], t)], 1);
    }
  }
}

/* Soft radial glow */
function glow(cv, cx, cy, radius, color, strength = 1) {
  const x0 = Math.max(0, Math.floor(cx - radius));
  const x1 = Math.min(cv.w - 1, Math.ceil(cx + radius));
  const y0 = Math.max(0, Math.floor(cy - radius));
  const y1 = Math.min(cv.h - 1, Math.ceil(cy + radius));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const d = Math.hypot(x - cx, y - cy) / radius;
      if (d >= 1) continue;
      const a = (1 - d) * (1 - d) * strength;
      blend(cv, x, y, color, a);
    }
  }
}

/* Angled light band (parallelogram sweep) */
function band(cv, offset, width, color, alpha, shear = 0.35) {
  for (let y = 0; y < cv.h; y++) {
    const cx = offset + y * shear;
    for (let x = Math.floor(cx); x < cx + width; x++) {
      const edge = Math.min(x - cx, cx + width - x);
      const a = alpha * smooth(0, Math.min(width * 0.35, 40), edge);
      blend(cv, x, y, color, a);
    }
  }
}

function roundRect(cv, x, y, w, h, r, color, alpha) {
  const x0 = Math.round(x);
  const y0 = Math.round(y);
  const x1 = Math.round(x + w);
  const y1 = Math.round(y + h);
  const rr = Math.max(0, Math.min(r, Math.floor(Math.min(x1 - x0, y1 - y0) / 2)));
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const dx = Math.max(x0 + rr - xx, 0, xx - (x1 - rr - 1));
      const dy = Math.max(y0 + rr - yy, 0, yy - (y1 - rr - 1));
      const d = Math.hypot(dx, dy) - rr;
      if (d > 0) continue;
      /* rr === 0 => hard rectangle, full coverage inside the bounds */
      const a = rr <= 0 ? alpha : alpha * (1 - smooth(-1.5, 0, d));
      blend(cv, xx, yy, color, a);
    }
  }
}

function circle(cv, cx, cy, r, color, alpha, stroke = 0) {
  for (let y = Math.floor(cy - r - 2); y <= Math.ceil(cy + r + 2); y++) {
    for (let x = Math.floor(cx - r - 2); x <= Math.ceil(cx + r + 2); x++) {
      const d = Math.abs(Math.hypot(x - cx, y - cy) - r);
      if (stroke) {
        if (d > stroke) continue;
        blend(cv, x, y, color, alpha * (1 - smooth(stroke - 1, stroke, d)));
      } else {
        if (d > 0) continue;
        blend(cv, x, y, color, alpha * (1 - smooth(-1.5, 0, d - 0)));
      }
    }
  }
}

function vignette(cv, strength = 0.42) {
  const cx = cv.w / 2;
  const cy = cv.h / 2;
  const max = Math.hypot(cx, cy);
  for (let y = 0; y < cv.h; y++) {
    for (let x = 0; x < cv.w; x++) {
      const d = Math.hypot(x - cx, y - cy) / max;
      blend(cv, x, y, [0, 0, 0], Math.max(0, d - 0.35) * strength);
    }
  }
}

/* Light posterisation: cuts PNG entropy so smooth gradients stay small. */
function quantize(cv, step = 4) {
  for (let i = 0; i < cv.buf.length; i++) {
    const q = Math.round(cv.buf[i] / step) * step;
    cv.buf[i] = q > 255 ? 255 : q < 0 ? 0 : q; /* keep inside Uint8 range */
  }
}

function grain(cv, rnd, amount = 6) {
  /* Block noise (2x2) keeps the PNG compressible while still killing banding. */
  const bw = Math.ceil(cv.w / 2);
  const bh = Math.ceil(cv.h / 2);
  for (let by = 0; by < bh; by++) {
    for (let bx = 0; bx < bw; bx++) {
      const n = (rnd() - 0.5) * amount;
      for (let y = by * 2; y < by * 2 + 2 && y < cv.h; y++) {
        for (let x = bx * 2; x < bx * 2 + 2 && x < cv.w; x++) {
          const i = (y * cv.w + x) * 3;
          cv.buf[i] = clamp(cv.buf[i] + n, 0, 255);
          cv.buf[i + 1] = clamp(cv.buf[i + 1] + n, 0, 255);
          cv.buf[i + 2] = clamp(cv.buf[i + 2] + n, 0, 255);
        }
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Palette (mirrors css/style.css tokens)                             */
/* ------------------------------------------------------------------ */
const INK = [11, 14, 19];
const INK3 = [30, 38, 48];
const INK4 = [43, 53, 66];
const BRAND = [217, 43, 33];
const HOT = [239, 83, 52];
const GOLD = [240, 160, 60];
const PAPER = [244, 246, 249];
const LINE = [226, 230, 236];

/* ------------------------------------------------------------------ */
/* Scenes                                                              */
/* ------------------------------------------------------------------ */
function sceneHero(w, h, seed) {
  const cv = createCanvas(w, h, INK);
  const rnd = mulberry32(seed);
  gradient(cv, INK, [24, 31, 41], 0.8);
  glow(cv, w * 0.78, h * 0.2, Math.max(w, h) * 0.55, BRAND, 0.5);
  glow(cv, w * 0.12, h * 0.92, Math.max(w, h) * 0.5, [27, 110, 243], 0.16);
  for (let i = 0; i < 7; i++) {
    band(cv, -w + rnd() * w * 1.4, 40 + rnd() * 120, [255, 255, 255], 0.035 + rnd() * 0.04, 0.28);
  }
  /* container-stack motif */
  const baseY = h * 0.78;
  const cols = [BRAND, INK4, HOT, INK4, GOLD, INK4];
  let x = w * 0.08;
  let i = 0;
  while (x < w * 0.92) {
    const bw = w * 0.12 + rnd() * w * 0.03;
    const bh = h * 0.05 + rnd() * h * 0.02;
    const rows = 1 + Math.floor(rnd() * 3);
    for (let r = 0; r < rows; r++) {
      roundRect(cv, x, baseY - (r + 1) * bh, bw, bh - 6, 4, cols[i % cols.length], 0.92);
      roundRect(cv, x + 6, baseY - (r + 1) * bh + 6, bw - 12, 3, 2, [255, 255, 255], 0.16);
    }
    x += bw + w * 0.012;
    i++;
  }
  /* horizon glow */
  glow(cv, w * 0.5, baseY, w * 0.55, GOLD, 0.12);
  vignette(cv, 0.5);
  grain(cv, rnd, 5);
  return cv;
}

function sceneCard(w, h, seed, hue) {
  const cv = createCanvas(w, h, INK3);
  const rnd = mulberry32(seed);
  const accents = [
    [BRAND, HOT],
    [[27, 110, 243], [90, 160, 255]],
    [[240, 160, 60], BRAND],
    [[20, 133, 90], [80, 190, 140]],
    [[124, 58, 237], [196, 140, 255]],
    [[0, 132, 137], [80, 200, 200]],
  ][hue % 6];
  gradient(cv, INK, INK4, 0.5 + (hue % 3) * 0.25);
  glow(cv, w * (0.25 + (hue % 4) * 0.18), h * (0.3 + (hue % 3) * 0.15), Math.max(w, h) * 0.6, accents[0], 0.42);
  for (let i = 0; i < 4; i++) {
    band(cv, -w + rnd() * w, 60 + rnd() * 160, accents[1], 0.06 + rnd() * 0.05, 0.2 + rnd() * 0.3);
  }
  circle(cv, w * 0.78, h * 0.68, Math.min(w, h) * 0.24, [255, 255, 255], 0.05, 6);
  circle(cv, w * 0.78, h * 0.68, Math.min(w, h) * 0.32, [255, 255, 255], 0.035, 3);
  vignette(cv, 0.4);
  grain(cv, rnd, 5);
  return cv;
}

function sceneUI(w, h, seed) {
  const cv = createCanvas(w, h, PAPER);
  const rnd = mulberry32(seed);
  roundRect(cv, 0, 0, w, h * 0.16, 0, INK, 1);
  glow(cv, w * 0.85, h * 0.08, w * 0.35, BRAND, 0.45);
  for (let i = 0; i < 4; i++) {
    roundRect(cv, w * 0.05, h * 0.045 + i * 0.035 * h, w * (0.22 - i * 0.03), h * 0.022, 6, [255, 255, 255], 0.85);
  }
  /* sidebar */
  roundRect(cv, w * 0.03, h * 0.21, w * 0.2, h * 0.72, 12, [255, 255, 255], 1);
  for (let i = 0; i < 6; i++) {
    roundRect(cv, w * 0.05, h * 0.25 + i * h * 0.1, w * (i === seed % 6 ? 0.14 : 0.1), h * 0.03, 6,
      i === seed % 6 ? BRAND : LINE, i === seed % 6 ? 0.9 : 1);
  }
  /* data cards */
  for (let i = 0; i < 3; i++) {
    const cx = w * 0.27 + i * w * 0.23;
    roundRect(cv, cx, h * 0.21, w * 0.2, h * 0.16, 12, [255, 255, 255], 1);
    roundRect(cv, cx + w * 0.02, h * 0.245, w * 0.1, h * 0.022, 4, LINE, 1);
    roundRect(cv, cx + w * 0.02, h * 0.29, w * 0.15, h * 0.05, 4, i === 0 ? BRAND : INK4, 0.92);
  }
  /* chart */
  roundRect(cv, w * 0.27, h * 0.4, w * 0.68, h * 0.53, 12, [255, 255, 255], 1);
  const pts = 26;
  for (let i = 0; i < pts; i++) {
    const bx = w * 0.31 + (i * w * 0.6) / pts;
    const bh = (0.06 + rnd() * 0.3) * h * 0.4;
    roundRect(cv, bx, h * 0.87 - bh, w * 0.016, bh, 3, i % 4 === 0 ? BRAND : INK4, 0.92);
  }
  grain(cv, rnd, 3);
  return cv;
}

function scenePortrait(w, h, seed) {
  const cv = createCanvas(w, h, INK);
  const rnd = mulberry32(seed);
  gradient(cv, INK, [28, 36, 47], 1.2);
  glow(cv, w * 0.5, h * 0.32, w * 0.9, BRAND, 0.4);
  glow(cv, w * 0.5, h * 0.9, w * 0.7, [27, 110, 243], 0.16);
  for (let i = 0; i < 5; i++) {
    band(cv, -w + rnd() * w, 30 + rnd() * 90, [255, 255, 255], 0.04, 0.5);
  }
  circle(cv, w * 0.5, h * 0.42, w * 0.28, [255, 255, 255], 0.07, 8);
  circle(cv, w * 0.5, h * 0.42, w * 0.34, [255, 255, 255], 0.04, 3);
  vignette(cv, 0.45);
  grain(cv, rnd, 5);
  return cv;
}

function sceneMap(w, h) {
  const cv = createCanvas(w, h, [232, 235, 240]);
  /* water + land blocks */
  roundRect(cv, 0, 0, w * 0.36, h, 0, [206, 219, 232], 1);
  roundRect(cv, w * 0.42, h * 0.06, w * 0.52, h * 0.3, 8, [222, 228, 235], 1);
  roundRect(cv, w * 0.5, h * 0.44, w * 0.44, h * 0.48, 8, [225, 230, 236], 1);
  /* street grid */
  for (let x = 0; x < w; x += Math.round(w / 26)) {
    for (let y = 0; y < h; y++) blend(cv, x, y, [255, 255, 255], 0.75);
  }
  for (let y = 0; y < h; y += Math.round(h / 10)) {
    for (let x = 0; x < w; x++) blend(cv, x, y, [255, 255, 255], 0.75);
  }
  /* arterial roads */
  for (let y = 0; y < h; y++) blend(cv, Math.round(w * 0.68), y, [246, 198, 120], 0.9);
  for (let x = 0; x < w; x++) blend(cv, x, Math.round(h * 0.52), [246, 198, 120], 0.9);
  /* pin */
  circle(cv, w * 0.68, h * 0.52, 46, BRAND, 0.16);
  circle(cv, w * 0.68, h * 0.52, 26, BRAND, 0.9);
  circle(cv, w * 0.68, h * 0.52, 11, [255, 255, 255], 1);
  return cv;
}

function sceneTeam(w, h, seed) {
  const cv = createCanvas(w, h, INK3);
  const rnd = mulberry32(seed);
  gradient(cv, [18, 24, 32], [38, 47, 60], 0.4);
  glow(cv, w * 0.2, h * 0.3, w * 0.5, BRAND, 0.32);
  glow(cv, w * 0.82, h * 0.75, w * 0.45, [27, 110, 243], 0.18);
  /* abstract people row */
  const n = 5;
  for (let i = 0; i < n; i++) {
    const cx = (w / (n + 1)) * (i + 1);
    const r = h * 0.16;
    circle(cv, cx, h * 0.42, r, [255, 255, 255], 0.06);
    circle(cv, cx, h * 0.42, r * 0.55, [255, 255, 255], 0.1);
    roundRect(cv, cx - r * 0.9, h * 0.58, r * 1.8, h * 0.34, r * 0.6, [255, 255, 255], 0.07);
  }
  for (let i = 0; i < 5; i++) band(cv, -w + rnd() * w, 40 + rnd() * 120, [255, 255, 255], 0.03, 0.3);
  vignette(cv, 0.4);
  grain(cv, rnd, 5);
  return cv;
}

/* ------------------------------------------------------------------ */
/* Build                                                               */
/* ------------------------------------------------------------------ */
const JOBS = [
  ["hero.png", 1500, 1100, (w, h) => sceneHero(w, h, 7)],
  ["app-phone.png", 820, 1420, (w, h) => scenePortrait(w, h, 21)],
  ["app-1.png", 1100, 740, (w, h) => sceneUI(w, h, 3)],
  ["app-2.png", 1100, 740, (w, h) => sceneUI(w, h, 9)],
  ["news-1.png", 1000, 620, (w, h) => sceneCard(w, h, 101, 0)],
  ["news-2.png", 1000, 620, (w, h) => sceneCard(w, h, 102, 1)],
  ["news-3.png", 1000, 620, (w, h) => sceneCard(w, h, 103, 2)],
  ["news-4.png", 1000, 620, (w, h) => sceneCard(w, h, 104, 3)],
  ["news-5.png", 1000, 620, (w, h) => sceneCard(w, h, 105, 4)],
  ["news-6.png", 1000, 620, (w, h) => sceneCard(w, h, 106, 5)],
  ["news-7.png", 1000, 620, (w, h) => sceneCard(w, h, 107, 0)],
  ["news-8.png", 1000, 620, (w, h) => sceneCard(w, h, 108, 3)],
  ["map.png", 1400, 620, (w, h) => sceneMap(w, h)],
  ["culture-1.png", 1100, 740, (w, h) => sceneTeam(w, h, 31)],
  ["culture-2.png", 1100, 740, (w, h) => sceneCard(w, h, 32, 5)],
  ["team.png", 1300, 740, (w, h) => sceneTeam(w, h, 41)],
];

mkdirSync(OUT, { recursive: true });
let total = 0;
for (const [name, w, h, fn] of JOBS) {
  const cv = fn(w, h);
  if (name !== "map.png") quantize(cv, 4);
  const png = encodePNG(cv.w, cv.h, cv.buf);
  writeFileSync(join(OUT, name), png);
  total += png.length;
  console.log(`  ${name.padEnd(16)} ${w}x${h}  ${(png.length / 1024).toFixed(1)} KB`);
}
console.log(`\nDone: ${JOBS.length} images, ${(total / 1024).toFixed(1)} KB total -> ${OUT}`);
