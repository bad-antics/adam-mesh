/**
 * XSLT-driven ADAM-XML → HTML transform CLI.
 *
 *   bun run crawler/transform.ts --in path.adam.xml --out path.html
 *
 * For the MVP we ship a pure-TS transform that reads ADAM-XML and emits the
 * same HTML structure as `transform/adam-to-html.xsl`. SaxonJS gives us a
 * spec-conformant XSLT 3.0 path when we want it, but pulling 3 MB of WASM
 * for the trivial case is silly. Kept the XSL file as the canonical spec.
 */
import { readFile, writeFile } from "node:fs/promises";
import { XMLParser } from "fast-xml-parser";

interface Args { in: string; out: string }

function parseArgs(argv: string[]): Args {
  const args: Args = { in: "", out: "" };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--in") args.in = argv[++i] ?? "";
    else if (argv[i] === "--out") args.out = argv[++i] ?? "";
  }
  if (!args.in || !args.out) {
    console.error("usage: bun run crawler/transform.ts --in <file.adam.xml> --out <file.html>");
    process.exit(2);
  }
  return args;
}

function esc(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

interface RawEvent {
  "@_id": string;
  "@_severity"?: string;
  when: { "@_start": string; "@_end"?: string };
  where?: { "@_lat"?: number; "@_lon"?: number; "@_geohash"?: string; "@_label"?: string };
  topic?: string | string[];
  title: string;
  body?: { "#text": string; "@_type"?: string };
  source: { "@_uri": string; "@_license"?: string; "@_author"?: string };
  enrichment?: Array<{ "#text": string; "@_from": string; "@_confidence"?: number }>
              | { "#text": string; "@_from": string; "@_confidence"?: number };
  asset?: unknown;
}

function arr<T>(x: T | T[] | undefined): T[] {
  if (x === undefined) return [];
  return Array.isArray(x) ? x : [x];
}

export function renderHtml(adamXml: string): string {
  const p = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    trimValues: true,
    isArray: (name) => ["event", "topic", "enrichment", "asset"].includes(name),
  });
  const doc = p.parse(adamXml);
  const root = doc.adam;
  const events: RawEvent[] = arr(root?.event);
  const meta = root?.meta ?? {};

  const eventsHtml = events
    .sort((a, b) => (a.when["@_start"] < b.when["@_start"] ? 1 : -1))
    .map((e) => {
      const topics = arr(e.topic).map((t) => `<li class="topic">${esc(t)}</li>`).join("");
      const enrichments = arr(e.enrichment).map((en) => `
        <li class="enrich" data-from="${esc(en["@_from"])}" data-confidence="${esc(en["@_confidence"])}">
          <code>${esc(en["@_from"])}</code>: ${esc(en["#text"])}
          ${en["@_confidence"] !== undefined ? `<small>(${Math.round((en["@_confidence"] as number) * 100)}%)</small>` : ""}
        </li>`).join("");
      const where = e.where
        ? `<p class="adam-where" itemprop="location" itemscope itemtype="https://schema.org/Place"
              data-lat="${esc(e.where["@_lat"])}" data-lon="${esc(e.where["@_lon"])}">
             ${esc(e.where["@_label"])}
             ${e.where["@_lat"] !== undefined ? `<small> (${esc(e.where["@_lat"])}, ${esc(e.where["@_lon"])})</small>` : ""}
           </p>`
        : "";
      const body = e.body
        ? `<div class="adam-body" data-mime="${esc(e.body["@_type"])}">${esc(e.body["#text"])}</div>`
        : "";
      return `
      <li class="adam-event severity-${esc(e["@_severity"] ?? "info")}"
          itemscope itemtype="https://schema.org/Event"
          data-id="${esc(e["@_id"])}">
        <header>
          <h3 itemprop="name">${esc(e.title)}</h3>
          <p class="adam-when">
            <time itemprop="startDate" datetime="${esc(e.when["@_start"])}">${esc(e.when["@_start"])}</time>
            ${e.when["@_end"] ? `→ <time itemprop="endDate" datetime="${esc(e.when["@_end"])}">${esc(e.when["@_end"])}</time>` : ""}
          </p>
          ${where}
        </header>
        ${topics ? `<ul class="adam-topics">${topics}</ul>` : ""}
        ${body}
        ${enrichments ? `<ul class="adam-enrichments">${enrichments}</ul>` : ""}
        <footer class="adam-source">
          <a href="${esc(e.source["@_uri"])}" itemprop="url">source</a>
          ${e.source["@_license"] ? `<span class="license">${esc(e.source["@_license"])}</span>` : ""}
        </footer>
      </li>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>ADAM Feed — ${esc(meta["source-feed"] ?? "untitled")}</title>
  <link rel="stylesheet" href="../web/style.css">
</head>
<body>
<section class="adam-feed" data-version="1.0">
  <header class="adam-meta">
    <h2>Feed</h2>
    <dl>
      <dt>Source</dt><dd>${esc(meta["source-feed"])}</dd>
      <dt>Generated</dt><dd>${esc(meta["generated"])}</dd>
      <dt>Adapter</dt><dd><code>${esc(meta["adapter"])}</code></dd>
    </dl>
  </header>
  <ol class="adam-events">${eventsHtml}</ol>
</section>
</body>
</html>`;
}

async function main() {
  const args = parseArgs(Bun.argv.slice(2));
  const xml = await readFile(args.in, "utf8");
  const html = renderHtml(xml);
  await writeFile(args.out, html, "utf8");
  console.log(`[transform] ${args.in} → ${args.out}`);
}

if (import.meta.main) main().catch((err) => {
  console.error("[transform] fatal:", err);
  process.exit(1);
});
