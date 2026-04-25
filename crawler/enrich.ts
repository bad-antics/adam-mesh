/**
 * ML enrichment client.
 *
 * Talks to the Java ml-service over plain HTTP/JSON for the MVP (gRPC
 * arrives in v0.2 once the proto is locked). If the service isn't reachable
 * we degrade gracefully — items pass through without enrichment.
 */
import type { AdamEvent, AdamEnrichment } from "./types.ts";

const ML_URL = process.env.ADAM_ML_URL ?? "http://127.0.0.1:50051";

export async function enrich(event: AdamEvent): Promise<AdamEnrichment[]> {
  try {
    const res = await fetch(`${ML_URL}/classify`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: event.title,
        body: event.body?.value ?? "",
        topics: event.topics,
      }),
      signal: AbortSignal.timeout(2_000),
    });
    if (!res.ok) return [];
    const json = await res.json() as {
      label?: string;
      confidence?: number;
      summary?: string;
    };
    const out: AdamEnrichment[] = [];
    if (json.label) {
      out.push({
        from: "ml:classify@v0.3",
        confidence: json.confidence,
        value: json.label,
      });
    }
    if (json.summary) {
      out.push({
        from: "ml:summarize@v0.2",
        value: json.summary,
      });
    }
    return out;
  } catch {
    return [];
  }
}
