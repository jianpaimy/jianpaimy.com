/**
 * serve.mjs — tiny zero-dependency static server for local preview.
 * The site fetches images/sprite.svg at runtime, so it MUST be served
 * over http:// (opening index.html with file:// breaks the icon sprite).
 *
 * Usage:  node tools/serve.mjs [port]
 * Then open: http://127.0.0.1:8080/
 */

import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { join, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.argv[2] || 8080);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

const server = createServer(async (req, res) => {
  try {
    let path = decodeURIComponent((req.url || "/").split("?")[0]);
    if (path === "/" || path.endsWith("/")) path += "index.html";
    const safe = normalize(path).replace(/^([/\\])+/, "");
    let file = join(ROOT, safe);

    try {
      const s = await stat(file);
      if (s.isDirectory()) file = join(file, "index.html");
    } catch {
      res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
      res.end(
        `<!doctype html><meta charset="utf-8"><title>404</title>` +
          `<body style="font:16px system-ui;padding:40px">404 — ${safe} not found</body>`
      );
      return;
    }

    const body = await readFile(file);
    res.writeHead(200, {
      "Content-Type": TYPES[extname(file).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-cache",
    });
    res.end(body);
  } catch (err) {
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("500 " + err.message);
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Janpai site preview → http://127.0.0.1:${PORT}/`);
});
