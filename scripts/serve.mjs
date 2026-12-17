// Serve the production build locally, both at the root and under a GitHub
// Pages-style project path, so the browser tests can check both.
//   node scripts/serve.mjs [port]
// Then open http://localhost:4173/ or http://localhost:4173/ontario-food-lab/
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";

const root = resolve("dist");
const port = Number(process.argv[2] ?? process.env.PORT ?? 4173);
const prefixes = ["/ontario-food-lab/", "/ontario-food-system-resilience-monitoring/"];
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json", ".csv": "text/csv" };

createServer(async (req, res) => {
  let path = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
  for (const p of prefixes) if (path.startsWith(p)) path = "/" + path.slice(p.length);
  if (prefixes.some((p) => path === p.slice(0, -1))) path = "/";
  if (path.endsWith("/")) path += "index.html";
  const file = normalize(join(root, path));
  if (!file.startsWith(root)) {
    res.writeHead(403).end();
    return;
  }
  try {
    if (!(await stat(file)).isFile()) throw new Error("not a file");
    res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
    res.end(await readFile(file));
  } catch {
    res.writeHead(404, { "content-type": "text/plain" }).end("Not found");
  }
}).listen(port, "127.0.0.1", () => console.log(`Serving dist at http://127.0.0.1:${port}/ and ${prefixes.map((p) => `http://127.0.0.1:${port}${p}`).join(" ")}`));
