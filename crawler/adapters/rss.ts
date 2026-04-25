import { XMLParser } from "fast-xml-parser";
import type { Adapter, PartialEvent } from "./adapter.ts";

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  trimValues: true,
});

export const rssAdapter: Adapter = {
  name: "rss",

  detect(contentType, body) {
    return (
      /xml|rss/i.test(contentType) ||
      /<rss[\s>]/.test(body.slice(0, 512))
    );
  },

  parse(body, sourceUrl) {
    const doc = parser.parse(body);
    const channel = doc?.rss?.channel;
    if (!channel) return [];
    const itemsRaw = channel.item ?? [];
    const items = Array.isArray(itemsRaw) ? itemsRaw : [itemsRaw];

    return items.map((it: Record<string, unknown>): PartialEvent => {
      const title = String(it.title ?? "(untitled)");
      const link = String(it.link ?? sourceUrl);
      const desc = String(it.description ?? "");
      const pub = it.pubDate ? new Date(String(it.pubDate)).toISOString()
                             : new Date().toISOString();
      const cats: string[] = [];
      if (it.category) {
        const c = it.category as unknown;
        if (Array.isArray(c)) for (const x of c) cats.push(String(x));
        else cats.push(String(c));
      }
      return {
        when: { start: pub },
        topics: cats,
        title,
        body: desc ? { type: "text/html", value: desc } : undefined,
        source: { uri: link },
      };
    });
  },
};
