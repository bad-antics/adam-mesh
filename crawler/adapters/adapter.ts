/**
 * Format adapter contract.
 *
 * Each adapter takes raw fetched bytes/text plus the source URL and returns
 * a list of partial events. The crawler core then enriches (CID, geohash,
 * ML classification) and assembles the final AdamFeed.
 */
import type { AdamEvent } from "../types.ts";

export type PartialEvent = Omit<AdamEvent, "id" | "enrichments" | "assets" | "severity"> & {
  severity?: AdamEvent["severity"];
  enrichments?: AdamEvent["enrichments"];
  assets?: AdamEvent["assets"];
};

export interface Adapter {
  /** Short identifier; appears in <meta><adapter>...</adapter></meta>. */
  readonly name: string;
  /** Return true if this adapter can handle the response. */
  detect(contentType: string, body: string): boolean;
  /** Parse to partial events; crawler core fills in id/enrichment. */
  parse(body: string, sourceUrl: string): PartialEvent[];
}
