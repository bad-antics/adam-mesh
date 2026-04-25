/**
 * Crawler unit tests — bun test
 */
import { describe, expect, test } from "bun:test";
import { rssAdapter } from "../crawler/adapters/rss.ts";
import { atomAdapter } from "../crawler/adapters/atom.ts";
import { icalAdapter } from "../crawler/adapters/icalendar.ts";
import { geohash } from "../crawler/geohash.ts";
import { cidFor } from "../crawler/cid.ts";
import { serializeAdam } from "../crawler/serialize.ts";
import { renderHtml } from "../crawler/transform.ts";

const RSS = `<?xml version="1.0"?>
<rss version="2.0"><channel>
  <title>Sample</title>
  <item>
    <title>First post</title>
    <link>https://example.com/1</link>
    <description>Hello world</description>
    <pubDate>Sat, 25 Apr 2026 12:00:00 GMT</pubDate>
    <category>news</category>
  </item>
</channel></rss>`;

const ATOM = `<?xml version="1.0"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Sample</title>
  <entry>
    <title>Atom one</title>
    <link href="https://example.com/a1"/>
    <updated>2026-04-25T10:00:00Z</updated>
    <summary>summary text</summary>
    <category term="updates"/>
  </entry>
</feed>`;

const ICS = `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
SUMMARY:Site visit
DTSTART:20260426T140000Z
DTEND:20260426T160000Z
LOCATION:Atlanta hub
GEO:33.7490;-84.3880
DESCRIPTION:Quarterly review
URL:https://example.com/visit
CATEGORIES:ops,visit
END:VEVENT
END:VCALENDAR`;

describe("adapters", () => {
  test("rss parses items", () => {
    const items = rssAdapter.parse(RSS, "https://example.com/rss");
    expect(items).toHaveLength(1);
    expect(items[0].title).toBe("First post");
    expect(items[0].topics).toContain("news");
  });
  test("atom parses entries", () => {
    const items = atomAdapter.parse(ATOM, "https://example.com/atom");
    expect(items).toHaveLength(1);
    expect(items[0].title).toBe("Atom one");
    expect(items[0].source.uri).toBe("https://example.com/a1");
  });
  test("icalendar parses VEVENT with GEO", () => {
    const items = icalAdapter.parse(ICS, "https://example.com/ical");
    expect(items).toHaveLength(1);
    expect(items[0].title).toBe("Site visit");
    expect(items[0].where?.lat).toBeCloseTo(33.7490);
    expect(items[0].topics).toContain("ops");
  });
});

describe("geohash", () => {
  test("matches reference for NYC", () => {
    expect(geohash(40.7128, -74.0060, 7)).toBe("dr5regw");
  });
});

describe("cid", () => {
  test("is deterministic and prefixed", async () => {
    const a = await cidFor("hello");
    const b = await cidFor("hello");
    expect(a).toBe(b);
    expect(a.startsWith("cid:bafy")).toBe(true);
  });
});

describe("serialize + transform", () => {
  test("round-trips events through XML to HTML", async () => {
    const xml = serializeAdam({
      version: "1.0",
      meta: { generator: "test", generated: "2026-04-25T00:00:00Z", adapter: "test" },
      events: [{
        id: "cid:bafytest",
        severity: "high",
        when: { start: "2026-04-25T12:00:00Z" },
        topics: ["ransomware"],
        title: "Test event <special> &amp; chars",
        body: { type: "text/markdown", value: "body" },
        source: { uri: "https://example.com/x" },
        enrichments: [],
        assets: [],
      }],
    });
    expect(xml).toContain("severity=\"high\"");
    expect(xml).toContain("&amp;amp;");

    const html = renderHtml(xml);
    expect(html).toContain("Test event");
    expect(html).toContain("severity-high");
  });
});
