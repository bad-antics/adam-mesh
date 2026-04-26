/**
 * Tiny Bun dev server for the web UI.
 * Serves /web/* statically and exposes a minimal /api/feeds endpoint that
 * lists ADAM-XML files in ./out as JSON for the SPA to consume.
 */
import { readdir, readFile, stat } from "node:fs/promises";
import { join, resolve, extname } from "node:path";
import { renderHtml } from "../crawler/transform.ts";

const PORT = parseInt(process.env.PORT ?? process.argv.find((_a, i, arr) => arr[i - 1] === "--port") ?? "5173", 10);
const ROOT = resolve(import.meta.dir);
const OUT = resolve(import.meta.dir, "..", "out");

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css":  "text/css; charset=utf-8",
  ".js":   "application/javascript; charset=utf-8",
  ".ts":   "application/javascript; charset=utf-8",
  ".json": "application/json",
  ".svg":  "image/svg+xml",
  ".xml":  "application/xml",
};

async function listFeeds(): Promise<string[]> {
  try {
    const all = await readdir(OUT);
    return all.filter((f) => f.endsWith(".adam.xml")).sort();
  } catch {
    return [];
  }
}

async function serveStatic(path: string): Promise<Response> {
  const safe = resolve(ROOT, "." + path.replace(/^\/web/, ""));
  if (!safe.startsWith(ROOT)) return new Response("forbidden", { status: 403 });
  try {
    const s = await stat(safe);
    if (s.isDirectory()) return serveStatic(path.replace(/\/?$/, "/index.html"));
    const body = await readFile(safe);
    return new Response(body, {
      headers: { "content-type": MIME[extname(safe)] ?? "application/octet-stream" },
    });
  } catch {
    return new Response("not found", { status: 404 });
  }
}

const server = Bun.serve({
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/" || url.pathname === "/web/") {
      return serveStatic("/index.html");
    }
    if (url.pathname === "/api/feeds") {
      const feeds = await listFeeds();
      return Response.json({ feeds });
    }
    if (url.pathname.startsWith("/api/feed/")) {
      const name = url.pathname.slice("/api/feed/".length);
      if (!/^feed-\d+\.adam\.xml$/.test(name)) return new Response("bad name", { status: 400 });
      const xml = await readFile(join(OUT, name), "utf8").catch(() => null);
      if (!xml) return new Response("not found", { status: 404 });
      if (url.searchParams.get("as") === "html") {
        return new Response(renderHtml(xml), {
          headers: { "content-type": "text/html; charset=utf-8" },
        });
      }
      return new Response(xml, { headers: { "content-type": "application/xml" } });
    }
    return serveStatic(url.pathname);
  },
});

console.log(`[web] http://localhost:${server.port}`);
