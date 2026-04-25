/**
 * Shared types for the ADAM Protocol v1 in TypeScript.
 * Mirrors schema/adam.xsd. Keep in sync.
 */

export type Severity = "info" | "low" | "medium" | "high" | "critical";

export interface AdamWhen {
  start: string; // ISO-8601
  end?: string;
  tz?: string;
}

export interface AdamWhere {
  lat?: number;
  lon?: number;
  geohash?: string;
  label?: string;
}

export interface AdamSource {
  uri: string;
  license?: string;
  author?: string;
}

export interface AdamEnrichment {
  from: string;
  confidence?: number;
  value: string;
}

export interface AdamAsset {
  cid: string;
  mime?: string;
  size?: number;
  name?: string;
}

export interface AdamEvent {
  id: string;
  severity: Severity;
  when: AdamWhen;
  where?: AdamWhere;
  topics: string[];
  title: string;
  body?: { type: "text/plain" | "text/markdown" | "text/html"; value: string };
  source: AdamSource;
  enrichments: AdamEnrichment[];
  assets: AdamAsset[];
}

export interface AdamFeed {
  version: "1.0";
  meta: {
    generator?: string;
    generated?: string;
    sourceFeed?: string;
    adapter?: string;
  };
  events: AdamEvent[];
}
