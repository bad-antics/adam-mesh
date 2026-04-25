/**
 * ADAM Mesh dashboard — bootstrap.
 * Loads a feed list from /api/feeds, hydrates calendar/map/feed views.
 */
import { mountMap, addEventsToMap } from "./map.ts";
import { renderCalendar } from "./calendar.ts";

interface RawEvent {
  "@_id": string;
  "@_severity"?: string;
  when: { "@_start": string; "@_end"?: string };
  where?: { "@_lat"?: number; "@_lon"?: number; "@_label"?: string };
  topic?: string | string[];
  title: string;
  body?: { "#text": string; "@_type"?: string };
  source: { "@_uri": string; "@_license"?: string };
}

async function listFeeds(): Promise<string[]> {
  const r = await fetch("/api/feeds");
  const j = await r.json() as { feeds: string[] };
  return j.feeds;
}

async function loadFeed(name: string): Promise<RawEvent[]> {
  // Server gives us pre-rendered HTML for the feed pane and raw XML for the
  // structured views. Cheaper than parsing XML in the browser.
  const [htmlRes, xmlRes] = await Promise.all([
    fetch(`/api/feed/${name}?as=html`),
    fetch(`/api/feed/${name}`),
  ]);
  const [html, xml] = await Promise.all([htmlRes.text(), xmlRes.text()]);
  document.getElementById("feed-list")!.innerHTML = html;

  // Quick-and-dirty browser-side XML walk for events (no extra deps).
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const events: RawEvent[] = Array.from(doc.getElementsByTagNameNS("*", "event")).map((el) => {
    const get = (n: string) => el.getElementsByTagNameNS("*", n)[0] as Element | undefined;
    const when = get("when");
    const where = get("where");
    const title = get("title")?.textContent ?? "";
    const source = get("source");
    const topics = Array.from(el.getElementsByTagNameNS("*", "topic")).map((t) => t.textContent ?? "");
    const body = get("body");
    return {
      "@_id": el.getAttribute("id") ?? "",
      "@_severity": el.getAttribute("severity") ?? "info",
      when: {
        "@_start": when?.getAttribute("start") ?? "",
        "@_end":   when?.getAttribute("end") ?? undefined,
      },
      where: where ? {
        "@_lat":   where.getAttribute("lat") ? parseFloat(where.getAttribute("lat")!) : undefined,
        "@_lon":   where.getAttribute("lon") ? parseFloat(where.getAttribute("lon")!) : undefined,
        "@_label": where.getAttribute("label") ?? undefined,
      } : undefined,
      topic: topics,
      title,
      body: body ? { "#text": body.textContent ?? "", "@_type": body.getAttribute("type") ?? "text/markdown" } : undefined,
      source: {
        "@_uri":     source?.getAttribute("uri") ?? "",
        "@_license": source?.getAttribute("license") ?? undefined,
      },
    };
  });
  return events;
}

function setStatus(s: string) {
  const el = document.getElementById("status");
  if (el) el.textContent = s;
}

async function bootstrap() {
  setStatus("loading…");
  const map = mountMap("map");
  const select = document.getElementById("feed-select") as HTMLSelectElement;
  const feedList = document.getElementById("feed-list")!;

  const feeds = await listFeeds();
  if (feeds.length === 0) {
    setStatus("no feeds — run `make crawl URL=…`");
    return;
  }

  for (const f of feeds) {
    const opt = document.createElement("option");
    opt.value = f; opt.textContent = f;
    select.appendChild(opt);
  }

  async function activate(name: string) {
    setStatus(`loading ${name}`);
    const events = await loadFeed(name);
    document.getElementById("cal-count")!.textContent = `${events.length} events`;
    renderCalendar("calendar", events);
    addEventsToMap(map, events);
    setStatus(`${name} · ${events.length} events`);
  }

  select.addEventListener("change", () => activate(select.value));
  await activate(feeds[0]);

  // No live peer yet — surface a placeholder we can light up when libp2p lands.
  feedList.querySelector(".empty")?.remove();
}

bootstrap().catch((err) => {
  console.error(err);
  setStatus(`error: ${(err as Error).message}`);
});
