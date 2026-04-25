/**
 * Calendar pane — lightweight day-grouped list, sorted descending.
 * Click an event to fly the map to it (dispatched as a CustomEvent).
 */
interface CalEvent {
  "@_id": string;
  "@_severity"?: string;
  when: { "@_start": string; "@_end"?: string };
  where?: { "@_lat"?: number; "@_lon"?: number; "@_label"?: string };
  title: string;
}

function groupByDay(events: CalEvent[]): Map<string, CalEvent[]> {
  const out = new Map<string, CalEvent[]>();
  const sorted = [...events].sort((a, b) =>
    a.when["@_start"] < b.when["@_start"] ? 1 : -1,
  );
  for (const e of sorted) {
    const day = (e.when["@_start"] || "").slice(0, 10);
    if (!out.has(day)) out.set(day, []);
    out.get(day)!.push(e);
  }
  return out;
}

function fmtTime(iso: string): string {
  const t = iso.slice(11, 16);
  return t || "—";
}

export function renderCalendar(id: string, events: CalEvent[]) {
  const root = document.getElementById(id);
  if (!root) return;
  const groups = groupByDay(events);
  const html: string[] = [];
  for (const [day, evs] of groups) {
    html.push(`<div class="cal-day"><h3>${day}</h3>`);
    for (const e of evs) {
      html.push(`
        <a class="cal-event severity-${e["@_severity"] ?? "info"}"
           data-id="${e["@_id"]}"
           data-lat="${e.where?.["@_lat"] ?? ""}"
           data-lon="${e.where?.["@_lon"] ?? ""}">
          <time>${fmtTime(e.when["@_start"])}</time>
          <span>${escapeHtml(e.title)}</span>
        </a>`);
    }
    html.push("</div>");
  }
  root.innerHTML = html.join("");

  root.querySelectorAll<HTMLAnchorElement>(".cal-event").forEach((a) => {
    a.addEventListener("click", (ev) => {
      ev.preventDefault();
      const lat = parseFloat(a.dataset.lat ?? "");
      const lon = parseFloat(a.dataset.lon ?? "");
      if (!Number.isNaN(lat) && !Number.isNaN(lon)) {
        document.dispatchEvent(new CustomEvent("adam:fly", { detail: { lat, lon } }));
      }
    });
  });
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
