import { XMLParser } from "fast-xml-parser";
import type { Adapter, PartialEvent } from "./adapter.ts";

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  trimValues: true,
});

function pickText(node: unknown): string {
  if (typeof node === "string") return node;
  if (node && typeof node === "object") {
    const obj = node as Record<string, unknown>;
    if (typeof obj["#text"] === "string") return obj["#text"];
  }
  return "";
}

function pickLink(node: unknown, fallback: string): string {
  if (Array.isArray(node)) {
    for (const l of node) {
      const obj = l as Record<string, unknown>;
      if (obj["@_rel"] === undefined || obj["@_rel"] === "alternate") {
        return String(obj["@_href"] ?? fallback);
      }
    }
    return fallback;
  }
  if (node && typeof node === "object") {
    const obj = node as Record<string, unknown>;
    return String(obj["@_href"] ?? fallback);
  }
  return fallback;
}

export const atomAdapter: Adapter = {
  name: "atom",

  detect(contentType, body) {
    return (
      /atom/i.test(contentType) ||
      /<feed[\s>][^>]*xmlns=["']http:\/\/www\.w3\.org\/2005\/Atom/.test(
        body.slice(0, 512),
      )
    );
  },

  parse(body, sourceUrl) {
    const doc = parser.parse(body);
    const feed = doc?.feed;
    if (!feed) return [];
    const entriesRaw = feed.entry ?? [];
    const entries = Array.isArray(entriesRaw) ? entriesRaw : [entriesRaw];

    return entries.map((e: Record<string, unknown>): PartialEvent => {
      const title = pickText(e.title) || "(untitled)";
      const link = pickLink(e.link, sourceUrl);
      const summary = pickText(e.summary) || pickText(e.content);
      const updated = String(e.updated ?? e.published ?? new Date().toISOString());
      const cats: string[] = [];
      const cat = e.category as unknown;
      if (Array.isArray(cat)) {
        for (const c of cat) {
          const obj = c as Record<string, unknown>;
          if (obj["@_term"]) cats.push(String(obj["@_term"]));
        }
      } else if (cat && typeof cat === "object") {
        const term = (cat as Record<string, unknown>)["@_term"];
        if (term) cats.push(String(term));
      }
      return {
        when: { start: new Date(updated).toISOString() },
        topics: cats,
        title,
        body: summary ? { type: "text/html", value: summary } : undefined,
        source: { uri: link },
      };
    });
  },
};
