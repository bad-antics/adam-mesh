/**
 * Crawler entrypoint — Bun CLI.
 *
 *   bun run crawler/index.ts --url <feed-url> [--out out/] [--no-enrich]
 *
 * Detects feed format, normalises to ADAM-XML v1, optionally enriches
 * via the ML service, writes `<out>/feed-<n>.adam.xml`.
 */
import { mkdir, writeFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { rssAdapter } from "./adapters/rss.ts";
import { atomAdapter } from "./adapters/atom.ts";
import { icalAdapter } from "./adapters/icalendar.ts";
import type { Adapter } from "./adapters/adapter.ts";
import type { AdamFeed, AdamEvent } from "./types.ts";
import { serializeAdam } from "./serialize.ts";
import { cidFor } from "./cid.ts";
import { geohash } from "./geohash.ts";
import { enrich } from "./enrich.ts";

const ADAPTERS: Adapter[] = [rssAdapter, atomAdapter, icalAdapter];

interface Args {
  url: string;
  out: string;
  enrich: boolean;
}

function parseArgs(argv: string[]): Args {
  const args: Args = { url: "", out: "out", enrich: true };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--url") args.url = argv[++i] ?? "";
    else if (a === "--out") args.out = argv[++i] ?? "out";
    else if (a === "--no-enrich") args.enrich = false;
  }
  if (!args.url) {
    console.error("usage: bun run crawler/index.ts --url <feed-url> [--out dir] [--no-enrich]");
    process.exit(2);
  }
  return args;
}

async function nextFeedNumber(dir: string): Promise<number> {
  try {
    const files = await readdir(dir);
    const n = files
      .map((f) => f.match(/^feed-(\d+)\.adam\.xml$/))
      .filter((m): m is RegExpMatchArray => !!m)
      .map((m) => parseInt(m[1], 10));
    return n.length ? Math.max(...n) + 1 : 1;
  } catch {
    return 1;
  }
}

async function main() {
  const args = parseArgs(Bun.argv.slice(2));

  console.log(`[crawl] fetching ${args.url}`);
  const res = await fetch(args.url, {
    headers: { "user-agent": "adam-mesh-crawler/0.1 (+https://github.com/bad-antics/adam-mesh)" },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`fetch ${args.url}: HTTP ${res.status}`);
  const ct = res.headers.get("content-type") ?? "";
  const body = await res.text();

  const adapter = ADAPTERS.find((a) => a.detect(ct, body));
  if (!adapter) throw new Error(`no adapter for content-type=${ct}`);
  console.log(`[crawl] adapter=${adapter.name} bytes=${body.length}`);

  const partials = adapter.parse(body, args.url);
  console.log(`[crawl] parsed ${partials.length} items`);

  const events: AdamEvent[] = [];
  for (const p of partials) {
    const ev: AdamEvent = {
      id: "",
      severity: p.severity ?? "info",
      when: p.when,
      where: p.where,
      topics: p.topics,
      title: p.title,
      body: p.body,
      source: p.source,
      enrichments: p.enrichments ?? [],
      assets: p.assets ?? [],
    };
    if (ev.where?.lat !== undefined && ev.where.lon !== undefined && !ev.where.geohash) {
      ev.where.geohash = geohash(ev.where.lat, ev.where.lon);
    }
    ev.id = await cidFor(`${ev.title}\n${ev.source.uri}\n${ev.when.start}`);
    if (args.enrich) {
      const more = await enrich(ev);
      ev.enrichments.push(...more);
    }
    events.push(ev);
  }

  const feed: AdamFeed = {
    version: "1.0",
    meta: {
      generator: "adam-mesh-crawler/0.1",
      generated: new Date().toISOString(),
      sourceFeed: args.url,
      adapter: adapter.name,
    },
    events,
  };

  await mkdir(args.out, { recursive: true });
  const n = await nextFeedNumber(args.out);
  const path = join(args.out, `feed-${String(n).padStart(3, "0")}.adam.xml`);
  await writeFile(path, serializeAdam(feed), "utf8");
  console.log(`[crawl] wrote ${path} (${events.length} events)`);
}

main().catch((err) => {
  console.error("[crawl] fatal:", err);
  process.exit(1);
});
