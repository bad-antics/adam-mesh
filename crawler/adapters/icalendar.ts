import type { Adapter, PartialEvent } from "./adapter.ts";

/**
 * Minimal RFC-5545 (iCalendar) adapter.
 * Handles VEVENT only; folds continuation lines per spec.
 */

function unfold(text: string): string[] {
  // Lines starting with space/tab are continuations of the previous line.
  const raw = text.split(/\r?\n/);
  const out: string[] = [];
  for (const line of raw) {
    if (out.length && /^[ \t]/.test(line)) {
      out[out.length - 1] += line.slice(1);
    } else {
      out.push(line);
    }
  }
  return out;
}

function parseICalDate(value: string): string {
  // Accepts 20260425T140000Z or 20260425 (date only).
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z?))?$/);
  if (!m) return new Date().toISOString();
  const [, Y, M, D, h = "00", mi = "00", s = "00", z] = m;
  const iso = `${Y}-${M}-${D}T${h}:${mi}:${s}${z === "Z" ? "Z" : "Z"}`;
  return new Date(iso).toISOString();
}

function parseGeo(value: string): { lat: number; lon: number } | undefined {
  const m = value.match(/^(-?\d+\.?\d*)[;,](-?\d+\.?\d*)$/);
  if (!m) return undefined;
  return { lat: parseFloat(m[1]), lon: parseFloat(m[2]) };
}

export const icalAdapter: Adapter = {
  name: "icalendar",

  detect(contentType, body) {
    return (
      /text\/calendar|ics/i.test(contentType) ||
      body.slice(0, 64).includes("BEGIN:VCALENDAR")
    );
  },

  parse(body, sourceUrl): PartialEvent[] {
    const lines = unfold(body);
    const events: PartialEvent[] = [];
    let current: Partial<PartialEvent> & { _props?: Record<string, string> } | null = null;

    for (const line of lines) {
      if (line === "BEGIN:VEVENT") {
        current = { _props: {} };
        continue;
      }
      if (line === "END:VEVENT" && current) {
        const p = current._props ?? {};
        const ev: PartialEvent = {
          when: {
            start: p.DTSTART ? parseICalDate(p.DTSTART) : new Date().toISOString(),
            end: p.DTEND ? parseICalDate(p.DTEND) : undefined,
          },
          topics: p.CATEGORIES ? p.CATEGORIES.split(",").map((t) => t.trim()) : [],
          title: p.SUMMARY ?? "(untitled)",
          body: p.DESCRIPTION ? { type: "text/plain", value: p.DESCRIPTION } : undefined,
          source: { uri: p.URL ?? sourceUrl },
        };
        if (p.GEO) {
          const g = parseGeo(p.GEO);
          if (g) ev.where = { lat: g.lat, lon: g.lon, label: p.LOCATION };
        } else if (p.LOCATION) {
          ev.where = { label: p.LOCATION };
        }
        events.push(ev);
        current = null;
        continue;
      }
      if (current) {
        const idx = line.indexOf(":");
        if (idx > 0) {
          const keyPart = line.slice(0, idx);
          const value = line.slice(idx + 1);
          // Strip parameters like DTSTART;TZID=America/New_York
          const key = keyPart.split(";")[0];
          (current._props ??= {})[key] = value;
        }
      }
    }
    return events;
  },
};
