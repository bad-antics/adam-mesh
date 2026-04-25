/**
 * ADAM-XML serialiser.
 *
 * We don't pull a heavy XML builder for output — emitting a known schema
 * with manual escaping is faster, smaller, and deterministic.
 */
import type { AdamFeed, AdamEvent } from "./types.ts";

const NS = "https://adam-mesh.dev/proto/v1";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function attr(k: string, v: string | number | undefined): string {
  if (v === undefined || v === null || v === "") return "";
  return ` ${k}="${esc(String(v))}"`;
}

function renderEvent(e: AdamEvent): string {
  const parts: string[] = [];
  parts.push(`  <event${attr("id", e.id)}${attr("severity", e.severity)}>`);
  parts.push(
    `    <when${attr("start", e.when.start)}${attr("end", e.when.end)}${attr("tz", e.when.tz)}/>`,
  );
  if (e.where) {
    parts.push(
      `    <where${attr("lat", e.where.lat)}${attr("lon", e.where.lon)}${attr("geohash", e.where.geohash)}${attr("label", e.where.label)}/>`,
    );
  }
  for (const t of e.topics) parts.push(`    <topic>${esc(t)}</topic>`);
  parts.push(`    <title>${esc(e.title)}</title>`);
  if (e.body) {
    parts.push(
      `    <body${attr("type", e.body.type)}>${esc(e.body.value)}</body>`,
    );
  }
  parts.push(
    `    <source${attr("uri", e.source.uri)}${attr("license", e.source.license)}${attr("author", e.source.author)}/>`,
  );
  for (const en of e.enrichments) {
    parts.push(
      `    <enrichment${attr("from", en.from)}${attr("confidence", en.confidence)}>${esc(en.value)}</enrichment>`,
    );
  }
  for (const a of e.assets) {
    parts.push(
      `    <asset${attr("cid", a.cid)}${attr("mime", a.mime)}${attr("size", a.size)}${attr("name", a.name)}/>`,
    );
  }
  parts.push(`  </event>`);
  return parts.join("\n");
}

export function serializeAdam(feed: AdamFeed): string {
  const out: string[] = [];
  out.push(`<?xml version="1.0" encoding="UTF-8"?>`);
  out.push(`<adam xmlns="${NS}" version="${feed.version}">`);
  if (feed.meta) {
    out.push(`  <meta>`);
    if (feed.meta.generator) out.push(`    <generator>${esc(feed.meta.generator)}</generator>`);
    if (feed.meta.generated) out.push(`    <generated>${esc(feed.meta.generated)}</generated>`);
    if (feed.meta.sourceFeed) out.push(`    <source-feed>${esc(feed.meta.sourceFeed)}</source-feed>`);
    if (feed.meta.adapter) out.push(`    <adapter>${esc(feed.meta.adapter)}</adapter>`);
    out.push(`  </meta>`);
  }
  for (const e of feed.events) out.push(renderEvent(e));
  out.push(`</adam>`);
  return out.join("\n") + "\n";
}
