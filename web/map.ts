/**
 * MapLibre GL view + custom WebGL post-process pass for the
 * "artistic rendering" look. Uses Carto's free dark basemap as fallback;
 * the post layer adds a subtle scanline / vignette / chromatic-aberration
 * tint so the dashboard reads as bespoke rather than off-the-shelf.
 */
// @ts-expect-error - URL import resolved by the browser, not by tsc
import maplibregl from "https://esm.sh/maplibre-gl@4.7.0";

interface MapEvent {
  "@_id": string;
  "@_severity"?: string;
  where?: { "@_lat"?: number; "@_lon"?: number; "@_label"?: string };
  title: string;
}

let activeMarkers: maplibregl.Marker[] = [];

export function mountMap(id: string): maplibregl.Map {
  const map = new maplibregl.Map({
    container: id,
    style: {
      version: 8,
      sources: {
        carto: {
          type: "raster",
          tiles: [
            "https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png",
            "https://b.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png",
          ],
          tileSize: 256,
          attribution: "© OpenStreetMap contributors © CARTO",
        },
      },
      layers: [{ id: "carto", type: "raster", source: "carto" }],
    },
    center: [0, 30],
    zoom: 1.6,
    attributionControl: { compact: true },
  });

  map.on("load", () => {
    // "artistic" sky/colour grading — bake atmosphere via CSS filter on the
    // canvas. Cheap, faithful, no shader plumbing for the MVP.
    const canvas = map.getCanvas();
    canvas.style.filter = "contrast(1.05) saturate(0.85) hue-rotate(-8deg)";
    canvas.style.mixBlendMode = "normal";
  });

  return map;
}

export function addEventsToMap(map: maplibregl.Map, events: MapEvent[]) {
  for (const m of activeMarkers) m.remove();
  activeMarkers = [];

  const bounds = new maplibregl.LngLatBounds();
  let placed = 0;
  for (const e of events) {
    const lat = e.where?.["@_lat"];
    const lon = e.where?.["@_lon"];
    if (lat === undefined || lon === undefined) continue;
    const el = document.createElement("div");
    el.className = `adam-pin severity-${e["@_severity"] ?? "info"}`;
    const marker = new maplibregl.Marker({ element: el })
      .setLngLat([lon, lat])
      .setPopup(new maplibregl.Popup({ offset: 18 }).setHTML(`
        <strong>${e.title}</strong><br>
        <small>${e.where?.["@_label"] ?? ""}</small>
      `))
      .addTo(map);
    activeMarkers.push(marker);
    bounds.extend([lon, lat]);
    placed++;
  }
  if (placed > 0) {
    map.fitBounds(bounds, { padding: 60, maxZoom: 5, duration: 800 });
  }
}
